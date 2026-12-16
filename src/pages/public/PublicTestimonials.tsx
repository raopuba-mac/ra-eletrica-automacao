import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import type { PublicTestimonial } from '../../lib/testimonials';

export function PublicTestimonials() {
  const [entries, setEntries] = useState<PublicTestimonial[]>([]);

  useEffect(() => {
    let alive = true;
    let active: AbortController | null = null;
    const refresh = async () => {
      if (!alive || active || document.visibilityState === 'hidden') return;
      active = new AbortController();
      try {
        const response = await fetch('/api/public/testimonials', { cache: 'no-store', signal: active.signal });
        if (!response.ok) throw new Error('TESTIMONIAL_UNAVAILABLE');
        const data = await response.json();
        if (alive) setEntries(Array.isArray(data.testimonials) ? data.testimonials : []);
      } catch {
        if (alive) setEntries([]);
      } finally {
        active = null;
      }
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const section = document.getElementById('testimonials')?.getBoundingClientRect();
      // Poll only while the section is in/near the viewport, avoiding constant database reads on other sections.
      if (section && section.bottom >= -250 && section.top <= window.innerHeight + 250) void refresh();
    };
    void refresh();
    const timer = window.setInterval(refreshWhenVisible, 10_000);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      alive = false;
      active?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  if (!entries.length) return null;
  return (
    <div className="mt-3 max-h-[360px] space-y-2 overflow-y-auto pr-1" aria-label="Avaliações publicadas">
      {entries.map(entry => (
        <article key={entry.id} className="min-w-0 rounded-xl border border-sky-900/50 bg-[#0b1b30] p-3">
          <div className="mb-2 flex gap-1" aria-label={`${entry.rating} de 5 estrelas`}>
            {[1, 2, 3, 4, 5].map(n => <Star key={n} aria-hidden="true" className={'h-3.5 w-3.5 ' + (n <= entry.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-500')} />)}
          </div>
          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-200">{entry.comment}</p>
          <p className="mt-2 break-words text-xs font-bold text-white">{entry.name}</p>
          <p className="break-words text-[11px] text-slate-400">{entry.location}</p>
        </article>
      ))}
    </div>
  );
}
