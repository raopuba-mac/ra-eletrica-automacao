import { useId, useState } from 'react';
import { ImageOff } from 'lucide-react';

export function PublicBrand({ className = '' }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <span className={'inline-flex items-center gap-2.5 text-white ' + className}>
      <svg aria-hidden="true" viewBox="0 0 108 64" className="h-10 w-[70px] shrink-0 sm:h-12 sm:w-[82px]">
        <defs>
          <linearGradient id={id + '-blue'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7dd3fc"/><stop offset=".45" stopColor="#0ea5e9"/><stop offset="1" stopColor="#1d4ed8"/></linearGradient>
          <linearGradient id={id + '-silver'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffffff"/><stop offset=".55" stopColor="#b7d8f6"/><stop offset="1" stopColor="#3b82f6"/></linearGradient>
        </defs>
        <path d="M14 5H47Q66 5 67 21Q67 35 51 39L69 58H49L29 37H22L9 58H0L21 23H48Q55 23 54 17H8Z" fill={'url(#' + id + '-blue)'} />
        <path d="M68 5Q74 3 79 10L107 58H89L66 20L58 33L48 22L59 8Q63 4 68 5Z" fill={'url(#' + id + '-silver)'} />
        <path d="M61 43H77L86 58H49Z" fill={'url(#' + id + '-blue)'} />
      </svg>
      <span className="flex min-w-0 flex-col leading-none">
        <span className="text-[13px] font-black tracking-tight sm:text-[15px]">ELÉTRICA</span>
        <span className="mt-0.5 text-[13px] font-black tracking-tight sm:text-[15px]">E AUTOMAÇÃO</span>
        <span className="mt-1 whitespace-nowrap text-[6px] font-semibold uppercase tracking-wide text-slate-300">Soluções que Revolucionam</span>
      </span>
    </span>
  );
}

interface SafePublicImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  eager?: boolean;
  fallbackLabel?: string;
  fallbackSrc?: string;
}

export function SafePublicImage({ src, alt, className = '', eager = false, fallbackLabel = 'Imagem indisponível', fallbackSrc }: SafePublicImageProps) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const current = src && !failedUrls.includes(src) ? src
    : fallbackSrc && !failedUrls.includes(fallbackSrc) ? fallbackSrc : null;
  if (!current) {
    return <div role="img" aria-label={alt + ' — ' + fallbackLabel} className={className + ' flex items-center justify-center bg-[#0b1b30] text-slate-400'}><span className="flex flex-col items-center gap-1 px-2 text-center text-[10px]"><ImageOff className="h-5 w-5" aria-hidden="true" />{fallbackLabel}</span></div>;
  }
  const isFallback = current !== src;
  const markFailed = () => setFailedUrls(urls => urls.includes(current) ? urls : [...urls, current]);
  if (isFallback) {
    return <div className={className + ' relative overflow-hidden bg-[#0b1b30]'}>
      <img src={current} alt={'Imagem ilustrativa — ' + alt} className="absolute inset-0 h-full w-full object-cover" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={markFailed} />
      <span className="absolute inset-x-0 bottom-0 bg-[#050a18]/85 px-2 py-1 text-center text-[10px] text-slate-200">Imagem ilustrativa</span>
    </div>;
  }
  return <img src={current} alt={alt} className={className} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" onError={markFailed} />;
}
