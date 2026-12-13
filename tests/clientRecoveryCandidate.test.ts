import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverClientCreateOnly, prepareClientRecovery, type ClientRecoveryRecord, type ClientRecoveryStore } from '../server/services/clientRecoveryCandidate.js';

const uid = 'synthetic-owner';
const record = () => ({ _id: 'client-test', userId: uid, name: 'Fictício', createdAt: 1000, updatedAt: 2000 });
function fixture() {
  const docs = new Map<string, ClientRecoveryRecord>();
  let calls = 0;
  const store: ClientRecoveryStore = {
    async createIfAbsent(id, data) {
      calls++;
      const old = docs.get(id);
      if (old) return old.userId === data.userId ? 'existing' : 'conflict';
      docs.set(id, { ...data });
      return 'created';
    },
  };
  return { docs, store, calls: () => calls };
}
test('recupera cliente ausente com ID original', async () => {
  const f = fixture();
  assert.equal(await recoverClientCreateOnly(f.store, uid, record()), 'created');
  assert.deepEqual(f.docs.get('client-test'), prepareClientRecovery(uid, record()).data);
});
test('não sobrescreve cliente existente, mesmo com backup desatualizado', async () => {
  const f = fixture();
  const current = { ...prepareClientRecovery(uid, record()).data, name: 'Atualizado' };
  f.docs.set('client-test', current);
  assert.equal(await recoverClientCreateOnly(f.store, uid, record()), 'existing');
  assert.deepEqual(f.docs.get('client-test'), current);
});
test('ID ocupado por outra conta permanece intocado', async () => {
  const f = fixture();
  const other = { ...prepareClientRecovery(uid, record()).data, userId: 'other' };
  f.docs.set('client-test', other);
  assert.equal(await recoverClientCreateOnly(f.store, uid, record()), 'conflict');
  assert.deepEqual(f.docs.get('client-test'), other);
});
test('repetição e concorrência simulada não duplicam registros', async () => {
  const f = fixture();
  const results = await Promise.all(Array.from({ length: 10 }, () => recoverClientCreateOnly(f.store, uid, record())));
  assert.equal(results.filter(r => r === 'created').length, 1);
  assert.equal(f.docs.size, 1);
});
test('registros inválidos são rejeitados antes de acessar o armazenamento', async () => {
  const f = fixture();
  for (const r of [
    { ...record(), userId: 'other' },
    { ...record(), _id: 'other/path' },
    { ...record(), name: ' ' },
    { ...record(), updatedAt: 1 },
    { ...record(), phone: 'x'.repeat(51) },
    { ...record(), status: 'paid' },
  ]) await assert.rejects(recoverClientCreateOnly(f.store, uid, r));
  assert.equal(f.calls(), 0);
});
test('falha de armazenamento não é reportada como sucesso', async () => {
  await assert.rejects(recoverClientCreateOnly({ async createIfAbsent() { throw new Error('synthetic failure'); } }, uid, record()), /synthetic failure/);
});
