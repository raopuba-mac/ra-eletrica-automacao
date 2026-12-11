import { Router } from 'express';
import { getServerDb } from '../services/adminFirebase.js';
import { signOrderMedia } from '../services/orderMediaSigning.js';
import { publicOsReadRateLimiter, publicOsSignRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Visualização pública exige token; jamais retorna documentos sensíveis completos.
router.get('/public/os/:orderId', publicOsReadRateLimiter, async (req, res) => {
  const { orderId } = req.params;
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(orderId) || !/^[A-Za-z0-9_-]{16,128}$/.test(token)) return res.status(400).json({ error: 'ID ou token inválido.' });
  try {
    const db = getServerDb();
    const snap = await db.collection('serviceOrders').doc(orderId).get();
    if (!snap.exists) return res.status(404).json({ error: 'OS não encontrada.' });
    const x = snap.data()!;
    if (x.status === 'cancelled' || !x.shareToken || token !== x.shareToken) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    let clientName = 'Cliente';
    if (x.clientId) {
      const client = await db.collection('clients').doc(x.clientId).get();
      if (client.exists && client.data()?.userId === x.userId) clientName = client.data()?.name || clientName;
    }
    let companyName = 'RA | Elétrica & Automação';
    let companyPhone = '';
    const cfg = await db.collection('site_settings').doc('public_config').get();
    if (cfg.exists && (cfg.data()?.ownerId === x.userId || cfg.data()?.userId === x.userId)) {
      companyName = cfg.data()?.companyName || companyName;
      companyPhone = cfg.data()?.whatsappInfo || cfg.data()?.phone || '';
    } else if (x.userId) {
      const user = await db.collection('users').doc(x.userId).get();
      if (user.exists) {
        companyName = user.data()?.companyName || companyName;
        companyPhone = user.data()?.whatsappInfo || user.data()?.phone || '';
      }
    }
    const [photos, photosAfter] = await Promise.all([
      signOrderMedia(x.photos, x.userId, 'before'),
      signOrderMedia(x.photosAfter, x.userId, 'after'),
    ]);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      id: snap.id, status: x.status, description: x.description || '',
      scheduledDate: x.scheduledDate || '', scheduledTime: x.scheduledTime || '',
      finalPrice: x.finalPrice || '', photos, photosAfter,
      clientSignatureName: x.clientSignatureName || null,
      signedAt: x.signedAt || null, clientName, companyName, companyPhone,
    });
  } catch (error) {
    console.error('[Public OS Read]', error);
    return res.status(503).json({ error: 'OS indisponível.' });
  }
});

router.post('/public/os/:orderId/sign', publicOsSignRateLimiter, async (req, res) => {
  const { orderId } = req.params;
  const { token, clientSignatureName, clientSignatureDoc } = req.body || {};
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(orderId) || typeof token !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(token) ||
    typeof clientSignatureName !== 'string' || clientSignatureName.trim().length < 2 || clientSignatureName.trim().length > 150 ||
    (clientSignatureDoc !== undefined && clientSignatureDoc !== null && (typeof clientSignatureDoc !== 'string' || clientSignatureDoc.trim().length > 50))) {
    return res.status(400).json({ error: 'ID, token e nome são obrigatórios.' });
  }
  const name = clientSignatureName.trim();
  const docNumber = typeof clientSignatureDoc === 'string' ? clientSignatureDoc.trim() : '';
  try {
    const db = getServerDb();
    const ref = db.collection('serviceOrders').doc(orderId);
    const signedAt = Date.now();
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error('OS_NOT_FOUND');
      const x = snap.data()!;
      if (x.status === 'cancelled') throw new Error('OS_CANCELLED');
      if (!x.shareToken || x.shareToken !== token) throw new Error('INVALID_TOKEN');
      if (x.signedAt && Number(x.signedAt) > 0) throw new Error('ALREADY_SIGNED');
      tx.update(ref, {
        clientSignatureName: name, clientSignatureDoc: docNumber,
        signedAt, updatedAt: signedAt,
      });
    });
    return res.json({ success: true, signedAt, clientSignatureName: name });
  } catch (err: any) {
    const code = err?.message;
    if (code === 'INVALID_TOKEN') return res.status(403).json({ error: code });
    if (code === 'ALREADY_SIGNED') return res.status(409).json({ error: code });
    if (code === 'OS_NOT_FOUND' || code === 'OS_CANCELLED') return res.status(404).json({ error: code });
    console.error('[Public OS Sign]', err);
    return res.status(503).json({ error: 'ASSINATURA_INDISPONIVEL' });
  }
});

export default router;
