import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, MessageSquareQuote, RefreshCw, Star, Trash2 } from 'lucide-react';
import { useAuth } from '../../components/AuthProvider';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/ui/button';
import type { Testimonial } from '../../lib/testimonials';

export default function TestimonialsAdmin() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const actionLock = useRef(false);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    async function load() {
      try {
        const token = await user!.getIdToken();
        const response = await fetch('/api/testimonials', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 403 ? 'Somente o proprietário do site pode moderar avaliações.' : 'Não foi possível carregar os depoimentos. Tente novamente.');
        const data = await response.json();
        if (!Array.isArray(data.testimonials)) throw new Error('Resposta inválida ao carregar depoimentos.');
        if (!controller.signal.aborted) setEntries(data.testimonials);
      } catch (err) {
        if (!controller.signal.aborted) {
          setEntries([]);
          setError(err instanceof Error ? err.message : 'Não foi possível carregar os depoimentos.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [user, refresh]);

  const moderate = async (entry: Testimonial, action: 'approve' | 'delete') => {
    if (!user || actionLock.current) return;
    if (action === 'delete' && !window.confirm('Excluir este depoimento definitivamente? Se estiver publicado, ele também será removido do site.')) return;
    actionLock.current = true;
    setBusyId(entry.id);
    setError('');
    setNotice('');
    try {
      const token = await user.getIdToken();
      const id = encodeURIComponent(entry.id);
      const response = await fetch('/api/testimonials/' + id + (action === 'approve' ? '/approve' : ''), {
        method: action === 'approve' ? 'PATCH' : 'DELETE',
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success !== true) throw new Error(response.status === 403 ? 'Você não tem permissão para moderar este depoimento.' : 'Não foi possível concluir a ação. Atualize a lista e tente novamente.');
      setEntries(current => action === 'delete' ? current.filter(item => item.id !== entry.id) : current.map(item => item.id === entry.id ? { ...item, status: 'approved' } : item));
      setNotice(action === 'approve' ? 'Depoimento aprovado e publicado no site.' : 'Depoimento excluído.');
      setRefresh(current => current + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir a ação.');
    } finally {
      setBusyId(null);
      actionLock.current = false;
    }
  };

  const pending = entries.filter(entry => entry.status === 'pending').length;

  return (
    <div className="space-y-4">
      <PageHeader title="Depoimentos" description="Modere as avaliações recebidas pelo site. Somente depoimentos aprovados são publicados." action={
        <Button type="button" variant="outline" disabled={loading || busyId !== null} onClick={() => setRefresh(current => current + 1)}>
          <RefreshCw className={'h-4 w-4 ' + (loading ? 'animate-spin' : '')} /> Atualizar
        </Button>
      } />
      <div className="flex flex-wrap gap-2">
        <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">{pending} pendentes</span>
        <span className="rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">{entries.length - pending} aprovados</span>
      </div>
      {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-medium text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{notice}</p>}
      {loading && <p role="status" className="py-10 text-center text-sm text-slate-500">Carregando depoimentos...</p>}
      {!loading && !error && entries.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center text-slate-600"><MessageSquareQuote aria-hidden="true" className="mx-auto mb-3 h-9 w-9 text-slate-400" /><p className="font-bold">Nenhum depoimento recebido</p><p className="mt-1 text-sm">As avaliações enviadas pelo formulário do site aparecerão aqui.</p></div>}
      <div className="grid gap-4 xl:grid-cols-2">
        {entries.map(entry => (
          <article key={entry.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="break-words text-base font-bold text-slate-900">{entry.name}</h2>
                <p className="break-words text-xs text-slate-600">{entry.location}</p>
              </div>
              <span className={'shrink-0 rounded-full px-3 py-1 text-xs font-bold ' + (entry.status === 'approved' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900')}>
                {entry.status === 'approved' ? 'Aprovado' : 'Pendente'}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-1" aria-label={`${entry.rating} de 5 estrelas`}>
              {[1, 2, 3, 4, 5].map(n => <Star key={n} aria-hidden="true" className={'h-5 w-5 ' + (n <= entry.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300')} />)}
              <span className="ml-2 text-xs font-bold text-slate-600">{entry.rating}/5</span>
            </div>
            <p className="my-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{entry.comment}</p>
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {entry.status === 'pending' && <Button type="button" disabled={busyId !== null || loading} onClick={() => moderate(entry, 'approve')} className="bg-emerald-600 text-white hover:bg-emerald-700"><CheckCircle2 className="h-4 w-4" /> Aprovar</Button>}
              <Button type="button" variant="outline" disabled={busyId !== null || loading} onClick={() => moderate(entry, 'delete')} className="border-rose-200 text-rose-700 hover:bg-rose-50"><Trash2 className="h-4 w-4" /> Excluir</Button>
              {busyId === entry.id && <span role="status" className="self-center text-xs text-slate-500">Salvando...</span>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
