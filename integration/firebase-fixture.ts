// Dedicated loopback build only. Never imports the Firebase SDK, credentials or
// the production configuration. State resets with a new browser document.
if (!['127.0.0.1','localhost'].includes(window.location.hostname)) throw Error('ERP_FIXTURE_LOOPBACK_ONLY');
const uid='fixture-owner';
const now=Date.now();
const enc=(value:any)=>btoa(JSON.stringify(value)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
const seconds=Math.floor(now/1000);
const token=enc({alg:'RS256',typ:'JWT'})+'.'+enc({sub:uid,aud:'demo-ra-integration',iss:'https://securetoken.google.com/demo-ra-integration',iat:seconds-10,auth_time:seconds-10,exp:seconds+3600})+'.fixture';
const user={uid,email:'teste@example.invalid',displayName:'Renan Fictício',photoURL:null,getIdToken:async()=>token,getIdTokenResult:async()=>({token,claims:{role:'authenticated'}})};
export const auth:any={currentUser:sessionStorage.getItem('ra-fixture-login')==='1'?user:null};
export const db:any={fixture:true};
export const storage:any={fixture:true};
export type User=any;
const authListeners=new Set<(u:any)=>void>();
export function onAuthStateChanged(_a:any,fn:(u:any)=>void){authListeners.add(fn);queueMicrotask(()=>fn(auth.currentUser));return ()=>authListeners.delete(fn);}
export class GoogleAuthProvider{}
export async function signInWithPopup(){auth.currentUser=user;sessionStorage.setItem('ra-fixture-login','1');authListeners.forEach(fn=>fn(user));return {user};}
export async function signOut(){auth.currentUser=null;sessionStorage.removeItem('ra-fixture-login');authListeners.forEach(fn=>fn(null));}

const own=(v:any)=>({userId:uid,createdAt:now,updatedAt:now,...v});
const tables:Record<string,Record<string,any>>={
  users:{[uid]:own({name:'Renan Fictício',email:user.email,companyName:'RA — teste fictício'})},
  site_settings:{public_config:own({ownerId:uid,companyName:'RA — teste fictício'})},
  clients:{'fixture-client':own({name:'CLIENTE FICTÍCIO',phone:'00000000000',email:'teste@example.invalid',address:'Endereço fictício'})},
  quotes:{'fixture-quote':own({clientId:'fixture-client',clientName:'CLIENTE FICTÍCIO',description:JSON.stringify({items:[{id:'i1',name:'Instalação fictícia',quantity:1,price:1200}],remarks:'Fictício',photos:[],discount:0}),status:'pending',totalAmount:1200})},
  serviceOrders:{'fixture-order':own({clientId:'fixture-client',description:'Ordem fictícia',status:'scheduled',scheduledDate:'2027-01-15',scheduledTime:'10:00',finalPrice:'1200',photos:[],photosAfter:[]})},
  leads:{'fixture-lead':own({name:'LEAD FICTÍCIO',phone:'00000000000',status:'new',serviceType:'Teste de instalação'})},
  agenda:{},financial_transactions:{},services:{},portfolio:{},testimonials:{},notification_events:{},push_subscriptions:{},
};
const t=(name:string)=>tables[name]??(tables[name]={});
const clone=(x:any)=>x===undefined?undefined:structuredClone(x);
const snap=(name:string,id:string)=>({id,ref:{name,id},exists:()=>Object.hasOwn(t(name),id),data:()=>clone(t(name)[id])});
export function collection(_db:any,name:string){return {name,clauses:[]};}
export function doc(ref:any,name?:string,id?:string){return id!==undefined?{name,id}:{name:ref.name,id:name??crypto.randomUUID()};}
export function where(field:string,op:string,value:any){return {kind:'where',field,op,value};}
export function orderBy(field:string,direction='asc'){return {kind:'order',field,direction};}
export function limit(n:number){return {kind:'limit',n};}
export function query(ref:any,...clauses:any[]){return {...ref,clauses:[...(ref.clauses||[]),...clauses]};}
const testWhere=(row:any,c:any)=>{
  const val=row[c.field];switch(c.op){case '==':return val===c.value;case '!=':return val!==c.value;case 'in':return c.value.includes(val);case '<':return val<c.value;case '<=':return val<=c.value;case '>':return val>c.value;case '>=':return val>=c.value;case 'array-contains':return Array.isArray(val)&&val.includes(c.value);default:throw Error('Unsupported query in fixture');}
};
function querySnap(q:any){
  let rows=Object.entries(t(q.name));
  for(const c of q.clauses||[]){if(c.kind==='where')rows=rows.filter(([,row])=>testWhere(row,c));if(c.kind==='order')rows.sort((a,b)=>(a[1][c.field]>b[1][c.field]?1:a[1][c.field]<b[1][c.field]?-1:0)*(c.direction==='desc'?-1:1));if(c.kind==='limit')rows=rows.slice(0,c.n);}
  const docs=rows.map(([id])=>snap(q.name,id));return {docs,size:docs.length,empty:docs.length===0,forEach:(fn:any)=>docs.forEach(fn),docChanges:()=>[]};
}
export async function getDoc(r:any){return snap(r.name,r.id);}
export const getDocFromServer=getDoc;
export async function getDocs(r:any){return querySnap(r);}
export const getDocsFromServer=getDocs;
export type Unsubscribe=()=>void;
const listeners=new Set<()=>void>();
export function onSnapshot(r:any,fn:any){const fire=()=>fn(r.id?snap(r.name,r.id):querySnap(r));listeners.add(fire);queueMicrotask(fire);return ()=>listeners.delete(fire);}
const notify=()=>listeners.forEach(fn=>queueMicrotask(fn));
const deleted='__RA_FIXTURE_DELETE_FIELD__';export function deleteField(){return deleted;}
export async function setDoc(r:any,value:any,opts?:any){const next=opts?.merge?{...t(r.name)[r.id],...clone(value)}:clone(value);for(const k of Object.keys(next))if(next[k]===deleted)delete next[k];t(r.name)[r.id]=next;notify();}
export async function addDoc(r:any,value:any){const id='fixture-'+crypto.randomUUID();await setDoc({name:r.name,id},value);return {id};}
export async function updateDoc(r:any,v:any){if(!t(r.name)[r.id])throw Error('Fixture document missing');return setDoc(r,v,{merge:true});}
export async function deleteDoc(r:any){delete t(r.name)[r.id];notify();}
export async function runTransaction(_db:any,fn:any){const pending:(()=>Promise<any>)[]=[];const result=await fn({get:getDoc,set:(r:any,v:any,o:any)=>pending.push(()=>setDoc(r,v,o)),update:(r:any,v:any)=>pending.push(()=>updateDoc(r,v)),delete:(r:any)=>pending.push(()=>deleteDoc(r))});for(const f of pending)await f();return result;}
export async function disableNetwork(){}export async function enableNetwork(){}
export function ref(_s:any,path:string){return {path};}
export async function uploadBytes(){throw Error('Firebase Storage is blocked in the fixture');}
export async function getDownloadURL(){throw Error('Firebase Storage is blocked in the fixture');}
export async function deleteObject(){throw Error('Firebase Storage is blocked in the fixture');}
