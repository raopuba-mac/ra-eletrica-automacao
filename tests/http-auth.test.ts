import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createHttpApp } from '../server/httpApp.js';
import { createFirebaseAuthenticator, type AuthenticatedRequest } from '../server/middleware/authCore.js';

test('authentication rejects missing, malformed, expired tokens and unavailable verifier', async () => {
  const app = createHttpApp({ appUrl: 'https://preview.example.test', nodeEnv: 'production' });
  let verified = 0;
  let reached = 0;
  const auth = createFirebaseAuthenticator(async token => {
    verified++;
    if (token === 'valid') return { uid: 'synthetic-owner' };
    if (token === 'unavailable') throw new Error('FIREBASE_PROJECT');
    throw new Error('expired');
  });
  app.get('/protected', auth, (req: AuthenticatedRequest, res) => {
    reached++;
    res.json({ uid: req.user?.uid });
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = 'http://127.0.0.1:' + address.port + '/protected';
    for (const authorization of ['', 'Basic abc', 'Bearer', 'Bearer expired', 'Bearer unavailable']) {
      const result = await fetch(url, { headers: authorization ? { Authorization: authorization } : {} });
      assert.equal(result.status, authorization === 'Bearer unavailable' ? 503 : 401);
    }
    assert.equal(verified, 2);
    assert.equal(reached, 0);
    const result = await fetch(url, { headers: { Authorization: 'Bearer valid' } });
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { uid: 'synthetic-owner' });
    assert.equal(reached, 1);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
});
