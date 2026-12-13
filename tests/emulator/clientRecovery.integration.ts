import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { recoverClientCreateOnly, type ClientRecoveryStore } from '../../server/services/clientRecoveryCandidate.js';

// Fail closed before initialization. Never use production config or credentials.
const projectId = 'demo-ra-recovery';
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8188') {
  throw new Error('Local Firestore emulator required on port 8188');
}
const app = initializeApp({ projectId }, 'isolated-recovery-test');
const db = getFirestore(app);
const uid = 'synthetic-owner';
const fixture = (id: string) => ({ _id: id, userId: uid, name: 'Synthetic', createdAt: 1000, updatedAt: 2000 });
const store: ClientRecoveryStore = {
  async createIfAbsent(id, data) {
    const ref = db.collection('clients').doc(id);
    return db.runTransaction(async tx => {
      const current = await tx.get(ref);
      if (current.exists) return current.get('userId') === data.userId ? 'existing' : 'conflict';
      tx.create(ref, data);
      return 'created';
    });
  },
};
test('Firestore create-only transaction in isolated demo project', async t => {
  try {
    await t.test('creates missing client and preserves original ID', async () => {
      assert.equal(await recoverClientCreateOnly(store, uid, fixture('missing')), 'created');
      const d = await db.collection('clients').doc('missing').get();
      assert.equal(d.get('userId'), uid);
      assert.equal(d.get('name'), 'Synthetic');
      assert.equal(d.get('_id'), undefined);
    });
    await t.test('existing newer record is never overwritten', async () => {
      const ref = db.collection('clients').doc('existing');
      const data = { userId: uid, name: 'Newer', createdAt: 1000, updatedAt: 3000 };
      await ref.create(data);
      assert.equal(await recoverClientCreateOnly(store, uid, fixture('existing')), 'existing');
      assert.deepEqual((await ref.get()).data(), data);
    });
    await t.test('cross-owner ID conflict is not overwritten', async () => {
      const ref = db.collection('clients').doc('occupied');
      const data = { userId: 'synthetic-other', name: 'Other' };
      await ref.create(data);
      assert.equal(await recoverClientCreateOnly(store, uid, fixture('occupied')), 'conflict');
      assert.deepEqual((await ref.get()).data(), data);
    });
    await t.test('concurrent requests create exactly one document', async () => {
      const results = await Promise.all(Array.from({ length: 5 }, () => recoverClientCreateOnly(store, uid, fixture('concurrent'))));
      assert.equal(results.filter(x => x === 'created').length, 1);
      assert.equal(results.filter(x => x === 'existing').length, 4);
      assert.equal((await db.collection('clients').doc('concurrent').get()).get('userId'), uid);
    });
    await t.test('foreign-owner backup is rejected without creating a document', async () => {
      await assert.rejects(recoverClientCreateOnly(store, uid, { ...fixture('invalid'), userId: 'other' }));
      assert.equal((await db.collection('clients').doc('invalid').get()).exists, false);
    });
  } finally {
    await db.terminate();
    await deleteApp(app);
  }
});
