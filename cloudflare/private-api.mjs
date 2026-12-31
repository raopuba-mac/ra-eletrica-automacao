// Fetch-native candidate. No deployment config enables this in the live
// preview. The sole production-capable endpoint is read-only media signing;
// Gemini and storage writes are confined to synthetic test transport.
import { createFirebaseVerifier } from './firebase-auth-rest.mjs';
import { createFirestoreRest } from './firestore-rest.mjs';
import { signPrivateAttachment,createPhotoTransport } from './storage-rest.mjs';
import { analyzeCopilot } from './copilot-rest.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
async function limitedJson(req,max){
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error('INVALID_PAYLOAD');
  if(Number(req.headers.get('content-length'))>max)throw Error('TOO_LARGE');
  if(!req.body)throw Error('INVALID_PAYLOAD');
  const reader=req.body.getReader(), chunks=[];let size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('TOO_LARGE');}chunks.push(value);}
  }finally{reader.releaseLock();}
  const data=new Uint8Array(size);let pos=0;for(const c of chunks){data.set(c,pos);pos+=c.byteLength;}
  let result;try{result=JSON.parse(new TextDecoder().decode(data));}catch{throw Error('INVALID_PAYLOAD');}
  if(!result||typeof result!=='object'||Array.isArray(result))throw Error('INVALID_PAYLOAD');
  return result;
}
export function createPrivateApi({host,projectId,databaseId,apiKey,storageOrigin,storageSecret,geminiKey,network=fetch,mode='read-only'}){
  const isolated=mode==='isolated-test'&&projectId.startsWith('demo-')&&network!==fetch&&host==='127.0.0.1';
  const verify=createFirebaseVerifier({projectId,apiKey,network});
  const aiLast=new Map();
  return async req=>{
    const url=new URL(req.url);
    if(url.hostname!==host||url.search||req.method!=='POST')return json({error:'NOT_FOUND'},404);
    const path=url.pathname;
    if(!['/api/storage/sign','/api/chat/commercial-copilot'].includes(path))return json({error:'NOT_FOUND'},404);
    if(path==='/api/chat/commercial-copilot'&&!isolated)return json({error:'PREVIEW_READ_ONLY'},403);
    const origin=req.headers.get('Origin');
    if(origin&&origin!==url.origin)return json({error:'ORIGIN_FORBIDDEN'},403);
    const match=/^Bearer ([^\s]+)$/.exec(req.headers.get('Authorization')||'');
    if(!match)return json({error:'UNAUTHORIZED'},401);
    let user;try{user=await verify(match[1]);}catch{return json({error:'UNAUTHORIZED'},401);}
    // Use the caller's Firebase ID token for profile read, enforcing the real
    // Firestore rules. The Supabase secret cannot be used for Firebase access.
    try{
      const db=createFirestoreRest({projectId,databaseId,accessToken:async()=>match[1],network});
      const [profile,settings]=await Promise.all([db.collection('users').doc(user.uid).get(),db.collection('site_settings').doc('public_config').get()]);
      if(!profile.exists||settings.data()?.ownerId!==user.uid)return json({error:'OWNER_REQUIRED'},403);
    }catch{return json({error:'OWNER_VERIFICATION_FAILED'},503);}
    try{
      const input=await limitedJson(req,path.endsWith('/sign')?4096:32768);
      if(path.endsWith('/sign')){
        const signedUrl=await signPrivateAttachment({origin:storageOrigin,secret:storageSecret,verifiedUid:user.uid,reference:input.reference,network});
        return json({signedUrl});
      }
      // Best effort per-isolate throttle. Provider quota is absolute; no retry.
      const now=Date.now();if(now-(aiLast.get(user.uid)||0)<60000)return json({error:'RATE_LIMIT_EXCEEDED',message:'Aguarde um minuto para nova análise.'},429);
      aiLast.set(user.uid,now);
      return json(await analyzeCopilot({payload:input,key:geminiKey,network}));
    }catch(e){
      if(e.message==='TOO_LARGE')return json({error:'PAYLOAD_TOO_LARGE'},413);
      if(e.message==='INVALID_PAYLOAD'||e.message==='INVALID_REFERENCE')return json({error:'INVALID_PAYLOAD'},400);
      if(e.message==='FORBIDDEN_PATH')return json({error:'FORBIDDEN_PATH'},403);
      if(e.status===429)return json({error:'RATE_LIMIT_EXCEEDED',message:'Limite do Copiloto atingido. Tente novamente mais tarde.'},429);
      return json({error:'PROVIDER_UNAVAILABLE',message:'Serviço temporariamente indisponível.'},503);
    }
  };
}
