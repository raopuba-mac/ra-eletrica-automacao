import { Routes, Route, Link, Navigate } from 'react-router-dom';
import PublicLayout from './pages/PublicLayout';
import Home from './pages/public/Home';
import PortfolioPage from './pages/public/PortfolioPage';

// This isolated Cloudflare recovery build exposes only the institutional website.
// The operational ERP remains unchanged on main until its API is migrated and validated.
function RecoveryUnavailable() {
  return (
    <div className="min-h-screen bg-[#050a18] px-6 py-20 text-white flex items-center justify-center">
      <section className="max-w-lg rounded-2xl border border-sky-900 bg-[#0b1b30] p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-sky-300">RA | Elétrica e Automação</p>
        <h1 className="mt-3 text-2xl font-bold">Sistema administrativo temporariamente indisponível</h1>
        <p className="mt-3 leading-relaxed text-slate-300">O website está disponível durante a recuperação da infraestrutura. As funções do ERP serão reativadas após a validação do servidor e das integrações.</p>
        <Link to="/" className="mt-6 inline-flex rounded-lg bg-amber-400 px-5 py-3 font-bold text-slate-950">Voltar ao website</Link>
      </section>
    </div>
  );
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="portfolio" element={<PortfolioPage />} />
      </Route>
      <Route path="/login" element={<RecoveryUnavailable />} />
      <Route path="/app/*" element={<RecoveryUnavailable />} />
      <Route path="/os/:orderId" element={<RecoveryUnavailable />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
