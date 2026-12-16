import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createHttpApp } from '../server/httpApp.js';

test('HTTP middleware rejects foreign origins and oversized or malformed JSON', async () => {
  const app = createHttpApp({ appUrl: 'https://preview.example.test', nodeEnv: 'production' });
  let calls = 0;
  app.post('/api/public/leads', (_req, res) => { calls++; res.sendStatus(200); });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = 'http://127.0.0.1:' + address.port + '/api/public/leads';
    const preflight = await fetch(url, { method: 'OPTIONS', headers: { Origin: 'https://preview.example.test' } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://preview.example.test');
    for (const origin of ['https://evil.example.test', 'http://localhost:5173', 'null']) {
      const denied = await fetch(url, { method: 'POST', headers: { Origin: origin } });
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get('access-control-allow-origin'), null);
    }
    for (const [body, status] of [['{', 400], [JSON.stringify({ value: 'x'.repeat(13000) }), 413]] as const) {
      const rejected = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      assert.equal(rejected.status, status);
    }
    assert.equal(calls, 0);
    const accepted = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://preview.example.test' }, body: '{}' });
    assert.equal(accepted.status, 200);
    assert.equal(calls, 1);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
});
