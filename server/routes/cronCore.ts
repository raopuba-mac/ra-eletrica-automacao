import { Router, Request, Response } from 'express';
import { timingSafeEqual } from 'node:crypto';
export function createCronRouter(deps: { env: NodeJS.ProcessEnv; health: () => Promise<unknown>; runAll: () => Promise<unknown>; runAgenda: () => Promise<unknown> }) {

const router = Router();

function authorized(req: Request): boolean {
  const secret = deps.env.VERCEL_ENV === 'preview'
    ? deps.env.PREVIEW_CRON_SECRET
    : deps.env.CRON_SECRET;
  const provided = req.headers.authorization;
  if (!secret || typeof provided !== 'string' || !provided.startsWith('Bearer ')) return false;
  const a = Buffer.from(provided.slice(7));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Cabeçalho dedicado ao agendador externo, somente nas rotas de Preview.
function previewAuthorized(req: Request): boolean {
  const secret = deps.env.PREVIEW_CRON_SECRET;
  const custom = req.headers['x-ra-cron-secret'];
  const auth = req.headers.authorization;
  const provided = typeof custom === 'string' ? custom
    : typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : undefined;
  const a = typeof provided === 'string' ? Buffer.from(provided) : null;
  const b = secret ? Buffer.from(secret) : null;
  const ok = Boolean(a && b && a.length === b.length && timingSafeEqual(a, b));
  if (!ok) console.warn('[Preview Cron Auth] rejected', {
    secretConfigured: Boolean(secret),
    customHeaderPresent: typeof custom === 'string',
    bearerHeaderPresent: typeof auth === 'string' && auth.startsWith('Bearer '),
  });
  return ok;
}

// Rota diagnóstica sem alteração de dados, autorizada e exclusiva do Preview.
router.get('/cron/health', async (req: Request, res: Response) => {
  if (deps.env.VERCEL_ENV !== 'preview') return res.sendStatus(404);
  if (!previewAuthorized(req)) return res.sendStatus(401);
  try {
    await deps.health();
    return res.json({ success: true, backend: 'firebase-admin', firestore: 'connected', scopeConfigured: Boolean(deps.env.PREVIEW_PUSH_TEST_UID && deps.env.PREVIEW_PUSH_TEST_UID.length <= 128) });
  } catch (error: any) {
    console.error('[Cron Health]', error?.code || error?.message);
    return res.status(503).json({ success: false, error: 'FIRESTORE_UNAVAILABLE' });
  }
});

// Isola o cron de um minuto dos alertas de leads, orçamentos e financeiro.
router.get('/cron/check-agenda', async (req: Request, res: Response) => {
  if (deps.env.VERCEL_ENV !== 'preview') return res.sendStatus(404);
  if (!previewAuthorized(req)) return res.sendStatus(401);
  res.set('Cache-Control', 'no-store');
  try {
    const agendaNotified = await deps.runAgenda();
    console.info('[Agenda Cron] Concluído:', agendaNotified);
    return res.json({ success: true, agendaNotified, timestamp: new Date().toISOString() });
  } catch (error: any) {
    console.error('[Agenda Cron]', error?.code || error?.message);
    return res.status(503).json({ success: false, error: error?.message === 'PREVIEW_PUSH_TEST_UID_MISSING' ? 'PREVIEW_SCOPE_NOT_CONFIGURED' : 'AGENDA_CRON_UNAVAILABLE' });
  }
});

router.all('/cron/check-reminders', async (req: Request, res: Response) => {
  if (deps.env.VERCEL_ENV === 'preview') return res.sendStatus(404);
  if (!authorized(req)) return res.sendStatus(401);
  try {
    const summary = await deps.runAll();
    return res.json({ success: true, timestamp: new Date().toISOString(), summary });
  } catch (error: any) {
    console.error('[Cron Execution]', error?.code || error?.message);
    return res.status(503).json({ success: false, error: 'CRON_UNAVAILABLE' });
  }
});

return router;
}
