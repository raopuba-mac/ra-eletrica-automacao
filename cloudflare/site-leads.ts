// Narrow same-origin bridge from the institutional site. No Firebase credentials here.
export const LEAD_PATH='/api/public/leads';
export const SITE_HOSTS=new Set(['www.ra-eletrica.com.br','ra-eletrica.com.br']);
const ERP='https://app.ra-eletrica.com.br';
const h={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export const reply=(error:string,status:number)=>Response.json({error},{status,headers:h});
export type LeadGatewayEnv={RA_ERP_RUNTIME?:{fetch:(req:Request)=>Promise<Response>},RA_ERP_LEAD_BRIDGE_TOKEN?:string,RA_SITE_ENABLE_LEADS?:string};
export async function boundedJson(req:Request,max=12288){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||'')||!req.body)throw Error('INVALID_PAYLOAD');
 if(Number(req.headers.get('Content-Length'))>max)throw Error('TOO_LARGE');
 const reader=req.body.getReader();let length=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();throw Error('TOO_LARGE');}chunks.push(value);}}finally{reader.releaseLock();}
 const b=new Uint8Array(length);let offset=0;for(const c of chunks){b.set(c,offset);offset+=c.length;}
 const v=JSON.parse(new TextDecoder().decode(b));
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('INVALID_PAYLOAD');
 return v;
}
export function bridgeTokenValid(expected:string|undefined,provided:string|null){
 if(!expected||expected.length<40||!provided||provided.length!==expected.length)return false;
 let mismatch=0;for(let i=0;i<expected.length;i++)mismatch|=expected.charCodeAt(i)^provided.charCodeAt(i);return mismatch===0;
}
// Explicitly deny every unconfigured or foreign host; no public preview can write.
export async function forwardSiteLead(req:Request,env:LeadGatewayEnv){
 const url=new URL(req.url);
 if(url.protocol!=='https:'||!SITE_HOSTS.has(url.hostname)||url.pathname!==LEAD_PATH||url.search)return reply('NOT_FOUND',404);
 if(req.method!=='POST')return reply('METHOD_NOT_ALLOWED',405);
 if(req.headers.get('Origin')!==url.origin)return reply('ORIGIN_FORBIDDEN',403);
 if(env.RA_SITE_ENABLE_LEADS!=='true'||!env.RA_ERP_RUNTIME||!env.RA_ERP_LEAD_BRIDGE_TOKEN||env.RA_ERP_LEAD_BRIDGE_TOKEN.length<40)return reply('INTAKE_DISABLED',503);
 try{
  const payload=await boundedJson(req);
  if(typeof payload.turnstileToken!=='string'||!payload.turnstileToken||payload.turnstileToken.length>2048)return reply('VERIFICATION_REQUIRED',400);
  if(payload.website)return reply('INVALID_FIELDS',400);
  const r=await env.RA_ERP_RUNTIME.fetch(new Request(ERP+LEAD_PATH,{method:'POST',headers:{'Content-Type':'application/json','Origin':ERP,'X-RA-Lead-Bridge':env.RA_ERP_LEAD_BRIDGE_TOKEN,'X-RA-Site-Host':url.hostname,'X-RA-Lead-IP':(req.headers.get('CF-Connecting-IP')||'unknown').slice(0,80)},body:JSON.stringify(payload)}));
  // Never expose upstream details or echo PII.
  if(r.status===201)return Response.json({success:true},{status:201,headers:h});
  return reply('LEAD_NOT_CONFIRMED',r.status===429?429:r.status===400||r.status===403?400:503);
 }catch(e){return reply('LEAD_NOT_CONFIRMED',(e as Error).message==='TOO_LARGE'?413:400);}
}
// Best-effort per-isolate cap before invoking Siteverify. Cloudflare's global
// DDoS/rate protection is still required for hard quota guarantees.
const attempts=new Map<string,{count:number,until:number}>();
function verificationAllowed(ip:string){
 const time=Date.now();let item=attempts.get(ip);
 if(!item||item.until<=time){
  if(attempts.size>=2048){for(const [k,v] of attempts)if(v.until<=time)attempts.delete(k);if(attempts.size>=2048)return false;}
  item={count:0,until:time+60000};attempts.set(ip,item);
 }
 if(item.count>=10)return false;item.count++;return true;
}
export async function verifySiteLead(req:Request,env:{RA_ERP_ENABLE_SITE_LEADS?:string;RA_ERP_ENABLE_SERVER_WRITES?:string;RA_ERP_LEAD_BRIDGE_TOKEN?:string;RA_ERP_TURNSTILE_SECRET?:string},network:typeof fetch=fetch):Promise<Request|Response>{
 const url=new URL(req.url),site=req.headers.get('X-RA-Site-Host')||'';
 if(url.pathname!==LEAD_PATH||url.search||req.method!=='POST')return reply('NOT_FOUND',404);
 if(env.RA_ERP_ENABLE_SITE_LEADS!=='true'||env.RA_ERP_ENABLE_SERVER_WRITES!=='true'||!env.RA_ERP_TURNSTILE_SECRET)return reply('PUBLIC_INTAKE_DISABLED',404);
 if(!SITE_HOSTS.has(site)||req.headers.get('Origin')!==ERP||!bridgeTokenValid(env.RA_ERP_LEAD_BRIDGE_TOKEN,req.headers.get('X-RA-Lead-Bridge')))return reply('ACCESS_DENIED',403);
 try{
  const {turnstileToken, ...payload}=await boundedJson(req);
  if(typeof turnstileToken!=='string'||!turnstileToken||turnstileToken.length>2048||payload.website)return reply('INVALID_FIELDS',400);
  if(Object.keys(payload).some(k=>!['name','phone','email','address','serviceType','website'].includes(k)))return reply('INVALID_FIELDS',400);
  const ip=(req.headers.get('X-RA-Lead-IP')||'unknown').slice(0,80);
  if(!verificationAllowed(ip))return reply('RATE_LIMIT_EXCEEDED',429);
  const verification=await network('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.RA_ERP_TURNSTILE_SECRET,response:turnstileToken,...(ip!=='unknown'?{remoteip:ip}:{})})});
  if(!verification.ok)return reply('VERIFICATION_UNAVAILABLE',503);
  const result=await verification.json() as {success?:boolean,hostname?:string,action?:string};
  if(result.success!==true||result.hostname!==site||result.action!=='ra_lead')return reply('VERIFICATION_FAILED',403);
  return new Request(ERP+LEAD_PATH,{method:'POST',headers:{'Content-Type':'application/json','Origin':ERP,'CF-Connecting-IP':ip},body:JSON.stringify(payload)});
 }catch{return reply('LEAD_NOT_CONFIRMED',400);}
}
