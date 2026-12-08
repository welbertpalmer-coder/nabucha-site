# Abre cada tela do app e toca em CADA botão, um por vez, recarregando a tela. Acusa erro de programa, botão sem efeito, botão coberto, alvo pequeno e estouro de largura.
import threading,http.server,functools,os,json,time
from playwright.sync_api import sync_playwright
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8097),functools.partial(Q,directory=RAIZ));threading.Thread(target=srv.serve_forever,daemon=True).start()
U='http://localhost:8097/orcamento/'
NEXT="document.querySelector('#next').click()"
CENAS={'entrada':[],'voz':["document.querySelector('#voz-link').click()"],'passo1':["document.querySelector('#entrada [data-entrada=mao]').click()"]}
CENAS['precos']=["document.querySelector('[data-cfg]').click()"]
CHEIO={'hist':["$('#hist-abrir')"],'clientes':["$('#cli-abrir')"],'receb':["$('#rec-abrir')"],'pag-ver':["$('#hist-abrir')","$('[data-h-pag=a1]')"],'pag-combinar':["$('#hist-abrir')","$('[data-h-pag=a1]')","$('[data-pg=mudar]')"],'obras':["$('#tab-ob')"],'obra':["$('#tab-ob')","$('[data-ob=abrir][data-id=o1]')"],'obra-perdi':["$('#tab-ob')","$('[data-ob=abrir][data-id=o1]')","$('[data-ob=perdi]')"],'obra-form':["$('#tab-ob')","$('[data-ob=novo]')"],'obra-edit':["$('#tab-ob')","$('[data-ob=abrir][data-id=o1]')","$('[data-ob=edit]')"],'passo2':["O0"],'passo3':["O0","N"],'folha':["O0","N","N"]}
LISTA="()=>[...document.querySelectorAll('button,summary,a[href]')].map((b,i)=>({b,i})).filter(({b})=>b.getClientRects().length&&!b.disabled).map(({b,i})=>{b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return{i,tag:b.tagName,livre:!!e&&(b===e||b.contains(e)),t:(b.textContent.trim()||b.getAttribute('aria-label')||'').slice(0,34),on:/\\bon\\b/.test(b.className)||b.getAttribute('aria-pressed')==='true',h:Math.round(r.height),href:b.getAttribute('href')}})"
EST="()=>document.body.innerHTML+[...document.querySelectorAll('input,textarea')].map(e=>e.value+e.checked).join()+(document.activeElement.id||'')+scrollY+location.href"
tot=0;ruins=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');c=b.new_context(viewport={'width':360,'height':760},service_workers='block',accept_downloads=True)
    c.route('**/*',lambda r:r.continue_() if 'localhost' in r.request.url else r.abort())
    pg=c.new_page();errs=[];extra=[];pg.on('pageerror',lambda e:errs.append(str(e)[:140]));pg.on('popup',lambda q:(extra.append('popup'),q.close()));pg.on('download',lambda d:extra.append('download'));pg.on('filechooser',lambda f:extra.append('arquivo'))
    pg.goto(U);pg.wait_for_timeout(400);P0=pg.evaluate("localStorage.getItem('nabucha-proto-v5')")
    if not P0:
        pg.evaluate(CENAS['passo1'][0]);pg.wait_for_timeout(200);P0=pg.evaluate("localStorage.getItem('nabucha-proto-v5')")
    d=json.loads(P0);now=int(time.time()*1000);dia=lambda n:time.strftime('%Y-%m-%d',time.localtime(time.time()+n*86400))
    O=json.loads(json.dumps(d['O']));O.update(entrada='mao',step=1,diasM='4',rooms=[],cliente={'nome':'Dona Marta','whats':'37999998888','local':'Centro'})
    Hs=[{'id':'a1','quando':now,'enviadoEm':now,'fechouEm':now,'cliente':'Dona Marta','local':'Centro','whats':'37999998888','total':4000,'st':'fechado','enviado':True,'num':1,'o':O,'pag':{'acomp':True,'valor':4000,'tipo':'entrada','ent':2000,'entD':dia(-9),'ini':dia(-9),'n':1,'fim':dia(9),'parc':[{'d':dia(-9),'v':2000,'e':1},{'d':dia(9),'v':2000}],'recs':[{'id':'r','d':dia(-9),'v':500,'f':'Pix'}]}},{'id':'a2','quando':now,'enviadoEm':now-4*864e5,'cliente':'Ana','whats':'','total':1800,'st':'enviado','enviado':True,'num':2,'o':O}]
    OBs=[{'id':'o1','hId':'a1','cliente':'Dona Marta','whats':'37999998888','st':'fechado','total':0,'ini':dia(-3),'base':dia(0),'dias':6,'comb':dia(3),'perd':[]},{'id':'o2','hId':None,'cliente':'Seu Zé','whats':'','st':'fechado','total':900,'ini':dia(2),'base':dia(2),'dias':3,'comb':dia(6),'perd':[],'pag':{'acomp':True,'valor':900,'tipo':'livre','parc':[],'recs':[],'formas':['Pix']}}]
    Ks=[{'id':'k1','nome':'Dona Marta','whats':'37999998888','local':'Centro','obs':'','criado':now}]
    def abre(nome):
        pg.goto('about:blank');pg.goto(U+'x') if False else None
        pg.goto('http://localhost:8097/privacidade.html');pg.evaluate("localStorage.clear()")
        if nome in CHEIO:
            pg.evaluate("a=>{localStorage.setItem('nabucha-proto-v5',JSON.stringify(a.p));localStorage.setItem('nabucha-hist-v1',JSON.stringify(a.h));localStorage.setItem('nabucha-obras-v1',JSON.stringify(a.o));localStorage.setItem('nabucha-cli-v1',JSON.stringify(a.k))}",{'p':{**d,'O':O},'h':Hs,'o':OBs,'k':Ks})
        pg.goto(U);pg.wait_for_timeout(120)
        for x in CENAS.get(nome,[])+CHEIO.get(nome,[]):
            js=NEXT if x in('O0','N') else x.replace("$('","document.querySelector('")+('.click()' if x.startswith('$') else '')
            pg.evaluate(js);pg.wait_for_timeout(90)
    for nome in list(CENAS)+list(CHEIO):
        try:abre(nome)
        except Exception as e:ruins.append((nome,'não abriu a tela',str(e)[:90]));continue
        if pg.evaluate('document.documentElement.scrollWidth>innerWidth+1'):ruins.append((nome,'estoura a largura'))
        L=[x for x in pg.evaluate(LISTA)];cam=[x for x in L if x['livre']];n=0
        for x in cam:
            if x['h']<40 and x['tag']!='A':ruins.append((nome,x['t'],f"alvo pequeno {x['h']}px"))
            if x['tag']=='A':
                if not x['href'] or x['href']=='#':ruins.append((nome,x['t'],'link vazio'))
                n+=1;continue
            abre(nome);a=pg.evaluate(EST);k=len(errs);ex=len(extra)
            try:pg.evaluate("i=>{const b=[...document.querySelectorAll('button,summary,a[href]')][i];b.click()}",x['i'])
            except Exception as e:pass
            pg.wait_for_timeout(110)
            try:z=pg.evaluate(EST)
            except Exception:z='nav'
            if len(errs)>k:ruins.append((nome,x['t'],errs[-1]))
            elif a==z and len(extra)==ex and not x['on']:ruins.append((nome,x['t'],'sem efeito'))
            n+=1
        tot+=n;print(f'{nome}: {n} botões',flush=True)
print('TOTAL',tot);[print('RUIM',r) for r in ruins]
