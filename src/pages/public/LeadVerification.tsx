import {useEffect,useRef} from 'react';
type Turnstile={render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void;reset:(id:string)=>void};
const getTurnstile=()=> (window as Window & {turnstile?:Turnstile}).turnstile;
let loading:Promise<Turnstile>|undefined;
function load(){
 const ready=getTurnstile();if(ready)return Promise.resolve(ready);
 if(!loading)loading=new Promise<Turnstile>((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  script.onload=()=>{const t=getTurnstile();if(t)resolve(t);else reject(Error('VERIFICATION_UNAVAILABLE'));};
  script.onerror=()=>reject(Error('VERIFICATION_UNAVAILABLE'));document.head.appendChild(script);
 }).catch(e=>{loading=undefined;throw e;});
 return loading;
}
export default function LeadVerification({siteKey,onToken}:{siteKey:string,onToken:(token:string)=>void}){
 const container=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let cancelled=false,widget:string|undefined,instance:Turnstile|undefined;
  if(!siteKey)return;
  load().then(t=>{if(cancelled||!container.current)return;instance=t;widget=t.render(container.current,{sitekey:siteKey,action:'ra_lead',theme:'dark',callback:onToken,'expired-callback':()=>onToken(''),'error-callback':()=>onToken('')});}).catch(()=>onToken(''));
  return ()=>{cancelled=true;if(widget&&instance)instance.remove(widget);onToken('');};
 },[siteKey,onToken]);
 return siteKey?<div ref={container}/>:null;
}
