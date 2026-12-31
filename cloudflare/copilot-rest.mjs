// Single, bounded Gemini REST request. No automatic fallback or retry.
// No names, contact details, raw prompts or descriptions leave the ERP.
// Original names/phones are restored locally from the authenticated payload.
const metrics=['leadsNew','leadsContacted','leadsConverted','leadsTotal','quotesPending','quotesApproved','quotesRejected','quotesTotal','inNegotiationValue','conversionRate'];
const num=x=>typeof x==='number'&&Number.isFinite(x)?Math.max(0,Math.min(1e9,x)):0;
const short=(x,max=300)=>typeof x==='string'?x.slice(0,max):'';
const states=new Set(['new','contacted','converted','lost','pending','approved','rejected','scheduled','in_progress','completed','cancelled']);
const status=x=>states.has(x)?x:'unknown';
const system='Você é o Copiloto Comercial do RA ERP. Analise somente dados fornecidos, em português brasileiro. Sugira prioridades, oportunidades e mensagens de acompanhamento gentis com base em status e valores; não invente preços, datas, nomes ou acordos. Não altere registros, não envie mensagens. Use exclusivamente os identificadores anônimos fornecidos nos campos targetId. Nas mensagens use saudação genérica, sem nomes, telefones ou dados pessoais. Respeite a situação informada e sugira ações manuais. Retorne apenas JSON.';
const str={type:'STRING'};
const obj=(props,required=Object.keys(props))=>({type:'OBJECT',properties:props,required});
const arr=items=>({type:'ARRAY',items});
const schema=obj({summary:str,priorities:arr(obj({level:{type:'STRING',enum:['high','medium','low']},title:str,reason:str,suggestedAction:str})),opportunities:arr(obj({title:str,description:str})),nextActions:arr(obj({title:str,description:str})),suggestedMessages:arr(obj({targetId:str,message:str}))});
export async function analyzeCopilot({payload,key,network=fetch}){
  if(typeof key!=='string'||!key)throw Error('GEMINI_NOT_CONFIGURED');
  if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error('INVALID_PAYLOAD');
  const targets=new Map();
  const collect=(kind,input,limit)=> (Array.isArray(input)?input:[]).slice(0,limit).map((x,i)=>{
    const alias=kind+String(i+1);
    if(!x||typeof x!=='object')x={};
    targets.set(alias,{targetId:short(x.id,128),targetName:short(x.name||x.clientName,80)||'Cliente',type:kind==='lead'?'lead':'quote',phone:short(x.phone,40)});
    return {alias,status:status(x.status),...(kind==='quote'?{totalAmount:num(x.totalAmount)}:{})};
  });
  const context={metrics:Object.fromEntries(metrics.map(k=>[k,num(payload.metrics?.[k])])),leads:collect('lead',payload.leads,10),quotes:collect('quote',payload.quotes,10),orders:(Array.isArray(payload.activeOrders)?payload.activeOrders:[]).slice(0,5).map(x=>({status:status(x?.status)}))};
  // The free-tier candidate deliberately omits customPrompt (may contain
  // personal information); keep the UI contract and disclose this limitation.
  const r=await network('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',{
    method:'POST',headers:{'x-goog-api-key':key,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(25000),
    body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{parts:[{text:JSON.stringify(context)}]}],generationConfig:{temperature:0.2,maxOutputTokens:1800,thinkingConfig:{thinkingLevel:'MINIMAL'},responseMimeType:'application/json',responseSchema:schema}})
  });
  if(!r.ok)throw Object.assign(Error('GEMINI_REQUEST_FAILED'),{status:r.status});
  const candidate=(await r.json())?.candidates?.[0];
  if(candidate?.finishReason!=='STOP')throw Error('GEMINI_INCOMPLETE_RESPONSE');
  const output=(candidate.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
  let result;try{result=JSON.parse(output);}catch{throw Error('GEMINI_INVALID_RESPONSE');}
  if(typeof result?.summary!=='string'||!['priorities','opportunities','nextActions','suggestedMessages'].every(k=>Array.isArray(result[k])))throw Error('GEMINI_INVALID_RESPONSE');
  const pairs=key=>result[key].slice(0,6).filter(x=>typeof x?.title==='string'&&typeof x?.description==='string').map(x=>({title:short(x.title,120),description:short(x.description,300)}));
  return {summary:short(result.summary,600),priorities:result.priorities.slice(0,6).filter(x=>['high','medium','low'].includes(x?.level)&&['title','reason','suggestedAction'].every(k=>typeof x[k]==='string')).map(x=>({level:x.level,title:short(x.title,120),reason:short(x.reason),suggestedAction:short(x.suggestedAction)})),opportunities:pairs('opportunities'),nextActions:pairs('nextActions'),suggestedMessages:result.suggestedMessages.slice(0,10).filter(x=>targets.has(x?.targetId)&&typeof x?.message==='string').map(x=>({...targets.get(x.targetId),message:short(x.message,500)}))};
}
