import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../components/AuthProvider';
import { PublicBrand } from './public/PublicSiteVisuals';
import { DashboardGlobalSearch } from './app/Dashboard/components/DashboardGlobalSearch';
import { Button } from '../components/ui/button';
import {
  LayoutDashboard,
  Users,
  FileText,
  Zap,
  Calendar as CalendarIcon,
  Image,
  Settings,
  LogOut,
  Tags,
  Menu,
  X,
  ArrowLeft,
  ExternalLink,
  Bell,
  Globe,
  FilePlus,
  UserPlus,
  ChevronRight,
  HardHat,
  Sliders,
  CircleDollarSign,
  ChartColumn,
  MessageSquareQuote
} from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { db } from '../lib/firebase';
import { disableNetwork, enableNetwork, collection, query, where, onSnapshot } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';

const playNotificationChime = () => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc2.frequency.setValueAtTime(880, ctx.currentTime); // A5

    osc1.type = 'sine';
    osc2.type = 'sine';

    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.08);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.0);

    osc1.start(ctx.currentTime);
    osc2.start(ctx.currentTime);

    osc1.stop(ctx.currentTime + 1.0);
    osc2.stop(ctx.currentTime + 1.0);
  } catch (error) {
    console.warn('Could not play notification sound:', error);
  }
};

const navItems = [
  { name: 'Dashboard', path: '/app', icon: LayoutDashboard },
  { name: 'Clientes', path: '/app/clients', icon: Users },
  { name: 'Orçamentos', path: '/app/quotes', icon: FileText },
  { name: 'Ordens de Serviço', path: '/app/orders', icon: Zap },
  { name: 'Agenda', path: '/app/agenda', icon: CalendarIcon },
  { name: 'Leads', path: '/app/leads', icon: Users },
  { name: 'Portfólio', path: '/app/portfolio', icon: Image },
  { name: 'Serviços', path: '/app/services', icon: Tags },
  { name: 'Depoimentos', path: '/app/testimonials', icon: MessageSquareQuote },
  { name: 'Financeiro', path: '/app/financial', icon: CircleDollarSign },
  { name: 'Relatórios', path: '/app#relatorios', icon: ChartColumn },
  { name: 'Configurações', path: '/app/settings', icon: Settings },
];

