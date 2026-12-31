export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname !== 'ra-erp-validacao.pages.dev' && !url.hostname.endsWith('.ra-erp-validacao.pages.dev')) {
      return new Response('Ambiente de validação isolado', {status:403});
    }
    if (/^\/api(?:\/|$)/.test(url.pathname)) {
      return Response.json({error:'PREVIEW_READ_ONLY',message:'API bloqueada nesta prévia somente leitura.'}, {status:403,headers:{'Cache-Control':'no-store'}});
    }
    if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
    if (url.pathname === '/sw.js') return new Response('Prévia sem service worker', {status:410});
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
    headers.set('Cache-Control','no-store');
    return new Response(response.body,{status:response.status,headers});
  }
};
