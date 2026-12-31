// Server-only signing for authenticated, already-authorized ERP owners.
// The caller verifies Firebase token and the canonical ERP owner first.
const originOk=s=>typeof s==='string'&&/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(s);
const segmentOk=s=>typeof s==='string'&&/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,199}$/.test(s);
function checkPath(bucket,parts,uid){
  if(typeof uid!=='string'||!uid||parts[0]!==uid||parts.some(p=>!segmentOk(p)))throw Error('FORBIDDEN_PATH');
  const ns=parts[1];
  const valid=(bucket==='service-orders'&&((ns==='service-orders'&&parts.length===5&&['before','after'].includes(parts[3]))||(ns==='quotes'&&parts.length===4)))||
    (bucket==='portfolio'&&['portfolio','categories'].includes(ns)&&parts.length===4);
  if(!valid)throw Error('FORBIDDEN_PATH');
  return [bucket,...parts.map(encodeURIComponent)].join('/');
}
function parseReference(origin,reference,uid){
  const prefix=origin+'/storage/v1/object/authenticated/';
  if(typeof reference!=='string'||!reference.startsWith(prefix)||/[?#]/.test(reference))throw Error('INVALID_REFERENCE');
  const [bucket,...parts]=reference.slice(prefix.length).split('/').map(decodeURIComponent);
  return {bucket,parts,path:checkPath(bucket,parts,uid)};
}
export async function signPrivateAttachment({origin,secret,verifiedUid,reference,network=fetch}) {
  if (!originOk(origin)||typeof secret!=='string'||!secret.startsWith('sb_secret_')) throw Error('STORAGE_NOT_CONFIGURED');
  const base=origin+'/storage/v1';
  const {path}=parseReference(origin,reference,verifiedUid);
  const response=await network(base+'/object/sign/'+path,{method:'POST',headers:{apikey:secret,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:300}),redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw Error('STORAGE_SIGNING_FAILED');
  const {signedURL}=await response.json();
  if(typeof signedURL!=='string'||!signedURL.startsWith('/object/sign/'+path+'?')||/[\r\n#]/.test(signedURL)) throw Error('INVALID_SIGNING_RESPONSE');
  return base+signedURL;
}
// Direct storage upload using a verified Firebase JWT and Supabase's
// public/publishable key; existing RLS continues to enforce user ownership.
// MUTATIONS ARE TEST-ONLY until a separate storage project is validated.
// Photos remain in Supabase, not in Firestore or Cloudflare request storage.
export function createPhotoTransport({origin,publishableKey,verifiedUid,idToken,network=fetch,mode='read-only'}){
  if(!originOk(origin)||typeof publishableKey!=='string'||!publishableKey.startsWith('sb_publishable_')||typeof idToken!=='string'||!idToken)throw Error('STORAGE_NOT_CONFIGURED');
  const base=origin+'/storage/v1';
  const writable=(mode==='isolated-test'&&origin==='https://synthetic.supabase.co'&&network!==fetch)||
    (mode==='isolated-live'&&origin==='https://ejdpmcheqlvvqwrredds.supabase.co');
  // No branch enables writes to the ERP's original storage project.
  const requireWrite=()=>{if(!writable)throw Error('REAL_STORAGE_WRITES_NOT_ENABLED');};
  const auth={apikey:publishableKey,Authorization:'Bearer '+idToken};
  const images=new Set(['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif']);
  return {
    async sign(reference){
      const {path}=parseReference(origin,reference,verifiedUid);
      const r=await network(base+'/object/sign/'+path,{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:300}),redirect:'error',signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw Error('STORAGE_SIGNING_FAILED');
      const {signedURL}=await r.json();
      if(typeof signedURL!=='string'||!signedURL.startsWith('/object/sign/'+path+'?')||/[\r\n#]/.test(signedURL))throw Error('INVALID_SIGNING_RESPONSE');
      return base+signedURL;
    },
    async upload(file,{bucket,path}){
      requireWrite();
      if(!(file instanceof Blob)||!images.has(file.type)||file.size<1||file.size>10*1024*1024)throw Error('INVALID_PHOTO');
      const target=checkPath(bucket,path.split('/'),verifiedUid);
      const r=await network(base+'/object/'+target,{method:'POST',headers:{...auth,'Content-Type':file.type,'x-upsert':'false'},body:file,redirect:'error',signal:AbortSignal.timeout(30000)});
      if(!r.ok)throw Error('UPLOAD_FAILED');
      return base+'/object/authenticated/'+target;
    },
    async remove(reference){
      requireWrite();
      const {bucket,parts}=parseReference(origin,reference,verifiedUid);
      const r=await network(base+'/object/'+bucket,{method:'DELETE',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[parts.join('/')]}),redirect:'error',signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw Error('DELETE_FAILED');
    }
  };
}