export default function DashboardLayout() {
  const { user, logOut } = useAuth();
  const location = useLocation();
  useEffect(() => {
    document.documentElement.classList.add('ra-erp-active');
    return () => document.documentElement.classList.remove('ra-erp-active');
  }, []);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [newLeadsCount, setNewLeadsCount] = useState(0);
  const [activeNotification, setActiveNotification] = useState<any | null>(null);
  const isFirstRun = useRef(true);

  useEffect(() => {
    if (!user) return;

    // Listen for new leads targeted to current user
    const q = query(
      collection(db, 'leads'),
      where('userId', '==', user.uid),
      where('status', '==', 'new')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setNewLeadsCount(snapshot.size);

      if (isFirstRun.current) {
        isFirstRun.current = false;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const leadData = change.doc.data();
          setActiveNotification({
            id: change.doc.id,
            name: leadData.name || 'Novo Lead',
            phone: leadData.phone || '',
            serviceType: leadData.serviceType || 'Não especificado',
            timestamp: Date.now()
          });
          playNotificationChime();
        }
      });
    }, (error) => {
      console.error("Error listening to leads:", error);
    });

    return () => unsub();
  }, [user]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      enableNetwork(db).catch(console.error);
    };
    const handleOffline = () => {
      setIsOffline(true);
      disableNetwork(db).catch(console.error);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!activeNotification) return;
    const timer = setTimeout(() => {
      setActiveNotification(null);
    }, 8000);
    return () => clearTimeout(timer);
  }, [activeNotification]);

  // Active section checks
  const isRootApp = location.pathname === '/app' || location.pathname === '/app/';
  const isMeuSiteTab = location.pathname.startsWith('/app/portfolio') ||
                       location.pathname.startsWith('/app/services') ||
                       location.pathname.startsWith('/app/leads') ||
                       location.pathname.startsWith('/app/testimonials');
  const isSettingsTab = location.pathname.startsWith('/app/settings');
  const isEmCampoTab = !isMeuSiteTab && !isSettingsTab;

  return (
    <div className="ra-erp-shell flex h-dvh bg-[#050A18] text-slate-100 overflow-hidden font-sans">
      {/* Desktop Sidebar */}
      <aside className="w-[220px] bg-[#081021] text-slate-300 flex flex-col hidden lg:flex h-full border-r border-slate-800 relative z-30 shadow-xl shrink-0" aria-label="Navegação Lateral">
        <div className="border-b border-sky-900/40 px-3 py-4">
          <Link to="/app" aria-label="RA Elétrica e Automação — Dashboard"><PublicBrand /></Link>
        </div>

        <div className="flex-1 overflow-y-auto py-4 px-3 scrollbar-thin scrollbar-thumb-slate-800">
          <nav className="flex flex-col gap-1" aria-label="Principal">
            {navItems.map(item => {
              const isActive = item.path === '/app#relatorios' ? isRootApp && location.hash === '#relatorios' : location.pathname === item.path && (item.path !== '/app' || location.hash !== '#relatorios');
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group font-bold text-sm ${
                    isActive
                      ? 'bg-blue-600 text-white font-black shadow-md shadow-blue-500/20 scale-[1.01]'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className={`w-5 h-5 transition-transform ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-sky-300'}`} aria-hidden="true" />
                  <span className="flex-1">{item.name}</span>
                  {item.path === '/app/leads' && newLeadsCount > 0 && (
                    <span
                      className={`text-[10px] font-black h-5 px-1.5 rounded-full flex items-center justify-center animate-pulse ${
                        isActive ? 'bg-slate-950 text-sky-300' : 'bg-blue-600 text-white'
                      }`}
                    >
                      {newLeadsCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-slate-800 bg-gradient-to-t from-blue-950/70 to-[#081021] backdrop-blur-sm flex flex-col gap-3">
          <div className="flex items-center gap-3 p-2.5 bg-slate-800/80 rounded-xl border border-slate-700/80">
            <div className="w-9 h-9 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-sky-300 font-black text-sm">
              {user?.displayName?.charAt(0).toUpperCase() || 'R'}
            </div>
            <div className="truncate flex-1">
              <p className="text-white font-bold text-xs truncate">{user?.displayName || 'Renan Augusto'}</p>
              <div className="flex items-center gap-1.5 text-sky-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span className="text-[10px] font-semibold" title="Cadastros, alterações e uploads bloqueados">Prévia · somente leitura</span>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" className="w-full text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors h-9 rounded-xl justify-start text-xs font-bold" onClick={logOut}>
            <LogOut className="w-4 h-4 mr-2" />
            <span>Sair do Sistema</span>
          </Button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden bg-slate-100">

        {/* Top Header Bar */}
        <header className="relative z-40 flex min-h-[62px] items-center justify-between gap-3 border-b border-sky-900/50 bg-[#081526] px-3 py-2 sm:px-5">
          <DashboardGlobalSearch key={user?.uid || 'guest'} userId={user?.uid} />
          <div className="flex shrink-0 items-center gap-2">
            <span role="status" title="Cadastros, alterações, uploads, IA e notificações bloqueados" className="text-[10px] font-bold text-amber-300 leading-tight">Prévia<span className="hidden sm:inline"> · leitura</span></span>
            <Link to="/app/leads" aria-label={newLeadsCount + ' novos leads'} className="relative rounded-xl border border-sky-900 p-2 text-sky-300 hover:bg-sky-950"><Bell className="h-5 w-5"/>{newLeadsCount > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{newLeadsCount}</span>}</Link>
            <a href="https://ra-eletrica.com.br/" aria-label="Ver site público" title="Ver site público" className="inline-flex items-center gap-2 rounded-xl border border-sky-900 p-2 text-sky-300 hover:bg-sky-950"><ExternalLink className="h-4 w-4"/><span className="hidden text-xs font-bold sm:inline">Ver Site</span></a>
            <Link to="/app/settings" title="Perfil e configurações" aria-label="Perfil e configurações" className="hidden h-9 w-9 place-items-center rounded-full border border-sky-700 bg-blue-900 text-sm font-bold text-white sm:grid">{user?.displayName?.charAt(0).toUpperCase() || 'R'}</Link>
            <Button variant="ghost" size="icon" className="rounded-xl border border-sky-900 text-sky-300 lg:hidden" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label="Abrir Menu">{isMobileMenuOpen ? <X className="h-5 w-5"/> : <Menu className="h-5 w-5"/>}</Button>
          </div>
        </header>

        {/* Sub-menu interno no topo para a aba "Meu Site" */}
        {isMeuSiteTab && (
          <div className="bg-[#081526]/90 backdrop-blur-md border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-center gap-2 sticky top-[57px] z-30 shadow-xs">
            <Link
              to="/app/portfolio"
              className={`flex-1 max-w-[140px] text-center py-2 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 ${
                location.pathname.startsWith('/app/portfolio')
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Image className="w-3.5 h-3.5 shrink-0" />
              <span>Portfólio</span>
            </Link>

            <Link
              to="/app/services"
              className={`flex-1 max-w-[140px] text-center py-2 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 ${
                location.pathname.startsWith('/app/services')
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Tags className="w-3.5 h-3.5 shrink-0" />
              <span>Serviços</span>
            </Link>

            <Link
              to="/app/testimonials"
              className={`flex-1 min-w-[110px] max-w-[140px] text-center py-2 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 ${
                location.pathname.startsWith('/app/testimonials')
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <MessageSquareQuote className="w-3.5 h-3.5 shrink-0" />
              <span>Depoimentos</span>
            </Link>

            <Link
              to="/app/leads"
              className={`flex-1 max-w-[140px] text-center py-2 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 relative ${
                location.pathname.startsWith('/app/leads')
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Leads</span>
              {newLeadsCount > 0 && (
                <span className={`ml-1 text-[9px] font-black h-4 px-1 rounded-full flex items-center justify-center animate-pulse ${
                  location.pathname.startsWith('/app/leads') ? 'bg-slate-950 text-sky-300' : 'bg-blue-600 text-white'
                }`}>
                  {newLeadsCount}
                </span>
              )}
            </Link>
          </div>
        )}

        {/* Offline Alert Banner */}
        {isOffline && (
          <div className="bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-widest py-2 px-4 text-center flex items-center justify-center gap-2 sticky top-[57px] z-30 shadow-md" role="alert">
            <span className="w-2 h-2 rounded-full bg-slate-950 animate-ping"></span>
            MODO OFFLINE: CONSULTAS INDISPONÍVEIS ATÉ RECONECTAR
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 pb-24 lg:pb-6 scroll-smooth" id="main-content">
          <div className="max-w-[1500px] mx-auto flex flex-col gap-6">

            {/* Sub-Páginas do Firebase carregando através de Outlet */}
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                {import.meta.env.VITE_RA_ERP_INTEGRATION === "local-fixture" && <div role="status" className="mb-3 rounded-lg bg-amber-900/80 px-4 py-3 text-sm font-semibold text-amber-100">Ambiente de integração — dados fictícios, sem gravações reais.</div>}
            <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Barra de Abas Fixas no Rodapé (Bottom Navigation) - 3 Pilares */}
        <nav
          className="fixed bottom-0 left-0 right-0 lg:hidden bg-[#081526]/95 backdrop-blur-xl border-t border-slate-200 z-50 px-3 py-1.5 shadow-xl flex justify-around items-center"
          aria-label="Navegação Inferior"
        >
          {/* Pilar 1: "Em Campo" -> /app */}
          <Link
            to="/app"
            className={`flex flex-col items-center py-1.5 px-4 rounded-xl transition-all relative ${
              isEmCampoTab ? 'text-sky-300' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isEmCampoTab && (
              <motion.div
                layoutId="activeBottomTab"
                className="absolute inset-0 bg-blue-600/15 rounded-xl border border-blue-500/30"
              />
            )}
            <HardHat className={`w-5 h-5 relative z-10 transition-transform ${isEmCampoTab ? 'scale-110 text-sky-300' : ''}`} />
            <span className="text-[10px] font-black uppercase tracking-wider mt-1 relative z-10">Em Campo</span>
          </Link>

          {/* Pilar 2: "Meu Site" -> /app/portfolio */}
          <Link
            to="/app/portfolio"
            className={`flex flex-col items-center py-1.5 px-4 rounded-xl transition-all relative ${
              isMeuSiteTab ? 'text-sky-300' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isMeuSiteTab && (
              <motion.div
                layoutId="activeBottomTab"
                className="absolute inset-0 bg-blue-600/15 rounded-xl border border-blue-500/30"
              />
            )}
            <div className="relative">
              <Globe className={`w-5 h-5 relative z-10 transition-transform ${isMeuSiteTab ? 'scale-110 text-sky-300' : ''}`} />
              {newLeadsCount > 0 && (
                <span className="absolute -top-1 -right-2 bg-blue-600 text-white text-[9px] font-black h-4 w-4 rounded-full flex items-center justify-center animate-pulse z-20">
                  {newLeadsCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider mt-1 relative z-10">Meu Site</span>
          </Link>

          {/* Pilar 3: "Ajustes" -> /app/settings */}
          <Link
            to="/app/settings"
            className={`flex flex-col items-center py-1.5 px-4 rounded-xl transition-all relative ${
              isSettingsTab ? 'text-sky-300' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isSettingsTab && (
              <motion.div
                layoutId="activeBottomTab"
                className="absolute inset-0 bg-blue-600/15 rounded-xl border border-blue-500/30"
              />
            )}
            <Sliders className={`w-5 h-5 relative z-10 transition-transform ${isSettingsTab ? 'scale-110 text-sky-300' : ''}`} />
            <span className="text-[10px] font-black uppercase tracking-wider mt-1 relative z-10">Ajustes</span>
          </Link>
        </nav>

        {/* Drawer Menu Mobile Completo */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, x: '100%' }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-0 bg-white text-slate-900 z-50 lg:hidden flex flex-col"
            >
              <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <Link to="/app" onClick={() => setIsMobileMenuOpen(false)}><PublicBrand /></Link>
                <Button variant="ghost" size="icon" className="text-slate-500 hover:text-slate-900 rounded-xl" onClick={() => setIsMobileMenuOpen(false)}>
                  <X className="w-6 h-6 text-sky-300" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                <Link to="/" onClick={() => setIsMobileMenuOpen(false)} className="block mb-4">
                  <Button variant="secondary" className="w-full bg-slate-100 text-slate-800 hover:bg-slate-200 justify-start gap-2 h-11 rounded-xl border border-slate-200 font-bold text-xs">
                     <ArrowLeft className="w-4 h-4 text-sky-300" />
                     <span>Voltar para o Site Principal</span>
                  </Button>
                </Link>

                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 py-1">TODAS AS PÁGINAS</div>

                {navItems.map(item => {
                  const isActive = item.path === '/app#relatorios' ? isRootApp && location.hash === '#relatorios' : location.pathname === item.path && (item.path !== '/app' || location.hash !== '#relatorios');
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3.5 p-3.5 rounded-xl font-extrabold text-sm transition-all ${
                        isActive
                          ? 'bg-blue-600 text-white font-black shadow-sm'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-sky-300'}`} />
                      <span className="flex-1">{item.name}</span>
                      {item.path === '/app/leads' && newLeadsCount > 0 && (
                        <span className="text-[10px] font-black h-5 px-1.5 rounded-full bg-blue-600 text-white">
                          {newLeadsCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>

              <div className="p-5 border-t border-slate-200 bg-slate-50">
                <Button variant="destructive" className="w-full py-6 font-black text-xs uppercase tracking-widest rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-md" onClick={logOut}>
                  <LogOut className="w-4 h-4 mr-2" /> LOGOUT
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Real-time Toast Notification for Leads */}
        <AnimatePresence>
          {activeNotification && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 50, x: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="fixed bottom-20 lg:bottom-10 right-4 z-50 max-w-sm w-[calc(100%-2rem)] bg-white text-slate-900 border-2 border-blue-500 p-4 rounded-2xl shadow-2xl backdrop-blur-xl flex flex-col gap-3 font-sans"
              role="alert"
            >
              <div className="absolute top-3 right-3">
                <button
                  onClick={() => setActiveNotification(null)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                  aria-label="Dispensar notificação"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-3.5 items-start pr-6">
                <div className="bg-amber-100 p-2.5 rounded-xl text-sky-300 relative shrink-0">
                  <div className="absolute inset-0 bg-blue-600/30 rounded-xl animate-ping opacity-40"></div>
                  <Bell className="w-5 h-5 animate-bounce relative z-10" />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] font-black text-sky-300 tracking-widest uppercase flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 block animate-pulse"></span>
                    Novo Lead do Site!
                  </span>
                  <h4 className="text-sm font-black text-slate-900 leading-tight">
                    {activeNotification.name}
                  </h4>
                  <p className="text-xs font-semibold text-slate-600">
                    {activeNotification.serviceType}
                  </p>
                  {activeNotification.phone && (
                    <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                      Contato: {activeNotification.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-2 mt-1">
                <Link
                  to="/app/leads"
                  onClick={() => setActiveNotification(null)}
                  className="flex-1"
                >
                  <Button className="w-full h-9 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl shadow-md uppercase tracking-wider flex items-center justify-center gap-1.5">
                    Atender Lead <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  onClick={() => setActiveNotification(null)}
                  className="h-9 px-3 text-[10px] text-slate-500 hover:text-slate-900 hover:bg-slate-100 font-black uppercase tracking-wider rounded-xl border border-slate-200"
                >
                  Dispensar
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
