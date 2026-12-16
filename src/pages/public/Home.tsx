import React from 'react';
import { useEffect, useState } from 'react';
import { doc, getDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { cn } from '../../lib/utils';
import { Button, buttonVariants } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

import { motion } from 'motion/react';
import { Phone, ArrowRight, Zap, Cpu, Shield, Network, CheckCircle2, MapPin, Star, Clock, Users, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import perfilImg from './perfil.jpg';
import SEO from '../../components/SEO';
import { publicMediaUrl } from './PortfolioPage';
import { isVideoMedia } from '../../services/storage/mediaAccess';

const BRANDS = [
  "JFL", "HIKVISION", "intelbras", "WEG", "SIEMENS", "STECK", "HDL", "PROTEC"
];

export default function Home() {
  const [phone, setPhone] = useState('5534992609206');
  const [profileName, setProfileName] = useState('Renan Augusto');
  const [companyName, setCompanyName] = useState('Elétrica, Automação e Segurança Eletrônica');
  const [bio, setBio] = useState('Olá! Eu sou Renan Augusto. Tenho dedicado minha carreira a oferecer soluções de alta qualidade em elétrica e automação.');
  const [projects, setProjects] = useState<{id:string; title:string; category:string; image:string | null}[]>([]);
  const [isContactDialogOpen, setIsContactDialogOpen] = useState(false);
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);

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

  const handleWhatsApp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingLead) return;
    setIsSubmittingLead(true);
    const formElement = e.currentTarget;
    const formData = new FormData(formElement);
    const data = {
      name: formData.get('name') as string,
      phone: formData.get('phone') as string,
      email: formData.get('email') as string,
      address: formData.get('address') as string,
      serviceType: formData.get('serviceType') as string,
    };
    const msg = `Olá! Meu nome é ${data.name}.\nPreciso de um serviço de: ${data.serviceType}.\nEndereço: ${data.address}\nTelefone: ${data.phone}`;
    const destinationPhone = phone && phone.trim() !== '' ? phone : '5534992609206';
    const whatsappWindow = window.open('about:blank', '_blank');
    try {
      const response = await fetch('/api/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, website: formData.get('website') || '' })
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || 'Não foi possível registrar seus dados.');
      }
      if (whatsappWindow) whatsappWindow.location.href = `https://wa.me/${destinationPhone}?text=${encodeURIComponent(msg)}`;
      else window.location.href = `https://wa.me/${destinationPhone}?text=${encodeURIComponent(msg)}`;
      formElement.reset();
      setIsContactDialogOpen(false);
    } catch (error) {
      console.error('Erro ao enviar lead:', error);
      if (whatsappWindow) whatsappWindow.close();
      alert(error instanceof Error ? error.message : 'Não foi possível enviar seus dados. Tente novamente.');
    } finally {
      setIsSubmittingLead(false);
    }
  };

  const services = [
    { Icon:Zap, title:'Instalações Elétricas', desc:'Residenciais, comerciais e industriais. Quadros, circuitos, padrões e adequações.', image:'https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&w=640&q=80' },
    { Icon:Cpu, title:'Automação', desc:'Controle de iluminação, climatização, portões e muito mais.', image:'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=640&q=80' },
    { Icon:Shield, title:'Segurança Eletrônica', desc:'CFTV, cerca elétrica, concertina e controle de acesso.', image:'https://images.unsplash.com/photo-1557597774-9d2739f85a76?auto=format&fit=crop&w=640&q=80' },
    { Icon:Network, title:'Redes e Infraestrutura', desc:'Roteadores, Wi-Fi, cabeamento estruturado e VDI.', image:'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=640&q=80' },
  ];
  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} className="bg-[#050a18] text-slate-100">
      <SEO title="RA | Elétrica, Automação e Segurança Eletrônica em Piumhi-MG" description="Projetos e soluções em elétrica, automação, segurança eletrônica e redes em Piumhi e região." keywords="elétrica, automação, segurança eletrônica, Piumhi, CFTV, redes" ogType="website" />
      <section id="inicio" className="relative isolate overflow-hidden border-b border-sky-900/40 bg-[#050a18]">
        <div className="absolute inset-y-0 right-0 hidden w-[67%] lg:block" aria-hidden="true"><img src="/ra-fachada-aprovada.jpg" alt="" className="h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-[#050a18] via-[#050a18]/10 to-transparent"/></div>
        <div className="relative mx-auto grid max-w-[1500px] items-center gap-6 px-5 py-10 sm:px-8 lg:grid-cols-[44%_56%] lg:py-14">
          <div className="relative z-10">
            <p className="mb-3 text-xs font-bold uppercase tracking-[.25em] text-sky-300">Projetos e soluções em</p>
            <h1 className="text-[clamp(1.9rem,3.2vw,3.5rem)] font-black uppercase leading-tight">Elétrica, Automação<br/> e <span className="text-sky-400">Segurança Eletrônica</span></h1>
            <p className="mt-4 max-w-lg text-slate-300">Mais segurança, conforto e eficiência para sua casa, empresa ou obra.</p>
            <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3">{services.map(({Icon,title})=><div key={title} className="flex items-center gap-2 text-xs font-semibold"><Icon className="h-6 w-6 shrink-0 text-sky-400"/>{title}</div>)}<div className="flex items-center gap-2 text-xs font-semibold"><FileText className="h-6 w-6 text-amber-400"/>Projetos e adequações</div><div className="flex items-center gap-2 text-xs font-semibold"><MapPin className="h-6 w-6 text-sky-400"/>Piumhi e região</div></div>
            <div className="flex flex-wrap gap-3"><Button onClick={()=>setIsContactDialogOpen(true)} className="h-12 rounded-xl bg-amber-400 px-5 font-black text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300"><Phone className="h-5 w-5"/> Solicitar Orçamento</Button><a href="#services" className="inline-flex items-center gap-2 rounded-xl border border-sky-700/60 bg-[#050a18]/70 px-5 py-3 font-semibold text-white hover:border-sky-400">Conheça Nossos Serviços <ArrowRight className="h-4 w-4"/></a></div>
          </div>
          <div className="relative min-h-52 overflow-hidden rounded-2xl lg:min-h-[330px]">
            <img src="/ra-fachada-aprovada.jpg" alt="Ilustração de residência moderna iluminada à noite — Soluções que Revolucionam" className="h-full min-h-52 w-full object-cover lg:hidden" fetchPriority="high"/>
            <span className="sr-only">Soluções que Revolucionam</span>
          </div>
        </div>
      </section>
      <section aria-label="Diferenciais" className="border-b border-sky-900/40 bg-[#081526]"><div className="mx-auto grid max-w-[1500px] grid-cols-2 gap-4 px-5 py-4 lg:grid-cols-4 lg:px-8">{[{Icon:Star,label:'Atendimento Personalizado'},{Icon:Clock,label:'Orçamento Rápido e Sem Compromisso'},{Icon:Shield,label:'Qualidade e Segurança'},{Icon:Users,label:'Atendimento em Piumhi-MG e Região'}].map(({Icon,label})=><div key={label} className="flex items-center gap-3 text-sm font-semibold"><Icon className="h-7 w-7 shrink-0 text-sky-400"/>{label}</div>)}</div></section>
      <section id="services" className="mx-auto max-w-[1500px] scroll-mt-24 px-5 py-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{services.map(({Icon,title,desc,image})=><article key={title} className="group overflow-hidden rounded-xl border border-sky-900/50 bg-[#0b1b30] shadow-lg transition hover:border-sky-500/80"><img src={image} alt="" loading="lazy" className="h-28 w-full object-cover sm:h-36" onError={e=>{e.currentTarget.style.display='none';}}/><div className="flex gap-3 p-4"><Icon className="mt-1 h-7 w-7 shrink-0 text-sky-400"/><div className="flex-1"><h3 className="text-base font-bold text-white">{title}</h3><p className="mt-2 text-xs text-slate-300">{desc}</p></div><button type="button" onClick={()=>setIsContactDialogOpen(true)} aria-label={'Solicitar orçamento: '+title} className="self-center rounded-full border border-sky-700 bg-sky-950 p-2 text-sky-300 hover:bg-blue-600 hover:text-white"><ArrowRight className="h-4 w-4"/></button></div></article>)}</div>
      </section>
      <section aria-label="Indicadores" className="border-y border-sky-900/40 bg-[#071321]"><div className="mx-auto grid max-w-[1500px] grid-cols-2 items-center gap-5 px-5 py-5 lg:grid-cols-[repeat(4,minmax(0,1fr))_1.5fr] lg:px-8">{[{Icon:Zap,n:'+100',label:'Projetos Realizados'},{Icon:Users,n:'+50',label:'Clientes Atendidos'},{Icon:Clock,n:'+10 Anos',label:'De Experiência'},{Icon:Shield,n:'100%',label:'Compromisso e Qualidade'}].map(({Icon,n,label})=><div key={label} className="flex items-center gap-3"><Icon className="h-8 w-8 shrink-0 text-sky-400"/><div><p className="text-xl font-black text-sky-400">{n}</p><p className="text-xs text-slate-300">{label}</p></div></div>)}<button onClick={()=>setIsContactDialogOpen(true)} className="col-span-2 flex items-center justify-center gap-3 rounded-xl border border-sky-700/70 bg-gradient-to-r from-[#0b2340] to-blue-700 p-4 font-bold text-white lg:col-span-1"><FileText className="h-6 w-6"/> Orçamento Rápido <ArrowRight className="h-4 w-4"/></button></div></section>
      <div className="mx-auto grid max-w-[1500px] gap-6 px-5 py-7 lg:grid-cols-[2fr_1fr_1fr] lg:px-8">
        <section id="portfolio" className="scroll-mt-24">
          <p className="text-xs font-bold uppercase tracking-widest text-sky-300">Nossos projetos</p><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="mt-2 text-xl font-black">Obras que Falam por Nós</h2><Link to="/portfolio" className="inline-flex items-center gap-1 rounded-lg border border-sky-800 px-3 py-2 text-xs font-semibold hover:border-sky-400">Ver Todos os Projetos <ArrowRight className="h-4 w-4"/></Link></div>
          <p className="mt-2 text-sm text-slate-400">Confira os trabalhos publicados em nosso portfólio.</p>
          <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">{projects.map(project=><Link key={project.id} to="/portfolio" className="group overflow-hidden rounded-lg bg-[#0b1b30]"><div className="aspect-[4/3] overflow-hidden bg-slate-900">{project.image?<img src={project.image} alt={project.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" onError={e=>{e.currentTarget.style.display='none';}}/>:<div className="flex h-full items-center justify-center"><Zap className="h-8 w-8 text-sky-500"/></div>}</div><div className="p-2"><p className="text-xs font-bold">{project.title}</p><p className="text-xs text-slate-400">{project.category}</p></div></Link>)}</div>
          {projects.length===0&&<p className="mt-4 text-sm text-slate-400">Explore a galeria completa pelo botão acima.</p>}
        </section>
        <section id="about" className="scroll-mt-24 border-sky-900/50 lg:border-l lg:pl-6"><p className="text-xs font-bold uppercase tracking-widest text-sky-300">Por que escolher a RA?</p><h2 className="mt-2 text-xl font-black">Mais que um serviço, uma parceria de confiança.</h2><p className="mt-2 text-sm text-slate-300">{bio}</p><div className="mt-4 space-y-2">{['Atendimento personalizado','Uso de materiais de qualidade','Equipe técnica qualificada','Cumprimento de prazos','Suporte e manutenção'].map(label=><p key={label} className="flex items-center gap-2 text-xs"><CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400"/>{label}</p>)}</div></section>
        <section id="testimonials" className="scroll-mt-24 border-sky-900/50 lg:border-l lg:pl-6"><p className="text-xs font-bold uppercase tracking-widest text-sky-300">Depoimentos</p><h2 className="mt-2 text-xl font-black">O que nossos clientes dizem</h2><div className="mt-4 rounded-xl border border-sky-900/50 bg-[#0b1b30] p-5 text-center"><div className="flex justify-center gap-1 text-amber-400" aria-hidden="true">{[0,1,2,3,4].map(n=><Star key={n} className="h-4 w-4"/>)}</div><p className="mt-3 text-sm text-slate-300">Já foi atendido pela RA? Compartilhe sua experiência conosco.</p><a className="mt-4 inline-block text-sm font-bold text-sky-300" href={'https://wa.me/'+phone} target="_blank" rel="noopener noreferrer">Enviar depoimento</a></div></section>
      </div>
      <section id="contact" className="mx-auto max-w-[1500px] scroll-mt-24 px-5 pb-6 lg:px-8"><div className="flex flex-col items-center gap-4 rounded-2xl border border-sky-500/70 bg-gradient-to-r from-[#081526] via-[#0b2340] to-[#081526] p-5 shadow-[0_0_25px_#2563eb33] lg:flex-row"><img src="/logo.jpg?v=6" alt="RA" className="h-14 w-14 rounded-lg object-cover"/><div className="flex-1 text-center lg:text-left"><h2 className="text-xl font-black">Pronto para transformar seu projeto em realidade?</h2><p className="text-sm text-slate-300">Fale agora mesmo e solicite seu orçamento sem compromisso.</p></div>
            <Dialog open={isContactDialogOpen} onOpenChange={setIsContactDialogOpen}>
              <DialogTrigger
                render={
                  <Button className="bg-emerald-600 text-white hover:bg-emerald-500 rounded-xl px-5 py-3 h-auto font-bold shadow-xl group">
                    <Phone className="w-6 h-6 mr-3 group-hover:rotate-12 transition-transform" /> Conversar no WhatsApp
                  </Button>
                }
              />
              <DialogContent className="sm:max-w-[500px] rounded-[3rem] p-8 border-none bg-slate-50 text-slate-900">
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
                    <Input id="name" name="name" required placeholder="Ex: João da Silva" className="rounded-xl h-12 border-slate-200 bg-white" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="font-bold">📱 WhatsApp</Label>
                      <Input id="phone" name="phone" required placeholder="(34) 99999-9999" className="rounded-xl h-12 border-slate-200" />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-bold">📩 E-mail</Label>
                      <Input id="email" name="email" type="email" placeholder="email@exemplo.com" className="rounded-xl h-12 border-slate-200" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold">📍 Endereço / Cidade</Label>
                    <Input id="address" name="address" placeholder="Bairro e Cidade" className="rounded-xl h-12 border-slate-200" />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold">🛠 Tipo de Serviço</Label>
                    <Input id="serviceType" name="serviceType" required placeholder="Ex: Câmeras, Elétrica, etc." className="rounded-xl h-12 border-slate-200" />
                  </div>
                  <Button type="submit" size="lg" disabled={isSubmittingLead} className="w-full bg-primary hover:bg-primary/90 text-white rounded-xl h-14 text-lg font-bold mt-4 disabled:opacity-60">
                    {isSubmittingLead ? 'ENVIANDO...' : 'ENVIAR E CHAMAR NO WHATSAPP'}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
      </div></section>
    </motion.div>
  );
}
