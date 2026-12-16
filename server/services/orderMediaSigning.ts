// Server only: sign media referenced by an already-authorized Firestore record.
const privatePattern = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/authenticated\//;

export async function signOrderMedia(values: unknown, ownerId: unknown, section: 'before' | 'after'): Promise<string[]> {
  if (!Array.isArray(values)) return [];
  const items = values.filter((v): v is string => typeof v === 'string').slice(0, 50);
  const browserOrigin = (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const origin = (process.env.SUPABASE_URL || browserOrigin).replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  // Modern secret keys use apikey only; legacy service-role JWTs also need Bearer.
  const legacyKey = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key);
  const validKey = key.startsWith('sb_secret_') || legacyKey;
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (legacyKey) headers.Authorization = 'Bearer ' + key;
  const output: string[] = [];
  for (let i = 0; i < items.length; i += 5) {
    const group = await Promise.all(items.slice(i, i + 5).map(async (value) => {
      if (!privatePattern.test(value)) return value; // preserve legacy evidence
      if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(origin) || !validKey || (browserOrigin && browserOrigin !== origin)) {
        throw new Error('MEDIA_SIGNING_UNAVAILABLE');
      }
      const base = origin + '/storage/v1';
      const prefix = base + '/object/authenticated/service-orders/';
      if (!value.startsWith(prefix) || /[?#]/.test(value)) throw new Error('INVALID_MEDIA_REFERENCE');
      const parts = value.slice(prefix.length).split('/').map(decodeURIComponent);
      if (typeof ownerId !== 'string' || parts.length !== 5 || parts[0] !== ownerId ||
          parts[1] !== 'service-orders' || parts[3] !== section ||
          parts.some(p => !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(p))) {
        throw new Error('INVALID_MEDIA_REFERENCE');
      }
      const path = 'service-orders/' + parts.map(encodeURIComponent).join('/');
      const response = await fetch(base + '/object/sign/' + path, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ expiresIn: 300 }),
      });
      if (!response.ok) throw new Error('MEDIA_SIGNING_UNAVAILABLE');
      const result = await response.json();
      if (typeof result.signedURL !== 'string' || !result.signedURL.startsWith('/object/sign/' + path + '?')) {
        throw new Error('INVALID_SIGNING_RESPONSE');
      }
      return base + result.signedURL;
    }));
    output.push(...group);
  }
  return output;
}
