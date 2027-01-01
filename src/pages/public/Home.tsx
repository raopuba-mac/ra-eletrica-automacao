import React from 'react';
import { useEffect, useState } from 'react';
import { doc, getDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

import { motion, useReducedMotion } from 'motion/react';
import { Phone, ArrowRight, Zap, Cpu, Shield, Network, CheckCircle2, MapPin, Star, Clock, Users, FileText, House, Building2, Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../../components/SEO';
import { publicMediaUrl } from './PortfolioPage';
import { isVideoMedia } from '../../services/storage/mediaAccess';
import { PublicBrand, SafePublicImage } from './PublicSiteVisuals';
import { PUBLIC_PHOTOS, PUBLIC_EXAMPLES, illustrativePhoto } from './publicPhotos';
import LeadVerification from './LeadVerification';
import {submitContact} from './siteLeadClient.mjs';

export default function Home() {
  const reduceMotion = useReducedMotion();
  const reveal = { initial: reduceMotion ? false as const : { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.12 }, transition: { duration: 0.35 } };
  const [phone, setPhone] = useState('5534992609206');
  const [profileName, setProfileName] = useState('Renan Augusto');
  const [companyName, setCompanyName] = useState('Elétrica, Automação e Segurança Eletrônica');
  const [bio, setBio] = useState('Olá! Eu sou Renan Augusto. Tenho dedicado minha carreira a oferecer soluções de alta qualidade em elétrica e automação.');
  const [projects, setProjects] = useState<{id:string; title:string; category:string; image:string | null}[]>([]);
  const [isContactDialogOpen, setIsContactDialogOpen] = useState(false);
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadToken, setLeadToken] = useState('');
  const [leadNotice, setLeadNotice] = useState('');
  const [verificationKey, resetVerification] = useState(0);
  const leadSiteKey = import.meta.env.VITE_RA_TURNSTILE_SITE_KEY || '';

  useEffect(() => {
    async function loadPublicData() {
      try {
        const configSnap = await getDoc(doc(db, 'site_settings', 'public_config'));
        if (configSnap.exists()) {
          const u = configSnap.data();
          if (u.whatsappInfo) {
            const p = String(u.whatsappInfo).replace(/\D/g, '');
            setPhone(p.startsWith('55') ? p : (p ? '55' + p : '5534992609206'));
          }
          if (u.name) setProfileName(u.name);
          if (u.companyName) setCompanyName(u.companyName);
          if (u.bio) setBio(u.bio);
          if (typeof u.ownerId === 'string' && u.ownerId) {
            const snap = await getDocs(query(collection(db, 'portfolio'), where('userId','==',u.ownerId), where('isPublic','==',true), limit(12)));
            const published = snap.docs.filter(d => d.data().userId === u.ownerId && d.data().isPublic === true).sort((a,b) => Number(b.data().updatedAt || 0) - Number(a.data().updatedAt || 0));
            setProjects(published.slice(0,4).map(d => {
              const item = d.data();
              const cover = publicMediaUrl(item.photoUrl,d.id,'cover');
              const first = Array.isArray(item.mediaUrls) ? item.mediaUrls.findIndex((v:unknown) => typeof v === 'string' && !isVideoMedia(v)) : -1;
              return { id:d.id, title:String(item.title || 'Projeto RA'), category:String(item.category || 'Projeto'), image: cover && !isVideoMedia(cover) ? cover : first >= 0 ? publicMediaUrl(item.mediaUrls[first],d.id,String(first)) : null };
            }));
          }
        }
      } catch(err) {
        console.warn("Could not fetch user config for whatsapp.", err);
      }
    }
    loadPublicData();
  }, []);

  // Recovery hosting deliberately sends enquiries directly to RA's WhatsApp.
  // No lead is recorded in Firestore without the secured server API.
  const handleWhatsApp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingLead) return;
    setIsSubmittingLead(true);
    const formElement = e.currentTarget;
    const formData = new FormData(formElement);
    const payload = {
      name: String(formData.get('name') || ''),
      phone: String(formData.get('phone') || ''),
      email: String(formData.get('email') || ''),
      address: String(formData.get('address') || ''),
      serviceType: String(formData.get('serviceType') || ''),
      website: String(formData.get('website') || ''),
      turnstileToken: leadToken,
    };
    try {
      // Preserve immediate WhatsApp and do not wait for the lead API.
      const ok = await submitContact({payload,phone,open:(url:string)=>{
        const popup=window.open('about:blank','_blank');
        if(popup){popup.opener=null;popup.location.href=url;}
        else window.location.assign(url);
      }});
      setLeadNotice(ok?'Contato registrado. Finalize a conversa pelo WhatsApp.':'WhatsApp disponível. Não foi possível confirmar o registro.');
      if(ok)formElement.reset();
    } finally {
      setLeadToken('');resetVerification(x=>x+1);setIsSubmittingLead(false);
    }
  };

  const services = [
    { Icon: Zap, title: 'Instalações Elétricas', desc: 'Residenciais, comerciais e industriais. Quadros, circuitos, padrões e adequações.', image: PUBLIC_PHOTOS.eletrica },
    { Icon: House, title: 'Automação', desc: 'Controle de iluminação, climatização, portões e muito mais.', image: PUBLIC_PHOTOS.automacao },
    { Icon: Shield, title: 'Segurança Eletrônica', desc: 'CFTV, cerca elétrica, concertina e controle de acesso.', image: PUBLIC_PHOTOS.cftv },
    { Icon: Network, title: 'Redes e Infraestrutura', desc: 'Roteadores, Wi-Fi, cabeamento estruturado e VDI.', image: PUBLIC_PHOTOS.redes },
    { Icon: FileText, title: 'Projetos e Consultoria', desc: 'Soluções técnicas conforme as necessidades de cada projeto.', image: PUBLIC_PHOTOS.projetos },
  ];
  const heroServices = [
    { Icon: Zap, label: 'Instalações Elétricas', gold: true },
    { Icon: House, label: 'Automação Residencial e Comercial' },
    { Icon: Shield, label: 'Segurança Eletrônica' },
    { Icon: Settings2, label: 'Projetos e Adequações', gold: true },
    { Icon: Network, label: 'Redes e Infraestrutura' },
    { Icon: Building2, label: 'Soluções para Obras e Empresas' },
  ];
  const benefits = [
    { Icon: Star, label: 'Atendimento Personalizado' },
    { Icon: Clock, label: 'Orçamento Rápido e Sem Compromisso' },
    { Icon: Shield, label: 'Qualidade e Segurança' },
    { Icon: Users, label: 'Atendimento em Piumhi-MG e Região' },
  ];
  const metrics = [
    { Icon: Settings2, n: '+100', label: 'Projetos Realizados' },
    { Icon: Users, n: '+50', label: 'Clientes Atendidos' },
    { Icon: Clock, n: '+10 Anos', label: 'De Experiência' },
    { Icon: Shield, n: '100%', label: 'Compromisso e Qualidade' },
  ];
  const openQuote = () => setIsContactDialogOpen(true);

  return (
    <motion.div initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} className="bg-[#050a18] text-slate-100">
      <SEO title="RA | Elétrica, Automação e Segurança Eletrônica em Piumhi-MG" description="Projetos e instalações elétricas, automação residencial, câmeras CFTV e redes em Piumhi-MG e região. Solicite seu orçamento com a RA Elétrica." canonicalUrl="https://ra-eletrica.com.br/" keywords="elétrica, automação, segurança eletrônica, Piumhi, CFTV, redes" ogType="website" />

      <section id="inicio" className="relative isolate overflow-hidden border-b border-sky-900/40 bg-[#050a18]">
        <div className="mx-auto grid max-w-[1500px] items-stretch px-4 sm:px-7 lg:grid-cols-[42%_58%]">
          <div className="relative isolate z-10 flex min-w-0 flex-col justify-center py-7 lg:py-9">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 h-[280px] -translate-y-1/2 bg-[radial-gradient(ellipse_at_30%_35%,rgba(14,165,233,0.16),transparent_70%)]" />
            <div className="mb-5 inline-flex max-w-full items-center gap-2 self-start rounded-full border border-sky-400/25 bg-sky-500/10 px-3.5 py-1.5 text-xs font-medium uppercase leading-snug tracking-wider text-sky-300 backdrop-blur-sm">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] animate-pulse motion-reduce:animate-none" />
              <span>ENGENHARIA &amp; TECNOLOGIA • PIUMHI-MG E REGIÃO</span>
            </div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[.24em] text-slate-400">Projetos e soluções em</p>
            <h1 className="text-[clamp(1.75rem,2.65vw,3.1rem)] font-black uppercase leading-tight text-white">
              Elétrica, Automação<br /> e <span className="text-sky-400">Segurança Eletrônica</span>
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">Mais segurança, conforto e eficiência para sua casa, empresa ou obra.</p>
            <div className="my-5 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
              {heroServices.map(({ Icon, label, gold }) => <div key={label} className="flex items-center gap-2 text-xs font-semibold leading-snug"><Icon className={'h-6 w-6 shrink-0 ' + (gold ? 'text-amber-400' : 'text-sky-400')} />{label}</div>)}
            </div>
            <div className="flex flex-wrap gap-3">
              <Button onClick={openQuote} className="h-12 rounded-lg bg-amber-400 px-4 font-black text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300"><Phone className="h-5 w-5" /> Solicitar Orçamento</Button>
              <a href="#services" className="inline-flex items-center gap-2 rounded-lg border border-sky-800 px-4 py-3 text-sm font-semibold text-white hover:border-sky-400">Conheça Nossos Serviços <ArrowRight className="h-4 w-4" /></a>
            </div>
          </div>
          <div className="relative isolate h-full w-full min-h-[420px] overflow-hidden rounded-xl lg:min-h-[480px] lg:rounded-none">
            <SafePublicImage src={PUBLIC_PHOTOS.hero} alt="Residência contemporânea com iluminação arquitetural noturna — imagem ilustrativa" className="absolute inset-0 h-full w-full object-cover object-center opacity-100" eager />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#050A18] via-[#050A18]/65 to-transparent lg:inset-y-0 lg:right-auto lg:h-auto lg:w-[36%] lg:bg-gradient-to-r" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#050A18]/65 via-[#050A18]/20 to-transparent" />
            <div className="relative z-10 flex h-full min-h-[420px] flex-col items-end justify-between gap-5 p-4 lg:min-h-[480px]">
              <aside aria-label="Nossos diferenciais" className="w-full max-w-[220px] space-y-3 rounded-xl border border-sky-900/70 bg-[#050a18]/90 p-4 shadow-xl backdrop-blur-sm">
                {benefits.map(({ Icon, label }) => <div key={label} className="flex items-center gap-3 text-xs font-semibold leading-snug text-slate-100"><Icon className="h-7 w-7 shrink-0 text-sky-400" />{label}</div>)}
              </aside>
              <div className="flex max-w-full items-center gap-2 self-end text-left font-sans sm:gap-3">
                <svg aria-hidden="true" viewBox="0 0 64 64" fill="none" className="h-10 w-10 shrink-0 overflow-visible drop-shadow-[0_0_10px_rgba(56,189,248,0.65)] sm:h-14 sm:w-14">
                  <g stroke="#38bdf8" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 24h10l8-9h8M4 42h10l7-9M35 50h9l8-12h8M43 22h9l8-8" />
                    <circle cx="4" cy="24" r="2.7" fill="#7dd3fc" />
                    <circle cx="4" cy="42" r="2.7" fill="#7dd3fc" />
                    <circle cx="60" cy="14" r="2.7" fill="#7dd3fc" />
                    <circle cx="60" cy="38" r="2.7" fill="#7dd3fc" />
                  </g>
                  <path d="M36 4 17 34h15l-5 26 22-33H34l2-23Z" fill="#fbbf24" fillOpacity="0.24" stroke="#fcd34d" strokeWidth="2.5" strokeLinejoin="round" className="drop-shadow-[0_0_7px_rgba(251,191,36,0.85)]" />
                </svg>
                <div className="min-w-0">
                  <p>
                    <span className="block text-[11px] font-bold uppercase tracking-[0.3em] text-sky-300 drop-shadow-[0_0_10px_rgba(56,189,248,0.6)]">SOLUÇÕES QUE</span>
                    <span className="block bg-gradient-to-r from-amber-100 via-amber-300 to-yellow-500 bg-clip-text text-2xl font-black leading-tight tracking-wide text-transparent drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)] max-[374px]:text-lg sm:text-3xl">REVOLUCIONAM</span>
                  </p>
                  <div aria-hidden="true" className="mt-1.5 h-[2px] w-full bg-gradient-to-r from-sky-400 via-amber-300 to-amber-500 shadow-[0_0_12px_rgba(251,191,36,0.7)]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <motion.section {...reveal} id="services" aria-label="Nossos serviços" className="mx-auto max-w-[1500px] scroll-mt-24 px-4 py-4 sm:px-7">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {services.map(({ Icon, title, desc, image }, index) => (
            <article key={title} className="group overflow-hidden rounded-xl border border-sky-900/50 bg-[#0a1b30] shadow-md transition-all duration-300 motion-safe:hover:-translate-y-1 hover:border-sky-500/80 hover:shadow-[0_0_20px_#2563eb33]">
              <SafePublicImage src={image} alt={'Imagem ilustrativa de ' + title} className="aspect-[4/3] w-full object-cover object-center" />
              <div className="flex items-start gap-2 p-3">
                <Icon className={'mt-0.5 h-6 w-6 shrink-0 ' + (index === 0 ? 'text-amber-400' : 'text-sky-400')} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold leading-snug text-white">{title}</h2>
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-300">{desc}</p>
                </div>
                <button type="button" onClick={openQuote} aria-label={'Solicitar orçamento: ' + title} className="self-center rounded-full border border-sky-700 bg-sky-950 p-1.5 text-sky-300 hover:bg-blue-600 hover:text-white"><ArrowRight className="h-4 w-4" /></button>
              </div>
            </article>
          ))}
        </div>
      </motion.section>

      <motion.section {...reveal} aria-label="Indicadores e orçamento rápido" className="border-y border-sky-900/40 bg-[#071321]">
        <div className="mx-auto grid max-w-[1500px] grid-cols-2 items-center gap-4 px-4 py-3 sm:px-7 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,2.1fr)]">
          {metrics.map(({ Icon, n, label }) => <div key={label} className="flex items-center gap-2.5"><Icon className="h-8 w-8 shrink-0 text-sky-400" /><div><p className="text-lg font-black text-sky-400">{n}</p><p className="text-[11px] leading-tight text-slate-200">{label}</p></div></div>)}
          <div className="col-span-2 flex flex-wrap items-center gap-3 rounded-xl border border-blue-700/70 bg-gradient-to-r from-[#0b2340] to-[#0b3064] p-3 shadow-[0_0_16px_#2563eb22] lg:col-span-1">
            <FileText className="h-8 w-8 shrink-0 text-sky-400" />
            <div className="min-w-[105px] flex-1"><p className="text-sm font-bold leading-snug text-white">Orçamento Rápido e Personalizado</p><p className="mt-1 text-[11px] text-slate-300">Preencha algumas informações e receba seu orçamento.</p></div>
            <Button onClick={openQuote} className="h-auto shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-500">Fazer Orçamento Agora <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>
      </motion.section>

      <div className="mx-auto grid max-w-[1500px] grid-cols-1 gap-5 px-4 py-5 sm:px-7 lg:grid-cols-12">
        <motion.section {...reveal} id="portfolio" className="min-w-0 scroll-mt-24 lg:col-span-6">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Nossos projetos</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="mt-1 text-lg font-black text-white sm:text-xl">Obras que Falam por Nós</h2>
            <Link to="/portfolio" className="inline-flex items-center gap-1 rounded-lg border border-sky-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400">Ver Todos os Projetos <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <p className="mt-1 text-xs text-slate-400">Confira os trabalhos publicados em nosso portfólio.</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
            {projects.map(project => <Link key={project.id} to="/portfolio" className="group min-w-0 overflow-hidden rounded-lg border border-sky-900/50 bg-[#0b1b30] transition-all duration-300 motion-safe:hover:-translate-y-1 hover:border-sky-400 hover:shadow-[0_0_18px_#2563eb33]"><SafePublicImage src={project.image} alt={project.title} className="aspect-[4/3] w-full object-cover" fallbackSrc={illustrativePhoto(project.category)} fallbackLabel="Foto do projeto indisponível" /><div className="p-2"><p className="text-xs font-bold text-white">{project.title}</p><p className="text-[11px] text-slate-400">{project.category}</p></div></Link>)}
          </div>
          {projects.length === 0 && <><p className="mb-2 mt-3 text-[11px] text-slate-400">Inspirações de serviços — imagens ilustrativas, não obras executadas pela RA.</p><div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">{PUBLIC_EXAMPLES.map(item => <Link to="/portfolio" key={item.category} className="overflow-hidden rounded-lg border border-sky-900/50 bg-[#0b1b30] transition-all duration-300 motion-safe:hover:-translate-y-1 hover:border-sky-400 hover:shadow-[0_0_18px_#2563eb33]"><SafePublicImage src={item.image} alt={'Imagem ilustrativa: ' + item.title} className="aspect-[4/3] w-full object-cover" /><p className="p-2 text-xs font-bold">{item.title}</p></Link>)}</div></>}
        </motion.section>

        <motion.section {...reveal} id="about" className="min-w-0 scroll-mt-24 border-sky-900/50 lg:col-span-3 lg:border-l lg:pl-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Por que escolher a RA?</p>
          <h2 className="mt-1 text-lg font-black leading-snug text-white">Mais que um serviço,<br /> uma parceria de confiança.</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">{bio}</p>
          <div className="mt-3 space-y-1.5">
            {['Atendimento personalizado', 'Uso de materiais de qualidade', 'Equipe técnica qualificada', 'Cumprimento de prazos', 'Suporte e manutenção'].map(label => <p key={label} className="flex items-center gap-2 text-xs"><CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />{label}</p>)}
          </div>
        </motion.section>

        <motion.section {...reveal} id="testimonials" className="min-w-0 scroll-mt-24 border-sky-900/50 lg:col-span-3 lg:border-l lg:pl-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Depoimentos</p>
          <h2 className="mt-1 text-lg font-black text-white">O que nossos clientes dizem</h2>
          <div className="mt-3 rounded-xl border border-sky-900/50 bg-[#0b1b30] p-4 text-center">
            <p className="text-xs leading-relaxed text-slate-300">Já foi atendido pela RA? Compartilhe sua experiência conosco.</p>
            <div className="mt-3 flex justify-center gap-1 text-amber-400" aria-hidden="true">{[0, 1, 2, 3, 4].map(n => <Star key={n} className="h-4 w-4" />)}</div>
            <a href={'https://wa.me/' + phone + '?text=' + encodeURIComponent('Olá! Quero compartilhar minha avaliação sobre o atendimento da RA.')} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">Enviar avaliação pelo WhatsApp</a>
          </div>
        </motion.section>
      </div>

      <motion.section {...reveal} id="contact" className="mx-auto max-w-[1500px] scroll-mt-24 px-4 pb-4 sm:px-7">
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-sky-500/80 bg-gradient-to-r from-[#081526] via-[#0b3064] to-[#081526] p-4 shadow-[0_0_24px_#2563eb44] lg:flex-row">
          <PublicBrand className="shrink-0" />
          <div className="flex-1 text-center lg:text-left"><h2 className="text-lg font-black text-white">Pronto para transformar seu projeto em realidade?</h2><p className="mt-1 text-xs text-slate-300">Fale agora mesmo e solicite seu orçamento sem compromisso.</p></div>
            <Dialog open={isContactDialogOpen} onOpenChange={setIsContactDialogOpen}>
              <DialogTrigger
                render={
                  <Button className="bg-emerald-600 text-white hover:bg-emerald-500 rounded-xl px-5 py-3 h-auto font-bold shadow-xl group">
                    <Phone className="w-6 h-6 mr-3 group-hover:rotate-12 transition-transform" /> Conversar no WhatsApp <ArrowRight className="h-4 w-4" />
                  </Button>
                }
              />
              <DialogContent className="sm:max-w-[500px] max-h-[90dvh] overflow-y-auto rounded-2xl p-6 border border-sky-900 bg-[#0b1120] text-slate-100">
                <DialogHeader className="mb-6">
                  <DialogTitle className="text-3xl font-black tracking-tight">DADOS DO SERVIÇO</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleWhatsApp} className="space-y-5">
                  <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
                    <Label htmlFor="website">Deixe este campo vazio</Label>
                    <Input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold flex items-center gap-2">👨 Nome Completo</Label>
                    <Input id="name" name="name" required placeholder="Ex: João da Silva" className="rounded-xl h-12 border-sky-900 bg-[#14273e] text-white" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="font-bold">📱 WhatsApp</Label>
                      <Input id="phone" name="phone" required placeholder="(34) 99999-9999" className="rounded-xl h-12 border-sky-900 bg-[#14273e] text-white" />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-bold">📩 E-mail</Label>
                      <Input id="email" name="email" type="email" placeholder="email@exemplo.com" className="rounded-xl h-12 border-sky-900 bg-[#14273e] text-white" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold">📍 Endereço / Cidade</Label>
                    <Input id="address" name="address" placeholder="Bairro e Cidade" className="rounded-xl h-12 border-sky-900 bg-[#14273e] text-white" />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold">🛠 Tipo de Serviço</Label>
                    <Input id="serviceType" name="serviceType" required placeholder="Ex: Câmeras, Elétrica, etc." className="rounded-xl h-12 border-sky-900 bg-[#14273e] text-white" />
                  </div>
                  {leadSiteKey && <p className="text-xs text-slate-300">Usamos seus dados para atendimento e registro da solicitação. O WhatsApp continua disponível mesmo sem a confirmação do registro.</p>}
                  <LeadVerification key={verificationKey} siteKey={leadSiteKey} onToken={setLeadToken} />
                  {leadNotice && <p role="status" className="text-sm text-slate-200">{leadNotice}</p>}
                  <Button type="submit" size="lg" disabled={isSubmittingLead} className="w-full bg-primary hover:bg-primary/90 text-white rounded-xl h-14 text-lg font-bold mt-4 disabled:opacity-60">
                    {isSubmittingLead ? 'ENVIANDO...' : 'ENVIAR PELO WHATSAPP'}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
        </div>
      </motion.section>
    </motion.div>
  );
}
