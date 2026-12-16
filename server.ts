import express from 'express';
import { createHttpApp } from './server/httpApp.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './server/config/index.js';
import chatRouter from './server/routes/chat.js';
import voiceRouter from './server/routes/voice.js';
import notificationsRouter from './server/routes/notifications.js';
import cronRouter from './server/routes/cron.js';
import publicOsRouter from './server/routes/publicOs.js';
import publicPortfolioRouter from './server/routes/publicPortfolio.js';
import publicLeadsRouter from './server/routes/publicLeads.js';
import publicTestimonialsRouter from './server/routes/publicTestimonials.js';
import storageSessionRouter from './server/routes/storageSession.js';
import financialRouter from './server/routes/financial.js';
import { startScheduler } from './server/services/scheduler.service.js';
import { errorHandler } from './server/middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = createHttpApp({ appUrl: config.appUrl, nodeEnv: config.nodeEnv, corsAllowedOrigins: process.env.CORS_ALLOWED_ORIGINS, vercelUrl: process.env.VERCEL_URL, vercelBranchUrl: process.env.VERCEL_BRANCH_URL });

// Mount modular API routers
app.use('/api', chatRouter);
app.use('/api', voiceRouter);
app.use('/api', notificationsRouter);
app.use('/api', cronRouter);
app.use('/api', publicLeadsRouter);
app.use('/api', publicTestimonialsRouter);
app.use('/api', publicOsRouter);
app.use('/api', publicPortfolioRouter);
app.use('/api', storageSessionRouter);
app.use('/api', financialRouter);

// Global Error Handler for API routes
app.use(errorHandler);

// Vite middleware and server startup
async function setupViteAndListen() {
  try {
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else if (!config.isVercel) {
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    // Only listen and start scheduler if NOT running in serverless environment (Vercel)
    if (!config.isVercel) {
      app.listen(config.port, '0.0.0.0', () => {
        console.log(`Server running on http://localhost:${config.port}`);
      });

      // Start background scheduler
      startScheduler(30000);
    } else {
      console.log(
        '[Push Server] Executando em ambiente Serverless (Vercel). Escuta de porta desativada.'
      );
    }
  } catch (err) {
    console.error(
      '[Server Start Error] Erro ao inicializar o servidor Express/Vite:',
      err
    );
  }
}

setupViteAndListen().catch((err) => {
  console.error('[Server Start Fatal Error]', err);
});

export default app;
