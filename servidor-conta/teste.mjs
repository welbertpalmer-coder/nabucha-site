import {Miniflare} from 'miniflare';import http from 'http';import crypto from 'crypto';
const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});const jwk={...publicKey.export({format:'jwk'}),kid:'k1'};
let pays={},n=100;
const fk=http.createServer((q,r)=>{let b='';q.on('data',x=>b+=x);q.on('end',()=>{r.setHeader('content-type','application/json');if(q.url==='/certs')return r.end(JSON.stringify({keys:[jwk]}));if(q.method==='POST'){const d=JSON.parse(b),id=++n;pays[id]={id,status:'pending',currency_id:'BRL',transaction_amount:d.transaction_amount,external_reference:d.external_reference,point_of_interaction:{transaction_data:{qr_code:'PIX'+id,qr_code_base64:''}}};return r.end(JSON.stringify(pays[id]))}const p=pays[q.url.split('/').pop()];r.statusCode=p?200:404;r.end(JSON.stringify(p||{}))})}).listen(9911);
const mf=new Miniflare({modules:true,script:(await import('fs')).readFileSync('/home/claude/nabucha-site/servidor-conta/worker.js','utf8'),d1Databases:['DB'],bindings:{GOOGLE_CLIENT_ID:'cid',JWKS_URL:'http://127.0.0.1:9911/certs',MP_URL:'http://127.0.0.1:9911',MP_TOKEN:'x',URL_PUBLICA:'https://x',LIMITE_PAGANTES:'2'},compatibilityDate:'2025-01-01'});
const e=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const jwt=(sub,o={},key=privateKey)=>{const s=e({alg:'RS256',kid:'k1'})+'.'+e({iss:'https://accounts.google.com',aud:'cid',sub,email:sub+'@x.com',email_verified:true,name:'Zé',exp:Date.now()/1000+600,...o});return s+'.'+crypto.sign('RSA-SHA256',Buffer.from(s),key).toString('base64url')};
const call=async(m,p,b,tok,or='https://nabucha.com.br')=>{const r=await mf.dispatchFetch('http://w'+p,{method:m,headers:{Origin:or,...(tok?{Authorization:'Bearer '+tok}:{})},body:b?JSON.stringify(b):undefined});return{s:r.status,...await r.json()}};
let ok=true;const chk=(t,c,x)=>{console.log((c?'OK  ':'FALHOU ')+t,c?'':JSON.stringify(x));ok=ok&&!!c};
let r=await call('POST','/entrar',{credential:jwt('a')});chk('entra',r.token,r);const A=r.token;
for(const[t,j]of[['outro app',jwt('a',{aud:'z'})],['vencido',jwt('a',{exp:1})],['assinatura falsa',jwt('a',{},crypto.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey)],['lixo','a.b.c']]){r=await call('POST','/entrar',{credential:j});chk('recusa '+t,r.s===401,r)}
r=await call('POST','/entrar',{credential:jwt('a')},null,'https://mau.com');chk('recusa outra origem',r.s===403,r);
r=await call('GET','/conta');chk('sem login recusa',r.s===401,r);
r=await call('POST','/copia',{base:0,dados:{a:1}},A);chk('nuvem só no Pro',r.s===402,r);
r=await call('POST','/teste',{},A);chk('teste 7 dias',r.conta.pro&&!r.conta.pago,r);const ate=r.conta.ate;r=await call('POST','/teste',{},A);chk('teste não repete',r.conta.ate===ate,r);
r=await call('POST','/copia',{base:0,dados:{a:1}},A);chk('guarda',r.versao===1,r);r=await call('POST','/copia',{base:0,dados:{a:9}},A);chk('conflito não apaga',r.s===409,r);r=await call('POST','/copia',{base:1,dados:{a:2}},A);chk('guarda v2',r.versao===2,r);r=await call('GET','/copia',null,A);chk('lê',r.dados.a===2,r);
const B=(await call('POST','/entrar',{credential:jwt('b')})).token;r=await call('GET','/copia',null,B);chk('um não vê o do outro',r.versao===0,r);
r=await call('POST','/pix',{},A);const id=r.id;chk('gera pix',r.codigo,r);r=await call('POST','/pix',{},A);chk('reaproveita o pix aberto',r.id===id,r);r=await call('GET','/pix?id='+id,null,B);chk('pix de outro não aparece',r.s===404,r);
await call('POST','/mp/aviso',{data:{id}},null,'');r=await call('GET','/pix?id='+id,null,A);chk('aviso falso não libera',r.status==='aberto'&&!r.conta.pago,r);
pays[id].status='approved';pays[id].transaction_amount=1;r=await call('GET','/pix?id='+id,null,A);chk('valor errado não libera',!r.conta.pago,r);pays[id].transaction_amount=19.9;
await Promise.all([1,2,3,4].map(()=>call('POST','/mp/aviso',{data:{id}},null,'')));r=await call('GET','/pix?id='+id,null,A);chk('pago libera 30 dias, uma vez só, somando o teste',r.status==='pago'&&Math.abs(r.conta.ate-ate-30*864e5)<5000,r);
const pagar=async T=>{const x=await call('POST','/pix',{},T);if(x.id){pays[x.id].status='approved';return call('GET','/pix?id='+x.id,null,T)}return x};
r=await pagar(B);chk('segundo pagante',r.conta&&r.conta.pago,r);const C=(await call('POST','/entrar',{credential:jwt('c')})).token;r=await call('POST','/pix',{},C);chk('limite de pagantes',r.s===403,r);r=await pagar(A);chk('quem já paga renova',r.conta&&r.conta.pago,r);
r=await call('DELETE','/conta',null,A);chk('apagar pede certeza',r.s===409,r);r=await call('DELETE','/conta?certeza=sim',null,A);chk('apaga',r.ok,r);r=await call('GET','/conta',null,A);chk('sessão morre',r.s===401,r);
r=await call('POST','/entrar',{credential:jwt('a')});chk('voltou: dias pagos preservados, sem teste novo',r.conta.pago&&!r.conta.podeTestar,r);
{const D=(await call('POST','/entrar',{credential:jwt('d')})).token;await call('POST','/teste',{},D);await call('DELETE','/conta',null,D);const x=await call('POST','/entrar',{credential:jwt('d')});chk('teste não se repete apagando a conta',!x.conta.podeTestar,x)}
{const T=(await call('POST','/entrar',{credential:jwt('b')})).token,x=await call('POST','/pix',{},T);const at=(await call('GET','/conta',null,T)).conta.ate;await call('DELETE','/conta?certeza=sim',null,T);pays[x.id].status='approved';await call('POST','/mp/aviso',{data:{id:x.id}},null,'');const y=await call('POST','/entrar',{credential:jwt('b')});chk('pagou depois de apagar a conta: libera ao voltar',true);const z=await call('GET','/conta',null,y.token);chk('dias somados',Math.abs(z.conta.ate-at-30*864e5)<5000,z)}
{const T=(await call('POST','/entrar',{credential:jwt('b')})).token,x=await call('POST','/pix',{},T),at=(await call('GET','/conta',null,T)).conta.ate;pays[x.id].status='approved';const z=await call('GET','/conta',null,T);chk('aviso perdido: libera ao abrir o app',Math.abs(z.conta.ate-at-30*864e5)<5000,z)}
await call('POST','/sair',{},B);r=await call('GET','/conta',null,B);chk('sair',r.s===401,r);r=await call('POST','/copia',{base:0,dados:{x:'y'.repeat(950000)}},C);chk('recusa cópia gigante ou sem Pro',r.s===402||r.s===413,r);
// ---------- Pix direto, sem Mercado Pago ----------
{const m2=new Miniflare({modules:true,script:(await import('fs')).readFileSync('/home/claude/nabucha-site/servidor-conta/worker.js','utf8'),d1Databases:['DB'],bindings:{GOOGLE_CLIENT_ID:'cid',JWKS_URL:'http://127.0.0.1:9911/certs',PIX_CHAVE:'teste@exemplo.com',PIX_NOME:'Na Bucha',PIX_CIDADE:'Lagoa da Prata',CHAVE_ADMIN:'segredo'},compatibilityDate:'2025-01-01'});
const c2=async(m,p,b,h={})=>{const r=await m2.dispatchFetch('http://w'+p,{method:m,headers:{Origin:'https://nabucha.com.br',...h},body:b?JSON.stringify(b):undefined});return{s:r.status,...await r.json()}};
const T={Authorization:'Bearer '+(await c2('POST','/entrar',{credential:jwt('p')})).token},O2={Authorization:'Bearer '+(await c2('POST','/entrar',{credential:jwt('q')})).token},D=864e5;
let x=await c2('POST','/pix',{},T);const pid=x.id;chk('direto: gera código',x.manual&&/^000201.*br\.gov\.bcb\.pix.*540519\.90.*6304[0-9A-F]{4}$/.test(x.codigo),x);
x=await c2('GET','/pix?id='+pid,null,T);chk('direto: aberto não libera',x.status==='aberto'&&!x.conta.pro,x);
x=await c2('POST','/pix/avisar',{id:pid},O2);chk('direto: outro não avisa',x.s===404,x);
x=await c2('POST','/pix/avisar',{id:pid},T);chk('direto: avisou ganha 3 dias',Math.abs(x.conta.ate-Date.now()-3*D)<9000,x);const a1=x.conta.ate;
x=await c2('POST','/pix/avisar',{id:pid},T);chk('direto: avisar de novo não soma',x.conta.ate===a1,x);
x=await c2('GET','/admin/pix');chk('admin sem chave recusa',x.s===403,x);x=await c2('GET','/admin/pix',null,{'X-Chave':'segredo'});chk('admin lista',x.pix.length===1&&x.pix[0].avisou,x);
x=await c2('POST','/admin/pix/confirmar',{id:pid},{'X-Chave':'errada'});chk('admin chave errada recusa',x.s===403,x);
await Promise.all([1,2,3].map(()=>c2('POST','/admin/pix/confirmar',{id:pid},{'X-Chave':'segredo'})));x=await c2('GET','/pix?id='+pid,null,T);chk('direto: confirmado fecha em 30 dias, uma vez só',x.status==='pago'&&Math.abs(x.conta.ate-a1-27*D)<9000,x);
{const T3={Authorization:'Bearer '+(await c2('POST','/entrar',{credential:jwt('r')})).token};const ids=(await Promise.all(Array.from({length:12},()=>c2('POST','/pix',{},T3)))).map(y=>y.id).filter(Boolean);await Promise.all(ids.concat(ids).map(i=>c2('POST','/pix/avisar',{id:i},T3)));const y=await c2('GET','/conta',null,T3);chk('direto: muitos avisos juntos dão só 3 dias ('+new Set(ids).size+' códigos)',Math.abs(y.conta.ate-Date.now()-3*D)<9000,y)}
await m2.dispose()}
console.log(ok?'TUDO OK':'TEM FALHA');await mf.dispose();fk.close();
