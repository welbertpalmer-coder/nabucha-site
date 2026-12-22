# Testa o orçamento rápido, o link do cliente, o Pix, os links de entrada e as páginas de ferramenta.
import threading,http.server,functools,os,json,re,urllib.parse
from playwright.sync_api import sync_playwright
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8096),functools.partial(Q,directory=RAIZ));threading.Thread(target=srv.serve_forever,daemon=True).start()
ok=True
def chk(n,c,x=''):
    global ok;print(('OK  ' if c else 'FALHOU ')+n,'' if c else x);ok=ok and bool(c)
B='http://localhost:8096';SH=os.environ.get('SHOTS')
n=lambda t:t.replace('\xa0',' ')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');errs=[]
    def nova(ua=None):
        c=b.new_context(viewport={'width':390,'height':844},service_workers='block',permissions=['clipboard-read','clipboard-write'],**({'user_agent':ua} if ua else {}));g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));return c,g
    def shot(g,k,full=False):
        if SH:g.screenshot(path=f'{SH}/{k}.png',full_page=full)
    wa=lambda g:urllib.parse.unquote(g.get_attribute('#wa','href'))
    # links de entrada, primeira visita
    c,g=nova();g.goto(B+'/orcamento/?exemplo=1');g.wait_for_timeout(1200);chk('link do exemplo abre o exemplo na primeira visita',g.is_visible('#sheet-wrap') and g.is_visible('#ex-fazer'));shot(g,'exemplo')
    g.click('#ex-fazer');g.wait_for_timeout(300);chk('fazer o meu cai no rápido, limpo',g.is_visible('#rap') and g.input_value('#rq-nome')=='' and not g.is_visible('.steps'))
    c.close()
    c,g=nova();g.goto(B+'/orcamento/');g.wait_for_timeout(900);chk('sem link: tela de entrada',g.is_visible('#entrada') and not g.is_visible('#rap'));shot(g,'entrada')
    g.click('#entrada [data-entrada="rap"]');g.wait_for_timeout(300);shot(g,'rapido',True)
    # validação
    g.click('#next');g.wait_for_timeout(200);chk('sem cliente não abre',not g.is_visible('#sheet-wrap') and 'nome do cliente' in g.inner_text('#toast'))
    g.fill('#rq-nome','Dona Marta <b>');g.click('#next');g.wait_for_timeout(200);chk('sem dizer o que pinta não abre','o que vai pintar' in g.inner_text('#toast'));chk('avisa que 300 é exemplo',g.is_visible('#rq-ex'))
    g.fill('#rq-whats','(37) 99999-1234');g.click('[data-rq-amb="Sala"]');g.click('[data-rq-amb="Quarto"]');g.fill('#rq-amb-tx','2 quartos, só paredes')
    g.click('#next');g.wait_for_timeout(200);chk('sem dias não abre','quantos dias' in g.inner_text('#toast'))
    g.fill('#rq-dias','3');g.fill('#rq-diaria','350');chk('some o aviso de exemplo',not g.is_visible('#rq-ex'));chk('total 3 × 350',n(g.inner_text('#total'))=='R$ 1.050,00',g.inner_text('#total'))
    g.click('[data-rq-aj="1"]');g.wait_for_timeout(100);chk('com ajudante 3 × (350+180)',n(g.inner_text('#total'))=='R$ 1.590,00');chk('avisa o custo se atrasar','2.120' in g.inner_text('#rq-aviso'),g.inner_text('#rq-aviso'))
    g.click('[data-rq-mat="1"]');g.click('#next');g.wait_for_timeout(200);chk('material sem valor não abre','valor do material' in g.inner_text('#toast'))
    g.fill('#rq-mat','400,50');chk('material soma',n(g.inner_text('#total'))=='R$ 1.990,50')
    g.click('#rq-sv-d summary');g.click('[data-rq-dem="1"]');g.click('[data-rq-sv="massa"]')
    g.evaluate("document.querySelector('#rq-fora').closest('details').open=true");g.click('[data-rq-fora="Teto"]');g.click('[data-rq-fora="Portão e grades"]')
    g.click('#next');g.wait_for_timeout(200);chk('sem nome do pintor não abre','seu nome' in g.inner_text('#toast') and not g.is_visible('#sheet-wrap'))
    g.fill('#rq-pnome','Zé Pinturas');g.fill('#rq-pwhats','37 98888-7777');shot(g,'rapido-cheio',True)
    g.click('#next');g.wait_for_timeout(900);S=n(g.inner_text('#sheet'));shot(g,'folha')
    for t in ['Zé Pinturas','Sala, Quarto, 2 quartos, só paredes','Pintura (3 demãos)','Massa corrida (2 demãos)','Teto','Portão e grades','R$ 1.990,50','Prazo estimado: 4 dias']:chk('folha tem: '+t,t in S,S)
    chk('nome do cliente não vira código','Dona Marta <b>' in S);chk('não pede assinatura de novo',not g.is_visible('#assina'))
    T=wa(g);m=re.search(r'http://localhost:8096/o/#(\S+)',T);chk('mensagem leva o link e vai para o cliente',m and 'wa.me/5537999991234' in T,T);chk('link cabe na mensagem (<900)',m and len(m[0])<900,m and len(m[0]));print('    tamanho do link:',len(m[0]))
    link=m[0]
    # página do cliente
    c2,h=nova();req=[];h.on('request',lambda r:req.append(r.url));h.goto(link);h.wait_for_timeout(700);M=n(h.inner_text('#m'));shot(h,'cliente',True)
    for t in ['Zé Pinturas','Dona Marta <b>','Sala, Quarto, 2 quartos, só paredes','R$ 1.990,50','Teto','Mão de obra (3 diárias)']:chk('cliente vê: '+t,t in M,M)
    a=urllib.parse.unquote(h.get_attribute('#ok','href'));chk('aprovar vai para o pintor com o total','wa.me/5537988887777' in a and 'Aprovo o orçamento Nº 0001' in a and '1.990,50' in n(a),a)
    chk('nada do orçamento sai para servidor',not any('#' in u or 'Marta' in u for u in req),req)
    for ruim in ['', '1abc','0'+'x'*20,'1'+link.split('#1')[-1][:60]]:
        h.goto('about:blank');h.goto(B+'/o/#'+ruim);h.wait_for_timeout(300);chk('link quebrado avisa: '+ruim[:6],'Não deu para abrir' in h.inner_text('#m') and not h.is_visible('#bar'))
    mau=h.evaluate("""()=>{const d=[1,'1','2020-01-01','<img src=x onerror=window.__x=1>','37988887777"onmouseover=x','','','','','',[['<script>window.__x=1</'+'script>',5]],5,0,5,['<b>x'],'1',['Pix'],'','7',[],0,'<svg onload=window.__x=1>',''];return '0'+btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\\+/g,'-').replace(/\\//g,'_')}""")
    h.goto('about:blank');h.goto(B+'/o/#'+mau);h.wait_for_timeout(500);chk('link malicioso não roda código',h.evaluate('window.__x')is None and '<img' in h.inner_text('#m'),h.inner_text('#m')[:200]);chk('vencido avisa','valia até' in h.inner_text('#m'))
    c2.close()
    # depois de mandar
    g.evaluate("document.querySelector('#wa').addEventListener('click',e=>e.preventDefault())");g.click('#wa');g.wait_for_timeout(200);chk('festa aparece',g.is_visible('#festa'))
    g.click('#novo');g.wait_for_timeout(400);chk('novo orçamento já no rápido, sem pedir assinatura',g.is_visible('#rap') and not g.is_visible('#rq-ass') and g.input_value('#rq-nome')=='' and g.input_value('#rq-diaria')=='350')
    g.click('#hist-abrir');g.wait_for_timeout(200);g.click('[data-h-abrir]');g.wait_for_timeout(300);chk('reabrir volta ao rápido com os dados',g.is_visible('#rap') and g.input_value('#rq-dias')=='3' and 'on' in g.get_attribute('[data-rq-amb="Sala"]','class'))
    # preço fechado
    chk('mostra o preço com folga (2.120 + 20%)','2.544' in g.inner_text('#rq-folga'),g.inner_text('#rq-folga'));g.click('#rq-folga');chk('um toque usa o preço com folga',g.input_value('#rq-fe')=='2544' and n(g.inner_text('#total'))=='R$ 2.944,50')
    g.click('[data-rq-modo="fechado"]');g.fill('#rq-fe','2.500');chk('preço fechado',n(g.inner_text('#total'))=='R$ 2.900,50',g.inner_text('#total'))
    g.click('#rq-completo');g.wait_for_timeout(300);chk('vai para o completo sem perder o valor',g.is_visible('#fech-card') and g.input_value('#fech')=='2.500' and g.is_visible('#rooms-card'))
    # pix
    g.click('#tab-cfg');g.wait_for_timeout(200);g.evaluate("document.querySelector('#det-pix').open=true");g.select_option('#p-pixt','cpf');g.fill('#p-pix','123');chk('chave errada avisa','não bate' in g.inner_text('#p-pix-m'))
    g.select_option('#p-pixt','cel');g.fill('#p-pix','123.456.789-09');chk('CPF no tipo Celular é recusado','não bate' in g.inner_text('#p-pix-m'));g.fill('#p-pix','(37) 98888-7777');chk('chave certa','+5537988887777' in g.inner_text('#p-pix-m'))
    g.fill('#p-nome','José da Conceição');g.fill('#p-cidade','Lagoa da Prata')
    g.evaluate("""()=>{const H=JSON.parse(localStorage.getItem('nabucha-hist-v1'));const d=new Date(Date.now()-5*864e5).toISOString().slice(0,10);H[0].st='fechado';H[0].fechouEm=Date.now();H[0].pag={acomp:true,valor:1000,tipo:'unica',parc:[{d:d,v:1000}],recs:[]};localStorage.setItem('nabucha-hist-v1',JSON.stringify(H))}""");g.reload();g.wait_for_timeout(600)
    g.click('#hist-abrir');g.click('[data-h-pag]');g.wait_for_timeout(300);shot(g,'pix');cb=urllib.parse.unquote(g.get_attribute('[data-cobrar]','href'));cod=re.search(r'(000201.+)',cb);chk('cobrança leva o Pix com o valor',cod and '54071000.00' in cod[1] and '+5537988887777' in cod[1] and 'JOSE' in cod[1].upper(),cb)
    def crc(s):
        r=0xFFFF
        for ch in s.encode():
            r^=ch<<8
            for _ in range(8):r=((r<<1)^0x1021 if r&0x8000 else r<<1)&0xFFFF
        return '%04X'%r
    chk('código de conferência do Pix certo',crc('123456789')=='29B1' and crc(cod[1][:-4])==cod[1][-4:],cod[1])
    def tlv(s):
        o={}
        while s:o[s[:2]]=s[4:4+int(s[2:4])];s=s[4+int(s[2:4]):]
        return o
    D=tlv(cod[1]);chk('campos do Pix no lugar',D['53']=='986' and D['58']=='BR' and tlv(D['26'])['00']=='br.gov.bcb.pix' and D['59']=='Jose da Conceicao' and D['60']=='Lagoa da Prata',D)
    g.click('[data-pix-copia]');g.wait_for_timeout(200);chk('copiar Pix',g.evaluate('navigator.clipboard.readText()')==cod[1]);c.close()
    # sem nome no orçamento completo: a folha pede
    c,g=nova();g.goto(B+'/orcamento/');g.wait_for_timeout(700);g.click('#entrada [data-entrada="mao"]');g.fill('#dias','2');g.click('#next');g.wait_for_timeout(200);g.click('#next');g.wait_for_timeout(200)
    g.fill('#c-nome','Rui');g.fill('#p3-amb','Muro');g.click('[data-p3-fora="Teto"]');g.click('#next');g.wait_for_timeout(500);chk('folha pede o nome do pintor',g.is_visible('#assina'));shot(g,'assina')
    chk('sem WhatsApp do pintor não vai link de aprovar','/o/#' not in wa(g));g.type('#as-nome','Beto');g.type('#as-whats','37977776666');g.wait_for_timeout(700);chk('nome entra na folha e na mensagem','Beto' in g.inner_text('#sheet') and 'Beto' in wa(g) and 'Muro' in g.inner_text('#sheet') and '/o/#' in wa(g))
    g.press('#as-nome','End');g.type('#as-nome',' Tintas');g.dispatch_event('#wa','pointerdown');g.wait_for_timeout(50);chk('tocou logo depois de digitar: vai o nome novo','Beto Tintas' in wa(g),wa(g)[-80:])
    c.close()
    # navegador sem compressão
    c,g=nova();g.add_init_script('delete window.CompressionStream');g.goto(B+'/orcamento/?rapido=1&valor=1800&prazo=6');g.wait_for_timeout(700);chk('calculadora preenche o rápido',g.is_visible('#rap') and g.input_value('#rq-fe')=='1800' and 'rapido' not in g.url,g.url)
    g.fill('#rq-nome','Ana');g.fill('#rq-amb-tx','Muro');g.fill('#rq-pnome','Léo');g.fill('#rq-pwhats','37911112222');g.click('#next');g.wait_for_timeout(500);l=re.search(r'http\S+/o/#0\S+',wa(g));chk('link sem compressão',bool(l));h=c.new_page();h.goto(l[0]);h.wait_for_timeout(400);chk('abre e mostra o prazo da calculadora','R$ 1.800,00' in n(h.inner_text('#m')) and '6 dias' in h.inner_text('#m') and 'Léo' in h.inner_text('#m'));h.close()
    g.goto(B+'/orcamento/?rapido=1&diaria=320');g.wait_for_timeout(500);H=g.evaluate("JSON.parse(localStorage.getItem('nabucha-hist-v1'))");chk('link da calculadora não perde o orçamento anterior',H[0]['cliente']=='Ana' and g.input_value('#rq-diaria')=='320' and g.input_value('#rq-nome')=='')
    g.fill('#rq-nome','Rascunho');g.goto(B+'/orcamento/?rapido=1');g.wait_for_timeout(500);chk('voltar ao site não apaga o rascunho',g.input_value('#rq-nome')=='Rascunho')
    g.goto(B+'/orcamento/?exemplo=1');g.wait_for_timeout(800);chk('exemplo não apaga rascunho',not g.is_visible('#sheet-wrap') and g.input_value('#rq-nome')=='Rascunho');c.close()
    # páginas
    c,g=nova()
    g.goto(B+'/');g.wait_for_timeout(600);chk('início: botões certos',g.get_attribute('#usar','href')=='orcamento/?rapido=1' and g.get_attribute('#ver-ex','href')=='orcamento/?exemplo=1');shot(g,'inicio',True)
    g.click('#comecar');g.wait_for_timeout(300);chk('lista de espera esconde o resto',not g.is_visible('#mais'));g.click('#voltar');chk('voltar mostra de novo',g.is_visible('#mais'))
    g.goto(B+'/quanto-cobrar-pintura/');chk('4 dias a 300: mínimo 1.500, preço 1.800',n(g.inner_text('#m'))=='R$ 1.500' and n(g.inner_text('#t'))=='R$ 1.800');g.select_option('#n','1');g.fill('#o','200');chk('com ajudante e gastos',n(g.inner_text('#m'))=='R$ 2.600' and n(g.inner_text('#t'))=='R$ 3.120',g.inner_text('#res'));shot(g,'p-quanto',True)
    g.click('#ir');g.wait_for_url(re.compile(r'/orcamento/$'),timeout=15000);g.wait_for_timeout(300);chk('leva o valor para o app',g.input_value('#rq-fe')=='3120',g.url);g.click('[data-rq-modo="diaria"]');chk('leva também dias e ajudante',g.input_value('#rq-dias')=='4' and g.inner_text('#rq-aj')=='1' and n(g.inner_text('#total'))=='R$ 1.920,00',g.inner_text('#total'))
    g.goto(B+'/diaria-de-pintor/');chk('diária (900+4500)/18 = 300',n(g.inner_text('#t'))=='R$ 300');shot(g,'p-diaria',True);g.fill('#q','0');chk('zero dia não mostra conta',not g.is_visible('#res'))
    g.goto(B+'/calculadora-de-tinta/');chk('quarto 3×4: 48,3 m²','48,3' in g.inner_text('#m'),g.inner_text('#m'));chk('4 galões viram 1 lata' ,g.inner_text('#t')=='1 lata de 18 L',g.inner_text('#t'));shot(g,'p-tinta',True)
    g.click('#mais');g.fill('#w','4');g.fill('#c','5');chk('soma cômodos','115,8' in g.inner_text('#s'),g.inner_text('#res'));g.click('#zera');chk('zera',not g.is_visible('#lt'))
    g.click('#ir');g.wait_for_url(re.compile(r'/orcamento/$'),timeout=15000);g.wait_for_timeout(300);O=g.evaluate("JSON.parse(localStorage.getItem('nabucha-proto-v5')).O.obs");chk('leva a tinta para o orçamento','1 lata de 18 L' in O and 'm²' in O,O)
    g.goto(B+'/modelo-orcamento-pintura/');g.click('#cop');g.wait_for_timeout(200);chk('copia o modelo','Mão de obra' in g.evaluate('navigator.clipboard.readText()'));shot(g,'p-modelo',True)
    for u in ['/','/orcamento/','/o/','/ajuda/','/privacidade.html','/quanto-cobrar-pintura/','/diaria-de-pintor/','/calculadora-de-tinta/','/modelo-orcamento-pintura/']:
        g.set_viewport_size({'width':320,'height':640});g.goto(B+u);g.wait_for_timeout(250);w=g.evaluate('document.documentElement.scrollWidth');chk('sem rolagem lateral em 320 px: '+u,w<=321,w)
    c.close();chk('sem erro de código',not errs,errs);b.close()
print('TUDO OK' if ok else 'TEM FALHA')
