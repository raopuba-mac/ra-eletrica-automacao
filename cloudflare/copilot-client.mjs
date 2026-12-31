// Keep identifying information in the browser. The same-origin server gets
// only bounded statistics and opaque target aliases. No free text leaves the UI.
const allowedMetrics=['leadsNew','leadsContacted','leadsConverted','leadsTotal','quotesPending','quotesApproved','quotesRejected','quotesTotal','inNegotiationValue','conversionRate'];
const allowedStates=new Set(['new','contacted','converted','lost','pending','approved','rejected','scheduled','in_progress','completed','cancelled']);
const n=x=>typeof x==='number'&&Number.isFinite(x)?Math.max(0,Math.min(x,1e9)):0;
const state=x=>allowedStates.has(x)?x:'unknown';
const str=(x,max)=>typeof x==='string'?x.slice(0,max):'';
export async function requestCommercialAnalysis({payload,idToken,network=fetch}){
  if(!idToken)throw Error('Sessão expirada. Faça login novamente.');
  const localTargets=new Map();
  const collect=(kind,items,limit)=>(Array.isArray(items)?items:[]).slice(0,limit).map((item,i)=>{
    const id=kind+'-'+(i+1);
    localTargets.set(id,{targetId:str(item?.id,128),targetName:str(item?.name||item?.clientName,80)||'Cliente',type:kind,phone:str(item?.phone,40)});
    return {id,status:state(item?.status),...(kind==='quote'?{totalAmount:n(item?.totalAmount)}:{})};
  });
  const safe={metrics:Object.fromEntries(allowedMetrics.map(k=>[k,n(payload.metrics?.[k])])),
    leads:collect('lead',payload.leads,10),quotes:collect('quote',payload.quotes,10),
    activeOrders:(Array.isArray(payload.activeOrders)?payload.activeOrders:[]).slice(0,5).map(x=>({status:state(x?.status)}))};
  const response=await network('/api/chat/commercial-copilot',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+idToken},body:JSON.stringify(safe),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(35000)});
  if(!response.ok){
    if(response.status===429)throw Error('Limite temporário do Copiloto. Aguarde antes de tentar novamente.');
    if([401,403].includes(response.status))throw Error('Copiloto indisponível neste ambiente ou sessão não autorizada.');
    throw Error('Copiloto temporariamente indisponível. Não foi realizada nova tentativa automática.');
  }
  const result=await response.json();
  if(typeof result?.summary!=='string'||!['priorities','opportunities','nextActions','suggestedMessages'].every(k=>Array.isArray(result[k])))throw Error('Resposta inválida do Copiloto.');
  return {...result,suggestedMessages:result.suggestedMessages.filter(m=>localTargets.has(m?.targetId)&&typeof m?.message==='string').map(m=>({...localTargets.get(m.targetId),message:m.message}))};
}
