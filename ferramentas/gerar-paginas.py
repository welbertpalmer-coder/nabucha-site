# Na Bucha · gera as páginas de ferramenta grátis (as que aparecem no Google), o sitemap e o robots.
# Uso: python3 ferramentas/gerar-paginas.py   (rodar da raiz do repositório). Texto e contas ficam aqui, num lugar só.
# As contas são as mesmas do app (orcamento/index.html, função calc). Mudou lá, mude aqui.
import json, os, html
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SITE = 'https://nabucha.com.br'; DATA = '2026-12-22'
CSS = '''*{box-sizing:border-box;margin:0;padding:0}[hidden]{display:none!important}
:root{--c:#1F3BFF;--l:#C8FF2F;--n:#0D1A3D;--g:#F4F1EA;--a:#475569;--b:#CBD5E1}
body{font:400 17px/1.55 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--n);background:var(--g)}
header{background:var(--c)}header div,main,footer{max-width:720px;margin:0 auto;padding-left:20px;padding-right:20px}
header div{display:flex;justify-content:space-between;align-items:center;min-height:60px}header a{color:#fff;text-decoration:none;font-weight:700}
header .m{font:800 20px "Plus Jakarta Sans",system-ui,sans-serif;display:flex;gap:8px;align-items:center}header .m svg{height:20px;width:auto}
header .o{font-size:15px;min-height:44px;display:inline-flex;align-items:center}
main{padding-top:26px;padding-bottom:40px}
h1,h2{font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-weight:800;line-height:1.18;letter-spacing:-.02em;text-wrap:balance}
h1{font-size:clamp(27px,7.6vw,40px)}h2{font-size:23px;margin:38px 0 10px}h3{font-size:17px;margin:18px 0 4px}
p,ul,ol{margin-top:10px}ul,ol{padding-left:22px}li{margin-top:6px}main a{color:#1428B8;font-weight:600}
.lead{font-size:18px;color:var(--a)}
.calc{background:#fff;border-radius:20px;padding:18px;margin-top:20px;display:grid;gap:14px;box-shadow:0 4px 16px rgba(13,26,61,.07)}
.r{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:end}
label{font-size:15px;font-weight:600;display:grid;gap:5px}
input,select{font:600 18px Inter,system-ui,sans-serif;color:var(--n);width:100%;min-height:52px;border:1.5px solid var(--b);border-radius:12px;padding:0 14px;background:#fff}
input:focus,select:focus{outline:3px solid rgba(31,59,255,.25);border-color:var(--c)}
.x{display:flex;align-items:center;gap:10px;min-height:44px}.x input{width:24px;min-height:24px}
.res{background:var(--n);color:#fff;border-radius:16px;padding:16px;display:grid;gap:8px}.res[hidden]{display:none}
.res .g{font:800 32px "Plus Jakarta Sans",system-ui,sans-serif;color:var(--l);font-variant-numeric:tabular-nums;line-height:1.15}
.res .li{display:flex;justify-content:space-between;gap:12px;border-top:1px solid rgba(255,255,255,.18);padding-top:8px;font-variant-numeric:tabular-nums}
.bt{display:flex;align-items:center;justify-content:center;min-height:56px;border-radius:14px;background:var(--c);color:#fff!important;font-weight:700;font-size:17px;text-decoration:none;border:0;width:100%;cursor:pointer;font-family:inherit;text-align:center;padding:0 14px}
.bt.s{background:#fff;color:var(--n)!important;border:1.5px solid var(--b)}.res .bt{background:var(--l);color:var(--n)!important}
a:focus-visible,button:focus-visible{outline:3px solid var(--c);outline-offset:2px}
.tb{overflow-x:auto;margin-top:12px}table{border-collapse:collapse;width:100%;background:#fff;border-radius:14px;overflow:hidden;font-size:16px}th,td{text-align:left;padding:11px 14px;border-bottom:1px solid #E2E8F0;vertical-align:top}th{background:#EEF2FF;font-size:14px}
.no{font-size:14px;color:var(--a)}
pre{white-space:pre-wrap;background:#fff;border-radius:16px;padding:18px;font:16px/1.55 Inter,system-ui,sans-serif;margin-top:14px;box-shadow:0 4px 16px rgba(13,26,61,.07)}
.ou{display:grid;gap:10px;margin-top:12px}.ou a{display:block;background:#fff;border-radius:14px;padding:14px 16px;text-decoration:none}
footer{padding-top:20px;padding-bottom:40px;font-size:14px;color:var(--a)}footer a{color:var(--a);display:inline-block;padding:10px 12px 10px 0}
@media(max-width:360px){.r{grid-template-columns:1fr}}'''
LOGO = '<svg viewBox="-2 2 204 96" fill="#C8FF2E" aria-hidden="true"><rect x="0" y="18" width="14" height="64" rx="6"/><rect x="8" y="38" width="170" height="24" rx="10"/><rect x="22" y="27" width="26" height="46" rx="11"/><rect x="56" y="8" width="26" height="84" rx="11"/><rect x="90" y="19" width="26" height="62" rx="11"/><rect x="124" y="8" width="26" height="84" rx="11"/><rect x="158" y="27" width="26" height="46" rx="11"/><path d="M176 38 Q200 44 200 50 Q200 56 176 62 Z"/></svg>'
JS = '''const $=i=>document.getElementById(i),R=window.nbReg||{ev(){}};
const num=v=>{let s=String(v||'').replace(/[^0-9.,]/g,'');if(s.includes(','))s=s.replace(/\\./g,'').replace(',','.');else if(/^\\d{1,3}(\\.\\d{3})+$/.test(s))s=s.replace(/\\./g,'');const n=parseFloat(s);return isFinite(n)&&n>0?n:0};
const brl=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0}),dd=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
const pag=location.pathname.split('/')[1];let usou=false;
document.querySelectorAll('.calc input,.calc select').forEach(e=>e.addEventListener('input',()=>{if(!usou){usou=true;R.ev('calc-usou','',true)}conta()}));
document.addEventListener('click',e=>{const a=e.target.closest('[data-orc]');if(a)R.ev('calc-virou-orcamento',pag)});
const leva=(id,o)=>{const p=new URLSearchParams({rapido:1,utm_source:'site_'+pag.replace(/-/g,'_')});Object.entries(o).forEach(([k,v])=>{if(v)p.set(k,String(Math.round(v*100)/100).replace('.',','))});$(id).href='/orcamento/?'+p};
'''
PAG = {}
PAG['quanto-cobrar-pintura'] = dict(nome='Quanto cobrar pela pintura?', curto='Dias, ajudante e gastos: veja o preço e o seu valor mínimo.',
 titulo='Quanto cobrar pela pintura? Calculadora de mão de obra', desc='Calcule quanto cobrar por um serviço de pintura a partir dos dias, da diária, do ajudante e dos gastos. Veja o valor mínimo para não ter prejuízo.',
 corpo='''<h1>Quanto cobrar pela pintura?</h1><p class="lead">Preço bom paga os dias de serviço, o ajudante, os gastos e o dia de chuva, e ainda sobra. Faça a conta aqui.</p>
<p class="no">Os números já vêm com um exemplo. Troque pelos seus.</p><div class="calc"><div class="r"><label>Dias de serviço<input id="d" inputmode="decimal" value="4"></label><label>Sua diária (R$)<input id="p" inputmode="decimal" value="300"></label></div>
<div class="r"><label>Ajudantes<select id="n"><option>0</option><option>1</option><option>2</option><option>3</option></select></label><label>Diária do ajudante (R$)<input id="a" inputmode="decimal" value="180"></label></div>
<div class="r"><label>Outros gastos da obra (R$)<input id="o" inputmode="decimal" placeholder="Comida, combustível"></label><label>Quanto quer ganhar em cima<select id="l"><option value="15">15%, serviço simples</option><option value="20" selected>20%, normal</option><option value="30">30%, alto padrão</option></select></label></div>
<div class="res" id="res" aria-live="polite"><span>Preço sugerido da mão de obra</span><span class="g" id="t"></span><div class="li"><span>Seu valor mínimo</span><b id="m"></b></div><div class="li"><span>Cobrando só os dias</span><b id="s"></b></div><p id="tx" style="margin:0"></p><a class="bt" id="ir" data-orc href="/orcamento/?rapido=1">Montar o orçamento com esse valor</a></div></div>
<h2>Como a conta é feita</h2><ol><li><b>Dias para imprevisto.</b> Chuva, secagem, cliente que não liberou a casa. A calculadora soma 15% dos dias, com 1 dia no mínimo.</li><li><b>Valor mínimo.</b> Dias de serviço mais os de imprevisto, vezes o custo do dia (você e os ajudantes), mais os gastos da obra. Abaixo disso, se a obra atrasar, você paga para trabalhar.</li><li><b>Preço.</b> O mínimo mais a porcentagem que você quer ganhar. É dela que sai o desconto, se o cliente pedir.</li></ol>
<h2>E o preço por m²?</h2><p>Muita gente cobra por metro. As faixas publicadas em 2026 variam bastante. Só a mão de obra:</p>
<div class="tb"><table><tr><th>Serviço</th><th>Faixa publicada</th><th>Fonte</th></tr><tr><td>Pintura simples, 2 demãos</td><td>R$ 12 a R$ 20 o m²</td><td><a href="https://larpontual.com.br/portal/preco-de-pintor-por-m2" rel="nofollow">Lar Pontual</a> (São Paulo)</td></tr><tr><td>Repintura, parede boa</td><td>R$ 12 a R$ 18 o m²</td><td><a href="https://reparo.app.br/quanto-custa/pintor" rel="nofollow">Reparo</a></td></tr><tr><td>Massa corrida e pintura</td><td>R$ 22 a R$ 40 o m²</td><td><a href="https://wmnpinturas.com.br/glossario/quanto-custa-para-passar-massa-corrida-e-pintar/" rel="nofollow">WMN Pinturas</a></td></tr></table></div>
<p class="no">São referências, não tabela oficial. Cidade, estado da parede, altura e prazo mudam o preço. Consulta em dezembro de 2026.</p>
<p>Use o metro para comparar e os dias para decidir: divida o total pelos dias. Se der menos que a sua diária, o preço por metro está baixo para aquela obra.</p>
<h2>O cliente pediu desconto</h2><p>Saiba o seu mínimo antes de responder. Em vez de só baixar o preço, tire alguma coisa do serviço: o teto, uma demão da área de serviço, o material por conta dele. O valor cai e o seu dia continua pago.</p>''',
 js='''function conta(){const d=num($('d').value),p=num($('p').value),n=+$('n').value,a=num($('a').value),o=num($('o').value),l=+$('l').value;$('res').hidden=!(d&&p);if(!(d&&p))return;
const e=Math.max(1,Math.ceil(d*.15)),dia=p+n*a,min=(d+e)*dia+o,pr=min*(1+l/100);$('t').textContent=brl(pr);$('m').textContent=brl(min);$('s').textContent=brl(d*dia);
$('tx').textContent='Sobram '+brl(pr-min)+' se usar o'+(e>1?'s '+e+' dias':' dia')+' de imprevisto, e '+brl(pr-d*dia-o)+' se não atrasar.';leva('ir',{valor:Math.round(pr),prazo:Math.ceil(d+e),dias:d,diaria:p,ajud:n,ajudante:n?a:0})}conta();''',
 faq=[('Vale a pena cobrar por diária?','Vale para serviço pequeno ou difícil de medir. O risco é a obra atrasar e o combinado não prever isso. Por isso some dias para imprevisto ou deixe escrito quantas diárias estão no preço.'),('O material entra no preço?','Pode entrar ou ficar com o cliente. O importante é o orçamento dizer qual dos dois. Se você fornece, cobre o material separado da mão de obra.'),('Como cobrar o ajudante?','Some a diária dele nos dias de serviço e também nos dias de imprevisto, porque ele recebe do mesmo jeito.')])
