import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, FileText, Zap, CircleDollarSign, Sparkles, ArrowRight } from 'lucide-react';
import { financialService } from '../../Financial/services/financialService';
import { calculateFinancialSummary } from '../../Financial/utils/financialUtils';
import type { DashboardStatsData, DashboardQuoteItem, DashboardOrderItem, DashboardClient } from '../types/dashboard.types';

interface Props {
  stats: DashboardStatsData;
  quotes: DashboardQuoteItem[];
  orders: DashboardOrderItem[];
  clients: DashboardClient[];
  userId?: string;
}

export function DashboardPremiumOverview({ stats, quotes, orders, clients, userId }: Props) {
  const [received, setReceived] = useState<number | null>(null);
  useEffect(() => {
    setReceived(null);
    if (!userId) return;
    return financialService.subscribeToTransactions(userId, items => setReceived(calculateFinancialSummary(items).receivedMonth), () => setReceived(null));
  }, [userId]);
  const months = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const start = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      const inMonth = (date: number | undefined) => typeof date === 'number' && date >= start.getTime() && date < end.getTime();
      return { key: start.toISOString(), label: start.toLocaleDateString('pt-BR', {month:'short'}).replace('.',''), quotes: quotes.filter(q=>inMonth(q.createdAt)).length, orders: orders.filter(o=>o.status==='completed' && inMonth(o.updatedAt || o.createdAt)).length };
    });
  }, [quotes, orders]);
  const max = Math.max(1, ...months.flatMap(m=>[m.quotes,m.orders]));
  const cards = [
    {Icon:Users,label:'Clientes',value:String(stats.clients),detail:'Cadastros ativos no painel',path:'/app/clients'},
    {Icon:FileText,label:'Orçamentos',value:String(quotes.length),detail:stats.quotes+' em análise',path:'/app/quotes'},
    {Icon:Zap,label:'Ordens de Serviço',value:String(stats.orders),detail:orders.filter(o=>o.status==='in_progress').length+' em andamento',path:'/app/orders'},
    {Icon:CircleDollarSign,label:'Recebido no mês',value:received===null?'—':received.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),detail:'Pagamentos confirmados',path:'/app/financial'}
  ];
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({Icon,label,value,detail,path})=><Link key={path} to={path} className="min-w-0 rounded-2xl border border-sky-900/70 bg-gradient-to-br from-[#102b48] to-[#091729] p-4 shadow-lg hover:border-sky-500"><div className="flex items-center gap-2 text-xs font-semibold text-slate-300"><span className="rounded-lg bg-blue-600/20 p-2"><Icon className="h-4 w-4 text-sky-400"/></span>{label}</div><p className="mt-3 break-words text-xl font-black text-white sm:text-2xl">{value}</p><p className="mt-1 text-xs text-cyan-300">{detail}</p></Link>)}
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <section className="rounded-2xl border border-sky-900/70 bg-[#0b1b30] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-bold text-white">Desempenho de Vendas</h2><span className="rounded-lg bg-sky-950 px-3 py-2 text-xs text-slate-300">Últimos 6 meses</span></div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-300"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded bg-blue-500"/>Orçamentos</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded bg-cyan-400"/>OS concluídas</span></div>
        <div className="mt-5 grid grid-cols-6 gap-2 border-b border-sky-900/70 px-1">{months.map(m=><div key={m.key} className="flex flex-col items-center"><div className="flex h-32 w-full items-end justify-center gap-1" aria-label={m.label+': '+m.quotes+' orçamentos, '+m.orders+' OS concluídas'}><div title={m.quotes+' orçamentos'} className="w-[32%] max-w-7 rounded-t bg-gradient-to-t from-blue-700 to-blue-400" style={{height:m.quotes/max*100+'%'}}/><div title={m.orders+' OS concluídas'} className="w-[32%] max-w-7 rounded-t bg-gradient-to-t from-cyan-700 to-cyan-300" style={{height:m.orders/max*100+'%'}}/></div><span className="my-2 text-xs capitalize text-slate-400">{m.label}</span></div>)}</div>
        <p className="mt-2 text-[11px] text-slate-400">Orçamentos por criação; OS concluídas por última atualização.</p>
      </section>
      <section className="flex flex-col justify-between rounded-2xl border border-sky-500/70 bg-gradient-to-br from-[#102650] to-[#091729] p-5 shadow-[0_0_22px_#2563eb30]"><div><div className="flex items-center gap-2 text-sky-300"><Sparkles className="h-6 w-6"/><h2 className="font-bold text-white">Copiloto Comercial IA</h2></div><p className="mt-3 text-sm text-slate-300">Seu assistente inteligente para mais vendas.</p><div className="mt-4 space-y-2 text-sm text-slate-300"><p>• Analise seus orçamentos</p><p>• Identifique oportunidades</p><p>• Organize os próximos atendimentos</p></div></div><a href="#commercial-hub" className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-3 text-sm font-bold text-white">Conversar com o Copiloto <ArrowRight className="h-4 w-4"/></a></section>
    </div>
    <section className="rounded-2xl border border-sky-900/70 bg-[#0b1b30] p-4"><div className="flex items-center justify-between"><h2 className="text-base font-bold text-white">Últimos Clientes</h2><Link to="/app/clients" className="text-xs font-bold text-sky-300">Ver todos</Link></div><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{[...clients].sort((a,b)=>Number(b.createdAt || 0)-Number(a.createdAt || 0)).slice(0,4).map(c=><Link key={c.id} to="/app/clients" className="flex items-center gap-2 rounded-lg border border-sky-900/50 bg-[#081526] p-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-700 text-xs font-bold text-white">{(c.name||'C').slice(0,1).toUpperCase()}</span><span className="truncate text-sm font-medium text-slate-200">{c.name||'Cliente'}</span></Link>)}</div>{clients.length===0&&<p className="mt-3 text-sm text-slate-400">Nenhum cliente cadastrado.</p>}</section>
  </div>;
}
