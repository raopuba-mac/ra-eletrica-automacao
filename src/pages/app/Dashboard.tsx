import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FilePlus, UserPlus, Calendar, FileText } from 'lucide-react';
import { DashboardPremiumOverview } from './Dashboard/components/DashboardPremiumOverview';
import { useDashboard } from './Dashboard/hooks/useDashboard';
import { DashboardWelcome } from './Dashboard/components/DashboardWelcome';
import { DashboardPwaGuide } from './Dashboard/components/DashboardPwaGuide';
import { DashboardQuickIntake } from './Dashboard/components/DashboardQuickIntake';
import { DashboardLeadAlert } from './Dashboard/components/DashboardLeadAlert';
import { DashboardStats } from './Dashboard/components/DashboardStats';
import { DashboardPendingQuotesAlert } from './Dashboard/components/DashboardPendingQuotesAlert';
import { DashboardAgenda } from './Dashboard/components/DashboardAgenda';
import { DashboardFinishedOrders } from './Dashboard/components/DashboardFinishedOrders';
import { DashboardInsights } from './Dashboard/components/DashboardInsights';
import { DashboardCommercialHub } from './Dashboard/components/DashboardCommercialHub';

export function Dashboard() {
  const {
    stats,
    commercialMetrics,
    upcomingEvents,
    finishedOrders,
    clients,
    allLeads,
    allQuotes,
    allOrders,
    user,
    pendingLeads,
    pendingQuotesList,
    activeOrdersList,
    handleUpdateLeadStatus,
    handleConvertLeadToClient,
    showPwaGuide,
    setShowPwaGuide,
    quickClientName,
    setQuickClientName,
    quickClientPhone,
    setQuickClientPhone,
    quickClientAddress,
    setQuickClientAddress,
    quickDescription,
    setQuickDescription,
    quickType,
    setQuickType,
    isQuickSubmitting,
    quickSuccess,
    handleQuickSubmit,
    shareWhatsApp,
  } = useDashboard();

  const location=useLocation();
  useEffect(()=>{
    if(location.hash!=='#relatorios')return;
    const frame=requestAnimationFrame(()=>document.getElementById('relatorios')?.scrollIntoView({block:'start'}));
    return ()=>cancelAnimationFrame(frame);
  },[location.hash]);
  const futureEvents=upcomingEvents.filter(e=>new Date(e.date).getTime()>=Date.now()).slice(0,5);
  return (
    <div className="space-y-5 mx-auto max-w-[1500px] pb-8">
      {/* Welcome & Quick Action Header */}
      <DashboardWelcome />
      <DashboardPremiumOverview stats={stats} quotes={allQuotes} orders={allOrders} clients={clients} userId={user?.uid} events={upcomingEvents} />

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{[{Icon:FilePlus,label:'Nova OS',path:'/app/orders'},{Icon:FileText,label:'Novo orçamento',path:'/app/quotes'},{Icon:UserPlus,label:'Novo cliente',path:'/app/clients'},{Icon:Calendar,label:'Agenda de obras',path:'/app/agenda'}].map(({Icon,label,path})=><Link key={path} to={path} className="flex items-center gap-2 rounded-xl border border-sky-900/60 bg-[#0b1b30] p-3 text-xs font-bold text-sky-300 hover:border-sky-400"><Icon className="h-4 w-4 shrink-0"/>{label}</Link>)}</div>
      {/* PWA Mobile Installation Guide */}
      <DashboardPwaGuide
        showPwaGuide={showPwaGuide}
        onClose={() => setShowPwaGuide(false)}
      />

      {/* Quick Intake Form (On-site) */}
      <DashboardQuickIntake
        quickClientName={quickClientName}
        setQuickClientName={setQuickClientName}
        quickClientPhone={quickClientPhone}
        setQuickClientPhone={setQuickClientPhone}
        quickClientAddress={quickClientAddress}
        setQuickClientAddress={setQuickClientAddress}
        quickDescription={quickDescription}
        setQuickDescription={setQuickDescription}
        quickType={quickType}
        setQuickType={setQuickType}
        isQuickSubmitting={isQuickSubmitting}
        quickSuccess={quickSuccess}
        onSubmit={handleQuickSubmit}
      />

      {/* Central de Atendimento & Inteligência Comercial */}
      <section id="commercial-hub" className="scroll-mt-4">
      <DashboardCommercialHub
        commercialMetrics={commercialMetrics}
        pendingLeads={pendingLeads}
        allLeads={allLeads}
        pendingQuotes={pendingQuotesList}
        allQuotes={allQuotes}
        activeOrders={activeOrdersList}
        clients={clients}
        onUpdateLeadStatus={handleUpdateLeadStatus}
        onConvertLead={handleConvertLeadToClient}
      />
      </section>

      {/* Prominent Lead Banner */}
      <DashboardLeadAlert leadsCount={stats.leads} />


      {/* Alert Card for Pending Quotes */}
      <DashboardPendingQuotesAlert quotesCount={stats.quotes} />

      {/* Main Grid: Agenda & Finished Services */}
      <div id="relatorios" className="grid scroll-mt-4 grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          {/* Upcoming Events / Visits */}
          <DashboardAgenda upcomingEvents={futureEvents} />

          {/* Finished Services List */}
          <DashboardFinishedOrders
            finishedOrders={finishedOrders}
            clients={clients}
            onShareWhatsApp={shareWhatsApp}
          />
        </div>

        {/* Right Column: Tips & Performance */}
        <div className="space-y-8">
          <DashboardInsights />
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