PAG['diaria-de-pintor'] = dict(nome='Calcular a minha diária', curto='Pelo que você gasta e quer ganhar no mês.',
 titulo='Diária de pintor: calcule quanto cobrar por dia', desc='Descubra a sua diária de pintor a partir dos gastos do mês, de quanto quer ganhar limpo e dos dias que você pinta de verdade.',
 corpo='''<h1>Qual deve ser a sua diária?</h1><p class="lead">Não é o que o vizinho cobra. É o que paga os seus gastos, deixa o seu ganho e cabe nos dias que você pinta de verdade.</p>
<p class="no">Os números já vêm com um exemplo. Troque pelos seus.</p><div class="calc"><label>Gastos do trabalho no mês (R$)<input id="g" inputmode="decimal" value="900"></label><p class="no" style="margin:0">Combustível, ferramentas, celular, MEI, conserto do carro.</p><div class="r"><label>Quanto quer ganhar limpo no mês (R$)<input id="w" inputmode="decimal" value="4500"></label><label>Dias que pinta no mês<input id="q" inputmode="numeric" value="18"></label></div>
<div class="res" id="res" aria-live="polite"><span>Sua diária</span><span class="g" id="t"></span><div class="li"><span>Cobre os gastos</span><b id="m"></b></div><div class="li"><span>É o seu ganho</span><b id="s"></b></div><a class="bt" id="ir" data-orc href="/orcamento/?rapido=1">Fazer um orçamento com essa diária</a></div></div>
<h2>O erro mais comum: contar dia demais</h2><p>O mês tem uns 22 dias úteis, mas ninguém pinta todos. Tem visita para orçar, compra de material, chuva e buraco entre uma obra e outra. Se você contar 22 e pintar 16, falta dinheiro em mais de um quarto do mês.</p>
<h2>Quanto se cobra por aí</h2><p>A tabela 2026 da <a href="https://www.pintorabrapp.com.br/post/tabela-pre%C3%A7o-pintura-abrapp-2026">ABRAPP</a>, a associação dos pintores profissionais, sugere de R$ 170,36 a R$ 262,09 por dia de 8 horas para o pintor profissional, sem material. Guias de preço trazem valores maiores em cidade grande: a <a href="https://larpontual.com.br/portal/preco-de-pintor-por-m2" rel="nofollow">Lar Pontual</a> fala em R$ 250 a R$ 425 em São Paulo.</p><p class="no">São sugestões, não valor obrigatório. A própria ABRAPP orienta ajustar pela dificuldade, distância, prazo e tipo de serviço. Consulta em dezembro de 2026.</p>
<h2>A diária deu alta para a sua cidade?</h2><ul><li>Aumente os dias pintados: junte as visitas de orçamento num dia só.</li><li>Corte gasto fixo antes de cortar preço.</li><li>Cobre mais em serviço difícil: cor forte, semibrilho, pé-direito alto.</li></ul>''',
 js='''function conta(){const g=num($('g').value),w=num($('w').value),q=num($('q').value);$('res').hidden=!(q&&(g+w));if(!(q&&(g+w)))return;const t=Math.round((g+w)/q);$('t').textContent=brl(t);$('m').textContent=brl(g/q);$('s').textContent=brl(w/q);leva('ir',{diaria:t})}conta();''',
 faq=[('Diária de pintor inclui material?','Em geral não. A diária paga a mão de obra, e tinta, massa e lixa são cobradas à parte ou compradas pelo cliente. Deixe isso escrito.'),('Quantos dias por mês devo contar?','Conte os dias dos últimos três meses em que você pintou de verdade e tire a média. Se não anotou, comece com 16 a 18.'),('E a diária do ajudante?','Ela é um custo do serviço, separado da sua. Some no orçamento em todos os dias em que ele vai trabalhar.')])
