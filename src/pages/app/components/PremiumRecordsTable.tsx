import { Fragment, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronRight, Search, SlidersHorizontal } from 'lucide-react';

export type RecordRow = { id:string; number:string; client:string; value:ReactNode; status:string; date:string; timestamp:number; searchText:string; details:()=>ReactNode };
export type StatusOption = { value:string; label:string; color?:string };
export const QUOTE_STATUSES:StatusOption[]=[{value:'all',label:'Todos'},{value:'pending',label:'Em análise',color:'bg-blue-950 text-sky-300'},{value:'approved',label:'Aprovados',color:'bg-emerald-950 text-emerald-300'},{value:'rejected',label:'Reprovados',color:'bg-rose-950 text-rose-300'}];
export const ORDER_STATUSES:StatusOption[]=[{value:'all',label:'Todas'},{value:'in_progress',label:'Em andamento',color:'bg-emerald-950 text-emerald-300'},{value:'completed',label:'Concluídas',color:'bg-blue-950 text-sky-300'},{value:'scheduled',label:'Pendentes',color:'bg-amber-950 text-amber-300'},{value:'cancelled',label:'Canceladas',color:'bg-rose-950 text-rose-300'}];
const singular:Record<string,string>={approved:'Aprovado',rejected:'Reprovado',completed:'Concluída',scheduled:'Pendente',cancelled:'Cancelada'};
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function recordDate(value?:number|string) {
  if(!value)return '—';
  const date=new Date(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value+'T12:00:00':value);
  return Number.isFinite(date.getTime())?date.toLocaleDateString('pt-BR'):'—';
}
export function PremiumRecordsTable({rows,statuses,searchPlaceholder,valueLabel,dateLabel,loading=false}:{rows:RecordRow[];statuses:StatusOption[];searchPlaceholder:string;valueLabel:string;dateLabel:string;loading?:boolean}){
  const [status,setStatus]=useState('all');
  const [term,setTerm]=useState('');
  const [filters,setFilters]=useState(false);
  const [sort,setSort]=useState('new');
  const [expanded,setExpanded]=useState<string|null>(null);
  const needle=normalize(term);
  const visible=rows.filter(r=>(status==='all'||r.status===status)&&normalize(r.number+' '+r.client+' '+r.searchText).includes(needle)).sort((a,b)=>sort==='client'?a.client.localeCompare(b.client,'pt-BR'):sort==='old'?a.timestamp-b.timestamp:b.timestamp-a.timestamp);
  return <section className="min-w-0 rounded-xl border border-[#1E293B] bg-[#081021] p-3 sm:p-4">
    <div aria-label="Filtrar por status" className="flex flex-wrap gap-1.5 rounded-lg border border-[#1E293B] bg-[#0D162C] p-1.5">{statuses.map(s=><button type="button" key={s.value} aria-pressed={s.value===status} onClick={()=>setStatus(s.value)} className={'rounded-md px-3 py-2 text-xs font-semibold transition '+(s.value===status?'bg-blue-600 text-white shadow-sm shadow-blue-500/30':'text-slate-300 hover:bg-sky-950')}>{s.label}</button>)}</div>
    <div className="my-3 flex flex-wrap gap-2"><label className="flex min-w-[160px] flex-1 items-center gap-2 rounded-lg border border-[#1E293B] bg-[#0D162C] px-3"><Search className="h-4 w-4 shrink-0 text-slate-400"/><input value={term} onChange={e=>setTerm(e.target.value)} aria-label={searchPlaceholder} placeholder={searchPlaceholder} className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-slate-400"/></label><button type="button" aria-expanded={filters} onClick={()=>setFilters(!filters)} className="flex items-center gap-2 rounded-lg border border-[#1E293B] bg-[#0D162C] px-3 text-xs font-semibold text-slate-200"><SlidersHorizontal className="h-4 w-4"/>Filtros</button></div>
    {filters&&<div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-[#1E293B] p-3 text-xs text-slate-300"><label>Ordenar por <select value={sort} onChange={e=>setSort(e.target.value)} className="ml-2 rounded border border-sky-900 bg-[#0D162C] p-2 text-white"><option value="new">Mais recentes</option><option value="old">Mais antigos</option><option value="client">Cliente A–Z</option></select></label><button type="button" onClick={()=>{setTerm('');setStatus('all');setSort('new');}} className="font-bold text-sky-300">Limpar filtros</button></div>}
    <div className="overflow-x-auto rounded-lg border border-[#1E293B]"><table className="w-full min-w-[650px] border-collapse text-left text-xs"><thead className="bg-[#0D162C] text-slate-300"><tr>{['Nº','Cliente',valueLabel,'Status',dateLabel,'Ação'].map(t=><th key={t} scope="col" className="px-3 py-3 font-semibold">{t}</th>)}</tr></thead><tbody className="divide-y divide-[#1E293B]">{visible.map(r=>{const option=statuses.find(s=>s.value===r.status);return <Fragment key={r.id}><tr className="bg-[#081021] hover:bg-[#102237]"><td className="whitespace-nowrap px-3 py-3 font-bold text-sky-200">{r.number}</td><td className="px-3 py-3 font-semibold text-white">{r.client}</td><td className="max-w-[220px] px-3 py-3 text-slate-200"><div className="truncate">{r.value}</div></td><td className="px-3 py-3"><span className={'whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold '+(option?.color||'bg-slate-800 text-slate-300')}>{singular[r.status]||option?.label||r.status||'—'}</span></td><td className="whitespace-nowrap px-3 py-3 text-slate-300">{r.date}</td><td className="px-3 py-3"><button type="button" aria-expanded={expanded===r.id} aria-label={'Detalhes de '+r.number} onClick={()=>setExpanded(expanded===r.id?null:r.id)} className="rounded-md border border-sky-900 p-2 text-sky-300 hover:bg-blue-700 hover:text-white"><ChevronRight className={'h-4 w-4 transition-transform '+(expanded===r.id?'rotate-90':'')}/></button></td></tr>{expanded===r.id&&<tr><td colSpan={6} className="bg-[#0D162C] p-3">{r.details()}</td></tr>}</Fragment>})}{visible.length===0&&<tr><td colSpan={6} className="py-12 text-center text-slate-400" role="status">{loading?'Sincronizando registros...':'Nenhum registro encontrado.'}</td></tr>}</tbody></table></div>
    <p className="mt-3 text-xs text-slate-400">{visible.length} de {rows.length} registros · abra a seta para acessar detalhes e ações.</p>
  </section>;
}
