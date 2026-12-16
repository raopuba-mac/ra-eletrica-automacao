import { useAuth } from '../../../../components/AuthProvider';

export function DashboardWelcome() {
  const { user } = useAuth();
  const date=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
  return <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
    <div><h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">Olá, {user?.displayName?.trim().split(/\s+/)[0] || 'Renan'}!</h1><p className="mt-1 text-sm text-slate-300">Vamos em frente. Aqui está o resumo do seu negócio hoje.</p></div>
    <time className="text-xs capitalize text-slate-400 sm:text-right">{date}</time>
  </div>;
}
