import React from 'react';
import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { cn } from '../../lib/utils';
import { Button, buttonVariants } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

import { motion } from 'motion/react';
import { Phone, ArrowRight, Zap, Cpu, Shield, Network, CheckCircle2, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import perfilImg from './perfil.jpg';
import SEO from '../../components/SEO';

const BRANDS = [
  "JFL", "HIKVISION", "intelbras", "WEG", "SIEMENS", "STECK", "HDL", "PROTEC"
];

export default function Home() {
  const [phone, setPhone] = useState('5534992609206');
  const [profileName, setProfileName] = useState('Renan Augusto');
  const [companyName, setCompanyName] = useState('Elétrica, Automação e Segurança Eletrônica');
  const [bio, setBio] = useState('Olá! Eu sou Renan Augusto. Tenho dedicado minha carreira a oferecer soluções de alta qualidade em elétrica e automação.');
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

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-white text-slate-900">
      <SEO title="RA | Elétrica, Automação e Segurança Eletrônica em Piumhi-MG" description="Projetos e soluções em elétrica, automação, segurança eletrônica e redes em Piumhi e região." keywords="elétrica, automação, segurança eletrônica, Piumhi, CFTV, redes" ogType="website" />
      <section className="relative isolate overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 bg-dot-pattern opacity-10" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 md:px-10 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="mb-6 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-blue-300"><MapPin className="h-4 w-4" /> Piumhi-MG e região</p>
            <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">Projetos e Soluções em <span className="text-blue-400">Elétrica, Automação</span> e Segurança Eletrônica</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">Tecnologia, segurança e organização para sua casa, empresa ou propriedade rural. Do planejamento à execução, uma solução para cada necessidade.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#contact" className={cn(buttonVariants({ size: 'lg' }), 'h-auto gap-2 rounded-xl bg-blue-600 px-6 py-4 text-white hover:bg-blue-700')}><Phone className="h-5 w-5" /> WhatsApp / Orçamento</a>
              <a href="#services" className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-6 py-4 font-bold hover:bg-white/10">Nossos serviços <ArrowRight className="h-4 w-4" /></a>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-slate-800 shadow-2xl">
            <img src="https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&q=85&w=1200" alt="Imagem ilustrativa de trabalho técnico em instalações elétricas" className="aspect-[5/4] w-full object-cover" fetchPriority="high" onError={e => { if (e.currentTarget.src !== new URL(perfilImg, window.location.href).href) e.currentTarget.src = perfilImg; }} />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent p-6 pt-16"><p className="font-bold text-white">RA | Soluções que revolucionam</p><p className="text-sm text-slate-200">Qualidade técnica em cada detalhe</p></div>
          </div>
        </div>
      </section>
      <section aria-label="Indicadores" className="bg-slate-900 text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 py-9 md:grid-cols-4 md:px-10">
          {[['+100','Projetos Realizados'],['+50','Clientes Atendidos'],['+10','Anos de Experiência'],['100%','Compromisso e Qualidade']].map(([number,label]) => <div key={label} className="border-l border-blue-400/50 pl-4"><p className="text-3xl font-black text-blue-400 sm:text-4xl">{number}</p><p className="mt-1 text-sm text-slate-200">{label}</p></div>)}
        </div>
      </section>
      <section id="services" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 md:px-10">
        <p className="font-bold uppercase tracking-widest text-blue-700">O que fazemos</p>
        <h2 className="mt-3 text-3xl font-black tracking-tight md:text-5xl">Soluções completas para seu projeto</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {Icon: Zap,title:'Instalações Elétricas',desc:'Instalações residenciais e comerciais, quadros elétricos, manutenção e organização.'},
            {Icon: Cpu,title:'Automação',desc:'Iluminação inteligente, controle de equipamentos, portões e conforto.'},
            {Icon: Shield,title:'Segurança Eletrônica',desc:'CFTV, cercas elétricas, alarmes e controle de acesso.'},
            {Icon: Network,title:'Redes e Infraestrutura',desc:'Cabeamento estruturado, Wi-Fi e infraestrutura de comunicação.'}
          ].map(({Icon,title,desc}) => <article key={title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6 transition hover:-translate-y-1 hover:shadow-lg"><Icon className="mb-6 h-9 w-9 text-blue-700" /><h3 className="text-xl font-bold">{title}</h3><p className="mt-3 leading-relaxed text-slate-600">{desc}</p><a href="#contact" className="mt-6 inline-flex items-center gap-2 font-bold text-blue-700">Solicitar orçamento <ArrowRight className="h-4 w-4" /></a></article>)}
        </div>
      </section>
      <section className="bg-slate-100 py-16">
        <div className="mx-auto max-w-7xl px-5 md:px-10">
          <p className="font-bold uppercase tracking-widest text-blue-700">Portfólio</p>
          <h2 className="mt-3 text-3xl font-black md:text-5xl">Obras que Falam por Nós</h2>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">Conheça os registros de trabalhos publicados pela RA e veja nossas soluções na prática.</p>
          <Link to="/portfolio" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-6 py-4 font-bold text-white hover:bg-slate-800">Ver portfólio de projetos <ArrowRight className="h-5 w-5" /></Link>
        </div>
      </section>
      <section id="about" className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 md:grid-cols-2 md:px-10">
        <img src={perfilImg} alt={profileName} loading="lazy" className="aspect-square w-full max-w-lg rounded-3xl object-cover shadow-xl" />
        <div>
          <p className="font-bold uppercase tracking-widest text-blue-700">Sobre a RA</p>
          <h2 className="mt-3 text-3xl font-black md:text-5xl">Mais que um serviço, uma parceria de confiança</h2>
          <p className="mt-5 text-xl font-semibold">{profileName}</p><p className="mt-2 leading-relaxed text-slate-600">{bio}</p>
          <div className="mt-6 space-y-3">{['Atendimento próximo e transparente','Organização e segurança nas instalações','Soluções adequadas à necessidade de cada cliente','Acompanhamento em todas as etapas'].map(label => <p key={label} className="flex items-center gap-3 font-medium"><CheckCircle2 className="h-5 w-5 shrink-0 text-blue-700" />{label}</p>)}</div>
        </div>
      </section>
      <section className="bg-slate-50 py-12"><div className="mx-auto max-w-7xl px-5 md:px-10">
        <h2 className="text-2xl font-black">Depoimentos de clientes</h2>
        <p className="mt-3 text-slate-600">Sua experiência importa. Já foi atendido pela RA? Conte-nos como foi seu atendimento pelo WhatsApp.</p>
        <a href="#contact" className="mt-4 inline-flex items-center gap-2 font-bold text-blue-700">Fale conosco <ArrowRight className="h-4 w-4" /></a>
        <p className="mt-10 text-sm font-bold uppercase tracking-widest text-slate-600">Marcas com as quais trabalhamos</p>
        <div className="mt-5 flex flex-wrap gap-x-10 gap-y-4">{BRANDS.map(brand => <span key={brand} className="text-xl font-black text-slate-800">{brand}</span>)}</div>
      </div></section>
      <section id="contact" className="scroll-mt-24 bg-blue-800 px-5 py-16 text-center text-white">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-black md:text-5xl">Vamos conversar sobre seu projeto?</h2>
          <p className="mb-8 mt-4 text-lg text-blue-100">Solicite um orçamento. Atendimento em Piumhi-MG e região.</p>
            <Dialog open={isContactDialogOpen} onOpenChange={setIsContactDialogOpen}>
              <DialogTrigger
                render={
                  <Button className="bg-white text-primary hover:bg-slate-100 rounded-full px-12 py-8 h-auto text-xl font-black shadow-xl group">
                    <Phone className="w-6 h-6 mr-3 group-hover:rotate-12 transition-transform" /> INICIAR ATENDIMENTO
                  </Button>
                }
              />
              <DialogContent className="sm:max-w-[500px] rounded-[3rem] p-8 border-none bg-slate-50">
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
          <p className="mt-5"><a className="underline" href={'https://wa.me/' + phone} target="_blank" rel="noopener noreferrer">Conversar diretamente no WhatsApp</a></p>
        </div>
      </section>
      <section aria-label="Informações e navegação" className="bg-slate-950 px-5 py-12 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-3 md:px-5">
          <div><img src="/logo.jpg?v=6" alt="RA" className="mb-4 h-16 w-16 rounded-xl object-cover" /><p className="font-bold text-white">RA | {companyName}</p><p className="mt-2">Piumhi-MG e região</p></div>
          <div className="flex flex-col items-start gap-3"><h2 className="font-bold text-white">Navegação</h2><Link to="/">Início</Link><a href="#services">Serviços</a><Link to="/portfolio">Portfólio</Link><Link to="/login">Acesso profissional</Link></div>
          <div><h2 className="font-bold text-white">Contato</h2><a className="mt-3 inline-block" href={'https://wa.me/' + phone} target="_blank" rel="noopener noreferrer">WhatsApp</a><p className="mt-3"><a href="#contact">Solicitar orçamento</a></p></div>
        </div>
      </section>
    </motion.div>
  );
}
