import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createHttpApp } from '../server/httpApp.js';
import { createCronRouter } from '../server/routes/cronCore.js';

test('cron preview cannot invoke global scheduler and production cannot invoke preview routes', async () => {
  const env: NodeJS.ProcessEnv = { VERCEL_ENV: 'preview', PREVIEW_CRON_SECRET: 'synthetic-preview', CRON_SECRET: 'synthetic-prod' };
  let agenda = 0, global = 0, health = 0;
  const app = createHttpApp({ appUrl: 'https://example.test', nodeEnv: 'production' });
  app.use('/api', createCronRouter({ env, health: async () => { health++; }, runAll: async () => ++global, runAgenda: async () => ++agenda }));
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const request = async (path: string, token?: string, custom = false) => (await fetch('http://127.0.0.1:' + address.port + '/api/cron/' + path, { headers: token ? (custom ? { 'x-ra-cron-secret': token } : { Authorization: 'Bearer ' + token }) : {} })).status;
    assert.equal(await request('check-reminders', 'synthetic-preview'), 404);
    assert.equal(await request('check-reminders', 'synthetic-prod'), 404);
    assert.equal(await request('check-agenda'), 401);
    assert.equal(await request('check-agenda', 'synthetic-prod'), 401);
    assert.equal(await request('health', 'wrong'), 401);
    assert.deepEqual([agenda, global, health], [0,0,0]);
    assert.equal(await request('check-agenda', 'synthetic-preview', true), 200);
    assert.equal(await request('health', 'synthetic-preview'), 200);
    env.VERCEL_ENV = 'production';
    assert.equal(await request('check-agenda', 'synthetic-preview'), 404);
    assert.equal(await request('health', 'synthetic-preview'), 404);
    assert.equal(await request('check-reminders', 'synthetic-preview'), 401);
    assert.equal(await request('check-reminders', 'synthetic-prod'), 200);
    assert.deepEqual([agenda, global, health], [1,1,1]);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
});
