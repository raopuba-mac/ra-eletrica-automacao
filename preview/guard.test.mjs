import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './_worker.js';
const origin='https://ra-erp-validacao.pages.dev';
const assets={fetch: async()=>new Response('UI')};
test('isolated Worker rejects business APIs and all non-read methods',async()=>{
 for(const method of ['GET','POST','PUT','PATCH','DELETE']) {
  const r=await worker.fetch(new Request(origin+'/api/testimonials',{method}),{ASSETS:assets});
  assert.equal(r.status,403);
 }
 assert.equal((await worker.fetch(new Request(origin+'/app/clients',{method:'POST'}),{ASSETS:assets})).status,405);
 assert.equal((await worker.fetch(new Request('https://ra-eletrica.com.br/app'),{ASSETS:assets})).status,403);
});
test('preview assets no indexing, no cache and no service worker',async()=>{
 const r=await worker.fetch(new Request(origin+'/app/clients'),{ASSETS:assets});
 assert.equal(r.status,200); assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow, noarchive'); assert.equal(r.headers.get('cache-control'),'no-store');
 assert.equal((await worker.fetch(new Request(origin+'/sw.js'),{ASSETS:assets})).status,410);
});
