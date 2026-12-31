"""Browser integration: all provider requests are intercepted or synthetic."""
import json, re, struct, zlib
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

BASE='http://127.0.0.1:8788'
fake_store={}
uploads=[]
signed=[]
errors=[]
privacy=[]
def png():
    def chunk(kind, data):
        return struct.pack('!I',len(data))+kind+data+struct.pack('!I',zlib.crc32(kind+data)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',64,64,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+b'\x00\x66\xcc'*64)*64))+chunk(b'IEND',b'')
def route_handler(route):
    r=route.request; p=urlsplit(r.url)
    if p.netloc=='127.0.0.1:8788':
        if p.path=='/api/chat/commercial-copilot' and r.method=='POST':
            body=json.loads(r.post_data)
            if any(x in r.post_data for x in ('CLIENTE FICTÍCIO','LEAD FICTÍCIO','fixture-lead','fixture-client','00000000000','teste@example.invalid')):
                privacy.append('identifying data in Copilot request')
            assert len(body['leads'])<=10
        return route.continue_()
    if p.netloc!='synthetic.supabase.co':
        return route.abort()
    cors={'access-control-allow-origin':BASE,'access-control-allow-methods':'GET,POST,DELETE,OPTIONS','access-control-allow-headers':'*'}
    def reply(status=200, obj=None, data=None, mime='application/json'):
        return route.fulfill(status=status,headers=cors,content_type=mime,body=data if data is not None else json.dumps(obj or {}))
    if r.method=='OPTIONS': return reply()
    prefix='/storage/v1/object/'
    if not p.path.startswith(prefix): return reply(403)
    path=p.path[len(prefix):]
    if r.method=='GET' and path.startswith('sign/'):
        key=path[5:]
        if key not in fake_store: return reply(404)
        data,mime=fake_store[key]
        return reply(data=data,mime=mime)
    if not r.all_headers().get('authorization','').startswith('Bearer ') or r.all_headers().get('apikey')!='sb_publishable_fixture':
        return reply(401)
    if r.method=='POST' and path.startswith('sign/'):
        key=path[5:]
        if key not in fake_store: return reply(404)
        assert json.loads(r.post_data)=={'expiresIn':300}
        signed.append(key)
        return reply(obj={'signedURL':'/object/sign/'+key+'?token=fixture'})
    if r.method=='POST' and path.startswith('service-orders/fixture-owner/'):
        assert r.headers.get('x-upsert')=='false'
        assert r.headers['content-type'].startswith('image/')
        assert path not in fake_store
        fake_store[path]=(r.post_data_buffer,r.headers['content-type'])
        uploads.append(path)
        return reply(obj={'Key':path})
    if r.method=='DELETE' and path=='service-orders':
        for k in json.loads(r.post_data)['prefixes']: fake_store.pop('service-orders/'+k,None)
        return reply()
    return reply(403)

def upload(page, selector, alt):
    selector.set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':png()})
    image=page.get_by_role('img',name=alt).first
    expect(image).to_be_visible(timeout=20000)
    page.wait_for_function('(alt)=>Array.from(document.images).some(i=>i.alt===alt && i.complete && i.naturalWidth>0)',arg=alt,timeout=20000)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    context=browser.new_context(viewport={'width':1440,'height':1000},service_workers='block')
    context.route('**/*',route_handler)
    page=context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE+'/login')
    page.get_by_role('button',name=re.compile('Acessar via Google')).click()
    page.wait_for_url('**/app')
    page.get_by_role('button',name='Analisar Meu Comercial').click()
    expect(page.get_by_text('Análise fictícia de integração')).to_be_visible(timeout=20000)
    assert not privacy,privacy
    report=page.request.get(BASE+'/__fixture_report').json()
    assert report['gemini']==1 and report['privacyViolations']==0,report
    print('PASSOU: Copiloto integrado - uma consulta fictícia e privacidade preservada',flush=True)
    for w in (390,768,1440):
        page.set_viewport_size({'width':w,'height':1000})
        page.wait_for_timeout(250)
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2'),f'overflow {w}'
    page.goto(BASE+'/app/quotes')
    page.get_by_role('button',name='Novo Orçamento').click()
    upload(page,page.locator('input[type=file][accept="image/*"]').first,'Projeto 1')
    assert any('/quotes/' in x for x in uploads)
    print('PASSOU: foto fictícia em orçamento, envio e exibição privada',flush=True)
    page.goto(BASE+'/app/orders')
    page.get_by_role('button',name='Nova OS').click()
    page.get_by_role('dialog').locator('[data-slot=select-trigger]').nth(1).click()
    page.get_by_role('option',name='Concluído',exact=True).click()
    inputs=page.locator('input[type=file]')
    expect(inputs).to_have_count(2)
    upload(page,inputs.nth(0),'Evidência 1')
    upload(page,inputs.nth(1),'Evidência 1')
    for _ in range(80):
        if len(uploads)==3 and set(uploads).issubset(set(signed)): break
        page.wait_for_timeout(250)
    assert any('/before/' in x for x in uploads) and any('/after/' in x for x in uploads)
    assert len(uploads)==3 and set(uploads).issubset(set(signed)),(uploads,signed)
    page.wait_for_function("Array.from(document.images).filter(i=>i.alt==='Evidência 1' && i.complete && i.naturalWidth>0).length===2",timeout=20000)
    assert not errors,errors
    print('PASSOU: fotos antes/depois em OS, URLs privadas e layout em 3 larguras',flush=True)
    context.close();browser.close()
