import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBackupV2, compareBackupIds } from '../src/pages/app/Settings/utils/backupValidation.js';

const uid = 'synthetic-owner';
const fixture = () => ({
  version: 2, app: 'RA ERP', userId: uid, exportedAt: '2026-12-01T00:00:00Z',
  data: {
    clients: [{ _id: 'client-1', userId: uid, name: 'Cliente fictício' }],
    leads: [], quotes: [], serviceOrders: [], agenda: [], services: [], portfolio: [],
    site_settings: [{ _id: 'public_config', userId: uid, ownerId: uid }],
    financial_transactions: [{ _id: 'payment-1', userId: uid, status: 'paid', amount: 10 }],
  },
});
const parse = (value: unknown) => validateBackupV2(JSON.stringify(value), uid);

test('backup válido preserva identificadores e conta os registros', () => {
  const result = parse(fixture());
  assert.equal(result.counts.total, 3);
  assert.equal(result.normalizedData.financial_transactions[0].status, 'paid');
  assert.equal(result.normalizedData.clients[0]._id, 'client-1');
});
test('rejeita JSON inválido', () => assert.throws(() => validateBackupV2('{', uid)));
test('rejeita versão incompatível', () => assert.throws(() => parse({ ...fixture(), version: 3 })));
test('rejeita aplicativo incompatível', () => assert.throws(() => parse({ ...fixture(), app: 'Other' })));
test('rejeita backup de outra conta', () => assert.throws(() => parse({ ...fixture(), userId: 'other' })));
test('rejeita registro de outra conta', () => {
  const f = fixture(); f.data.clients[0].userId = 'other'; assert.throws(() => parse(f));
});
test('rejeita IDs duplicados na mesma coleção', () => {
  const f = fixture(); f.data.clients.push({ ...f.data.clients[0] }); assert.throws(() => parse(f));
});
test('rejeita caminho de documento inválido', () => {
  const f = fixture(); f.data.clients[0]._id = 'other/path'; assert.throws(() => parse(f));
});
test('rejeita coleção ausente', () => {
  const f = fixture(); assert.throws(() => parse({ ...f, data: { clients: f.data.clients } }));
});
test('rejeita proprietário de site incompatível', () => {
  const f = fixture(); f.data.site_settings[0].ownerId = 'other'; assert.throws(() => parse(f));
});
test('comparação preserva IDs existentes e identifica ausentes', () => {
  const items = [{ _id: 'one' }, { _id: 'two' }];
  assert.deepEqual(compareBackupIds(items, new Set(['one'])), { existing: 1, missing: 1, unknown: 0 });
  assert.deepEqual(compareBackupIds(items, new Set(['one', 'two'])), { existing: 2, missing: 0, unknown: 0 });
  assert.deepEqual(items, [{ _id: 'one' }, { _id: 'two' }]);
});
