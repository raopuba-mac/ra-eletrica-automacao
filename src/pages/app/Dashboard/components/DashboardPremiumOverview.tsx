import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, FileText, Zap, CircleDollarSign, Sparkles, ArrowRight, Bot, CheckCircle2 } from 'lucide-react';
import { financialService } from '../../Financial/services/financialService';
import { calculateFinancialSummary } from '../../Financial/utils/financialUtils';
import type { DashboardStatsData, DashboardQuoteItem, DashboardOrderItem, DashboardClient, DashboardUpcomingEvent } from '../types/dashboard.types';

interface Props {
  stats: DashboardStatsData;
  quotes: DashboardQuoteItem[];
  orders: DashboardOrderItem[];
  clients: DashboardClient[];
  userId?: string;
  events: DashboardUpcomingEvent[];
}

export function DashboardPremiumOverview({ stats, quotes, orders, clients, userId, events }: Props) {
  const [received, setReceived] = useState<number | null>(null);
  useEffect(() => {
    setReceived(null);
    if (!userId) return;
    return financialService.subscribeToTransactions(userId, items => setReceived(calculateFinancialSummary(items).receivedMonth), () => setReceived(null));
  }, [userId]);
  const [period,setPeriod]=useState(6);
  const months = useMemo(() => {
    const now = new Date();
    return Array.from({ length: period }, (_, i) => {
      const start = new Date(now.getFullYear(), now.getMonth() - period + 1 + i, 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      const inMonth = (date: number | undefined) => typeof date === 'number' && date >= start.getTime() && date < end.getTime();
      return { key: start.toISOString(), label: start.toLocaleDateString('pt-BR', {month:'short'}).replace('.',''), quotes: quotes.filter(q=>inMonth(q.createdAt)).length, orders: orders.filter(o=>o.status==='completed' && inMonth(o.updatedAt || o.createdAt)).length };
    });
  }, [quotes, orders, period]);
  const max = Math.max(1, ...months.flatMap(m=>[m.quotes,m.orders]));
  const cards = [
    {Icon:Users,label:'Clientes',value:String(stats.clients),detail:'Cadastros ativos no painel',path:'/app/clients'},
    {Icon:FileText,label:'Orçamentos',value:String(quotes.length),detail:stats.quotes+' em análise',path:'/app/quotes'},
    {Icon:Zap,label:'Ordens de Serviço',value:String(stats.orders),detail:orders.filter(o=>o.status==='in_progress').length+' em andamento',path:'/app/orders'},
    {Icon:CircleDollarSign,label:'Faturamento',value:received===null?'—':received.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),detail:'Recebido neste mês',path:'/app/financial'}
  ];
  const dayKey=(date:Date)=>date.toLocaleDateString('en-CA');
  const today=dayKey(new Date());
  const todayEvents=events.filter(e=>dayKey(new Date(e.date))===today).slice(0,5);
  const recentOrders=[...orders].sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0)).slice(0,5);
  const recentClients=[...clients].sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0)).slice(0,5);
  const statusLabels:Record<string,{label:string;style:string}> = {
    in_progress:{label:'Em andamento',style:'bg-emerald-950 text-emerald-300'},
    completed:{label:'Concluída',style:'bg-emerald-950 text-emerald-300'},
    scheduled:{label:'Pendente',style:'bg-amber-950 text-amber-300'},
    cancelled:{label:'Cancelada',style:'bg-rose-950 text-rose-300'},
  };
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({Icon,label,value,detail,path})=><Link key={path} to={path} className="min-w-0 rounded-2xl border border-[#1E293B] bg-[#0D162C] p-4 shadow-lg hover:border-sky-500"><div className="flex items-center gap-2 text-xs font-semibold text-slate-300"><span className="rounded-lg bg-blue-600/20 p-2"><Icon className="h-4 w-4 text-sky-400"/></span>{label}</div><p className="mt-3 break-words text-xl font-black text-white sm:text-2xl">{value}</p><p className="mt-1 text-xs text-cyan-300">{detail}</p></Link>)}
    </div>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
      <section className="min-w-0 rounded-2xl border border-[#1E293B] bg-[#0D162C] p-5 ">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-bold text-white">Desempenho de Vendas</h2><select aria-label="Período do gráfico" value={period} onChange={e=>setPeriod(Number(e.target.value))} className="rounded-lg border border-sky-900 bg-[#081021] px-2 py-1.5 text-xs text-slate-200"><option value={3}>Últimos 3 meses</option><option value={6}>Últimos 6 meses</option><option value={12}>Últimos 12 meses</option></select></div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-300"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded bg-blue-500"/>Orçamentos</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded bg-cyan-400"/>OS concluídas</span></div>
        <div className="mt-5 grid gap-1 border-b border-sky-900/70 px-1" style={{gridTemplateColumns:"repeat("+period+",minmax(0,1fr))"}}>{months.map(m=><div key={m.key} className="flex flex-col items-center"><div className="flex h-32 w-full items-end justify-center gap-1" aria-label={m.label+': '+m.quotes+' orçamentos, '+m.orders+' OS concluídas'}><div title={m.quotes+' orçamentos'} className="w-[32%] max-w-7 rounded-t bg-gradient-to-t from-blue-700 to-blue-400" style={{height:m.quotes/max*100+'%'}}/><div title={m.orders+' OS concluídas'} className="w-[32%] max-w-7 rounded-t bg-gradient-to-t from-cyan-700 to-cyan-300" style={{height:m.orders/max*100+'%'}}/></div><span className="my-2 text-xs capitalize text-slate-400">{m.label}</span></div>)}</div>
        <p className="mt-2 text-[11px] text-slate-400">Orçamentos por criação; OS concluídas por última atualização.</p>
      </section>
      <section className="relative isolate flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-sky-500/70 bg-gradient-to-br from-[#102650] to-[#091729] p-5 shadow-[0_0_22px_#2563eb30] ">
        <div className="pointer-events-none absolute -right-8 bottom-12 -z-10 h-36 w-36 rounded-full bg-blue-600/20 blur-2xl"/>
        <div><div className="flex flex-wrap items-center gap-2 text-sky-300"><Sparkles className="h-5 w-5"/><h2 className="text-base font-bold text-white">Copiloto Comercial IA</h2><span className="rounded-full bg-sky-400/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">Novo</span></div><p className="mt-2 text-xs text-slate-300">Seu assistente inteligente para mais vendas.</p><div className="mt-4 flex items-center gap-2"><div className="flex-1 space-y-2.5 text-xs text-slate-200">{['Analisa seus orçamentos','Sugere oportunidades','Ajuda a converter mais clientes'].map(label=><p key={label} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-sky-400"/>{label}</p>)}</div><Bot className="hidden h-12 w-12 shrink-0 text-sky-400 drop-shadow-[0_0_12px_#38bdf8] sm:block lg:hidden xl:block"/></div></div>
        <button type="button" onClick={()=>document.getElementById('commercial-copilot')?.scrollIntoView({behavior:'smooth',block:'start'})} className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-3 py-3 text-xs font-bold text-white">Conversar com o Copiloto <ArrowRight className="h-4 w-4 shrink-0"/></button>
      </section>
    </div>
    <div className="grid gap-3 lg:grid-cols-3">
      <section className="min-w-0 rounded-2xl border border-[#1E293B] bg-[#0D162C] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold text-white">Agendamentos de Hoje</h2><Link to="/app/agenda" className="rounded-md bg-blue-600/20 px-2 py-1 text-[10px] font-bold text-sky-300">Ver agenda</Link></div><div className="mt-3 space-y-2">{todayEvents.map((event,index)=><Link to="/app/agenda" key={event.id} className="flex items-center gap-2 rounded-lg bg-[#081526] p-2.5"><span className={'h-9 w-1 shrink-0 rounded-full '+['bg-rose-400','bg-amber-400','bg-blue-400','bg-violet-400'][index%4]}/><span className="shrink-0 text-xs font-bold text-slate-200">{event.time||new Date(event.date).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{event.title}</p><p className="truncate text-[11px] text-slate-400">{event.description||'Compromisso'}</p></div></Link>)}</div>{todayEvents.length===0&&<p className="mt-3 text-xs text-slate-400">Nenhum agendamento para hoje.</p>}</section>
      <section className="min-w-0 rounded-2xl border border-[#1E293B] bg-[#0D162C] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold text-white">Últimas Ordens de Serviço</h2><Link to="/app/orders" className="rounded-md bg-blue-600/20 px-2 py-1 text-[10px] font-bold text-sky-300">Ver todas</Link></div><div className="mt-3 space-y-2">{recentOrders.map(order=>{const status=statusLabels[order.status||'']||{label:'Pendente',style:'bg-amber-950 text-amber-300'};return <Link to="/app/orders" key={order.id} className="flex items-center gap-2 rounded-lg bg-[#081526] p-2.5"><span className="h-9 w-1 shrink-0 rounded-full bg-sky-500"/><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{order.description||'Ordem de serviço'}</p><p className="truncate text-[11px] text-slate-400">{clients.find(c=>c.id===order.clientId)?.name||'Cliente'}</p></div><span className={'shrink-0 rounded-md px-1.5 py-1 text-[9px] font-semibold '+status.style}>{status.label}</span></Link>})}</div>{recentOrders.length===0&&<p className="mt-3 text-xs text-slate-400">Nenhuma OS cadastrada.</p>}</section>
      <section className="min-w-0 rounded-2xl border border-[#1E293B] bg-[#0D162C] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold text-white">Últimos Clientes</h2><Link to="/app/clients" className="rounded-md bg-blue-600/20 px-2 py-1 text-[10px] font-bold text-sky-300">Ver todos</Link></div><div className="mt-3 space-y-2">{recentClients.map(c=><Link key={c.id} to="/app/clients" className="flex items-center gap-2 rounded-lg bg-[#081526] p-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-700 text-xs font-bold text-white">{(c.name||'C').slice(0,1).toUpperCase()}</span><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-200">{c.name||'Cliente'}</p><p className="truncate text-[10px] text-slate-400">{orders.some(o=>o.clientId===c.id&&o.status==='in_progress')?'OS em andamento':quotes.some(q=>q.clientId===c.id&&q.status==='pending')?'Orçamento em análise':'Cliente cadastrado'}</p></div></Link>)}</div>{recentClients.length===0&&<p className="mt-3 text-xs text-slate-400">Nenhum cliente cadastrado.</p>}</section>
    </div>
  </div>;
}
