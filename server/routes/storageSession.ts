import { Router, Response } from 'express';
import { authenticateFirebaseUser, AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { getServerAuth, getServerDb } from '../services/adminFirebase.js';

const router = Router();

// Grant only the ordinary Supabase role to the verified, canonical RA owner.
// No service-role key is sent to the browser and no UID is accepted from the body.
router.post('/storage/session', authenticateFirebaseUser, async (req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    return res.status(503).json({ error: 'STORAGE_NOT_CONFIGURED' });
  }
  try {
    const uid = req.user?.uid;
    if (!uid) return res.status(401).json({ error: 'UNAUTHORIZED' });
    const owner = await getServerDb().collection('site_settings').doc('public_config').get();
    if (owner.data()?.ownerId !== uid) {
      return res.status(403).json({ error: 'STORAGE_OWNER_REQUIRED' });
    }
    const auth = getServerAuth();
    const account = await auth.getUser(uid);
    if (account.disabled || !account.emailVerified) {
      return res.status(403).json({ error: 'STORAGE_VERIFIED_ACCOUNT_REQUIRED' });
    }
    const claims = account.customClaims || {};
    if (claims.role !== undefined && claims.role !== 'authenticated') {
      return res.status(409).json({ error: 'STORAGE_ROLE_CONFLICT' });
    }
    if (claims.role !== 'authenticated') {
      await auth.setCustomUserClaims(uid, { ...claims, role: 'authenticated' });
    }
    return res.json({ success: true });
  } catch {
    return res.status(503).json({ error: 'STORAGE_SESSION_UNAVAILABLE' });
  }
});

export default router;
