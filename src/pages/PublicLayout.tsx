import { Outlet, Link, useLocation } from 'react-router-dom';
import { Zap, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../components/ui/button';

const logoImg = '/logo.jpg?v=6';

export default function PublicLayout() {
  const [companyName, setCompanyName] = useState('RA | Elétrica & Automação');
  const [phone, setPhone] = useState('5534992609206');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();

  const [logoError, setLogoError] = useState(false);
  const [logoSrc, setLogoSrc] = useState(logoImg);

  const handleLogoError = () => {
    if (logoSrc === logoImg) {
      setLogoSrc(`/logo.jpg?t=${Date.now()}`);
    } else {
      setLogoError(true);
    }
  };

  useEffect(() => {
    async function loadConfig() {
      try {
        const config = await getDoc(doc(db, 'site_settings', 'public_config'));
        if (config.exists()) {
          const u = config.data();
          if (u.companyName) setCompanyName(u.companyName);
          if (u.whatsappInfo) {
            const p = String(u.whatsappInfo).replace(/\D/g, '');
            setPhone(p.startsWith('55') ? p : (p ? '55' + p : '5534992609206'));
          }
        }
      } catch(e) {}
    }
    loadConfig();
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-sky-900/50 bg-[#050a18]/95 backdrop-blur-xl top-0 sticky z-50 w-full animate-in fade-in slide-in-from-top-4 duration-500">
        <div className="container mx-auto px-4 h-20 flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-3.5 group" aria-label="Página Inicial">
              <div className="w-14 h-14 bg-[#0b1120] border border-sky-800/60 text-white rounded-xl overflow-hidden shadow-md group-hover:border-blue-500 transition-all shrink-0 flex items-center justify-center font-black italic tracking-tighter" aria-hidden="true">
                {!logoError ? (
                  <img
                    src={logoSrc}
                    alt="RA Logo"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={handleLogoError}
                  />
                ) : (
                  <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center p-2 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-indigo-600/20" />
                    <svg className="w-9 h-9 text-blue-500 z-10 animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" className="text-blue-400 fill-blue-500/10" />
                    </svg>
                  </div>
                )}
              </div>
            <span className="font-black text-sm sm:text-lg md:text-xl lg:text-2xl tracking-tight text-white group-hover:text-sky-300 transition leading-tight line-clamp-2">
              {companyName}
            </span>
          </Link>

          <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-200">
            <Link to="/" className="hover:text-sky-400">Início</Link>
            <a href="/#services" className="hover:text-sky-400">Serviços</a>
            <Link to="/portfolio" className="hover:text-sky-400">Portfólio</Link>
            <a href="/#about" className="hover:text-sky-400">Sobre</a>
            <a href="/#testimonials" className="hover:text-sky-400">Depoimentos</a>
            <a href="/#contact" className="hover:text-sky-400">Contato</a>
            <Link to="/login" className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 hover:bg-amber-300">Área do Cliente / Login</Link>
          </nav>

          <Button
            variant="ghost"
            size="icon"
            className="xl:hidden text-slate-200"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-expanded={isMobileMenuOpen}
            aria-label="Alternar menu de navegação"
          >
            {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/20 backdrop-blur-sm z-40 xl:hidden"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-16 bottom-0 w-[280px] bg-[#0b1120] border-l border-sky-900 z-40 xl:hidden shadow-2xl p-6"
            >
              <nav className="flex flex-col gap-4 font-bold text-slate-100">
                <Link to="/" className="p-3 rounded-lg hover:bg-sky-950 transition border-b border-sky-900/50">Início</Link>
                <a href="/#services" onClick={()=>setIsMobileMenuOpen(false)} className="p-3 rounded-lg hover:bg-sky-950">Serviços</a><Link to="/portfolio" className="p-3 rounded-lg hover:bg-sky-950">Portfólio</Link><a href="/#about" onClick={()=>setIsMobileMenuOpen(false)} className="p-3 rounded-lg hover:bg-sky-950">Sobre</a><a href="/#testimonials" onClick={()=>setIsMobileMenuOpen(false)} className="p-3 rounded-lg hover:bg-sky-950">Depoimentos</a>
                <a href="/#contact" className="p-3 rounded-lg hover:bg-sky-950 transition border-b border-sky-900/50">Contato</a>
                <div className="mt-8 pt-8 border-t border-slate-100">
                  <Link to="/login" className="flex items-center justify-center p-3 rounded-xl bg-slate-100 text-slate-600 text-sm hover:bg-slate-200 transition">
                    Área do Cliente / Login
                  </Link>
                </div>
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main>
        <Outlet />
      </main>

      <footer className="border-t border-sky-900/50 bg-[#050a18] text-slate-300 py-7 text-center">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm"><img src={logoSrc} alt="RA" className="h-12 w-12 rounded-lg object-cover"/><Link to="/">Início</Link><a href="/#services">Serviços</a><Link to="/portfolio">Portfólio</Link><a href="/#about">Sobre</a><a href="/#testimonials">Depoimentos</a><a href="/#contact">Contato</a><a href={'https://wa.me/'+phone} target="_blank" rel="noopener noreferrer">WhatsApp</a><span>Piumhi-MG e região</span></div><p className="mt-4 text-xs">© {new Date().getFullYear()} {companyName}. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