PAG['calculadora-de-tinta'] = dict(nome='Calculadora de tinta', curto='Quantas latas e galões comprar, por cômodo.',
 titulo='Calculadora de tinta: quantas latas comprar por cômodo', desc='Coloque as medidas do cômodo e veja quantas latas de 18 L e galões de 3,6 L de tinta comprar, já com sobra, portas e janelas descontadas.',
 corpo='''<h1>Quanta tinta comprar?</h1><p class="lead">Largura, comprimento e altura. A calculadora desconta portas e janelas e já deixa uma sobra.</p>
<div class="calc"><div class="r"><label>Largura (m)<input id="w" inputmode="decimal" value="3"></label><label>Comprimento (m)<input id="c" inputmode="decimal" value="4"></label></div>
<div class="r"><label>Altura da parede (m)<input id="h" inputmode="decimal" value="2,80"></label><label>Demãos<select id="k"><option>1</option><option selected>2</option><option>3</option><option>4</option></select></label></div>
<div class="r"><label>Portas<select id="po"><option>0</option><option selected>1</option><option>2</option><option>3</option></select></label><label>Janelas<select id="ja"><option>0</option><option selected>1</option><option>2</option><option>3</option></select></label></div>
<label>Linha da tinta<select id="li"><option value="180">Premium</option><option value="160" selected>Standard</option><option value="140">Econômica</option></select></label>
<label class="x"><input type="checkbox" id="te" checked>Pintar o teto também, com a mesma tinta</label>
<div class="res" id="res" aria-live="polite"><span id="q1">Compre</span><span class="g" id="t"></span><div class="li"><span>Este cômodo</span><b id="m"></b></div><div class="li" id="lt" hidden><span>Somando tudo</span><b id="s"></b></div><button class="bt" id="mais" type="button">Somar mais um cômodo</button></div>
<button class="bt s" id="zera" type="button" hidden>Começar de novo</button></div>
<h2>Como a conta é feita</h2><ul><li><b>Parede:</b> duas vezes largura mais comprimento, vezes a altura, menos 1,7 m² por porta e 1,2 m² por janela.</li><li><b>Rendimento:</b> por demão, a lata de 18 litros entra como 180 m² na premium, 160 na standard e 140 na econômica. São médias. O número que vale está na lata.</li><li><b>Sobra:</b> 10%, para retoque e perda no rolo.</li></ul>
<h2>Quando comprar mais</h2><ul><li><b>Trocar cor escura por clara,</b> ou usar vermelho, amarelo e laranja: conte 3 ou 4 demãos.</li><li><b>Reboco novo:</b> passe selador antes. Sem ele a parede bebe a primeira demão.</li><li><b>Parede esfarelando ou caiada:</b> fundo preparador primeiro.</li></ul>
<h2>Vai pintar para um cliente?</h2><p>No orçamento, escreva quem compra a tinta e mande a quantidade junto. O botão abaixo leva a quantidade calculada para o orçamento.</p><p><a class="bt" id="ir" data-orc href="/orcamento/?rapido=1">Fazer o orçamento com essa tinta</a></p>''',
 js='''let soma=0;const latas=(a,cru)=>{const u=a*(+$('k').value)/(+$('li').value)*1.1;let g=Math.floor(u+1e-9),p=Math.ceil((u-g)/.2-1e-9);if(p>=4){g++;p=0}if(!g&&!p)p=1;if(cru)return{lt:g,ga:p};return[g?g+(g>1?' latas':' lata')+' de 18 L':'',p?p+(p>1?' galões':' galão')+' de 3,6 L':''].filter(Boolean).join(' e ')};
function area(){const w=num($('w').value),c=num($('c').value),h=num($('h').value);if(!(w&&c&&h))return 0;return Math.max(0,2*(w+c)*h-$('po').value*1.7-$('ja').value*1.2)+($('te').checked?w*c:0)}
function conta(){const a=area();$('res').hidden=!(a+soma);if(!(a+soma))return;$('t').textContent=latas(a+soma);$('m').textContent=dd(a)+' m²';$('lt').hidden=!soma;$('s').textContent=dd(a+soma)+' m²';$('zera').hidden=!soma;$('mais').disabled=!a;leva('ir',{m2:a+soma,...latas(a+soma,1)})}
$('mais').addEventListener('click',()=>{soma+=area();$('w').value='';$('c').value='';conta();$('w').focus()});$('zera').addEventListener('click',()=>{soma=0;conta()});conta();''',
 faq=[('Quantos m² rende uma lata de 18 litros?','Depende da tinta e da parede. Como média, entre 140 e 180 m² por demão. Para duas demãos, divida por dois. Confira o rendimento na embalagem.'),('Preciso descontar portas e janelas?','Em cômodo pequeno faz diferença. A calculadora desconta 1,7 m² por porta e 1,2 m² por janela.'),('Melhor comprar lata ou galões?','A calculadora troca por uma lata quando seriam 4 galões ou mais, porque a lata costuma compensar. Compare os preços na loja.')])
