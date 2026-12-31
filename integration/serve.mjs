// Local candidate server. All Firebase and Gemini traffic is synthetic.
// Exposes the actual private API dispatcher used by the React integration.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {createPrivateApi} from '../cloudflare/private-api.mjs';
const root=path.resolve('dist-integration'),host='127.0.0.1',projectId='demo-ra-integration';
const calls={auth:0,firestore:0,gemini:0,privacyViolations:0};
const network=async(url,opts)=>{
  const u=new URL(url);
  if(u.hostname==='identitytoolkit.googleapis.com'){
    calls.auth++;
    const token=JSON.parse(opts.body).idToken;
    const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
    if(claims.sub!=='fixture-owner'||!token.endsWith('.fixture'))return Response.json({},{status:403});
    return Response.json({users:[{localId:'fixture-owner',emailVerified:true}]});
  }
  if(u.hostname==='firestore.googleapis.com'){
    calls.firestore++;
    const fields=u.pathname.endsWith('/site_settings/public_config')?{ownerId:{stringValue:'fixture-owner'}}:u.pathname.endsWith('/users/fixture-owner')?{name:{stringValue:'Fixture'}}:null;
    if(!fields)return Response.json({},{status:404});
    return Response.json({name:u.pathname.slice(4),fields});
  }
  if(u.hostname==='generativelanguage.googleapis.com'){
    calls.gemini++;
    const body=JSON.parse(opts.body);
    const raw=JSON.stringify(body);
    if(['CLIENTE FICTÍCIO','LEAD FICTÍCIO','00000000000','teste@example.invalid','fixture-client','fixture-lead','fixture-quote','Endereço fictício'].some(x=>raw.includes(x))){
      calls.privacyViolations++;throw Error('Privacy violation');
    }
    if(body.generationConfig.maxOutputTokens!==1800)throw Error('Unbounded');
    const result={summary:'Análise fictícia de integração',priorities:[{level:'high',title:'Prioridade de teste',reason:'Há uma oportunidade fictícia',suggestedAction:'Revisar orçamento'}],opportunities:[{title:'Oportunidade de teste',description:'Fictícia'}],nextActions:[{title:'Acompanhamento fictício',description:'Teste manual'}],suggestedMessages:[{targetId:'lead1',message:'Olá! Podemos conversar sobre o orçamento?'},{targetId:'quote1',message:'Olá! Gostaria de confirmar o orçamento.'},{targetId:'invalid',message:'Bloquear'}]};
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(result)}]}}]});
  }
  throw Error('Real network forbidden');
};
const api=createPrivateApi({host,projectId,databaseId:'(default)',apiKey:'fixture-public',storageOrigin:'https://synthetic.supabase.co',storageSecret:'sb_secret_fixture',geminiKey:'fixture-gemini',network,mode:'isolated-test'});
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://'+host+':8788');
    if(url.pathname==='/__fixture_report'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(calls));}
    if(url.pathname.startsWith('/api/')){
      const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>40000){res.writeHead(413);return res.end();}chunks.push(chunk);}
      const request=new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})});
      const response=await api(request);res.writeHead(response.status,Object.fromEntries(response.headers));return res.end(Buffer.from(await response.arrayBuffer()));
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
    const rel=decodeURIComponent(url.pathname).replace(/^\/+/,''),file=path.resolve(root,rel);
    if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
    let target=file;try{if(!(await stat(file)).isFile())target=path.join(root,'index.html');}catch{target=path.join(root,'index.html');}
    const content=await readFile(target);res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});res.end(content);
  }catch(e){res.writeHead(500);res.end('Fixture error');}
}).listen(8788,host,()=>console.log('RA ERP integração fictícia http://127.0.0.1:8788'));
