# iurigenovesi.com

Personal consulting site. Static `index.html` + a single Vercel serverless function (`api/contact.js`) that emails audit-request submissions via Resend.

## Stack

- Static HTML/CSS/JS — no build step
- Vercel hosting + serverless functions (Node 20, ESM)
- Resend for transactional email

## Local development

Requires Node 20+ and the [Vercel CLI](https://vercel.com/docs/cli).

```bash
npm install
cp .env.example .env.local
# fill in RESEND_API_KEY in .env.local
vercel dev
```

The site runs at `http://localhost:3000`. The contact form posts to `/api/contact`.

## Environment variables

| Variable             | Required | Default                   | Notes                                                         |
| -------------------- | -------- | ------------------------- | ------------------------------------------------------------- |
| `RESEND_API_KEY`     | Yes      | —                         | From [resend.com/api-keys](https://resend.com/api-keys).      |
| `CONTACT_TO_EMAIL`   | No       | `iurigenovesi@gmail.com`  | Where audit submissions are delivered.                        |
| `CONTACT_FROM_EMAIL` | No       | `onboarding@resend.dev`   | Use a verified domain sender once one is configured.          |

## First-time deploy

### 1. Resend

1. Sign up at [resend.com](https://resend.com) using `iurigenovesi@gmail.com` (the recipient address must match the verified account email while sending from `onboarding@resend.dev`).
2. Create an API key and copy it.

### 2. Vercel

1. Import this repo (or `vercel deploy` from the project root).
2. In **Project Settings → Environment Variables**, add `RESEND_API_KEY` for Production and Preview.
3. Optional: set `CONTACT_TO_EMAIL` and `CONTACT_FROM_EMAIL`.
4. Trigger a deploy.

### 3. Custom domain

1. Add the domain in **Project Settings → Domains**.
2. Update DNS at the registrar per Vercel's instructions.

### 4. Upgrade the From address (later)

Once you own a domain you control:

1. In Resend, **Add Domain** and verify the DNS records.
2. Set `CONTACT_FROM_EMAIL` to something like `hello@iurigenovesi.com`.
3. Redeploy. Submissions can now be sent to any recipient, not just the verified account email.

## Project layout

```
.
├── api/
│   └── contact.js     # POST handler — validates + sends via Resend
├── index.html         # Single-page site + 5-step audit wizard
├── iuri.jpeg          # Profile photo (cached immutable for 1y)
├── vercel.json        # Routing, security headers
├── package.json
└── .env.example
```

## Audit wizard payload

`POST /api/contact` accepts JSON with the following fields:

| Field         | Type       | Notes                                                          |
| ------------- | ---------- | -------------------------------------------------------------- |
| `name`        | string     | Required, ≤120 chars.                                          |
| `email`       | string     | Required, valid email, ≤254 chars.                             |
| `company`     | string     | Required, ≤300 chars.                                          |
| `stage`       | enum       | `prelaunch` \| `0_10k` \| `10k_100k` \| `100k_1m` \| `1m_plus` |
| `bottleneck`  | enum       | `activation` \| `retention` \| `expansion` \| `acquisition` \| `ai` |
| `focusAreas`  | string[]   | 0–3 of: `onboarding`, `pricing`, `retention`, `ai`, `gamification`, `acquisition` |
| `outcome`     | string     | Optional, ≤600 chars.                                          |
| `message`     | string     | Optional, ≤2000 chars.                                         |
| `website`     | string     | Honeypot — must be empty. Filled = silently dropped.           |

Returns `200 { ok: true }` on success, `400` with `{ fields: { … } }` on validation errors, `5xx` on send failures.
