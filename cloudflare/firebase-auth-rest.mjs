// Firebase accounts:lookup validates the token server-side for the configured
// project. Decoded claims alone are never trusted. No Firebase Admin SDK.
const b64decode = x => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
export function createFirebaseVerifier({projectId,apiKey,network=fetch,now=()=>Date.now()}) {
  if(!/^[a-z0-9-]+$/.test(projectId)||typeof apiKey!=='string'||!apiKey) throw Error('AUTH_NOT_CONFIGURED');
  return async token=>{
    if(typeof token!=='string'||token.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]*$/.test(token)) throw Error('INVALID_TOKEN');
    let claims;try{claims=b64decode(token.split('.')[1]);}catch{throw Error('INVALID_TOKEN');}
    const seconds=Math.floor(now()/1000);
    if(claims.aud!==projectId||claims.iss!=='https://securetoken.google.com/'+projectId||
       typeof claims.sub!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(claims.sub)||
       !Number.isFinite(claims.exp)||claims.exp<=seconds||!Number.isFinite(claims.iat)||claims.iat>seconds+30||
       !Number.isFinite(claims.auth_time)||claims.auth_time>seconds+30) throw Error('INVALID_TOKEN');
    const r=await network('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(apiKey),{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),redirect:'error',signal:AbortSignal.timeout(10000)
    });
    if(!r.ok) throw Error('INVALID_TOKEN');
    const u=(await r.json())?.users?.[0];
    if(u?.localId!==claims.sub||u.disabled===true||u.emailVerified!==true||
       (u.validSince!==undefined&&(!Number.isFinite(Number(u.validSince))||claims.auth_time<Number(u.validSince)))) throw Error('INVALID_ACCOUNT');
    return {uid:u.localId,email:typeof u.email==='string'?u.email:undefined,emailVerified:true};
  };
}
