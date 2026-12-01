import { Router, Request, Response } from 'express';
import { getServerDb } from '../services/adminFirebase.js';
import { publicLeadRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();
const MAX_BODY_BYTES = 10 * 1024;

function cleanString(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned.length <= maxLength ? cleaned : null;
}

router.post('/public/leads', publicLeadRateLimiter, async (req: Request, res: Response) => {
  try {
    const contentLength = Number(req.headers['content-length'] || 0);
    if (contentLength > MAX_BODY_BYTES || Buffer.byteLength(JSON.stringify(req.body ?? {}), 'utf8') > MAX_BODY_BYTES) {
      return res.status(413).json({ error: 'PAYLOAD_TOO_LARGE', message: 'Os dados enviados ultrapassam o limite permitido.' });
    }

    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const honeypot = cleanString(body.website ?? '', 200);
    if (honeypot === null) return res.status(400).json({ error: 'INVALID_PAYLOAD' });
    if (honeypot.length > 0) return res.status(202).json({ success: true });

    const name = cleanString(body.name, 150);
    const phone = cleanString(body.phone, 30);
    const email = body.email === '' || body.email == null ? '' : cleanString(body.email, 150);
    const address = body.address === '' || body.address == null ? '' : cleanString(body.address, 500);
    const serviceType = cleanString(body.serviceType, 150);

    if (!name || name.length < 2 || !phone || !/^\+?[0-9() .-]{10,25}$/.test(phone) ||
      email === null || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      address === null || !serviceType || serviceType.length < 2) {
      return res.status(400).json({ error: 'INVALID_FIELDS', message: 'Confira nome, telefone, e-mail e tipo de serviço.' });
    }

    const db = getServerDb();
    const configSnap = await db.collection('site_settings').doc('public_config').get();
    const ownerId = configSnap.data()?.ownerId;
    if (typeof ownerId !== 'string' || !ownerId || ownerId.length > 128) {
      return res.status(503).json({ error: 'LEAD_TARGET_UNAVAILABLE' });
    }

    const ownerSnap = await db.collection('users').doc(ownerId).get();
    if (!ownerSnap.exists) return res.status(503).json({ error: 'LEAD_TARGET_UNAVAILABLE' });

    const now = Date.now();
    await db.collection('leads').add({
      userId: ownerId,
      name,
      phone,
      email: email || '',
      address: address || '',
      serviceType,
      status: 'new',
      createdAt: now,
      updatedAt: now,
    });

    return res.status(201).json({ success: true });
  } catch (error) {
    console.error('[Public Lead Create]', error);
    return res.status(503).json({ error: 'LEAD_UNAVAILABLE', message: 'Não foi possível registrar seu contato agora.' });
  }
});

export default router;
