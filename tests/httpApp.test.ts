import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { createApp } from '../server/app.js';

test('the Express app serves a synthetic route on loopback with no production services', async () => {
  const router = express.Router();
  router.post('/test-ping', (req, res) => res.json({ echo: req.body }));
  const origin = 'https://fixture.example.test';
  const app = createApp({
    appUrl: origin,
    nodeEnv: 'production',
    routers: [router],
    errorHandler: (_error, _request, response, _next) => {
      response.sendStatus(500);
    },
  });

  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const url = `http://127.0.0.1:${address.port}/api/test-ping`;
    const preflight = await fetch(url, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), origin);

    const response = await fetch(url, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'fixture' }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { echo: { value: 'fixture' } });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
