// No business API requests, media writes, notification subscriptions, or AI
// requests may leave the read-only client. Firebase SDK reads use its own
// transport and the existing live security rules.
export function installPreviewGuard() {
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const sameOriginApi = url.origin === window.location.origin && /^\/api(?:\/|$)/.test(url.pathname);
    const supabaseWrite = url.hostname.endsWith('.supabase.co') && !['GET','HEAD','OPTIONS'].includes(method);
    const isolated = import.meta.env.VITE_RA_ERP_INTEGRATION === 'local-fixture' && ['127.0.0.1','localhost'].includes(window.location.hostname);
    const fixtureApi = isolated && sameOriginApi && url.pathname === '/api/chat/commercial-copilot' && method === 'POST';
    const fixtureSupabase = isolated && supabaseWrite && url.origin === 'https://synthetic.supabase.co' && /^\/storage\/v1\/object(?:\/|$)/.test(url.pathname);
    if ((sameOriginApi && !fixtureApi) || (supabaseWrite && !fixtureSupabase)) return Response.json({error:'PREVIEW_READ_ONLY',message:'API bloqueada nesta prévia somente leitura.'}, {status: 403});
    return original(input, init);
  };
  // The existing preview must not install the production push/offline worker.
  if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).catch(() => {});
}
