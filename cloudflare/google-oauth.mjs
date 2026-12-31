// Server-side service account OAuth, using Web Crypto available in Workers.
const bytes=s=>new TextEncoder().encode(s);
const b64=v=>btoa(String.fromCharCode(...(typeof v==='string'?bytes(v):new Uint8Array(v)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export function createFirestoreAccessToken({projectId,serviceAccount,network=fetch,now=()=>Date.now()}){
  let account;try{account=typeof serviceAccount==='string'?JSON.parse(serviceAccount):serviceAccount;}catch{throw Error('INVALID_SERVICE_ACCOUNT');}
  if(account?.project_id!==projectId||typeof account.client_email!=='string'||!account.client_email.endsWith('@'+projectId+'.iam.gserviceaccount.com')||typeof account.private_key!=='string')throw Error('SERVICE_ACCOUNT_PROJECT_MISMATCH');
  let cache, pending;
  return async ()=>{
    if(cache&&cache.until>now()+60000)return cache.token;
    if(pending)return pending;
    pending=(async()=>{
      const pem=account.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
      const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
      const iat=Math.floor(now()/1000);
      const header=b64(JSON.stringify({alg:'RS256',typ:'JWT'}));
      const claim=b64(JSON.stringify({iss:account.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:'https://oauth2.googleapis.com/token',iat,exp:iat+300}));
      const unsigned=header+'.'+claim;
      const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,bytes(unsigned));
      const r=await network('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+b64(signature)}),redirect:'error',signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw Error('SERVICE_ACCOUNT_OAUTH_FAILED');
      const data=await r.json();
      if(typeof data.access_token!=='string'||!data.access_token||!Number.isFinite(data.expires_in)||data.expires_in<=0)throw Error('INVALID_OAUTH_RESPONSE');
      cache={token:data.access_token,until:now()+Math.min(data.expires_in,3600)*1000};return cache.token;
    })();
    try{return await pending;}finally{pending=undefined;}
  };
}
