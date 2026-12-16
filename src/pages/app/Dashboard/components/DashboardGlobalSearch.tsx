import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../../../lib/firebase';

type Result = { id:string; label:string; detail:string; path:string };
const normalize = (value:unknown) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export function DashboardGlobalSearch({userId}:{userId?:string}) {
  const [term,setTerm]=useState('');
  const [results,setResults]=useState<Result[]>([]);
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const request=useRef(0);
  async function search(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const needle=normalize(term.trim());
    if(!userId||needle.length<2)return;
    const ticket=++request.current;
    setOpen(true);setBusy(true);setError(false);setResults([]);
    try {
      const [clients,quotes,orders]=await Promise.all(['clients','quotes','serviceOrders'].map(name=>getDocs(query(collection(db,name),where('userId','==',userId)))));
      if(ticket!==request.current)return;
      const names=new Map(clients.docs.map(d=>[d.id,String(d.data().name||'Cliente')]));
      const hits:Result[]=[];
      clients.docs.forEach(d=>{const c=d.data();if(normalize([c.name,c.phone,c.email,d.id].join(' ')).includes(needle))hits.push({id:'client-'+d.id,label:String(c.name||'Cliente'),detail:'Cliente',path:'/app/clients'});});
      quotes.docs.forEach(d=>{const q=d.data();const name=String(q.clientName||names.get(q.clientId)||'Cliente');if(normalize([name,q.description,d.id].join(' ')).includes(needle))hits.push({id:'quote-'+d.id,label:name,detail:'Orçamento',path:'/app/quotes'});});
      orders.docs.forEach(d=>{const o=d.data();const name=String(names.get(o.clientId)||'Cliente');if(normalize([name,o.description,d.id].join(' ')).includes(needle))hits.push({id:'os-'+d.id,label:String(o.description||'Ordem de serviço'),detail:'OS • '+name,path:'/app/orders'});});
      setResults(hits.slice(0,15));
    }catch{if(ticket===request.current)setError(true);}
    finally{if(ticket===request.current)setBusy(false);}
  }
  function close(){request.current++;setOpen(false);setBusy(false);}
  return <div className="relative min-w-0 flex-1 max-w-xl">
    <form onSubmit={search} className="flex items-center gap-2 rounded-lg border border-sky-900/60 bg-[#0b1b30] px-2.5 py-1.5">
      <Search className="h-4 w-4 shrink-0 text-slate-400"/>
      <input value={term} onChange={e=>{setTerm(e.target.value);if(open)close();}} onKeyDown={e=>{if(e.key==='Escape')close();}} placeholder="Buscar clientes, orçamentos, OS..." aria-label="Buscar clientes, orçamentos e ordens de serviço" className="min-w-0 flex-1 bg-transparent py-1 text-xs text-white outline-none placeholder:text-slate-400 sm:text-sm"/>
      <button type="submit" disabled={!userId||term.trim().length<2||busy} className="rounded-md bg-blue-600 px-2 py-1.5 text-[10px] font-bold text-white disabled:opacity-40 sm:text-xs">Buscar</button>
    </form>
    {open&&<div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[55dvh] overflow-y-auto rounded-xl border border-sky-900 bg-[#0b1b30] p-3 shadow-2xl">
      <div className="mb-2 flex items-center justify-between"><p className="text-xs font-bold text-sky-300">Resultados da busca</p><button type="button" onClick={close} aria-label="Fechar busca"><X className="h-4 w-4 text-slate-300"/></button></div>
      {busy?<p role="status" className="p-2 text-xs text-slate-300">Buscando...</p>:error?<p role="alert" className="p-2 text-xs text-rose-300">Não foi possível consultar os registros.</p>:results.length===0?<p className="p-2 text-xs text-slate-300">Nenhum registro encontrado.</p>:results.map(r=><Link key={r.id} to={r.path} onClick={close} className="block rounded-lg border-b border-sky-900/40 p-2 hover:bg-sky-950"><p className="truncate text-sm font-semibold text-white">{r.label}</p><p className="text-xs text-slate-400">{r.detail} · abrir módulo</p></Link>)}
    </div>}
  </div>;
}
