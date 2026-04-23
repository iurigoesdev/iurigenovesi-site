export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const apiKey = process.env.POSTHOG_API_KEY || '';
  const host = process.env.POSTHOG_HOST || 'https://eu.i.posthog.com';
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
  return res.status(200).json({ apiKey, host });
}
