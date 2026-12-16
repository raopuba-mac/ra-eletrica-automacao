import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import type { Firestore } from 'firebase-admin/firestore';
import { createHttpApp } from '../server/httpApp.js';
import { createFirebaseAuthenticator } from '../server/middleware/authCore.js';
import { createTestimonialsRouter } from '../server/routes/testimonialsCore.js';

test('testimonials: submissions remain private until owner approval; foreign owners cannot moderate', async () => {
  type RecordData = Record<string, unknown>;
  const review = { name: 'Cliente fictício', location: 'Piumhi-MG', rating: 5, comment: 'Trabalho de excelente qualidade.' };
  const data = new Map<string, RecordData>([
    ['site_settings/public_config', { ownerId: 'owner' }],
    ['users/owner', {}],
    ['testimonials/pending', { ...review, userId: 'owner', status: 'pending', createdAt: 1, updatedAt: 1 }],
    ['testimonials/approved', { ...review, userId: 'owner', status: 'approved', createdAt: 2, updatedAt: 2, secret: 'private' }],
    ['testimonials/foreign', { ...review, userId: 'other', status: 'approved', createdAt: 3, updatedAt: 3 }],
  ]);
  const snapshot = (path: string) => ({ id: path.split('/').at(-1), exists: data.has(path), data: () => data.get(path) });
  const ref = (path: string) => ({ path, get: async () => snapshot(path) });
  type Ref = ReturnType<typeof ref>;
  type Filter = [string, unknown];
  function query(name: string, filters: Filter[] = []) {
    return {
      where(field: string, op: string, value: unknown) {
        assert.equal(op, '==');
        return query(name, [...filters, [field, value]]);
      },
      async get() {
        return { docs: [...data.keys()].filter(path => path.startsWith(name + '/') && filters.every(([field, value]) => data.get(path)?.[field] === value)).map(snapshot) };
      },
    };
  }
  const db = {
    collection: (name: string) => ({
      ...query(name),
      doc: (id: string) => ref(name + '/' + id),
      add: async (value: RecordData) => { data.set(name + '/submitted', value); },
    }),
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({
      get: (r: Ref) => r.get(),
      update: (r: Ref, patch: RecordData) => data.set(r.path, { ...data.get(r.path), ...patch }),
      delete: (r: Ref) => data.delete(r.path),
    }),
  } as unknown as Firestore;
  const app = createHttpApp({ appUrl: 'https://preview.example.test', nodeEnv: 'production' });
  app.use('/api', createTestimonialsRouter(createFirebaseAuthenticator(async token => {
    if (!['owner', 'other'].includes(token)) throw new Error('Invalid token');
    return { uid: token };
  }), () => db));
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = 'http://127.0.0.1:' + address.port + '/api';
    const send = (path: string, method = 'GET', token?: string, body?: unknown) => fetch(base + path, {
      method,
      headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const ids = async (path: string, token?: string) => {
      const response = await send(path, 'GET', token);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('cache-control') || '', /no-store/);
      return (await response.json()).testimonials.map((entry: {id: string}) => entry.id);
    };
    assert.deepEqual(await ids('/public/testimonials'), ['approved']);
    const publicResult = await (await send('/public/testimonials')).json();
    assert.deepEqual(Object.keys(publicResult.testimonials[0]).sort(), ['comment', 'id', 'location', 'name', 'rating']);
    assert.equal((await send('/testimonials')).status, 401);
    assert.equal((await send('/testimonials', 'GET', 'other')).status, 403);
    assert.equal((await send('/testimonials', 'GET', 'invalid')).status, 401);
    assert.deepEqual(await ids('/testimonials', 'owner'), ['pending', 'approved']);
    assert.equal((await send('/public/testimonials', 'POST', undefined, { ...review, status: 'approved' })).status, 400);
    assert.equal((await send('/public/testimonials', 'POST', undefined, { ...review, rating: 6 })).status, 400);
    assert.equal((await send('/public/testimonials', 'POST', undefined, review)).status, 201);
    assert.equal(data.get('testimonials/submitted')?.status, 'pending');
    assert.equal(data.get('testimonials/submitted')?.userId, 'owner');
    assert.deepEqual(await ids('/public/testimonials'), ['approved']);
    assert.equal((await send('/testimonials/submitted/approve', 'PATCH')).status, 401);
    assert.equal((await send('/testimonials/submitted/approve', 'PATCH', 'other')).status, 403);
    assert.equal((await send('/testimonials/foreign/approve', 'PATCH', 'owner')).status, 404);
    assert.equal((await send('/testimonials/foreign', 'DELETE', 'owner')).status, 404);
    assert.equal(data.get('testimonials/submitted')?.status, 'pending');
    assert.equal((await send('/testimonials/submitted/approve', 'PATCH', 'owner')).status, 200);
    assert.equal(data.get('testimonials/submitted')?.status, 'approved');
    assert.deepEqual(await ids('/public/testimonials'), ['submitted', 'approved']);
    assert.equal((await send('/testimonials/submitted', 'DELETE', 'other')).status, 403);
    assert.equal((await send('/testimonials/submitted', 'DELETE', 'owner')).status, 200);
    assert.deepEqual(await ids('/public/testimonials'), ['approved']);
    assert.ok(data.has('testimonials/foreign'));
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
});
