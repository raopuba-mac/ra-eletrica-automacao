import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { chromium } from 'playwright';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const origin='http://127.0.0.1:8787';
const projectId='demo-ra-erp-cloudflare';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099');
assert.equal(process.env.GCLOUD_PROJECT,projectId);
const admin=initializeApp({projectId},'ui-fixture');
const owner='ui-owner', client='ui-client', now=Date.now();
const storageOrigin='https://demoraerp.supabase.co';
const storagePath='/storage/v1/object/authenticated/service-orders/ui-owner';
const before=storageOrigin+storagePath+'/quotes/ui-quote/before/before.png';
const osBefore=storageOrigin+storagePath+'/service-orders/ui-order/before/before.png';
const osAfter=storageOrigin+storagePath+'/service-orders/ui-order/after/after.png';
const photos={
  'before.png':Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAFAAAAA8CAIAAAB+RarbAAAAmElEQVR4nO3bMRJAMBQAUYzDcCUKV6NwJtfRqkwSE8z+fXWK7PxJGtIO09pE0n29gbcZTGcwncF0BtP1WauPfam0j4fGeUtcGW7CBtPlneGr9GNTSdmFEm7CBtMZTGcwncF0BtMZTGcwncF0BtMZTGcwncF0BtMZTGcwXbjg8g/iv/3B5V64CRtM1/oEAM5gOoPpDKYLF3wCbDsKnKCNc2QAAAAASUVORK5CYII=','base64'),
  'after.png':Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAFAAAAA8CAIAAAB+RarbAAAAmUlEQVR4nO3bwRFAMBQAUYyyqEAH1KcDKtCYq5NJYoLZv++cQ3b+JBfSDtvcRNJ9vYG3GUxnMJ3BdAbT9Vmrj2mttI+Hxn1JXBluwgbT5Z3hq/RjU0nZhRJuwgbTGUxnMJ3BdAbTGUxnMJ3BdAbTGUxnMJ3BdAbTGUxnMF244PIP4r/9weVeuAkbTNf6BADOYDqD6QymCxd8Aq6lCsS8FyRNAAAAAElFTkSuQmCC','base64')
};
const failures=[];
async function check(label,fn){try{await fn();console.log('PASS '+label);}catch(e){failures.push(label);console.error('FAIL '+label+': '+String(e?.message??e).slice(0,300));}}
const db=getFirestore(admin); const auth=getAuth(admin);
const tmp=await mkdtemp(join(tmpdir(),'ra-ui-pdf-'));
let browser;
try{
  const user=await auth.createUser({uid:owner,email:'ui-owner@example.invalid',password:'synthetic-ui-password-2026',displayName:'Pessoa Fictícia',emailVerified:true});
  await auth.setCustomUserClaims(user.uid,{role:'authenticated'});
  const batch=db.batch();
  const put=(path,value)=>batch.set(db.doc(path),value);
  put('users/'+owner,{email:user.email,name:'Pessoa Fictícia',companyName:'EMPRESA FICTÍCIA',createdAt:now,updatedAt:now});
  put('site_settings/public_config',{ownerId:owner,userId:owner,companyName:'EMPRESA FICTÍCIA'});
  put('clients/'+client,{userId:owner,name:'Cliente Fictício UI',phone:'',email:'',address:'',createdAt:now,updatedAt:now});
  put('clients/foreign-ui',{userId:'ui-other',name:'NÃO EXIBIR CLIENTE ALHEIO',createdAt:now,updatedAt:now});
  put('quotes/ui-quote',{userId:owner,clientId:client,clientName:'Cliente Fictício UI',description:JSON.stringify({items:[{id:'fixture',name:'Instalação fictícia',quantity:2,price:75}],remarks:'Somente teste',photos:[before],discount:0,includesMaterial:false,applyCashDiscount:false,hideDetailedPrices:false}),totalAmount:150,status:'pending',createdAt:now,updatedAt:now});
  put('serviceOrders/ui-order',{userId:owner,clientId:client,description:'Instalação fictícia',status:'completed',scheduledDate:'2027-01-15',scheduledTime:'10:00',finalPrice:'150',photos:[osBefore],photosAfter:[osAfter],shareToken:'synthetic-order-token-1234',createdAt:now,updatedAt:now});
  put('agenda/ui-event',{userId:owner,title:'Visita fictícia',date:now+86400000,type:'visit',recurrence:'none',notifyTime:'none',createdAt:now,updatedAt:now});
  put('financial_transactions/ui-fin',{userId:owner,type:'income',origin:'manual',description:'Receita fictícia',category:'Outros Serviços',amount:150,dueDate:Date.UTC(2027,0,15),status:'pending',createdAt:now,updatedAt:now});
  put('services/ui-service',{userId:owner,name:'Serviço fictício',description:'Teste',price:150,createdAt:now,updatedAt:now});
  put('leads/ui-lead',{userId:owner,name:'Lead fictício',phone:'',email:'',serviceType:'Teste',status:'new',createdAt:now,updatedAt:now});
  put('portfolio/ui-project',{userId:owner,title:'Projeto fictício',category:'Iluminação',description:'Teste',isPublic:false,photoUrl:'',mediaUrls:[],createdAt:now,updatedAt:now});
  await batch.commit();

  await check('Worker local: rotas originais, autorização e respostas fictícias',async()=>{
    const send=async(path,method='GET',token,body,headers={})=>fetch(origin+'/api'+path,{method,headers:{...headers,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const code=async(path,expect,method='GET',token,body,headers)=>{const r=await send(path,method,token,body,headers);assert.equal(r.status,expect,path+' '+method);return r;};
    const a='synthetic-owner-token',b='synthetic-other-token';
    assert.equal((await (await code('/__sandbox_health',200)).json()).runtime,'workerd');
    await code('/chat/commercial-copilot',401,'POST',undefined,{});
    await code('/chat/commercial-copilot',403,'POST',a,{}, {Origin:'https://untrusted.invalid'});
    const ai=await code('/chat/commercial-copilot',200,'POST',a,{leads:[]});
    assert.equal((await ai.json()).summary,'Análise fictícia');
    await code('/voice-budget-extractor',400,'POST',a,{text:''});
    await code('/voice-budget-extractor',200,'POST',a,{text:'Dado fictício'});
    await code('/storage/session',401,'POST');
    await code('/storage/session',403,'POST',b);
    await code('/storage/session',200,'POST',a);
    const fin={orderId:'ui-order',description:'Receita fictícia',category:'Teste',amount:150,dueDate:Date.UTC(2027,0,15)};
    await code('/financial/os-receivable',401,'POST',undefined,fin);
    await code('/financial/os-receivable',404,'POST',b,fin);
    await code('/financial/os-receivable',201,'POST',a,fin);
    await code('/financial/os-receivable',409,'POST',a,fin);
    await code('/public/leads',400,'POST',undefined,{name:''});
    await code('/public/leads',201,'POST',undefined,{name:'Lead fictício',phone:'(00) 00000-0000',serviceType:'Teste'});
    await code('/public/os/ui-order?token=synthetic-incorrect-token',403);
    const order=await code('/public/os/ui-order?token=synthetic-order-token-1234',200);
    assert.equal((await order.json()).clientName,'Cliente Fictício UI');
    await code('/testimonials',401);await code('/testimonials',403,'GET',b);
    const reviews=await code('/testimonials',200,'GET',a);
    assert.equal((await reviews.json()).testimonials.length,1);
    const publicReviews=await code('/public/testimonials',200);assert.equal((await publicReviews.json()).testimonials.length,0);
    await code('/cron/check-reminders',401);
  });

  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1024,height:1366},acceptDownloads:true,serviceWorkers:'block'});
  let photoRequests=0;
  const externalUnexpected=[];
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.protocol==='blob:'||u.protocol==='data:')return route.continue();
    if(u.hostname==='127.0.0.1'&&['8787','8080','9099','9199'].includes(u.port))return route.continue();
    if(u.origin===storageOrigin){
      const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
      const req=route.request();
      if(req.method()==='OPTIONS')return route.fulfill({status:204,headers,body:''});
      if(req.method()==='POST'&&u.pathname.startsWith('/storage/v1/object/sign/service-orders/ui-owner/')&&req.headers().authorization?.startsWith('Bearer ')&&req.headers().apikey==='sb_publishable_synthetic_only'){
        return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({signedURL:u.pathname.slice('/storage/v1'.length)+'?token=synthetic'})});
      }
      if(req.method()==='GET'&&u.pathname.startsWith('/storage/v1/object/sign/service-orders/ui-owner/')&&u.searchParams.get('token')==='synthetic'){
        const bytes=photos[u.pathname.split('/').at(-1)];if(bytes){photoRequests++;return route.fulfill({status:200,headers,contentType:'image/png',body:bytes});}
      }
      return route.fulfill({status:403,headers,body:'synthetic path only'});
    }
    externalUnexpected.push(u.hostname);
    return route.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  const pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(String(e.message).slice(0,160)));
  const dialogs=[];
  page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});
  const visible=async(locator)=>{await locator.first().waitFor({state:'visible'});};
  const visit=async(path,heading)=>{await page.goto(origin+path);await visible(page.getByRole('heading',{name:heading}));};
  await check('UI: rota protegida, tela original e sessão real no Auth emulado',async()=>{
    await page.goto(origin+'/app');
    await visible(page.getByRole('button',{name:/Acessar via Google/i}));
    assert.match(page.url(),/\/login$/);
    await page.waitForFunction(()=>typeof window.__raTestSignIn==='function');
    assert.equal(await page.evaluate(()=>window.__raTestSignIn()),owner);
    await page.waitForURL('**/app');
    await visible(page.getByRole('heading',{name:/Olá,/i}));
  });
  await check('UI clientes: leitura, isolamento e cadastro pelo formulário',async()=>{
    await visit('/app/clients',/^Clientes$/i);
    await visible(page.getByText('Cliente Fictício UI',{exact:true}));
    assert.equal(await page.getByText('NÃO EXIBIR CLIENTE ALHEIO',{exact:true}).count(),0);
    await page.getByRole('button',{name:/Novo Cliente/i}).click();
    await page.getByPlaceholder('Ex: João Silva').fill('Cadastro Fictício Browser');
    await page.getByRole('button',{name:/Cadastrar Cliente/i}).click();
    await visible(page.getByText('Cadastro Fictício Browser',{exact:true}));
    // Firestore listeners emit an optimistic local snapshot before the server
    // has acknowledged the write. Verify durable storage, and then reload.
    for(let i=0;i<40;i++){
      const result=await db.collection('clients').where('name','==','Cadastro Fictício Browser').get();
      if(result.size===1){assert.equal(result.docs[0].data().userId,owner);break;}
      if(i===39)throw Error('Cadastro não persistiu no servidor do emulador');
      await new Promise(r=>setTimeout(r,250));
    }
    await page.reload();
    await visible(page.getByText('Cadastro Fictício Browser',{exact:true}));
  });
  const inspectPdf=async(download,file,expected,minImages)=>{
    const path=join(tmp,file);await download.saveAs(path);
    const bytes=await readFile(path);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>10000,'PDF muito pequeno');
    const txt=execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'});
    for(const term of expected)assert.ok(txt.normalize('NFC').includes(term), 'Texto ausente: '+term);
    const images=execFileSync('pdfimages',['-list',path],{encoding:'utf8'}).split('\n').filter(l=>/^\s*\d+\s+\d+\s+image\b/.test(l));
    assert.ok(images.length>=minImages,'Logo/fotos ausentes: '+images.length);
    assert.equal(dialogs.length,0,'Alerta durante geração PDF');
  };
  await check('UI orçamento: registro e PDF com logo, valores e foto privada simulada',async()=>{
    await visit('/app/quotes',/^Orçamentos$/i);
    await visible(page.getByText('Cliente Fictício UI',{exact:true}));
    await page.getByRole('button',{name:/Detalhes de/}).first().click();
    const download=page.waitForEvent('download',{timeout:30000});
    await page.getByTitle('Baixar PDF e Enviar WhatsApp',{exact:true}).click();
    await inspectPdf(await download,'orcamento.pdf',['ORÇAMENTO PROFISSIONAL','Cliente Fictício UI','Instalação fictícia','150,00'],2);
  });
  await check('UI OS: registro e PDF com logo, antes/depois e valor',async()=>{
    await visit('/app/orders',/^Ordens de Serviço$/i);
    await visible(page.getByText('Cliente Fictício UI',{exact:true}));
    await page.getByRole('button',{name:/Detalhes de/}).first().click();
    const download=page.waitForEvent('download',{timeout:30000});
    await page.getByTitle('Gerar PDF da OS',{exact:true}).click();
    await inspectPdf(await download,'os.pdf',['ORDEM DE SERVIÇO','Cliente Fictício UI','Instalação fictícia','150,00','EVIDÊNCIAS (DEPOIS)'],3);
    assert.ok(photoRequests>=3,'Não houve leitura simulada de todas as fotos');
  });
  const pages=[
    ['/app',/Olá,/i],['/app/agenda',/^Agenda$/i],['/app/financial',/Financeiro & Contas a Receber/i],
    ['/app/leads',/Leads do Site/i],['/app/services',/Serviços Catálogo/i],
    ['/app/portfolio',/Gestão do Site/i],['/app/settings',/Configurações do Perfil e Site/i],
    ['/app/testimonials',/^Depoimentos$/i]
  ];
  for(const [path,title] of pages)await check('UI '+path,async()=>{await visit(path,title);if(path.endsWith('testimonials'))await visible(page.getByText('Avaliação Fictícia',{exact:true}));});
  for(const viewport of [{width:768,height:1024},{width:390,height:844},{width:1440,height:900}]){
    await check('layout '+viewport.width+'px',async()=>{
      await page.setViewportSize(viewport);await visit('/app/clients',/^Clientes$/i);
      const dim=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
      assert.ok(dim.scroll<=dim.width+2,'Overflow horizontal global: '+dim.scroll+' / '+dim.width);
    });
  }
  await check('sem exceções JavaScript e sem conexões externas reais',async()=>{
    assert.deepEqual(pageErrors,[]);
    // All non-loopback URLs were blocked; icon/fonts may be blocked intentionally.
    console.log('External hosts bloqueados (sem tráfego real): '+[...new Set(externalUnexpected)].join(','));
  });
  await context.close();
  if(failures.length)throw Error('RESULTADO: falhas em '+failures.join('; '));
  console.log('RESULTADO: UI, PDFs e API Workerd simulada aprovados; nenhum dado real.');
}finally{
  await browser?.close();await deleteApp(admin);await rm(tmp,{recursive:true,force:true});
}
