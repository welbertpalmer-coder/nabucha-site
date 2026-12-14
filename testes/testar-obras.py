import threading,http.server,functools,os
from playwright.sync_api import sync_playwright
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8095),functools.partial(Q,directory=RAIZ));threading.Thread(target=srv.serve_forever,daemon=True).start()
ok=True
def chk(n,c,x=''):
    global ok;print(('OK  ' if c else 'FALHOU ')+n,x);ok=ok and bool(c)
U='http://localhost:8095/orcamento/';SH=os.environ.get('SHOTS')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,service_workers='block');pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.clock.install(time='2026-12-08T10:00:00');
    def shot(n):
        if SH: pg.screenshot(path=f'{SH}/{n}.png')
    T=lambda:pg.inner_text('#ob-corpo').replace('\xa0',' ')
    w=lambda:pg.wait_for_timeout(250)
    def add(nome,ini,dias,val=''):
        pg.click('[data-ob="novo"]');pg.fill('#of-nome',nome);pg.fill('#of-ini',ini);pg.fill('#of-dias',dias);pg.fill('#of-val',val);pg.click('[data-ob="salvar"]');w()
    pg.goto(U);w();shot('0-entrada');chk('entrada oferece acompanhar obra',pg.is_visible('#ent-obra'))
    pg.click('#ent-obra');w();shot('1-form');chk('abre direto no formulário',pg.is_visible('#of-nome'))
    pg.click('[data-ob="salvar"]');w();chk('não salva sem nome',pg.is_visible('#of-nome'))
    pg.click('[data-ob="lista"]');w();chk('tela vazia explica','em andamento' in T())
    add('Dona Marta','2026-12-03','5','2000');chk('5 dias a partir de terça 8: termina segunda 14','segunda, 14/12' in T(),T()[:80]);chk('falta receber','R$ 2.000' in T())
    add('Seu Zé','2026-12-15','3','');chk('sem choque','Choque' not in T());shot('2-lista')
    pg.click('.ob-card:has-text("Dona Marta")[data-ob="abrir"]');w();pg.click('[data-ob="perdi"]');w();pg.click('[data-m="Chuva"]');w();chk('perdeu o dia: termina terça 15','terça, 15/12' in T());chk('avisa que vai atrasar 1 dia','Vai atrasar 1 dia' in T());shot('3-obra')
    pg.click('[data-ob="lista"]');w();chk('mostra o choque','Choque' in T());shot('4-choque')
    pg.click('.ob-card:has-text("Seu Zé")[data-ob="abrir"]');w();pg.click('[data-ob="lista"]');w()
    h=pg.get_attribute('[data-ob-av]','href');chk('mensagem diz quarta 16','quarta' in h and '16' in h)
    pg.click('[data-ob="mover"]');w();chk('mover resolve','Choque' not in T() and 'quarta, 16/12' in T());pg.click('#desf-b');w();chk('desfazer volta o choque','Choque' in T())
    pg.click('[data-ob="junto"]');w();chk('tocar juntas resolve','Choque' not in T())
    pg.click('.ob-card:has-text("Dona Marta")[data-ob="abrir"]');w();pg.click('[data-ob="pag"]');w();pg.fill('#pr-valor','500');pg.click('[data-pg="rec-salvar"]');w();pg.click('#pag-fechar');w();chk('pagamento da obra sem orçamento','R$ 1.500' in T(),T()[-120:])
    chk('mostra como vai pagar','Quando terminar · Pix' in T() and 'no fim, 15/12' in T(),T())
    pg.click('[data-ob="lista"]');w();pg.click('[data-ob="novo"]');pg.fill('#of-nome','Bia');pg.fill('#of-ini','2027-01-04');pg.fill('#of-dias','10');pg.fill('#of-val','6000');w();pg.click('[data-of-como="mes"]');pg.fill('#of-n','6');pg.click('[data-of-forma="Dinheiro"]');pg.fill('#of-ent','1200');w();chk('entrada + 6x','R$ 1.200,00 de entrada + 6x de R$ 800,00' in T(),T());pg.evaluate("document.querySelector('#of-pag').scrollIntoView()");shot('6-pagar');pg.click('[data-of-como="semana"]');w();chk('entrada fica ao trocar',pg.input_value('#of-ent')=='1200');pg.click('[data-of-como="mes"]');pg.fill('#of-ent','');w();chk('resumo 6x de 1000','6x de R$ 1.000,00' in T());chk('nome não some ao escolher',pg.input_value('#of-nome')=='Bia' and pg.input_value('#of-n')=='6');pg.click('[data-ob="salvar"]');w();pg.click('.ob-card:has-text("Bia")[data-ob="abrir"]');w();chk('mostra as parcelas','1ª parcela, 08/01' in T() and 'Por mês · Pix + Dinheiro' in T() and 'e mais 3' in T(),T());pg.wait_for_timeout(300);shot('7-parcelas')
    pg.click('[data-ob="lista"]');w();pg.click('[data-ob="novo"]');pg.fill('#of-nome','Rui');pg.fill('#of-ini','2027-02-01');pg.fill('#of-dias','5');pg.fill('#of-val','1000');w();pg.click('[data-of-como="entrada"]');pg.fill('#of-ent','1500');pg.click('[data-ob="salvar"]');w();chk('entrada maior não salva',pg.is_visible('#of-ent'));pg.fill('#of-ent','400');pg.click('[data-ob="salvar"]');w();pg.click('.ob-card:has-text("Rui")[data-ob="abrir"]');w();chk('entrada + resto','Entrada, 01/02' in T() and 'R$ 600' in T(),T())
    pg.click('[data-ob="lista"]');w();pg.click('[data-ob="novo"]');pg.fill('#of-nome','Leo');pg.fill('#of-ini','2027-03-01');pg.fill('#of-dias','5');pg.fill('#of-val','3000');w();pg.click('[data-of-forma="Dinheiro"]');w();chk('com duas formas pergunta quanto em cada','Quanto em cada?' in T())
    pg.fill('[data-of-q="Pix"]','3500');w();chk('avisa que passou','Passou do total' in T());pg.click('[data-ob="salvar"]');w();chk('não salva se passou',pg.is_visible('[data-of-q]'))
    pg.fill('[data-of-q="Pix"]','1000');w();chk('o resto sai sozinho','R$ 2.000,00' in T(),T());pg.evaluate("document.querySelector('[data-of-q]').scrollIntoView({block:'center'})");shot('8-cada');pg.click('[data-ob="salvar"]');w();pg.click('.ob-card:has-text("Leo")[data-ob="abrir"]');w();chk('obra mostra quanto em cada','Falta R$ 1.000 em Pix e R$ 2.000 em dinheiro' in T(),T())
    pg.click('[data-ob="pag"]');w();pg.fill('#pr-valor','1000');pg.click('[data-pr-forma="Pix"]');pg.click('[data-pg="rec-salvar"]');w();pg.click('#pag-fechar');w();chk('pagou o Pix: falta só dinheiro','Falta R$ 2.000 em dinheiro' in T() and 'em Pix' not in T(),T())
    pg.click('[data-ob="pag"]');w();pg.fill('#pr-valor','500');pg.click('[data-pr-forma="Cartão"]');pg.click('[data-pg="rec-salvar"]');w();pg.click('#pag-fechar');w();chk('pagou diferente do combinado: não mostra divisão errada','em dinheiro' not in T() and 'R$ 1.500' in T(),T());pg.click('[data-ob="del"]');pg.click('[data-ob="del"]');w();pg.click('.ob-card:has-text("Rui")[data-ob="abrir"]');w()
    pg.click('[data-ob="lista"]');w();pg.click('[data-ob="novo"]');pg.fill('#of-nome','Nei');pg.fill('#of-ini','2027-03-01');pg.fill('#of-dias','5');pg.fill('#of-val','6000');w();pg.click('[data-of-como="entrada"]');pg.fill('#of-ent','2000');w()
    chk('entrada e restante separados','Entrada: R$ 2.000,00' in T() and 'Restante: R$ 4.000,00' in T(),T())
    pg.click('[data-of-parte="ent"][data-of-forma="Dinheiro"]');pg.fill('[data-of-parte="ent"][data-of-q="Pix"]','500');pg.click('[data-of-parte="res"][data-of-forma="Cartão"]');w();chk('escolha de um lado não apaga o outro',pg.input_value('[data-of-parte="ent"][data-of-q="Pix"]')=='500');pg.fill('[data-of-parte="res"][data-of-q="Pix"]','1000');w();chk('os dois restos','R$ 1.500,00' in T() and 'R$ 3.000,00' in T(),T())
    pg.evaluate("document.querySelector('#of-ent').scrollIntoView()");shot('9-partes');pg.fill('#of-ent','');w();chk('sem entrada volta a um bloco','Restante:' not in T());pg.fill('#of-ent','2000');w();pg.click('[data-ob="salvar"]');w();pg.click('.ob-card:has-text("Nei")[data-ob="abrir"]');w();pg.clock.run_for(4000) if False else None;shot('10-partes')
    chk('obra mostra as duas partes','Entrada: R$ 500 em Pix e R$ 1.500 em dinheiro' in T() and 'Restante: R$ 1.000 em Pix e R$ 3.000 em cartão' in T(),T())
    pg.click('[data-ob="pag"]');w();pg.fill('#pr-valor','2000');pg.click('[data-pg="rec-salvar"]');w();pg.click('#pag-fechar');w();chk('pagou a entrada: fica só o restante','Entrada:' not in T() and 'Restante:' in T(),T())
    pg.click('[data-ob="del"]');pg.click('[data-ob="del"]');w();pg.click('.ob-card:has-text("Rui")[data-ob="abrir"]');w()
    for q in ('a',):
        pg.click('[data-ob="del"]');pg.click('[data-ob="del"]');w()
    pg.click('.ob-card:has-text("Bia")[data-ob="abrir"]');w();pg.click('[data-ob="del"]');pg.click('[data-ob="del"]');w()
    pg.reload();w();pg.click('#tab-ob');w();chk('guarda ao recarregar','Dona Marta' in T() and 'R$ 1.500' in T())
    pg.clock.set_fixed_time('2026-12-18T10:00:00');pg.reload();w();pg.click('#tab-ob');w();chk('pagar no fim não vira atraso antes de terminar','Pagamento atrasado' not in T());chk('passou do fim: pergunta em vez de inventar atraso','Terminou a obra de Dona Marta' in T())
    pg.click('.ob-card:has-text("Dona Marta") [data-ob="fim"]');w();chk('com dinheiro a receber, pede o 2º toque','Ainda falta receber' in T() and 'Obras terminadas' not in T())
    pg.click('.ob-card:has-text("Dona Marta") [data-ob="fim"]');w();chk('terminada vai para o fim','Obras terminadas (1)' in T())
    # orçamento fechado vira obra
    pg.evaluate("()=>{const o=JSON.parse(localStorage.getItem('nabucha-proto-v5')).O;o.diasM='4';localStorage.setItem('nabucha-hist-v1',JSON.stringify([{id:'q1',quando:Date.now(),cliente:'Ana <b>x</b>',whats:'',total:1800,st:'enviado',enviado:true,o}]))}");pg.reload();w()
    pg.click('#hist-abrir');w();pg.click('[data-h-st="fechado"]');w();pg.click('#pag-fechar');w();pg.click('#hist-fechar');w();pg.click('#tab-ob');w();chk('fechou pede o início','Quando começa?' in T());pg.click('[data-ob="deh"]');w();chk('dias vêm do orçamento',pg.input_value('#of-dias')=='4');pg.click('[data-ob="salvar"]');w();chk('virou obra, com nome seguro','Ana <b>x</b>' in T() and 'Quando começa?' not in T())
    # memória cheia não apaga nada
    n=pg.evaluate("()=>{const H=JSON.parse(localStorage.getItem('nabucha-hist-v1'));const g=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='nabucha-hist-v1')throw new Error('quota');return g.call(this,k,v)};document.querySelector('#ob-fechar').click();document.querySelector('#hist-abrir').click();document.querySelector('[data-h-st]').click();Storage.prototype.setItem=g;return [H.length,JSON.parse(localStorage.getItem('nabucha-hist-v1')).length]}");chk('memória cheia não apaga',n[0]==n[1],n)
    q=ctx.new_page();q.on('pageerror',lambda e:errs.append(str(e)));q.clock.install(time='2026-12-08T10:00:00');q.goto(U+'?obras');q.evaluate('localStorage.clear()');q.reload();q.wait_for_timeout(400);X=lambda:q.inner_text('#ob-corpo')
    q.fill('#of-nome','Voltar');q.fill('#of-dias','5');q.click('[data-ob="salvar"]');q.wait_for_timeout(250);chk('termina 14','segunda, 14/12' in X());q.click('[data-ob="abrir"]');q.wait_for_timeout(200);q.click('[data-ob="edit"]');q.wait_for_timeout(200);chk('mudar datas traz 5',q.input_value('#of-dias')=='5',q.input_value('#of-dias'));q.click('[data-ob="salvar"]');q.wait_for_timeout(200);chk('salvar sem mexer não muda o fim','segunda, 14/12' in X())
    q.go_back();q.wait_for_timeout(300);chk('voltar do celular: lista',q.is_visible('#ob-wrap') and q.is_visible('[data-ob="novo"]'),X()[:60]);q.click('[data-ob="novo"]');q.wait_for_timeout(200);q.go_back();q.wait_for_timeout(300);chk('voltar do formulário: lista',q.is_visible('[data-ob="novo"]'));q.go_back();q.wait_for_timeout(300);chk('voltar da lista: app, sem sair','orcamento' in q.url and not q.is_visible('#ob-wrap'),q.url)
    q.click('#tab-ob');q.wait_for_timeout(200);q.click('[data-ob="abrir"]');q.wait_for_timeout(150);q.click('[data-ob="fim"]');q.wait_for_timeout(200);q.click('#ob-corpo summary');q.click('#ob-corpo details [data-ob="abrir"]');q.wait_for_timeout(150);q.click('[data-dv-ind]');q.wait_for_timeout(300);chk('obra terminada abre Pedir indicação com o cliente',q.is_visible('#dv-wrap') and q.input_value('#dv-cli')!='',q.input_value('#dv-cli'));q.click('#dv-fechar');q.wait_for_timeout(150);q.click('[data-ob="reabrir"]');q.wait_for_timeout(200);chk('reabrir pergunta os dias',q.input_value('#of-dias')=='');q.fill('#of-dias','2');q.click('[data-ob="salvar"]');q.wait_for_timeout(200);chk('reaberta fica no prazo','No prazo' in X(),X()[:120])
    chk('sem erro de JavaScript',not errs,errs)
    c=b.new_context(viewport={'width':360,'height':740},service_workers='block',user_agent='Mozilla/5.0 (Linux; Android 13) FBAN/FB4A');q=c.new_page();q.goto('http://localhost:8095/');q.wait_for_timeout(800);chk('home cabe em 360 e não promete áudio no Facebook',q.evaluate('document.documentElement.scrollWidth')<=360 and 'Mandou o áudio.' not in q.inner_text('h1'))
    if SH:q.screenshot(path=f'{SH}/5-home.png')
    q.goto(U+'?obras');q.wait_for_timeout(500);chk('link abre obras',q.is_visible('#ob-wrap'));
print('TUDO OK' if ok else 'TEM FALHA')
