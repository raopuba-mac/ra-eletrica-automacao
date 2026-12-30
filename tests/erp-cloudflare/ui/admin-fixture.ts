// COPIED only in the disposable CI checkout. Never a production adapter.
const data = new Map<string, any>([
  ['site_settings/public_config',{ownerId:'ui-owner',userId:'ui-owner'}],
  ['users/ui-owner', {email:'ui-owner@example.invalid'}],
  ['clients/ui-client', {userId:'ui-owner',name:'Cliente Fictício UI'}],
  ['serviceOrders/ui-order',{userId:'ui-owner',clientId:'ui-client',status:'completed',description:'Instalação fictícia',finalPrice:'150',shareToken:'synthetic-order-token-1234',photos:[],photosAfter:[]}],
  ['testimonials/ui-review',{userId:'ui-owner',name:'Avaliação Fictícia',location:'Cidade fictícia',rating:5,comment:'Serviço fictício para o teste.',status:'pending',createdAt:1,updatedAt:1}]
]);
const snap = (path:string) => ({id:path.split('/').at(-1),exists:data.has(path),data:()=>data.get(path)});
const ref = (path:string) => ({path,id:path.split('/').at(-1),get:async()=>snap(path)});
const query = (name:string, filters:any[]=[]):any => ({
  where:(field:string,op:string,value:any) => {if(op!=='==')throw Error('TEST_ONLY_QUERY');return query(name,[...filters,[field,value]]);},
  get:async()=>({docs:[...data.keys()].filter(p=>p.startsWith(name+'/')&&filters.every(([k,v])=>data.get(p)?.[k]===v)).map(snap)})
});
export function getServerDb():any {
  return {
    collection:(name:string)=>({...query(name),doc:(id?:string)=>ref(name+'/'+(id??crypto.randomUUID())),add:async(value:any)=>{const r=ref(name+'/'+crypto.randomUUID());data.set(r.path,value);return r;}}),
    runTransaction:async(fn:any)=>fn({get:(r:any)=>r.get(),create:(r:any,v:any)=>data.set(r.path,v),set:(r:any,v:any)=>data.set(r.path,v),update:(r:any,v:any)=>data.set(r.path,{...data.get(r.path),...v}),delete:(r:any)=>data.delete(r.path)})
  };
}
export function getServerAuth():any {
  return {
    verifyIdToken:async(token:string)=>{
      // These two sentinel tokens are confined to the loopback-only Worker.
      if(token==='synthetic-owner-token')return {uid:'ui-owner',email:'ui-owner@example.invalid'};
      if(token==='synthetic-other-token')return {uid:'ui-other',email:'ui-other@example.invalid'};
      // Browser sign-in uses a real emulated Auth session, checked against loopback only.
      const res=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
      if(!res.ok)throw Error('INVALID_EMULATOR_TOKEN');
      const u=(await res.json() as any).users?.[0];
      if(!['ui-owner','ui-other'].includes(u?.localId))throw Error('INVALID_EMULATOR_UID');
      return {uid:u.localId,email:u.email};
    },
    getUser:async(uid:string)=>({uid,disabled:false,emailVerified:true,customClaims:{role:'authenticated'}}),
    setCustomUserClaims:async()=>{throw Error('NO_REAL_CLAIM_WRITES');}
  };
}
