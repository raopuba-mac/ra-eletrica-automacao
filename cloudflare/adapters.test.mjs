import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createFirestoreRest } from './firestore-rest.mjs';
import { signPrivateAttachment } from './storage-rest.mjs';
import { createFinancialRouter } from '../server/routes/financialCore.ts';
import { createTestimonialsRouter } from '../server/routes/testimonialsCore.ts';
const dbName='projects/demo-ra-adapter/databases/fixture/documents';
const f = (name,fields) => ({name:dbName+'/'+name,fields:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))});
function makeFixture() {
  const store=new Map([
    ['serviceOrders/os1',f('serviceOrders/os1',{userId:'fixture-owner',clientId:'cl1'})],
    ['clients/cl1',f('clients/cl1',{userId:'fixture-owner',name:'Cliente fictício'})],
    ['site_settings/public_config',f('site_settings/public_config',{ownerId:'fixture-owner'})],
    ['users/fixture-owner',f('users/fixture-owner',{userId:'fixture-owner'})],
  ]);
  const calls=[];let aborted=false;let tx=0;
  const network=async (url,options)=>{
    assert.equal(new URL(url).origin,'https://firestore.googleapis.com');
    assert.equal(options.headers.Authorization,'Bearer synthetic-token');
    const suffix=url.split(dbName)[1]; const body=options.body?JSON.parse(options.body):null;
    calls.push({suffix,body,method:options.method});
    if(suffix===':beginTransaction')return Response.json({transaction:'fixture-'+(++tx)});
    if(suffix===':rollback')return Response.json({});
    if(suffix===':batchGet'){
      assert.ok(body.transaction);
      const name=body.documents[0], key=name.slice(dbName.length+1);
      return Response.json([store.has(key)?{found:store.get(key)}:{missing:name}]);
    }
    if(suffix===':runQuery'){
      const q=body.structuredQuery,coll=q.from[0].collectionId;
      const filters=q.where?.compositeFilter?.filters??(q.where?[q.where]:[]);
      return Response.json([...store.entries()].filter(([key,doc])=>key.startsWith(coll+'/')&&filters.every(x=>JSON.stringify(doc.fields[x.fieldFilter.field.fieldPath])===JSON.stringify(x.fieldFilter.value))).map(([,document])=>({document})));
    }
    if(suffix===':commit'){
      if(body.transaction&&!aborted){aborted=true;return Response.json({error:{status:'ABORTED'}},{status:409});}
      for(const w of body.writes){
        if(w.delete){store.delete(w.delete.slice(dbName.length+1));continue;}
        const key=w.update.name.slice(dbName.length+1);
        if(w.currentDocument?.exists===false)assert.ok(!store.has(key));
        if(w.currentDocument?.exists===true)assert.ok(store.has(key));
        store.set(key,w.updateMask?{name:w.update.name,fields:{...store.get(key).fields,...w.update.fields}}:w.update);
      }
      return Response.json({writeResults:body.writes.map(()=>({}))});
    }
    const doc=store.get(suffix.slice(1));
    return doc?Response.json(doc):Response.json({error:{status:'NOT_FOUND'}},{status:404});
  };
  const options={projectId:'demo-ra-adapter',databaseId:'fixture',accessToken:async()=>'synthetic-token',network};
  return {store,calls,db:createFirestoreRest({...options,mode:'isolated-test'}),readonly:createFirestoreRest(options)};
}
test('default adapter refuses writes before making network requests',async()=>{
  const {readonly,calls}=makeFixture();
  await assert.rejects(readonly.collection('clients').doc('x').set({name:'fake'}),/REAL_WRITES_NOT_ENABLED/);
  await assert.rejects(readonly.runTransaction(()=>{}),/REAL_WRITES_NOT_ENABLED/);
  assert.equal(calls.length,0);
  assert.equal((await readonly.collection('clients').doc('cl1').get()).data().name,'Cliente fictício');
});
test('existing financial and testimonials route logic on REST transport, synthetic records only',async()=>{
  const {db,calls,store}=makeFixture();
  const app=express();app.use(express.json());
  const auth=(req,res,next)=>{if(!req.headers.authorization)return res.sendStatus(401);req.user={uid:req.headers.authorization==='Bearer fixture-owner'?'fixture-owner':'fixture-other'};next();};
  app.use('/api',createFinancialRouter(auth,()=>db));
  app.use('/api',createTestimonialsRouter(auth,()=>db));
  const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
  try {
    const url='http://127.0.0.1:'+server.address().port+'/api';
    const req=(path,method,body,uid='fixture-owner')=>fetch(url+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+uid},...(body?{body:JSON.stringify(body)}:{})});
    const payload={orderId:'os1',description:'Receita fictícia',category:'Teste',amount:150,dueDate:Date.UTC(2026,11,31),paymentMethod:'pix'};
    assert.equal((await req('/financial/os-receivable','POST',payload,'fixture-other')).status,404);
    const created=await req('/financial/os-receivable','POST',payload);assert.equal(created.status,201);
    const {id}=await created.json();assert.ok(id);
    const row=store.get('financial_transactions/'+id);
    assert.equal(row.fields.userId.stringValue,'fixture-owner');assert.equal(row.fields.amount.integerValue,'150');
    assert.equal(row.fields.clientName.stringValue,'Cliente fictício');
    assert.equal((await req('/financial/os-receivable','POST',payload)).status,409);
    assert.ok(calls.some(x=>x.suffix===':rollback'));
    assert.equal([...store.keys()].filter(x=>x.startsWith('financial_transactions/')).length,1);
    assert.equal((await req('/public/testimonials','POST',{name:'Cliente fictício',location:'Cidade fictícia',comment:'Um depoimento totalmente fictício.',rating:5})).status,201);
    const privateList=await req('/testimonials','GET');assert.equal(privateList.status,200);
    const items=(await privateList.json()).testimonials;assert.equal(items.length,1);
    assert.equal((await req('/testimonials','GET',undefined,'fixture-other')).status,403);
    assert.equal((await req('/testimonials/'+items[0].id+'/approve','PATCH')).status,200);
    assert.equal((await req('/public/testimonials','GET')).status,200);
    assert.equal((await req('/testimonials/'+items[0].id,'DELETE')).status,200);
    assert.equal([...store.keys()].filter(x=>x.startsWith('testimonials/')).length,0);
  }finally{await new Promise(r=>server.close(r));}
});
test('signs a private fictitious attachment only for verified owner and exact provider',async()=>{
  const origin='https://synthetic.supabase.co';
  const reference=origin+'/storage/v1/object/authenticated/service-orders/fixture-owner/service-orders/os1/before/photo.png';
  let n=0;
  const network=async(url,{method,headers,body})=>{
    n++;assert.equal(method,'POST');assert.equal(headers.apikey,'sb_secret_synthetic');assert.deepEqual(JSON.parse(body),{expiresIn:300});
    assert.equal(url,origin+'/storage/v1/object/sign/service-orders/fixture-owner/service-orders/os1/before/photo.png');
    return Response.json({signedURL:'/object/sign/service-orders/fixture-owner/service-orders/os1/before/photo.png?token=fixture'});
  };
  const options={origin,secret:'sb_secret_synthetic',verifiedUid:'fixture-owner',reference,network};
  await assert.rejects(signPrivateAttachment({...options,verifiedUid:'fixture-other'}),/FORBIDDEN_PATH/);
  await assert.rejects(signPrivateAttachment({...options,reference:reference.replace('fixture-owner','fixture-owner%2Fother')}),/FORBIDDEN_PATH/);
  await assert.rejects(signPrivateAttachment({...options,reference:reference.replace(origin,'https://other.supabase.co')}),/INVALID_REFERENCE/);
  assert.equal(n,0);
  assert.match(await signPrivateAttachment(options),/token=fixture$/);assert.equal(n,1);
});
