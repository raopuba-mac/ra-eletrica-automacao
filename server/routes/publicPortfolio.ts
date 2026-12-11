import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getServerDb } from '../services/adminFirebase.js';

const router = Router();
const limiter = rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: 'draft-8', legacyHeaders: false });
const safePart = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;

// Only references in explicitly published projects of the canonical owner.
// The caller cannot supply a bucket, owner UID or storage object path.
router.get('/public/portfolio/:itemId/media/:slot/:filename', limiter, async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const { itemId, slot, filename } = req.params;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(itemId) ||
      !/^(cover|[0-9]|[1-4][0-9])$/.test(slot) ||
      !safePart.test(filename)) return res.sendStatus(404);
  try {
    const db = getServerDb();
    const [config, project] = await Promise.all([
      db.collection('site_settings').doc('public_config').get(),
      db.collection('portfolio').doc(itemId).get(),
    ]);
    const owner = config.data()?.ownerId;
    const data = project.data();
    if (typeof owner !== 'string' || !owner || !data || data.userId !== owner || data.isPublic !== true) {
      return res.sendStatus(404);
    }
    const value = slot === 'cover' ? data.photoUrl : Array.isArray(data.mediaUrls) ? data.mediaUrls[Number(slot)] : null;
    const origin = (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
    const key = process.env.SUPABASE_SECRET_KEY || '';
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(origin) || !key.startsWith('sb_secret_')) return res.sendStatus(503);
    const base = origin + '/storage/v1';
    const prefix = base + '/object/authenticated/portfolio/';
    if (typeof value !== 'string' || !value.startsWith(prefix) || /[?#]/.test(value)) return res.sendStatus(404);
    const parts = value.slice(prefix.length).split('/').map(decodeURIComponent);
    if (parts.length !== 4 || parts[0] !== owner || parts[1] !== 'portfolio' ||
        (parts[2] !== itemId && !/^draft-[A-Za-z0-9_-]+$/.test(parts[2])) ||
        parts[3] !== filename || parts.some(p => !safePart.test(p))) return res.sendStatus(404);
    const path = 'portfolio/' + parts.map(encodeURIComponent).join('/');
    const response = await fetch(base + '/object/sign/' + path, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 300 }),
    });
    if (!response.ok) return res.sendStatus(503);
    const result = await response.json();
    if (typeof result.signedURL !== 'string' || !result.signedURL.startsWith('/object/sign/' + path + '?')) return res.sendStatus(503);
    return res.redirect(302, base + result.signedURL);
  } catch {
    return res.sendStatus(503);
  }
});

 // Category covers are independent from project media and from OS attachments.
 // Preview overrides never replace production's existing images map.
router.get('/public/portfolio/categories/:categoryId/:filename', limiter, async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const { categoryId, filename } = req.params;
  if (!/^[1-8]$/.test(categoryId) || !/^[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(filename)) return res.sendStatus(404);
  try {
    const db = getServerDb();
    const [config, categories] = await Promise.all([
      db.collection('site_settings').doc('public_config').get(),
      db.collection('site_settings').doc('categories').get(),
    ]);
    const owner = config.data()?.ownerId;
    const data = categories.data();
    if (typeof owner !== 'string' || !owner || !data || data.userId !== owner) return res.sendStatus(404);
    const value = process.env.VERCEL_ENV === 'preview'
      ? (data.previewImages?.[categoryId] ?? data.images?.[categoryId])
      : data.images?.[categoryId];
    const origin = (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
    const key = process.env.SUPABASE_SECRET_KEY || '';
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(origin) || !key.startsWith('sb_secret_')) return res.sendStatus(503);
    const base = origin + '/storage/v1';
    const prefix = base + '/object/authenticated/portfolio/';
    if (typeof value !== 'string' || !value.startsWith(prefix) || /[?#]/.test(value)) return res.sendStatus(404);
    const parts = value.slice(prefix.length).split('/').map(decodeURIComponent);
    if (parts.length !== 4 || parts[0] !== owner || parts[1] !== 'categories' ||
        parts[2] !== categoryId || parts[3] !== filename || parts.some(p => !safePart.test(p))) return res.sendStatus(404);
    const path = 'portfolio/' + parts.map(encodeURIComponent).join('/');
    const response = await fetch(base + '/object/sign/' + path, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 300 }),
    });
    if (!response.ok) return res.sendStatus(503);
    const result = await response.json();
    if (typeof result.signedURL !== 'string' || !result.signedURL.startsWith('/object/sign/' + path + '?')) return res.sendStatus(503);
    return res.redirect(302, base + result.signedURL);
  } catch {
    return res.sendStatus(503);
  }
});

export default router;
