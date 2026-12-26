import { Outlet, Link, useLocation } from 'react-router-dom';
import { Menu, X, Phone, Mail, MapPin, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../components/ui/button';
import { PublicBrand } from './public/PublicSiteVisuals';

export default function PublicLayout() {
  const [companyName, setCompanyName] = useState('RA | Elétrica & Automação');
  const [phone, setPhone] = useState('5534992609206');
  const [email, setEmail] = useState('raop.uba@gmail.com');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const isMarketingPage = location.pathname === '/' || location.pathname === '/portfolio';

  // Scope smooth scrolling to the public website, never the administrative app.
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.scrollBehavior;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => { html.style.scrollBehavior = media.matches ? 'auto' : 'smooth'; };
    apply();
    media.addEventListener('change', apply);
    return () => { media.removeEventListener('change', apply); html.style.scrollBehavior = previous; };
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    const frame = window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    async function loadConfig() {
      try {
        const config = await getDoc(doc(db, 'site_settings', 'public_config'));
        if (config.exists()) {
          const u = config.data();
          if (u.companyName) setCompanyName(u.companyName);
          if (typeof u.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)) setEmail(u.email);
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

  const closeMenu = () => setIsMobileMenuOpen(false);
  const localPhone = phone.startsWith('55') && phone.length >= 12 ? phone.slice(2) : phone;
  const displayPhone = localPhone.length === 10 || localPhone.length === 11 ? '(' + localPhone.slice(0, 2) + ') ' + localPhone.slice(2, -4) + '-' + localPhone.slice(-4) : '+' + phone;
  const anchorItems = [
    { label: 'Serviços', href: '/#services' },
    { label: 'Sobre', href: '/#about' },
    { label: 'Depoimentos', href: '/#testimonials' },
    { label: 'Contato', href: '/#contact' },
  ];

  return (
    <div className={'min-h-screen pt-[calc(5rem+env(safe-area-inset-top,0px))] ' + (isMarketingPage ? 'bg-[#050A18] text-slate-100' : 'bg-white')}>
      <header className="fixed inset-x-0 top-0 z-50 w-full border-b border-sky-900/50 bg-[#050A18]/85 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-[1500px] items-center justify-between gap-4 px-4 py-3 sm:px-7">
          <Link to="/" className="inline-flex shrink-0 items-center" aria-label="RA Elétrica e Automação — Página inicial"><PublicBrand /></Link>
          <nav aria-label="Navegação principal" className="hidden items-center gap-5 text-xs font-semibold text-slate-200 xl:flex">
            <Link to="/" className={location.pathname === '/' ? 'text-sky-400 underline decoration-2 underline-offset-8' : 'hover:text-sky-400'}>Início</Link>
            <a href="/#services" className="hover:text-sky-400">Serviços</a>
            <Link to="/portfolio" aria-current={location.pathname === '/portfolio' ? 'page' : undefined} className={location.pathname === '/portfolio' ? 'text-sky-400 underline decoration-2 underline-offset-8' : 'hover:text-sky-400'}>Portfólio</Link>
            {anchorItems.slice(1).map(item => <a key={item.href} href={item.href} className="hover:text-sky-400">{item.label}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            <a href="/#contact" onClick={closeMenu} className="hidden items-center gap-2 whitespace-nowrap rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 shadow-[0_0_14px_#f59e0b44] hover:bg-amber-300 sm:inline-flex"><Phone className="h-4 w-4" /> Solicitar Orçamento</a>
            <Button variant="ghost" size="icon" className="text-slate-200 hover:bg-sky-950 hover:text-white xl:hidden" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-expanded={isMobileMenuOpen} aria-label="Alternar menu de navegação">{isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}</Button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeMenu} className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm xl:hidden" />
          <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="fixed right-0 top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 z-40 w-[min(320px,100vw)] overflow-y-auto border-l border-sky-900 bg-[#0b1120] p-5 shadow-2xl xl:hidden">
            <nav aria-label="Menu móvel" className="flex flex-col gap-2 text-sm font-bold text-slate-100">
              <Link to="/" onClick={closeMenu} className="rounded-lg p-3 hover:bg-sky-950">Início</Link>
              <a href="/#services" onClick={closeMenu} className="rounded-lg p-3 hover:bg-sky-950">Serviços</a>
              <Link to="/portfolio" onClick={closeMenu} className="rounded-lg p-3 hover:bg-sky-950">Portfólio</Link>
              {anchorItems.slice(1).map(item => <a key={item.href} href={item.href} onClick={closeMenu} className="rounded-lg p-3 hover:bg-sky-950">{item.label}</a>)}
              <a href="/#contact" onClick={closeMenu} className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-amber-400 p-3 text-slate-950 hover:bg-amber-300"><Phone className="h-4 w-4" /> Solicitar Orçamento</a>
            </nav>
          </motion.div>
        </>}
      </AnimatePresence>

      <div>
        <main><Outlet /></main>
        {isMarketingPage && (
          <div className="pointer-events-none sticky bottom-0 z-30 h-0">
            <a href={'https://wa.me/' + phone + '?text=' + encodeURIComponent('Olá! Gostaria de solicitar um orçamento com a RA.')}
              target="_blank" rel="noopener noreferrer" aria-label="Conversar com a RA no WhatsApp"
              className={"pointer-events-auto absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-600 px-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/40 transition-all duration-300 motion-safe:hover:-translate-y-1 hover:bg-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-200 sm:right-6 sm:px-4" + (location.pathname === "/" ? " portrait:min-[744px]:max-[1101px]:left-6 portrait:min-[744px]:max-[1101px]:right-auto" : "")}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
          </div>
        )}
      </div>

      <footer className="border-t border-sky-900/50 bg-[#050a18] px-4 py-4 text-slate-300 sm:px-7">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-x-4 gap-y-3 text-[11px] xl:flex-nowrap">
          {isMarketingPage
            ? <p className="max-w-full shrink-0 text-slate-400 sm:whitespace-nowrap">© {new Date().getFullYear()} RA Elétrica, Automação e Segurança • Piumhi-MG</p>
            : <Link to="/" aria-label="Página inicial"><PublicBrand /></Link>}
          <nav aria-label="Navegação do rodapé" className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Link to="/">Início</Link><a href="/#services">Serviços</a><Link to="/portfolio">Portfólio</Link>{anchorItems.slice(1).map(item => <a key={item.href} href={item.href}>{item.label}</a>)}
          </nav>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <a href={isMarketingPage ? 'tel:+' + phone : 'https://wa.me/' + phone} target={isMarketingPage ? undefined : '_blank'} rel={isMarketingPage ? undefined : 'noopener noreferrer'} className="inline-flex items-center gap-1.5 whitespace-nowrap"><Phone className="h-3.5 w-3.5 text-sky-300" />{displayPhone}</a>
            <a href={'mailto:' + email} className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-sky-300" />{email}</a>
            {isMarketingPage
              ? <a href={'https://wa.me/' + phone} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 whitespace-nowrap"><MessageCircle className="h-3.5 w-3.5 text-emerald-400" />WhatsApp</a>
              : <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><MapPin className="h-3.5 w-3.5 text-sky-300" />Piumhi-MG e região</span>}
          </div>
        </div>
        {!isMarketingPage && <p className="sr-only">© {new Date().getFullYear()} {companyName}. Todos os direitos reservados.</p>}
      </footer>
    </div>
  );
}
