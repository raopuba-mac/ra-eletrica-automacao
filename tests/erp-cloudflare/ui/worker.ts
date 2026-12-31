// @ts-nocheck - Wrangler-only types in disposable CI.
// LOCAL TEST ONLY: do not deploy. Provider adapters in CI are synthetic.
import { createServer } from 'node:http';
import { handleAsNodeRequest } from 'cloudflare:node';
let ready: Promise<void>|undefined;
async function initialize() {
  const {createHttpApp}=await import('../../../server/httpApp');
  const {default:chat}=await import('../../../server/routes/chat');
  const {default:voice}=await import('../../../server/routes/voice');
  const {default:storage}=await import('../../../server/routes/storageSession');
  const {default:finance}=await import('../../../server/routes/financial');
  const {default:testimonials}=await import('../../../server/routes/publicTestimonials');
  const {default:leads}=await import('../../../server/routes/publicLeads');
  const {default:orders}=await import('../../../server/routes/publicOs');
  const {createCronRouter}=await import('../../../server/routes/cronCore');
  const app=createHttpApp({appUrl:'http://127.0.0.1:8787',nodeEnv:'production'});
  // Workerd's virtual Node socket has no remoteAddress. In this loopback-only
  // harness use one fixed test IP; preserve rate limits and never trust input headers.
  app.use((req,_res,next)=>{
    if(!req.ip)Object.defineProperty(req,'ip',{value:'127.0.0.1',configurable:true});
    next();
  });
  app.get('/api/__sandbox_health',(_req,res)=>res.json({runtime:'workerd',testOnly:true}));
  for(const router of [chat,voice,storage,finance,testimonials,leads,orders]) app.use('/api',router);
  const disabled=async()=>{throw Error('CRON_DISABLED_IN_SANDBOX');};
  app.use('/api',createCronRouter({env:{},health:disabled,runAll:disabled,runAgenda:disabled}));
  app.get('/api/notifications/vapid-public-key',(_req,res)=>res.json({publicKey:''}));
  app.use('/api',(_req,res)=>res.status(404).json({error:'NOT_FOUND'}));
  createServer(app).listen(8081);
}
export default {
  async fetch(request:Request,env:any) {
    const url=new URL(request.url);
    if(url.hostname!=='127.0.0.1'||env.RA_TEST_ONLY!=='synthetic-loopback')return new Response('TEST_ONLY', {status:403});
    if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
    try {
      await (ready??=initialize());
      return await handleAsNodeRequest(8081, request);
    } catch (error) {
      // Only synthetic local test errors; no configured real credentials.
      console.error('RA_LOCAL_API_RUNTIME', error instanceof Error ? error.stack : String(error));
      return Response.json({error:'LOCAL_RUNTIME_ERROR',detail:error instanceof Error ? error.message : String(error),stack:error instanceof Error ? error.stack?.slice(0,1200) : undefined}, {status:500});
    }
  }
};
