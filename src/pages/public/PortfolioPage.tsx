import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, limit, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '../../components/ui/dialog';
import { Camera, ArrowRight, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import SEO from '../../components/SEO';
import { isPrivateMedia, isVideoMedia } from '../../services/storage/mediaAccess';
import { SafePublicImage } from './PublicSiteVisuals';
import { PUBLIC_PHOTOS, PUBLIC_EXAMPLES, illustrativePhoto, projectGroup } from './publicPhotos';

const STATIC_SERVICES = [
  { id:'1', name:'Cercas eletrificadas', image:PUBLIC_PHOTOS.cftv },
  { id:'2', name:'Instalações de concertinas', image:PUBLIC_PHOTOS.cftv },
  { id:'3', name:'Projetos elétricos', image:PUBLIC_PHOTOS.projetos },
  { id:'4', name:'Reparos elétricos', image:PUBLIC_PHOTOS.eletrica },
  { id:'5', name:'Automatizadores eletrônicos', image:PUBLIC_PHOTOS.automacao },
  { id:'6', name:'Sistemas de CFTV', image:PUBLIC_PHOTOS.cftv },
  { id:'7', name:'Controle de acesso', image:PUBLIC_PHOTOS.cftv },
  { id:'8', name:'Instalações elétricas', image:PUBLIC_PHOTOS.eletrica },
];
const FILTERS = ['Todos','Instalações Elétricas','Automação','Segurança Eletrônica','Redes'];

const BRANDS = [
  "JFL", "HIKVISION", "intelbras", "WEG", "SIEMENS", "STECK", "HDL", "PROTEC"
];

interface Portfolio {
  id: string;
  title: string;
  description: string;
  category: string;
  photoUrl: string | null;
  mediaUrls?: string[];
}

// Private references are never loaded directly by anonymous visitors.
// The API rechecks project visibility and ownership before issuing a short-lived URL.
export function publicMediaUrl(value: unknown, itemId: string, slot: string): string | null {
  if (typeof value !== 'string' || !value) return null;
  if (!isPrivateMedia(value)) return value;
  try {
    const parsed = new URL(value);
    if (!parsed.pathname.startsWith('/storage/v1/object/authenticated/portfolio/')) return null;
    const name = decodeURIComponent(parsed.pathname.split('/').pop() || '');
    if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(name)) return null;
    return `/api/public/portfolio/${encodeURIComponent(itemId)}/media/${slot}/${encodeURIComponent(name)}`;
  } catch { return null; }
}

// During migration, preview-only covers are separate from the live site's images.
const previewCategoryCovers = import.meta.env.VITE_SUPABASE_PORTFOLIO_UPLOADS === 'true';