MODELO = '''Orçamento de pintura Nº 0001
Data: ___/___/_____

Cliente: _______________________
Endereço: ______________________

O que vai ser pintado: sala e 2 quartos, paredes e teto

O que está incluso:
• Proteção do piso e dos móveis, limpeza no final
• Reparo de furos com massa
• Pintura em 2 demãos, acabamento fosco

Mão de obra: R$ ________
Material: por conta do cliente
Total: R$ ________

O que não está incluso:
• Portas, janelas e portão
• Infiltração (precisa resolver antes de pintar)

Prazo: ___ dias
Pagamento: 50% de entrada e 50% ao terminar
Garantia: ______________________
Orçamento válido por 7 dias

Seu nome · seu WhatsApp'''
PAG['modelo-orcamento-pintura'] = dict(nome='Modelo de orçamento', curto='O que não pode faltar, pronto para copiar.',
 titulo='Modelo de orçamento de pintura pronto para copiar', desc='Modelo de orçamento de pintura em texto, pronto para copiar e mandar no WhatsApp, com o que incluir para evitar briga com o cliente. Ou preencha no celular.',
 corpo='''<h1>Modelo de orçamento de pintura</h1><p class="lead">Copie e preencha à mão, ou coloque os dados no app e mande pronto, com o seu nome e um link para o cliente aprovar.</p>
<p><a class="bt" data-orc href="/orcamento/?rapido=1&amp;utm_source=site_modelo_orcamento_pintura">Preencher no celular, grátis</a></p><p style="margin-top:8px"><a class="bt s" data-orc href="/orcamento/?exemplo=1&amp;utm_source=site_modelo_orcamento_pintura">Ver um exemplo preenchido</a></p>
<pre id="mod">'''+MODELO+'''</pre><p><button class="bt s" id="cop" type="button">Copiar o modelo</button></p>
<h2>O que não pode faltar</h2><ol><li><b>O que vai ser pintado.</b> Cômodo por cômodo, e se o teto entra. "Pintar a casa" cada um entende de um jeito.</li><li><b>O que fica de fora.</b> Portão, muro, grade e porta são os campeões de "achei que estava incluído".</li><li><b>Quantas demãos.</b> Se a cor pedir mais uma, você tem como mostrar que não estava no preço.</li><li><b>Quem compra o material.</b> Uma linha resolve.</li><li><b>Prazo e pagamento.</b> Entrada, parcelas e quando vence cada uma.</li><li><b>Validade.</b> Tinta sobe e a agenda enche. Sete dias é um prazo bom.</li></ol>
<h2>Por escrito vale mais</h2><p>Um "aprovo" do cliente no WhatsApp, junto do orçamento com total e combinado, ajuda os dois lados se surgir dúvida depois. Peça sempre a resposta por escrito, mesmo de cliente conhecido.</p>''',
 js='''function conta(){}$('cop').addEventListener('click',()=>{R.ev('modelo-copiou');const f=()=>{const r=document.createRange();r.selectNodeContents($('mod'));const s=getSelection();s.removeAllRanges();s.addRange(r);$('cop').textContent='Texto selecionado: toque em copiar'};navigator.clipboard?navigator.clipboard.writeText($('mod').textContent).then(()=>$('cop').textContent='Copiado',f):f()});''',
 faq=[('Orçamento de pintura precisa ter CNPJ?','Para mandar o preço, não. Se você é MEI, colocar o CNPJ passa mais confiança, e alguns clientes, como condomínio e empresa, costumam pedir.'),('Posso cobrar pela visita?','Pode, desde que avise antes. Muitos pintores cobram a visita distante e descontam do valor se o serviço fechar.'),('Mando em texto ou PDF?','Texto e link o cliente abre na hora. PDF é bom quando ele precisa mostrar para outra pessoa ou guardar.')])
