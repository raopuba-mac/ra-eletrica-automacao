import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';

export function TestimonialForm() {
  const [open,setOpen]=useState(false);
  const [rating,setRating]=useState(0);
  const [busy,setBusy]=useState(false);
  const [success,setSuccess]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(lock.current)return;
    if(!rating){setError('Selecione uma nota de 1 a 5.');return;}
    const data=new FormData(event.currentTarget);
    lock.current=true;setBusy(true);setError('');
    try {
      const response=await fetch('/api/public/testimonials',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:data.get('name'),location:data.get('location'),comment:data.get('comment'),website:data.get('website'),rating})});
      const result = await response.json().catch(() => null);
      if(!response.ok || result?.success !== true)throw new Error(response.status===429?'Muitas tentativas. Tente mais tarde.':'Não foi possível salvar. Confira os dados e tente novamente.');
      setSuccess(true);
    } catch(e){setError(e instanceof Error?e.message:'Não foi possível enviar.');}
    finally {lock.current=false;setBusy(false);}
  }
  return <Dialog open={open} onOpenChange={next=>{if(busy)return;setOpen(next);if(next){setSuccess(false);setRating(0);setError('');}}}>
    <DialogTrigger render={<Button className="mt-3 rounded-lg bg-blue-600 px-4 text-white hover:bg-blue-500">Enviar avaliação</Button>}/>
    <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border border-sky-900 bg-[#0b1120] p-6 text-white sm:max-w-lg">
      <DialogHeader><DialogTitle className="text-xl font-bold text-white">Sua opinião é importante</DialogTitle><DialogDescription className="text-slate-300">Sua avaliação será encaminhada para análise antes da publicação.</DialogDescription></DialogHeader>
      {success?<div role="status" className="rounded-xl border border-emerald-600/50 bg-emerald-950 p-4 text-emerald-200"><CheckCircle2 className="mb-2 h-7 w-7" aria-hidden="true" />Obrigado! Sua avaliação foi recebida e está pendente de aprovação. <Button onClick={()=>setOpen(false)} className="mt-3 block bg-blue-600 text-white">Fechar</Button></div>:<form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium">Nome do cliente<Input name="name" autoComplete="name" required minLength={2} maxLength={100} className="mt-1 border-sky-900 bg-[#14273e] text-white placeholder:text-slate-400"/></label>
        <label className="block text-sm font-medium">Cidade / Tipo de obra<Input name="location" placeholder="Ex.: Piumhi / instalação elétrica" required minLength={2} maxLength={150} className="mt-1 border-sky-900 bg-[#14273e] text-white placeholder:text-slate-400"/></label>
        <fieldset><legend className="mb-2 text-sm font-medium">Nota de 1 a 5 estrelas</legend><div className="flex gap-2">{[1,2,3,4,5].map(n=><button type="button" aria-label={n+' estrelas'} aria-pressed={rating===n} disabled={busy} onClick={()=>setRating(n)} key={n} className="rounded-lg p-1 focus-visible:outline focus-visible:outline-sky-400"><Star className={'h-8 w-8 '+(n<=rating?'fill-amber-400 text-amber-400':'text-slate-500')}/></button>)}</div></fieldset>
        <label className="block text-sm font-medium">Comentário<textarea name="comment" placeholder="Conte como foi sua experiência..." required minLength={10} maxLength={1000} rows={4} className="mt-1 w-full rounded-lg border border-sky-900 bg-[#14273e] p-3 text-white"/></label>
        <div aria-hidden="true" className="absolute -left-[10000px]"><input name="website" tabIndex={-1} autoComplete="off"/></div>
        <p className="text-xs text-slate-400">Ao enviar, você concorda com a eventual publicação do seu nome, cidade/tipo de obra e avaliação, após moderação.</p>
        {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full bg-blue-600 text-white hover:bg-blue-500">{busy?'Enviando...':'Enviar avaliação'}</Button>
      </form>}
    </DialogContent>
  </Dialog>;
}
