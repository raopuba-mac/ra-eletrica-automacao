import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrivateApi} from './private-api.mjs';
import {createPhotoTransport} from './storage-rest.mjs';
import {createFirestoreAccessToken} from './google-oauth.mjs';
const projectId='demo-ra-private-api',databaseId='(default)',host='127.0.0.1';
const storageOrigin='https://synthetic.supabase.co';
const photo=storageOrigin+'/storage/v1/object/authenticated/service-orders/owner/quotes/quote1/photo.png';
const token=(uid,project=projectId,expired=false)=>{
  const now=Math.floor(Date.now()/1000), enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  return enc({alg:'RS256',typ:'JWT'})+'.'+enc({sub:uid,aud:project,iss:'https://securetoken.google.com/'+project,iat:now-30,exp:expired?now-10:now+3600,auth_time:now-30})+'.synthetic';
};
const ownerToken=token('owner'),otherToken=token('other');
function setup(){
  const calls=[];let quota=false;
  const network=async(url,opts)=>{
    const u=new URL(url);calls.push({host:u.hostname,path:u.pathname,method:opts.method});
    if(u.hostname==='identitytoolkit.googleapis.com'){
      const idToken=JSON.parse(opts.body).idToken;
      if(![ownerToken,otherToken].includes(idToken))return Response.json({},{status:400});
      return Response.json({users:[{localId:idToken===ownerToken?'owner':'other',emailVerified:true}]});
    }
    if(u.hostname==='firestore.googleapis.com'){
      const uid=opts.headers.Authorization==='Bearer '+ownerToken?'owner':'other';
      if(u.pathname.endsWith('/users/'+uid))return Response.json({name:'projects/'+projectId+'/databases/(default)/documents/users/'+uid,fields:{email:{stringValue:'fiction@example.invalid'}}});
      if(u.pathname.endsWith('/site_settings/public_config'))return Response.json({name:'projects/'+projectId+'/databases/(default)/documents/site_settings/public_config',fields:{ownerId:{stringValue:'owner'}}});
      throw Error('unexpected db call');
    }
    if(u.hostname==='synthetic.supabase.co'){
      assert.equal(opts.headers.apikey,'sb_secret_fixture');assert.equal(opts.method,'POST');assert.equal(u.pathname,'/storage/v1/object/sign/service-orders/owner/quotes/quote1/photo.png');
      return Response.json({signedURL:'/object/sign/service-orders/owner/quotes/quote1/photo.png?token=fiction'});
    }
    if(u.hostname==='generativelanguage.googleapis.com'){
      assert.equal(opts.headers['x-goog-api-key'],'fiction-gemini-key');
      const request=JSON.parse(opts.body),raw=JSON.stringify(request);
      for(const secret of ['Nome Fictício','(34) 99999-0000','endereco secreto','prompt segredo','lead-real-id'])assert.equal(raw.includes(secret),false);
      assert.equal(request.generationConfig.maxOutputTokens,1800);
      if(quota)return Response.json({error:{status:'RESOURCE_EXHAUSTED'}},{status:429});
      const result={summary:'Sugestão fictícia',priorities:[{level:'high',title:'Prioridade',reason:'Novo lead',suggestedAction:'Contatar'}],opportunities:[],nextActions:[],suggestedMessages:[{targetId:'lead1',message:'Olá! Podemos conversar?',phone:'inventado'},{targetId:'fake',message:'não permitido'}]};
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(result)}]}}]});
    }
    throw Error('unexpected network');
  };
  const options={host,projectId,databaseId,apiKey:'fixture-public-key',storageOrigin,storageSecret:'sb_secret_fixture',geminiKey:'fiction-gemini-key',network};
  return {api:createPrivateApi({...options,mode:'isolated-test'}),preview:createPrivateApi(options),calls,setQuota:()=>{quota=true;}};
}
const call=(api,path,body,t=ownerToken)=>api(new Request('http://127.0.0.1'+path,{method:'POST',headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},body:JSON.stringify(body)}));
const payload={leads:[{id:'lead-real-id',name:'Nome Fictício',phone:'(34) 99999-0000',description:'endereco secreto',status:'new'}],metrics:{leadsNew:1,untrusted:'secret'},customPrompt:'prompt segredo'};
test('real endpoint structure: authenticated owner, isolated AI, no anonymous or foreign account access',async()=>{
  const {api,preview,calls}=setup();
  assert.equal((await call(api,'/api/storage/sign',{reference:photo},null)).status,401);
  assert.equal((await call(api,'/api/storage/sign',{reference:photo},token('owner','demo-wrong'))).status,401);
  assert.equal((await call(api,'/api/storage/sign',{reference:photo},token('owner',projectId,true))).status,401);
  assert.equal(calls.length,0);
  assert.equal((await call(api,'/api/storage/sign',{reference:photo},otherToken)).status,403);
  assert.equal((await call(api,'/api/storage/sign',{reference:photo.replace('/owner/','/other/')})).status,403);
  assert.equal(calls.filter(c=>c.host==='synthetic.supabase.co').length,0);
  const sign=await call(api,'/api/storage/sign',{reference:photo});
  assert.equal(sign.status,200);assert.match((await sign.json()).signedUrl,/token=fiction$/);
  assert.equal((await call(preview,'/api/chat/commercial-copilot',payload)).status,403);
  const ai=await call(api,'/api/chat/commercial-copilot',payload);
  assert.equal(ai.status,200);
  const data=await ai.json();assert.equal(data.suggestedMessages.length,1);assert.equal(data.suggestedMessages[0].targetId,'lead-real-id');assert.equal(data.suggestedMessages[0].phone,'(34) 99999-0000');
  assert.equal((await call(api,'/api/chat/commercial-copilot',payload)).status,429);
  assert.equal(calls.filter(c=>c.host==='generativelanguage.googleapis.com').length,1);
});
test('Gemini quota exhaustion causes no automatic retry',async()=>{
  const {api,calls,setQuota}=setup();setQuota();
  const result=await call(api,'/api/chat/commercial-copilot',payload);
  assert.equal(result.status,429);assert.equal(calls.filter(c=>c.host==='generativelanguage.googleapis.com').length,1);
});
test('oversize body, cross-origin, forbidden path and incorrect bucket fail closed',async()=>{
  const {api,calls}=setup();
  assert.equal((await call(api,'/api/storage/sign',{reference:'x'.repeat(5000)})).status,413);
  assert.equal((await api(new Request('http://127.0.0.1/api/storage/sign',{method:'POST',headers:{Origin:'https://outsider.example','Content-Type':'application/json',Authorization:'Bearer '+ownerToken},body:JSON.stringify({reference:photo})}))).status,403);
  assert.equal((await call(api,'/api/storage/sign',{reference:photo.replace('/quotes/','/unexpected/')})).status,403);
  assert.equal(calls.filter(c=>c.host==='synthetic.supabase.co').length,0);
});
test('photo upload, stable reference, duplicate rejection and deletion only in synthetic storage',async()=>{
  let content,requests=0;
  const network=async(url,o)=>{
    requests++;assert.equal(o.headers.Authorization,'Bearer '+ownerToken);assert.equal(o.headers.apikey,'sb_publishable_fixture');
    if(o.method==='POST'){assert.equal(o.headers['x-upsert'],'false');assert.ok(url.endsWith('/object/service-orders/owner/quotes/quote1/photo.png'));if(content)return Response.json({},{status:409});content=await o.body.arrayBuffer();return Response.json({});}
    if(o.method==='DELETE'){assert.deepEqual(JSON.parse(o.body),{prefixes:['owner/quotes/quote1/photo.png']});content=undefined;return Response.json([]);}
    throw Error('unexpected method');
  };
  const opts={origin:storageOrigin,publishableKey:'sb_publishable_fixture',verifiedUid:'owner',idToken:ownerToken,network};
  const transport=createPhotoTransport({...opts,mode:'isolated-test'}),live=createPhotoTransport(opts);
  const blob=new Blob([Uint8Array.of(137,80,78,71,13,10,26,10)],{type:'image/png'}),ref={bucket:'service-orders',path:'owner/quotes/quote1/photo.png'};
  await assert.rejects(live.upload(blob,ref),/REAL_STORAGE_WRITES_NOT_ENABLED/);
  await assert.rejects(transport.upload(blob,{...ref,path:'other/quotes/quote1/photo.png'}),/FORBIDDEN_PATH/);
  await assert.rejects(transport.upload(new Blob(['test'],{type:'video/mp4'}),ref),/INVALID_PHOTO/);
  assert.equal(requests,0);
  const url=await transport.upload(blob,ref);assert.equal(url,photo);assert.equal(content.byteLength,8);
  await assert.rejects(transport.upload(blob,ref),/UPLOAD_FAILED/);
  await transport.remove(url);assert.equal(content,undefined);assert.equal(requests,3);
});
test('OAuth signs the correct scope and caches one token without real credentials',async()=>{
  const keypair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const privateBytes=Buffer.from(await crypto.subtle.exportKey('pkcs8',keypair.privateKey)).toString('base64');
  const fixture={project_id:projectId,client_email:'test@'+projectId+'.iam.gserviceaccount.com',private_key:'-----BEGIN PRIVATE KEY-----\n'+privateBytes+'\n-----END PRIVATE KEY-----'};
  let n=0;
  const provider=async(url,o)=>{
    n++;assert.equal(url,'https://oauth2.googleapis.com/token');const jwt=o.body.get('assertion');const [header,claims,signature]=jwt.split('.');
    const payload=JSON.parse(Buffer.from(claims,'base64url').toString());assert.equal(payload.iss,fixture.client_email);assert.equal(payload.scope,'https://www.googleapis.com/auth/datastore');
    assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',keypair.publicKey,Buffer.from(signature,'base64url'),Buffer.from(header+'.'+claims)),true);
    return Response.json({access_token:'synthetic-oauth',expires_in:3600});
  };
  const get=createFirestoreAccessToken({projectId,serviceAccount:fixture,network:provider});
  assert.deepEqual(await Promise.all([get(),get()]),['synthetic-oauth','synthetic-oauth']);assert.equal(await get(),'synthetic-oauth');assert.equal(n,1);
});

