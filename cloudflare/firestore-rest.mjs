// Native fetch-based adapter for the existing ERP server routes.
// Never imported by the read-only Pages build. No Google SDK / gRPC.
// Tokens are supplied by the server, not the client or this module.
const operators = {'==':'EQUAL','!=':'NOT_EQUAL','<':'LESS_THAN','<=':'LESS_THAN_OR_EQUAL','>':'GREATER_THAN','>=':'GREATER_THAN_OR_EQUAL','in':'IN','array-contains':'ARRAY_CONTAINS','array-contains-any':'ARRAY_CONTAINS_ANY'};
function fieldValue(v) {
  if (v === null) return {nullValue:null};
  if (typeof v === 'boolean') return {booleanValue:v};
  if (typeof v === 'number' && Number.isFinite(v)) return Number.isSafeInteger(v)?{integerValue:String(v)}:{doubleValue:v};
  if (typeof v === 'string') return {stringValue:v};
  if (v instanceof Date && Number.isFinite(+v)) return {timestampValue:v.toISOString()};
  if (Array.isArray(v)) return {arrayValue:{values:v.map(fieldValue)}};
  if (v && Object.getPrototypeOf(v) === Object.prototype) return {mapValue:{fields:fields(v)}};
  throw Error('UNSUPPORTED_FIRESTORE_VALUE');
}
const fields = v => Object.fromEntries(Object.entries(v).map(([k,x])=>[k,fieldValue(x)]));
function value(v) {
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) {
    const n=Number(v.integerValue); if(!Number.isSafeInteger(n)) throw Error('UNSAFE_FIRESTORE_INTEGER'); return n;
  }
  if ('doubleValue' in v) return v.doubleValue;
  if ('stringValue' in v) return v.stringValue;
  if ('timestampValue' in v) return new Date(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values||[]).map(value);
  if ('mapValue' in v) return decode(v.mapValue.fields||{});
  throw Error('UNSUPPORTED_FIRESTORE_VALUE');
}
const decode = fs => Object.fromEntries(Object.entries(fs).map(([k,v])=>[k,value(v)]));
const idOk = x => typeof x==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(x);
const fieldOk = x => typeof x==='string' && /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(x);
export function createFirestoreRest({projectId,databaseId,accessToken,network=fetch,mode='read-only'}) {
  if (!idOk(projectId) || !(idOk(databaseId)||databaseId==='(default)') || typeof accessToken!=='function') throw Error('INVALID_DATABASE_CONFIGURATION');
  // This candidate allows mutation only in a demo project using an injected
  // transport. Real writes remain disabled pending independent integration review.
  const writable=mode==='isolated-test' && projectId.startsWith('demo-') && network!==fetch;
  const database='projects/'+projectId+'/databases/'+databaseId;
  const documents=database+'/documents';
  const base='https://firestore.googleapis.com/v1/'+documents;
  async function call(suffix,method='GET',payload,missing=false) {
    const token=await accessToken();
    if(typeof token!=='string'||!token) throw Error('MISSING_BACKEND_TOKEN');
    const response=await network(base+suffix,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),...(payload===undefined?{}:{body:JSON.stringify(payload)})});
    if(missing&&response.status===404) return null;
    const result=await response.json();
    if(!response.ok) throw Object.assign(Error('FIRESTORE_REQUEST_FAILED'),{code:result?.error?.status||'UNKNOWN',status:response.status});
    return result;
  }
  function snapshot(doc,path) {
    const name=doc?.name;
    if(doc && (typeof name!=='string'||!name.startsWith(documents+'/'))) throw Error('INVALID_DOCUMENT_RESPONSE');
    return {id:path.split('/').at(-1),exists:!!doc,data:()=>doc?decode(doc.fields||{}):undefined};
  }
  function query(collectionId,filters=[],max,orders=[]) {
    const q={kind:'query',collectionId,filters,max,orders,
      where(field,op,v) {if(!fieldOk(field)||!Object.hasOwn(operators,op)) throw Error('INVALID_QUERY'); return query(collectionId,[...filters,{fieldFilter:{field:{fieldPath:field},op:operators[op],value:fieldValue(v)}}],max,orders);},
      limit(n){if(!Number.isInteger(n)||n<1||n>1000) throw Error('INVALID_LIMIT'); return query(collectionId,filters,n,orders);},
      orderBy(field,direction='asc'){if(!fieldOk(field)||!['asc','desc'].includes(direction)) throw Error('INVALID_ORDER'); return query(collectionId,filters,max,[...orders,{field:{fieldPath:field},direction:direction==='asc'?'ASCENDING':'DESCENDING'}]);},
      get:()=>readQuery(q)
    };return q;
  }
  async function readQuery(q,transaction) {
    const structuredQuery={from:[{collectionId:q.collectionId}],...(q.filters.length===1?{where:q.filters[0]}:q.filters.length>1?{where:{compositeFilter:{op:'AND',filters:q.filters}}}:{}),...(q.max?{limit:q.max}:{}),...(q.orders.length?{orderBy:q.orders}:{})};
    const rows=await call(':runQuery','POST',{structuredQuery,...(transaction?{transaction}:{})});
    if(!Array.isArray(rows)) throw Error('INVALID_QUERY_RESPONSE');
    const docs=rows.filter(x=>x.document).map(x=>snapshot(x.document,x.document.name));
    return {docs,size:docs.length,empty:docs.length===0,forEach:fn=>docs.forEach(fn)};
  }
  function ref(collectionId,id=crypto.randomUUID()) {
    if(!idOk(id)) throw Error('INVALID_DOCUMENT_ID');
    const path=collectionId+'/'+id;
    const r={kind:'doc',id,path,get:()=>readDoc(r),set:v=>commit([write('set',r,v)]),create:v=>commit([write('create',r,v)]),update:v=>commit([write('update',r,v)]),delete:()=>commit([write('delete',r)])};
    return r;
  }
  async function readDoc(r,transaction) {
    if(!transaction) return snapshot(await call('/'+r.path,'GET',undefined,true),r.path);
    const rows=await call(':batchGet','POST',{documents:[documents+'/'+r.path],transaction});
    if(!Array.isArray(rows)||rows.length!==1||!(rows[0].found||rows[0].missing===documents+'/'+r.path)) throw Error('INVALID_BATCH_RESPONSE');
    if(rows[0].found && rows[0].found.name!==documents+'/'+r.path) throw Error('INVALID_BATCH_DOCUMENT');
    return snapshot(rows[0].found,r.path);
  }
  function write(kind,r,v) {
    if(!r||r.kind!=='doc'||!r.path.split('/').every(idOk)||r.path.split('/').length!==2) throw Error('INVALID_DOCUMENT_REFERENCE');
    const name=documents+'/'+r.path;
    if(kind==='delete') return {delete:name};
    if(!v||Object.getPrototypeOf(v)!==Object.prototype) throw Error('INVALID_DOCUMENT_DATA');
    // Current ERP server methods update top-level fields only. Reject nested
    // field-path strings instead of incorrectly overwriting their parents.
    if(Object.keys(v).some(k=>!fieldOk(k)||k.includes('.'))) throw Error('UNSUPPORTED_FIELD_PATH');
    const out={update:{name,fields:fields(v)}};
    if(kind==='create') out.currentDocument={exists:false};
    if(kind==='update'){out.currentDocument={exists:true};out.updateMask={fieldPaths:Object.keys(v)};}
    return out;
  }
  function requireWrite(){if(!writable) throw Error('REAL_WRITES_NOT_ENABLED');}
  async function commit(writes,transaction) {requireWrite();return call(':commit','POST',{writes,...(transaction?{transaction}:{})});}
  return {collection(name){
    if(!idOk(name)) throw Error('INVALID_COLLECTION');
    return {...query(name),doc:id=>ref(name,id),add:async v=>{const r=ref(name);await r.create(v);return r;}};
  },async runTransaction(fn){
    requireWrite();
    for(let i=0;i<3;i++){
      const {transaction}=await call(':beginTransaction','POST',{options:{readWrite:{}}});
      if(typeof transaction!=='string'||!transaction) throw Error('INVALID_TRANSACTION');
      const writes=[];
      const get=r=>{if(writes.length) throw Error('READ_AFTER_WRITE');return r.kind==='doc'?readDoc(r,transaction):readQuery(r,transaction);};
      try {
        const result=await fn({get,create:(r,v)=>writes.push(write('create',r,v)),set:(r,v)=>writes.push(write('set',r,v)),update:(r,v)=>writes.push(write('update',r,v)),delete:r=>writes.push(write('delete',r))});
        await commit(writes,transaction);return result;
      }catch(e){
        try{await call(':rollback','POST',{transaction});}catch{}
        if(e.code!=='ABORTED'||i===2) throw e;
      }
    }
  }};
}
