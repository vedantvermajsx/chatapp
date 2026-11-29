const TAURI_ORIGINS = [
  'http://tauri.localhost',
  'https://tauri.localhost',
  'tauri://localhost',
];

export const getClientOrigins = () => {
  const list = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return [...new Set([...list, ...TAURI_ORIGINS])];
};


export const getClientIp = (req) => {
  const secret = process.env.LB_SECRET;

  if (secret && req.headers?.['x-lb-secret'] === secret && req.headers?.['x-client-ip']) {
    return String(req.headers['x-client-ip']).trim();
  }

  if (process.env.TRUST_PROXY_IP_HEADERS === '1' || process.env.TRUST_PROXY_IP_HEADERS === 'true') {
    const forwarded = req.headers?.['cf-connecting-ip'] || req.headers?.['true-client-ip'];
    if (forwarded) return String(forwarded).trim();

    const xff = req.headers?.['x-forwarded-for'];
    if (typeof xff === 'string') {
      const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length) return parts[0];
    }
  }

  return req.ip || req.socket?.remoteAddress || '0.0.0.0';
};