function categoryCoverUrl(value: unknown, id: string): string | null {
  if (typeof value !== 'string' || !value) return null;
  if (!isPrivateMedia(value)) return value;
  try {
    const parsed = new URL(value);
    const parts = parsed.pathname.split('/');
    if (!parsed.pathname.startsWith('/storage/v1/object/authenticated/portfolio/') ||
        parts[parts.length - 3] !== 'categories' || parts[parts.length - 2] !== id) return null;
    const filename = decodeURIComponent(parts[parts.length - 1] || '');
    if (!/^[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(filename)) return null;
    return `/api/public/portfolio/categories/${id}/${encodeURIComponent(filename)}`;
  } catch { return null; }
}

// Componente focado na experiência de visualização do projeto (Carousel Premium com Lightbox)
function ProjectMediaViewer({ items }: { items: string[] }) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const handleScroll = () => {
    if (scrollRef.current) {
      const scrollPos = scrollRef.current.scrollLeft;
      const width = scrollRef.current.clientWidth;
      if (width > 0) {
        const index = Math.round(scrollPos / width);
        if (index !== currentIndex) setCurrentIndex(index);
      }
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeft(scrollRef.current.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !scrollRef.current) return;
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 2;
    scrollRef.current.scrollLeft = scrollLeft - walk;
  };

  const scrollTo = (index: number) => {
    if (scrollRef.current) {
      const width = scrollRef.current.clientWidth;
      scrollRef.current.scrollTo({ left: index * width, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-8 select-none">
      {/* Viewer Header Info (Innovative element) */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full border border-white/10 backdrop-blur-md">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div>
            <span className="text-[10px] font-black text-white/90 uppercase tracking-widest">
              {currentIndex + 1} / {items.length}
            </span>
          </div>
          {isVideoMedia(items[currentIndex] || '') || items[currentIndex]?.includes('youtube.com') || items[currentIndex]?.includes('youtu.be') ? (
            <span className="text-[10px] font-black text-primary uppercase tracking-widest bg-primary/10 px-3 py-1 rounded-full border border-primary/20">Vídeo</span>
          ) : (
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-white/5 px-3 py-1 rounded-full border border-white/5">Foto</span>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-4">
          <div className="flex gap-1">
            {items.map((_, i) => (
              <div
                key={i}
                className={`h-1 rounded-full transition-all duration-500 ${i === currentIndex ? 'w-8 bg-primary' : 'w-2 bg-white/20'}`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="relative group/viewer overflow-hidden rounded-[2.5rem] md:rounded-[4rem] bg-slate-900 border border-white/10 shadow-[0_30px_100px_-20px_rgba(0,0,0,0.5)]">
        {/* Progress bar top */}
        <div className="absolute top-0 left-0 right-0 h-1 z-50 overflow-hidden bg-white/5">
          <motion.div
            className="h-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${((currentIndex + 1) / items.length) * 100}%` }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          />
        </div>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
          className={`flex overflow-x-auto snap-x snap-mandatory hide-scrollbar select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {items.map((url, index) => {
            const ytMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
            return (
              <div key={index} className="flex-shrink-0 w-full h-[60vh] sm:h-[70vh] md:h-[80vh] min-h-[400px] max-h-[900px] snap-center flex items-center justify-center relative overflow-hidden bg-black/60">
                {/* Background blur with Ken Burns effect */}
                <motion.div
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 opacity-30 blur-[120px] pointer-events-none scale-110"
                  style={{ backgroundImage: isVideoMedia(url) ? undefined : `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
                />

                {ytMatch ? (
                  <div className="relative z-10 w-full h-full p-3 sm:p-6 md:p-12">
                    <iframe
                      src={`https://www.youtube.com/embed/${ytMatch[1]}?autoplay=0&rel=0&modestbranding=1`}
                      className="w-full h-full rounded-3xl md:rounded-[3.5rem] shadow-2xl border border-white/10"
                      allowFullScreen
                      loading="lazy"
                    />
                  </div>
                ) : isVideoMedia(url) ? (
                  <video src={url} controls playsInline preload="metadata" className="relative z-10 max-w-full max-h-full w-full h-full object-contain" onMouseDown={e => e.stopPropagation()} />
                ) : (
                  <div className="relative z-10 w-full h-full flex items-center justify-center p-4 sm:p-8 md:p-16">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={url}
                        initial={{ opacity: 0, scale: 0.9, filter: 'blur(20px)' }}
                        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, scale: 1.1, filter: 'blur(20px)' }}
                        transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
                        className="relative w-full h-full flex items-center justify-center"
                      >
                        <SafePublicImage
                          src={url}
                          alt={`Mídia ${index + 1}`}
                          className="max-w-full max-h-full w-auto h-auto object-contain rounded-3xl md:rounded-[4rem] shadow-[0_40px_100px_rgba(0,0,0,0.8)] border border-white/10 transition-transform duration-1000 group-hover/viewer:scale-[1.02]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-tr from-slate-950/30 via-transparent to-white/5 pointer-events-none rounded-3xl md:rounded-[4rem]" />
                      </motion.div>
                    </AnimatePresence>

                    <motion.button
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setSelectedImage(url)}
                      className="absolute bottom-6 right-6 md:bottom-12 md:right-12 p-6 rounded-[2rem] bg-slate-950/80 backdrop-blur-2xl text-white border border-white/20 opacity-0 group-hover/viewer:opacity-100 transition-all hover:bg-primary hover:border-primary/50 shadow-3xl z-30"
                    >
                      <Maximize2 className="w-7 h-7" />
                    </motion.button>
                  </div>
                )}
              </div>
            );
          })}
        </div>


        {/* Navigation Overlays */}
        {items.length > 1 && (
          <>
            <motion.button
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: currentIndex === 0 ? 0 : 1 }}
              whileHover={{ scale: 1.1 }}
              onClick={() => scrollTo(currentIndex - 1)}
              disabled={currentIndex === 0}
              className={`absolute left-6 md:left-10 top-1/2 -translate-y-1/2 p-5 rounded-3xl bg-slate-950/50 backdrop-blur-xl text-white border border-white/10 transition-all z-20 shadow-2xl hover:bg-primary ${currentIndex === 0 ? 'invisible pointer-events-none' : ''}`}
            >
              <ChevronLeft className="w-8 h-8" />
            </motion.button>
            <motion.button
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: currentIndex === items.length - 1 ? 0 : 1 }}
              whileHover={{ scale: 1.1 }}
              onClick={() => scrollTo(currentIndex + 1)}
              disabled={currentIndex === items.length - 1}
              className={`absolute right-6 md:right-10 top-1/2 -translate-y-1/2 p-5 rounded-3xl bg-slate-950/50 backdrop-blur-xl text-white border border-white/10 transition-all z-20 shadow-2xl hover:bg-primary ${currentIndex === items.length - 1 ? 'invisible pointer-events-none' : ''}`}
            >
              <ChevronRight className="w-8 h-8" />
            </motion.button>
          </>
        )}
      </div>

      {/* Thumbnails / Indicators */}
      {items.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-4 px-4">
          {items.map((url, index) => {
            const ytMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
            return (
              <motion.button
                key={index}
                whileHover={{ y: -5, scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => scrollTo(index)}
                className={`relative w-20 h-16 md:w-24 md:h-20 rounded-2xl overflow-hidden border-2 transition-all duration-500 ${currentIndex === index ? 'border-primary ring-8 ring-primary/10 shadow-[0_0_30px_rgba(59,130,246,0.3)]' : 'border-white/10 opacity-40 grayscale hover:grayscale-0 hover:opacity-100'}`}
              >
                {!isVideoMedia(url) && <SafePublicImage src={ytMatch ? `https://img.youtube.com/vi/${ytMatch[1]}/0.jpg` : url} className="w-full h-full object-cover" alt={`Miniatura ${index + 1}`} />}
                {(ytMatch || isVideoMedia(url)) && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40">
                    <div className="w-6 h-6 rounded-full bg-primary/80 flex items-center justify-center pl-0.5 shadow-lg backdrop-blur-sm">
                      <div className="w-0 h-0 border-t-[5px] border-t-transparent border-l-[8px] border-l-white border-b-[5px] border-b-transparent"></div>
                    </div>
                  </div>
                )}
                {currentIndex === index && (
                  <motion.div layoutId="thumb-active" className="absolute bottom-0 left-0 right-0 h-1.5 bg-primary" />
                )}
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/98 backdrop-blur-3xl p-2 md:p-12 overflow-hidden"
            onClick={() => setSelectedImage(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute top-6 right-6 md:top-10 md:right-10 flex items-center gap-4 z-[210]"
            >
              <span className="hidden md:block text-[10px] font-black text-white/40 uppercase tracking-[0.4em]">Toque para fechar</span>
              <motion.button
                whileHover={{ scale: 1.1, backgroundColor: 'rgba(239, 68, 68, 0.9)' }}
                whileTap={{ scale: 0.9 }}
                className="p-5 rounded-3xl bg-white/5 text-white hover:bg-red-500 transition-colors shadow-2xl border border-white/10"
                onClick={() => setSelectedImage(null)}
              >
                <X className="w-8 h-8" />
              </motion.button>
            </motion.div>

            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-full h-full flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <SafePublicImage
                src={selectedImage}
                className="max-w-full max-h-full object-contain rounded-3xl shadow-[0_0_150px_rgba(0,0,0,0.8)] border border-white/5 select-none"
                alt="Foto do projeto em tela cheia"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent pointer-events-none rounded-3xl" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function PortfolioPage() {
  const reduceMotion = useReducedMotion();
  const reveal = { initial: reduceMotion ? false as const : { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.1 }, transition: { duration: 0.35 } };
  const [portfolio, setPortfolio] = useState<Portfolio[]>([]);
  const [categoryPhotos, setCategoryPhotos] = useState<Record<string, string>>({});
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Todos');
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    // Scroll to top when opening the page
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Listens for customized category images
    const unsubCats = onSnapshot(doc(db, 'site_settings', 'categories'),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const images = { ...(data.images || {}), ...(previewCategoryCovers ? data.previewImages || {} : {}) };
          const resolved: Record<string, string> = {};
          for (const service of STATIC_SERVICES) {
            const url = categoryCoverUrl(images[service.id], service.id);
            if (url) resolved[service.id] = url;
          }
          setCategoryPhotos(resolved);
        }
        setCategoriesLoaded(true);
      },
      (err) => {
        console.error("Error loading category images:", err);
        setCategoriesLoaded(true);
      }
    );

    async function fetchData() {
      setLoading(true);
      try {
        // Query only explicitly public items belonging to the canonical site owner.
        const config = await getDoc(doc(db, 'site_settings', 'public_config'));
        const ownerId = config.data()?.ownerId;
        if (typeof ownerId !== 'string' || !ownerId) {
          setPortfolio([]);
          return;
        }
        const portSnap = await getDocs(query(collection(db, 'portfolio'), where('userId', '==', ownerId), where('isPublic', '==', true), limit(30)));
        const p: Portfolio[] = [];
        portSnap.forEach(d => {
          const data = d.data();
          if (data.isPublic === true && data.userId === ownerId) {
             p.push({
               ...data, id: d.id,
               photoUrl: publicMediaUrl(data.photoUrl, d.id, 'cover'),
               mediaUrls: Array.isArray(data.mediaUrls)
                 ? data.mediaUrls.slice(0, 50).map((url, i) => publicMediaUrl(url, d.id, String(i))).filter((url): url is string => url !== null)
                 : [],
             } as Portfolio);
          }
        });

        // Sort manually by date
        setPortfolio(p.sort((a: any, b: any) => (b.updatedAt || 0) - (a.updatedAt || 0)));
      } catch (e: any) {
        console.error("Error loading portfolio data:", e);
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    }

    fetchData();

    return () => {
      unsubCats();
    };
  }, []);

  const visible = portfolio.filter(p => filter === 'Todos' || projectGroup(p.category + ' ' + p.title) === filter);
  const examples = PUBLIC_EXAMPLES.filter(p => filter === 'Todos' || p.category === filter);
  return (
    <motion.div initial={reduceMotion ? false : {opacity:0}} animate={{opacity:1}} className="min-h-[75vh] bg-[#050a18] pb-12 text-slate-100">
      <SEO title="Portfólio de Projetos | RA Elétrica e Automação" description="Conheça nossos projetos publicados de elétrica, automação, segurança eletrônica e redes." canonicalUrl="https://ra-eletrica.com.br/portfolio" keywords="portfólio, elétrica, automação, CFTV, Piumhi" ogType="website" />
      <section className="relative isolate overflow-hidden border-b border-sky-900/50 bg-[#0b1120]">
        <SafePublicImage src={PUBLIC_PHOTOS.hero} alt="Residência iluminada — imagem ilustrativa" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" eager />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#050a18] via-[#050a18]/80 to-transparent"/>
        <div className="mx-auto max-w-[1500px] px-5 py-16 sm:px-8">
          <Link to="/" className="text-xs font-bold text-sky-300">Início / Portfólio</Link>
          <p className="mt-6 text-xs font-bold uppercase tracking-[.25em] text-sky-400">RA • Projetos e soluções</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-white sm:text-5xl">Obras que Falam por Nós</h1>
          <p className="mt-4 max-w-xl text-slate-300">Conheça nossos trabalhos publicados e as soluções que transformam ambientes com segurança, conforto e eficiência.</p>
        </div>
      </section>
      <section id="portfolio" className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8">
        <div className="flex flex-wrap gap-2" aria-label="Filtrar projetos">{FILTERS.map(name=><button type="button" key={name} onClick={()=>setFilter(name)} aria-pressed={filter===name} className={'rounded-xl border px-4 py-2.5 text-sm font-bold transition '+(filter===name?'border-blue-500 bg-blue-600 text-white':'border-sky-900 bg-[#0b1b30] text-slate-300 hover:border-sky-400')}>{name}</button>)}</div>
        {loading ? <p role="status" className="py-12 text-center text-sky-300">Carregando projetos...</p> : <>
          {loadError && <p role="alert" className="mt-5 rounded-xl border border-amber-500/30 p-3 text-sm text-amber-200">Não foi possível consultar os projetos agora.</p>}
          {visible.length > 0 ? <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map(p=>{
            const media = [...new Set([...(p.photoUrl?[p.photoUrl]:[]),...(p.mediaUrls||[])])];
            const cover = media.find(url=>!isVideoMedia(url)&&!/(youtube\.com|youtu\.be)/i.test(url));
            return <Dialog key={p.id}>
              <DialogTrigger render={<button type="button" className="group block h-full overflow-hidden rounded-2xl border border-sky-900/70 bg-[#0B1120] text-left shadow-lg transition-all duration-300 motion-safe:hover:-translate-y-1 hover:border-sky-400 hover:shadow-[0_0_20px_#2563eb33] focus-visible:ring-2 focus-visible:ring-sky-400">
                <div className="relative aspect-video overflow-hidden"><SafePublicImage src={cover} fallbackSrc={illustrativePhoto(p.category)} alt={p.title} className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"/><span className="absolute left-3 top-3 rounded-lg bg-[#050a18]/90 px-3 py-1 text-xs font-bold text-sky-300">{p.category||'Projeto'}</span></div>
                <div className="p-5"><h2 className="text-xl font-bold text-white">{p.title}</h2><p className="mt-2 line-clamp-2 text-sm text-slate-300">{p.description}</p><span className="mt-4 flex items-center justify-between text-sm font-bold text-sky-300">Ver projeto <ArrowRight className="h-4 w-4"/></span></div>
              </button>}/>
              <DialogContent className="max-h-[92dvh] w-[96vw] max-w-[1100px] overflow-y-auto rounded-2xl border border-sky-900 bg-[#050a18] p-5 text-white sm:p-8">
                <DialogHeader><DialogTitle className="pr-8 text-2xl font-black text-white">{p.title}</DialogTitle><DialogDescription className="whitespace-pre-wrap text-slate-300">{p.description||p.category}</DialogDescription></DialogHeader>
                {media.length>0 ? <ProjectMediaViewer items={media}/> : <p className="rounded-xl bg-[#0b1b30] p-5 text-slate-300">Nenhuma mídia publicada neste projeto.</p>}
              </DialogContent>
            </Dialog>;
          })}</div> : <div className="mt-6"><p className="text-sm text-slate-300">{loadError?'Veja algumas inspirações de serviços.':'Nenhum projeto publicado nesta seleção.'} Imagens ilustrativas, não obras executadas pela RA.</p><div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{examples.map(p=><article key={p.category} className="overflow-hidden rounded-2xl border border-sky-900/60 bg-[#0B1120] transition-all duration-300 motion-safe:hover:-translate-y-1 hover:border-sky-400 hover:shadow-[0_0_20px_#2563eb33]"><SafePublicImage src={p.image} alt={'Imagem ilustrativa: '+p.title} className="aspect-video w-full object-cover"/><h2 className="p-4 font-bold">{p.title}</h2></article>)}</div></div>}
        </>}
      </section>
      <motion.section {...reveal} id="services" className="mx-auto max-w-[1500px] border-t border-sky-900/40 px-5 py-8 sm:px-8"><h2 className="text-xl font-black">Áreas de atuação</h2><div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{STATIC_SERVICES.map(s=><article key={s.id} className="overflow-hidden rounded-xl border border-sky-900/50 bg-[#0B1120] transition-all duration-300 motion-safe:hover:-translate-y-1 hover:border-sky-400 hover:shadow-[0_0_20px_#2563eb33]"><SafePublicImage src={categoryPhotos[s.id]||s.image} fallbackSrc={s.image} alt={s.name} className="aspect-video w-full object-cover"/><p className="p-3 text-sm font-bold">{s.name}</p></article>)}</div></motion.section>
      <div className="mx-auto max-w-[1500px] px-5 sm:px-8"><div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-500/60 bg-gradient-to-r from-[#081526] to-[#0b3064] p-5"><div><h2 className="text-xl font-black">Vamos transformar seu projeto em realidade?</h2><p className="mt-1 text-sm text-slate-300">Atendimento em Piumhi-MG e região.</p></div><Link to="/#contact" className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-bold text-slate-950">Solicitar Orçamento <ArrowRight className="h-5 w-5"/></Link></div></div>
    </motion.div>
  );
}
