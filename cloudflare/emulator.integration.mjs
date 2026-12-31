// Runs ONLY in GitHub Actions' local Firebase emulator. No real credentials.
import assert from 'node:assert/strict';
import express from 'express';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {createFirestoreRest} from './firestore-rest.mjs';
import {createFirebaseVerifier} from './firebase-auth-rest.mjs';
import {createFinancialRouter} from '../server/routes/financialCore.ts';
import {createTestimonialsRouter} from '../server/routes/testimonialsCore.ts';
const projectId='demo-ra-erp-rest',databaseId='(default)';
assert.equal(process.env.GCLOUD_PROJECT,projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099');
for(const name of ['GOOGLE_APPLICATION_CREDENTIALS','FIREBASE_SERVICE_ACCOUNT_KEY','GEMINI_API_KEY','SUPABASE_SECRET_KEY','CLOUDFLARE_API_TOKEN'])assert.ok(!process.env[name]);
let firestoreCalls=0,authCalls=0;
const network=(url,options)=>{
  const u=new URL(url);
  let dest;
  if(u.hostname==='firestore.googleapis.com'){
    assert.ok(u.pathname.startsWith('/v1/projects/'+projectId+'/databases/(default)/documents'));
    firestoreCalls++;dest='http://127.0.0.1:8080'+u.pathname+u.search;
  }else if(u.hostname==='identitytoolkit.googleapis.com'){
    assert.equal(u.pathname,'/v1/accounts:lookup');authCalls++;
    dest='http://127.0.0.1:9099/identitytoolkit.googleapis.com'+u.pathname+u.search;
  }else throw Error('EXTERNAL_NETWORK_BLOCKED');
  return fetch(dest,options);
};
const app=initializeApp({projectId});
const admin=getAuth(app);
const owner='rest-owner',other='rest-other',password='fixture-only-password-2026';
try{
  for(const uid of [owner,other])await admin.createUser({uid,email:uid+'@example.invalid',password,emailVerified:true});
  async function signIn(uid){
    const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:uid+'@example.invalid',password,returnSecureToken:true})});
    assert.equal(r.status,200);return (await r.json()).idToken;
  }
  const ownerToken=await signIn(owner),otherToken=await signIn(other);
  const verify=createFirebaseVerifier({projectId,apiKey:'demo-key',network});
  assert.equal((await verify(ownerToken)).uid,owner);assert.equal((await verify(otherToken)).uid,other);
  const options={projectId,databaseId,network};
  const db=createFirestoreRest({...options,accessToken:async()=>'owner',mode:'isolated-test'});
  const ownDb=createFirestoreRest({...options,accessToken:async()=>ownerToken});
  const otherDb=createFirestoreRest({...options,accessToken:async()=>otherToken});
  const now=Date.now();
  await db.collection('users').doc(owner).create({email:'rest-owner@example.invalid',createdAt:now,updatedAt:now});
  await db.collection('users').doc(other).create({email:'rest-other@example.invalid',createdAt:now,updatedAt:now});
  await db.collection('site_settings').doc('public_config').create({ownerId:owner,userId:owner});
  await db.collection('clients').doc('cl1').create({userId:owner,name:'Cliente fictício emulador',createdAt:now,updatedAt:now});
  await db.collection('serviceOrders').doc('os1').create({userId:owner,clientId:'cl1',status:'completed',createdAt:now,updatedAt:now});
  assert.equal((await ownDb.collection('clients').doc('cl1').get()).data().name,'Cliente fictício emulador');
  await assert.rejects(otherDb.collection('clients').doc('cl1').get());
  await assert.rejects(ownDb.collection('clients').doc('write').create({name:'blocked'}),/REAL_WRITES_NOT_ENABLED/);
  console.log('PASSOU: autenticação Firebase emulada, leitura autorizada, bloqueio de outro usuário e prévia sem gravações.');
  const http=express();http.use(express.json());
  const auth=async(req,res,next)=>{try{req.user=await verify((req.headers.authorization||'').replace(/^Bearer /,''));next();}catch{return res.sendStatus(401);}};
  http.use('/api',createFinancialRouter(auth,()=>db));
  http.use('/api',createTestimonialsRouter(auth,()=>db));
  const server=await new Promise(r=>{const s=http.listen(0,'127.0.0.1',()=>r(s));});
  try{
    const call=(path,method,body,t=ownerToken)=>fetch('http://127.0.0.1:'+server.address().port+'/api'+path,{method,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const payload={orderId:'os1',description:'Receita fictícia',category:'Teste',amount:150,dueDate:Date.UTC(2026,11,31),paymentMethod:'pix'};
    assert.equal((await call('/financial/os-receivable','POST',payload,otherToken)).status,404);
    const created=await call('/financial/os-receivable','POST',payload);assert.equal(created.status,201,await created.clone().text());
    const {id}=await created.json();
    const doc=await db.collection('financial_transactions').doc(id).get();
    assert.equal(doc.data().amount,150);assert.equal(doc.data().clientName,'Cliente fictício emulador');
    assert.equal((await call('/financial/os-receivable','POST',payload)).status,409);
    const rows=await db.collection('financial_transactions').where('userId','==',owner).get();
    assert.equal(rows.size,1);
    console.log('PASSOU: API real do financeiro, transação REST no Firestore emulado e proteção contra receita duplicada.');
    assert.equal((await call('/public/testimonials','POST',{name:'Cliente fictício',location:'Cidade fictícia',comment:'Depoimento fictício no emulador.',rating:5})).status,201);
    const list=await call('/testimonials','GET');assert.equal(list.status,200);const items=(await list.json()).testimonials;assert.equal(items.length,1);
    assert.equal((await call('/testimonials','GET',undefined,otherToken)).status,403);
    assert.equal((await call('/testimonials/'+items[0].id+'/approve','PATCH')).status,200);
    assert.equal((await db.collection('testimonials').doc(items[0].id).get()).data().status,'approved');
    assert.equal((await call('/testimonials/'+items[0].id,'DELETE')).status,200);
    assert.equal((await db.collection('testimonials').doc(items[0].id).get()).exists,false);
    console.log('PASSOU: API real dos depoimentos, moderação e exclusão em dados fictícios.');
    console.log('RESULTADO: '+firestoreCalls+' consultas HTTP locais no emulador Firestore; '+authCalls+' de Auth. Nenhum provedor real acessado.');
  }finally{await new Promise(r=>server.close(r));}
}finally{await deleteApp(app);}