test('complete commercial UI adapter restores local contacts only; server receives anonymous aliases',async()=>{
  const {api,calls}=setup();
  const {requestCommercialAnalysis}=await import('./copilot-client.mjs');
  const network=async(path,opts)=>{
    const data=JSON.parse(opts.body);
    assert.deepEqual(data.leads,[{id:'lead-1',status:'new'}]);
    assert.equal(data.customPrompt,undefined);
    assert.ok(!opts.body.includes('Nome Fictício'));
    assert.ok(!opts.body.includes('lead-real-id'));
    return api(new Request('http://127.0.0.1'+path,opts));
  };
  const result=await requestCommercialAnalysis({payload,idToken:ownerToken,network});
  assert.equal(result.suggestedMessages.length,1);
  assert.deepEqual(result.suggestedMessages[0],{targetId:'lead-real-id',targetName:'Nome Fictício',type:'lead',phone:'(34) 99999-0000',message:'Olá! Podemos conversar?'});
  await assert.rejects(requestCommercialAnalysis({payload,idToken:ownerToken,network}),/Limite temporário/);
  assert.equal(calls.filter(c=>c.host==='generativelanguage.googleapis.com').length,1);
});

test('direct private photo viewing signs exact own paths and blocks original storage writes',async()=>{
  let requests=0;
  const network=async(url,opts)=>{
    requests++;
    assert.equal(opts.headers.Authorization,'Bearer '+ownerToken);
    assert.equal(opts.headers.apikey,'sb_publishable_fixture');
    assert.equal(url,storageOrigin+'/storage/v1/object/sign/service-orders/owner/quotes/quote1/photo.png');
    assert.deepEqual(JSON.parse(opts.body),{expiresIn:300});
    return Response.json({signedURL:'/object/sign/service-orders/owner/quotes/quote1/photo.png?token=fixture'});
  };
  const options={origin:storageOrigin,publishableKey:'sb_publishable_fixture',verifiedUid:'owner',idToken:ownerToken,network,mode:'isolated-test'};
  const transport=createPhotoTransport(options);
  await assert.rejects(transport.sign(photo.replace('/owner/','/other/')),/FORBIDDEN_PATH/);
  assert.equal(requests,0);
  assert.match(await transport.sign(photo),/token=fixture$/);
  const original=createPhotoTransport({...options,origin:'https://rfwsdgvmgihnvdkzxbli.supabase.co',mode:'isolated-live'});
  await assert.rejects(original.upload(new Blob(['fixture'],{type:'image/png'}),{bucket:'service-orders',path:'owner/quotes/quote1/photo.png'}),/REAL_STORAGE_WRITES_NOT_ENABLED/);
  await assert.rejects(original.remove(photo.replace(storageOrigin,'https://rfwsdgvmgihnvdkzxbli.supabase.co')),/REAL_STORAGE_WRITES_NOT_ENABLED/);
  assert.equal(requests,1);
});
