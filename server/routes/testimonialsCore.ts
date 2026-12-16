import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthenticatedRequest } from '../middleware/authCore.js';
import type { Testimonial } from '../../src/lib/testimonials.js';

function clean(value: unknown, min: number, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

const validId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);

function readTestimonial(id: string, value: Record<string, unknown>, ownerId: string): Testimonial | null {
  if (!validId(id) || value.userId !== ownerId ||
      (value.status !== 'pending' && value.status !== 'approved')) return null;
  const name = clean(value.name, 2, 100);
  const location = clean(value.location, 2, 150);
  const comment = clean(value.comment, 10, 1000);
  const rating = value.rating;
  if (!name || !location || !comment || typeof rating !== 'number' ||
      !Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  return {
    id, name, location, comment, rating, status: value.status,
    createdAt: typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) ? value.createdAt : 0,
    updatedAt: typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
  };
}

async function getSiteOwner(db: Firestore): Promise<string | null> {
  const config = await db.collection('site_settings').doc('public_config').get();
  const ownerId = config.data()?.ownerId;
  return typeof ownerId === 'string' && ownerId.length > 0 && ownerId.length <= 128 && !ownerId.includes('/') ? ownerId : null;
}

export function createTestimonialsRouter(authenticate: RequestHandler, getDb: () => Firestore) {
  const router = Router();
  const submissionLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'RATE_LIMIT_EXCEEDED' } });
  const publicReadLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false });

  // Public reads never return pending testimonials, foreign-owner documents or raw Firestore data.
  router.get('/public/testimonials', publicReadLimiter, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const db = getDb();
      const ownerId = await getSiteOwner(db);
      if (!ownerId) return res.status(503).json({ error: 'TARGET_UNAVAILABLE' });
      const snapshot = await db.collection('testimonials').where('userId', '==', ownerId).where('status', '==', 'approved').get();
      const entries = snapshot.docs
        .map(doc => readTestimonial(doc.id, doc.data(), ownerId))
        .filter((entry): entry is Testimonial => entry !== null && entry.status === 'approved')
        .sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt || a.id.localeCompare(b.id));
      // Recently approved reviews appear first; no internal timestamps, owner IDs or status are exposed.
      return res.json({ testimonials: entries.slice(0, 12).map(({ id, name, location, rating, comment }) => ({ id, name, location, rating, comment })) });
    } catch {
      return res.status(503).json({ error: 'TESTIMONIAL_UNAVAILABLE' });
    }
  });

  // Preserve the existing submission flow and validation; only the server can set the initial status.
  router.post('/public/testimonials', submissionLimiter, async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) return res.status(400).json({ error: 'INVALID_PAYLOAD' });
    if (Buffer.byteLength(JSON.stringify(body), 'utf8') > 8192) return res.status(413).json({ error: 'PAYLOAD_TOO_LARGE' });
    if (Object.keys(body).some(k => !['name', 'location', 'comment', 'rating', 'website'].includes(k))) return res.status(400).json({ error: 'INVALID_PAYLOAD' });
    if (body.website !== undefined && body.website !== '') return res.status(400).json({ error: 'INVALID_PAYLOAD' });
    const name = clean(body.name, 2, 100), location = clean(body.location, 2, 150), comment = clean(body.comment, 10, 1000), rating = body.rating;
    if (!name || !location || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'INVALID_FIELDS' });
    try {
      const db = getDb();
      const ownerId = await getSiteOwner(db);
      if (!ownerId) return res.status(503).json({ error: 'TARGET_UNAVAILABLE' });
      const owner = await db.collection('users').doc(ownerId).get();
      if (!owner.exists) return res.status(503).json({ error: 'TARGET_UNAVAILABLE' });
      const now = Date.now();
      await db.collection('testimonials').add({ userId: ownerId, name, location, comment, rating, status: 'pending', createdAt: now, updatedAt: now });
      return res.status(201).json({ success: true });
    } catch {
      return res.status(503).json({ error: 'TESTIMONIAL_UNAVAILABLE' });
    }
  });

  // Private list: verify Firebase ID token AND the canonical RA owner, never a caller-supplied UID.
  router.get('/testimonials', authenticate, async (req: AuthenticatedRequest, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'UNAUTHORIZED' });
      const db = getDb();
      if (await getSiteOwner(db) !== uid) return res.status(403).json({ error: 'OWNER_REQUIRED' });
      const snapshot = await db.collection('testimonials').where('userId', '==', uid).get();
      const entries = snapshot.docs.map(doc => readTestimonial(doc.id, doc.data(), uid))
        .filter((entry): entry is Testimonial => entry !== null)
        .sort((a, b) => Number(a.status === 'approved') - Number(b.status === 'approved') || b.createdAt - a.createdAt || a.id.localeCompare(b.id));
      return res.json({ testimonials: entries });
    } catch {
      return res.status(503).json({ error: 'TESTIMONIAL_UNAVAILABLE' });
    }
  });

  function moderate(action: 'approve' | 'delete'): RequestHandler {
    return async (req: AuthenticatedRequest, res) => {
      res.setHeader('Cache-Control', 'private, no-store');
      const uid = req.user?.uid;
      const id = req.params.id;
      if (!uid) return res.status(401).json({ error: 'UNAUTHORIZED' });
      if (!validId(id)) return res.status(400).json({ error: 'INVALID_ID' });
      try {
        const db = getDb();
        const configRef = db.collection('site_settings').doc('public_config');
        const ref = db.collection('testimonials').doc(id);
        const result = await db.runTransaction(async tx => {
          const config = await tx.get(configRef);
          if (config.data()?.ownerId !== uid) return 'forbidden';
          const entry = (await tx.get(ref)).data();
          if (!entry || entry.userId !== uid) return 'not-found';
          if (action === 'delete') {
            tx.delete(ref);
          } else {
            if (!readTestimonial(id, entry, uid)) return 'invalid';
            if (entry.status === 'pending') tx.update(ref, { status: 'approved', updatedAt: Date.now() });
          }
          return 'success';
        });
        if (result === 'forbidden') return res.status(403).json({ error: 'OWNER_REQUIRED' });
        if (result === 'not-found') return res.status(404).json({ error: 'NOT_FOUND' });
        if (result === 'invalid') return res.status(409).json({ error: 'INVALID_TESTIMONIAL' });
        return res.json({ success: true });
      } catch {
        return res.status(503).json({ error: 'TESTIMONIAL_UNAVAILABLE' });
      }
    };
  }

  router.patch('/testimonials/:id/approve', authenticate, moderate('approve'));
  router.delete('/testimonials/:id', authenticate, moderate('delete'));
  return router;
}
