export default function getClientIp(req) {
  const secret = process.env.LB_SECRET;

  if (secret && req.headers['x-lb-secret'] === secret && req.headers['x-client-ip']) {
    return String(req.headers['x-client-ip']).trim();
  }

  // X-Forwarded-For is client-controlled unless an edge proxy overwrites it.
  if (process.env.TRUST_PROXY_IP_HEADERS === '1' || process.env.TRUST_PROXY_IP_HEADERS === 'true') {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string') {
      const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length) return parts[0];
    }
  }

  return req.socket?.remoteAddress || '0.0.0.0';
}
