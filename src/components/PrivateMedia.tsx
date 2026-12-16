import React, { useEffect, useState } from 'react';
import { isPrivateMedia, isVideoMedia, resolveOwnerMedia } from '../services/storage/mediaAccess';

interface Props {
  src: string;
  alt: string;
  className?: string;
}

export default function PrivateMedia({ src, alt, className }: Props) {
  const [resolved, setResolved] = useState<{ source: string; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const privateFile = isPrivateMedia(src);

  useEffect(() => {
    if (!privateFile) return;
    let active = true;
    setResolved(null);
    setFailed(false);
    const refresh = async () => {
      try {
        const url = await resolveOwnerMedia(src);
        if (active) {
          setResolved({ source: src, url });
          setFailed(false);
        }
      } catch {
        if (active) {
          setResolved(null);
          setFailed(true);
        }
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 240000);
    return () => { active = false; window.clearInterval(timer); };
  }, [src, privateFile]);

  const url = privateFile ? (resolved?.source === src ? resolved.url : '') : src;
  if (!url) {
    return <div className={className + ' flex items-center justify-center text-xs text-slate-400'} role="status">
      {failed ? 'Mídia indisponível' : 'Carregando mídia…'}
    </div>;
  }
  return isVideoMedia(src)
    ? <video src={url} controls playsInline preload="metadata" className={className} aria-label={alt} />
    : <img src={url} alt={alt} className={className} referrerPolicy="no-referrer" />;
}
