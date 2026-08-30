import { Resend } from 'resend';
import { PostHog } from 'posthog-node';

function createPostHogClient() {
  return new PostHog(process.env.POSTHOG_API_KEY, {
    host: process.env.POSTHOG_HOST,
    flushAt: 1,
    flushInterval: 0,
    enableExceptionAutocapture: true,
  });
}

const STAGE_LABELS = {
  prelaunch: 'Pre-launch / building',
  '0_10k': '$0–10k MRR',
  '10k_100k': '$10k–100k MRR',
  '100k_1m': '$100k–1M MRR',
  '1m_plus': '$1M+ MRR',
};

const BOTTLENECK_LABELS = {
  activation: "Activation — signups don't reach the aha",
  retention: 'Retention — users churn in the first 30 days',
  expansion: 'Expansion — ARPU is flat, no upsell motion',
  acquisition: 'Acquisition — top of funnel feels stuck',
  ai: "AI — we know it matters but don't know where it fits",
};

const FOCUS_LABELS = {
  onboarding: 'Onboarding flow',
  pricing: 'Pricing & packaging',
  retention: 'Retention loops',
  ai: 'AI workflows',
  gamification: 'Gamification',
  acquisition: 'Acquisition channels',
};

const MAX_LEN = {
  name: 120,
  email: 254,
  company: 300,
  outcome: 600,
  message: 2000,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};

  // Honeypot — bots fill hidden fields. Pretend success and discard.
  if (body.website && String(body.website).trim() !== '') {
    return res.status(200).json({ ok: true });
  }

  const name = clean(body.name, MAX_LEN.name);
  const email = clean(body.email, MAX_LEN.email).toLowerCase();
  const company = clean(body.company, MAX_LEN.company);
  const outcome = clean(body.outcome, MAX_LEN.outcome);
  const message = clean(body.message, MAX_LEN.message);
  const stage = clean(body.stage, 32);
  const bottleneck = clean(body.bottleneck, 32);
  const focusAreasRaw = Array.isArray(body.focusAreas) ? body.focusAreas : [];
  const focusAreas = focusAreasRaw
    .map((f) => clean(f, 32))
    .filter((f) => Object.prototype.hasOwnProperty.call(FOCUS_LABELS, f))
    .slice(0, 3);

  const errors = {};
  if (!name) errors.name = 'Required';
  if (!email || !EMAIL_RE.test(email)) errors.email = 'Valid email required';
  if (!company) errors.company = 'Required';
  if (!Object.prototype.hasOwnProperty.call(STAGE_LABELS, stage)) errors.stage = 'Invalid stage';
  if (!Object.prototype.hasOwnProperty.call(BOTTLENECK_LABELS, bottleneck)) errors.bottleneck = 'Invalid bottleneck';

  if (Object.keys(errors).length > 0) {
    const posthog = createPostHogClient();
    posthog.capture({
      distinctId: email || 'anonymous',
      event: 'contact_form_validation_failed',
      properties: {
        error_fields: Object.keys(errors),
      },
    });
    await posthog.shutdown();
    return res.status(400).json({ error: 'Validation failed', fields: errors });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('RESEND_API_KEY is not set');
    return res.status(500).json({ error: 'Email service not configured' });
  }

  const to = process.env.CONTACT_TO_EMAIL || 'iurigenovesi@gmail.com';
  const from = process.env.CONTACT_FROM_EMAIL || 'onboarding@resend.dev';

  const subject = `New audit request — ${name} (${company})`;
  const focusList = focusAreas.length > 0
    ? focusAreas.map((f) => FOCUS_LABELS[f]).join(', ')
    : '(none selected)';

  const textBody = [
    `New audit request from your site.`,
    ``,
    `Name:       ${name}`,
    `Email:      ${email}`,
    `Company:    ${company}`,
    ``,
    `Stage:      ${STAGE_LABELS[stage]}`,
    `Bottleneck: ${BOTTLENECK_LABELS[bottleneck]}`,
    `Focus:      ${focusList}`,
    ``,
    `Winning in 6 months:`,
    outcome || '(not provided)',
    ``,
    `Notes:`,
    message || '(none)',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1C1917; max-width: 560px;">
      <h2 style="margin: 0 0 16px; font-size: 18px;">New audit request</h2>
      <table style="border-collapse: collapse; width: 100%; font-size: 14px;">
        <tr><td style="padding: 6px 12px 6px 0; color: #78716C;">Name</td><td style="padding: 6px 0;"><strong>${escapeHtml(name)}</strong></td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #78716C;">Email</td><td style="padding: 6px 0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #78716C;">Company</td><td style="padding: 6px 0;">${escapeHtml(company)}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #78716C;">Stage</td><td style="padding: 6px 0;">${escapeHtml(STAGE_LABELS[stage])}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #78716C;">Bottleneck</td><td style="padding: 6px 0;">${escapeHtml(BOTTLENECK_LABELS[bottleneck])}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #78716C; vertical-align: top;">Focus</td><td style="padding: 6px 0;">${escapeHtml(focusList)}</td></tr>
      </table>
      <h3 style="margin: 24px 0 8px; font-size: 14px; color: #78716C; text-transform: uppercase; letter-spacing: 0.08em;">Winning in 6 months</h3>
      <p style="margin: 0 0 16px; white-space: pre-wrap;">${escapeHtml(outcome || '(not provided)')}</p>
      <h3 style="margin: 24px 0 8px; font-size: 14px; color: #78716C; text-transform: uppercase; letter-spacing: 0.08em;">Notes</h3>
      <p style="margin: 0; white-space: pre-wrap;">${escapeHtml(message || '(none)')}</p>
    </div>
  `;

  const posthog = createPostHogClient();

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: `Iuri Genovesi Site <${from}>`,
      to: [to],
      replyTo: email,
      subject,
      text: textBody,
      html: htmlBody,
    });
    if (error) {
      console.error('Resend error:', error);
      posthog.capture({
        distinctId: email,
        event: 'contact_form_send_failed',
        properties: { error_message: error.message || String(error) },
      });
      await posthog.shutdown();
      return res.status(502).json({ error: 'Failed to send' });
    }
    posthog.identify({
      distinctId: email,
      properties: {
        $set: { name, email, company },
      },
    });
    posthog.capture({
      distinctId: email,
      event: 'contact_form_submitted',
      properties: {
        name,
        company,
        stage,
        bottleneck,
        focus_areas: focusAreas,
        has_outcome: Boolean(outcome),
        has_message: Boolean(message),
      },
    });
    await posthog.shutdown();
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Unexpected send error:', err);
    posthog.captureException(err, email);
    await posthog.shutdown();
    return res.status(500).json({ error: 'Failed to send' });
  }
}
