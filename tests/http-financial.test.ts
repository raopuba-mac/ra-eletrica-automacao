import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import type { Firestore } from 'firebase-admin/firestore';
import { createHttpApp } from '../server/httpApp.js';
import { createFirebaseAuthenticator } from '../server/middleware/authCore.js';
import { createFinancialRouter } from '../server/routes/financialCore.js';

test('financial HTTP route rejects foreign orders and invalid input before writes', async () => {
  const app = createHttpApp({ appUrl: 'https://preview.example.test', nodeEnv: 'production' });
  let dbCalls = 0, writes = 0;
  const ref = { id: 'synthetic' };
  const collection = { doc: () => ref };
  const db = {
    collection: () => collection,
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({
      get: async () => ({ data: () => ({ userId: 'other-owner' }) }),
      create: () => { writes++; },
      set: () => { writes++; },
    }),
  } as unknown as Firestore;
  app.use('/api', createFinancialRouter(createFirebaseAuthenticator(async () => ({ uid: 'owner' })), () => { dbCalls++; return db; }));
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = 'http://127.0.0.1:' + address.port + '/api/financial/os-receivable';
    const body = { orderId: 'synthetic-order', description: 'Synthetic', category: 'Test', amount: 100, dueDate: Date.UTC(2026, 11, 14) };
    const send = (payload: unknown, auth = true) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer synthetic' } : {}) }, body: JSON.stringify(payload) });
    assert.equal((await send(body, false)).status, 401);
    assert.equal((await send({ ...body, amount: -1 })).status, 400);
    assert.equal(dbCalls, 0);
    assert.equal((await send(body)).status, 404);
    assert.equal(dbCalls, 1);
    assert.equal(writes, 0);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
});
