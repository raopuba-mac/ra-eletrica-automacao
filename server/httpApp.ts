import express from 'express';

// No scheduler, Firebase, environment reads or listening in this factory.
export function createHttpApp(options: { appUrl: string; nodeEnv: string; corsAllowedOrigins?: string; vercelUrl?: string; vercelBranchUrl?: string }) {
const app = express();

// Trust first proxy (Vercel / Cloud Run) for accurate IP rate limiting
app.set('trust proxy', 1);

// Public lead endpoint: strict JSON size cap before the general API parser.
app.use('/api/public/leads', express.json({ limit: '12kb' }));
app.use('/api/public/testimonials', express.json({ limit: '8kb' }));
app.use(express.json({ limit: '1mb' }));

// Restrict browser access to known origins. Additional preview origins must be
// explicitly listed in the Vercel environment variable CORS_ALLOWED_ORIGINS.
function normalizeOrigin(value: string): string {
  try {
    return new URL(value).origin;
  } catch {
    return '';
  }
}
const configuredOrigins = (options.corsAllowedOrigins || '')
  .split(',')
  .map((value) => normalizeOrigin(value.trim()))
  .filter(Boolean);
const trustedOrigins = new Set([
  'https://ra-eletrica.com.br',
  'https://www.ra-eletrica.com.br',
  normalizeOrigin(options.appUrl),
  normalizeOrigin(options.vercelUrl ? `https://${options.vercelUrl}` : ''),
  normalizeOrigin(options.vercelBranchUrl ? `https://${options.vercelBranchUrl}` : ''),
  ...configuredOrigins,
  ...(options.nodeEnv !== 'production'
    ? ['http://localhost:3000', 'http://localhost:5173']
    : []),
].filter(Boolean));

app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.vary('Origin');

  if (origin && !trustedOrigins.has(normalizeOrigin(origin))) {
    return res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'X-Requested-With, Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});


return app;
}