def pagina(slug, p):
    url = f'{SITE}/{slug}/'
    ld = [{'@context':'https://schema.org','@type':'FAQPage','mainEntity':[{'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}} for q,a in p['faq']]}]
    if slug != 'modelo-orcamento-pintura': ld.append({'@context':'https://schema.org','@type':'WebApplication','name':p['nome'],'url':url,'applicationCategory':'BusinessApplication','operatingSystem':'Web','inLanguage':'pt-BR','offers':{'@type':'Offer','price':'0','priceCurrency':'BRL'}})
    outras = ''.join(f'<a href="/{s}/"><b>{o["nome"]}</b><br><span class="no">{o["curto"]}</span></a>' for s,o in PAG.items() if s != slug)
    e = html.escape
    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(p['titulo'])} | Na Bucha</title>
<meta name="description" content="{e(p['desc'])}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{e(p['titulo'])}">
<meta property="og:description" content="{e(p['desc'])}">
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/img/capa-link.png">
<meta name="theme-color" content="#1F3BFF">
<link rel="icon" href="/orcamento/icones/icone-192.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Plus+Jakarta+Sans:wght@800&display=swap">
<style>{CSS}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<script src="/registro.js"></script>
</head>
<body>
<!-- Gerada por ferramentas/gerar-paginas.py: mude lá, não aqui. -->
<header><div><a class="m" href="/">{LOGO}Na Bucha</a><a class="o" href="/orcamento/?rapido=1&amp;utm_source=site_topo" data-orc>Fazer orçamento</a></div></header>
<main>
{p['corpo']}
<h2>Perguntas frequentes</h2>
{''.join(f'<h3>{e(q)}</h3><p style="margin-top:4px">{e(a)}</p>' for q,a in p['faq'])}
<h2>Outras ferramentas grátis</h2><div class="ou">{outras}</div>
</main>
<footer><a href="/">Na Bucha</a><a href="/ajuda/">Como funciona</a><a href="/privacidade.html">Privacidade</a><a href="#" data-coment="{slug}">Achou um erro?</a></footer>
<script>
(function(){{
{JS}{p['js']}
}})();
</script>
</body>
</html>
'''
for s, p in PAG.items():
    os.makedirs(f'{RAIZ}/{s}', exist_ok=True); open(f'{RAIZ}/{s}/index.html', 'w', encoding='utf8').write(pagina(s, p))
urls = ['/', '/ajuda/'] + [f'/{s}/' for s in PAG]
open(f'{RAIZ}/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{u}</loc><lastmod>{DATA}</lastmod></url>\n' for u in urls) + '</urlset>\n')
open(f'{RAIZ}/robots.txt', 'w').write(f'User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n')
print('ok', list(PAG))
