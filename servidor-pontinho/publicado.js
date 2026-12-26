const Y=["https://nabucha.com.br","https://www.nabucha.com.br","http://localhost:8098"],ne=["CREATE TABLE IF NOT EXISTS grupos (id TEXT PRIMARY KEY, chave TEXT UNIQUE, v INTEGER, dados TEXT, quando INTEGER)","CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, login TEXT UNIQUE, nome TEXT, av TEXT, c INTEGER, sal TEXT, pin TEXT, erros INTEGER, ate INTEGER, criado INTEGER)","CREATE TABLE IF NOT EXISTS sessoes (hash TEXT PRIMARY KEY, uid TEXT)","CREATE TABLE IF NOT EXISTS membros (uid TEXT, gid TEXT, PRIMARY KEY (uid, gid))","CREATE TABLE IF NOT EXISTS usos (chave TEXT, dia INTEGER, n INTEGER, PRIMARY KEY (chave, dia))"];
let q=!1;async function de(n){q||(await n.DB.batch(ne.map(m=>n.DB.prepare(m))),q=!0)}
const Z=n=>({"Access-Control-Allow-Origin":Y.includes(n)?n:Y[0],"Access-Control-Allow-Methods":"GET,POST,DELETE,OPTIONS","Access-Control-Allow-Headers":"content-type,authorization,x-chave,x-grupo","Access-Control-Max-Age":"86400",Vary:"Origin"}),ee=(n,m,N)=>new Response(JSON.stringify(n),{status:m||200,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...Z(N)}});
class b extends Error{constructor(m,N){super(N),this.s=m}}
const W=async n=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(n)))].map(m=>m.toString(16).padStart(2,"0")).join(""),X=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"");
async function H(n){const m=await n.text();if(m.length>6e4)throw new b(413,"Grande demais");try{return JSON.parse(m)||{}}catch{throw new b(400,"Formato inválido")}}
const ae=n=>{const{ops:m,...N}=n;return N},te=n=>String(n||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
async function _(n,m){const N=await crypto.subtle.importKey("raw",new TextEncoder().encode(n),"PBKDF2",!1,["deriveBits"]);return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:new TextEncoder().encode(m),iterations:2e4},N,256))))}
const se=n=>{if(!/^\d{4,8}$/.test(n||""))throw new b(400,"O PIN precisa ter de 4 a 8 números");return n},oe=n=>({id:n.id,nome:n.nome,av:n.av,c:n.c});
async function $(n,m,N,p){const I=Math.floor(Date.now()/864e5),v=N+await W("ip:"+(m.headers.get("CF-Connecting-IP")||"")),r=await n.DB.prepare("INSERT INTO usos VALUES (?,?,1) ON CONFLICT(chave,dia) DO UPDATE SET n = n + 1 RETURNING n").bind(v,I).first();if(r.n===1&&await n.DB.prepare("DELETE FROM usos WHERE dia < ?").bind(I).run(),r.n>p)throw new b(429,"Muitas tentativas hoje. Tente amanhã.")}
async function ie(n,m){return(await n.DB.prepare("SELECT g.id, g.chave, json_extract(g.dados, '$.nome') AS nome FROM membros m JOIN grupos g ON g.id = m.gid WHERE m.uid = ? ORDER BY g.quando DESC LIMIT 30").bind(m).all()).results}
async function ce(n,m,N){const p=n.method+" "+N.pathname,I=Date.now(),v=(c,...h)=>m.DB.prepare(c).bind(...h);if(p==="GET /")return{ok:!0,servico:"nabucha-pontinho"};if(!Y.includes(n.headers.get("Origin")||""))throw new b(403,"Origem não autorizada");
const r=/^Bearer ([0-9a-f]{32})$/.exec(n.headers.get("Authorization")||"");if(!r)throw new b(401,"Celular não identificado");await de(m);
const S=await W("pt:"+r[1]),T=await v("SELECT u.* FROM sessoes s JOIN usuarios u ON u.id = s.uid WHERE s.hash = ?",S).first(),J=()=>{if(!T)throw new b(401,"Entre com seu usuário");return T};
if(p==="POST /u"){const c=await H(n),h=String(c.nome||"").replace(/\s+/g," ").trim().slice(0,18),R=te(h);if(R.length<2)throw new b(400,"Escreva um apelido");se(c.pin),await $(m,n,"u",30);
const a="u"+(await W(X())).slice(0,15),e=X(),d=/^[a-z]{2,10}$/.test(c.av||"")?c.av:"rei",l=Math.min(7,Math.max(0,c.c|0));
if(!(await v("INSERT INTO usuarios VALUES (?,?,?,?,?,?,?,0,0,?) ON CONFLICT(login) DO NOTHING",a,R,h,d,l,e,await _(c.pin,e),I).run()).meta.changes)throw new b(409,"Esse apelido já tem dono. Tente outro.");
return await v("INSERT OR REPLACE INTO sessoes VALUES (?,?)",S,a).run(),{u:{id:a,nome:h,av:d,c:l},grupos:[]}}
if(p==="POST /u/entrar"){const c=await H(n);await $(m,n,"e",80);const h=await v("SELECT * FROM usuarios WHERE login = ?",te(c.nome)).first();if(!h)throw new b(403,"Apelido ou PIN errado");
if(h.ate>I)throw new b(423,"Muitas tentativas erradas. Espere "+Math.ceil((h.ate-I)/6e4)+" min.");
if(await _(String(c.pin||"").slice(0,8),h.sal)!==h.pin){const R=h.erros+1;throw await v("UPDATE usuarios SET erros = erros + 1, ate = ? WHERE id = ?",R>=5?I+Math.min(1440,15*2**(R-5))*6e4:0,h.id).run(),new b(403,"Apelido ou PIN errado")}
return await m.DB.batch([v("UPDATE usuarios SET erros = 0, ate = 0 WHERE id = ?",h.id),v("INSERT OR REPLACE INTO sessoes VALUES (?,?)",S,h.id)]),{u:oe(h),grupos:await ie(m,h.id)}}
if(p==="GET /u")return{u:oe(J()),grupos:await ie(m,T.id)};
if(p==="POST /u/sair")return await v("DELETE FROM sessoes WHERE hash = ?",S).run(),{ok:!0};
if(p==="POST /u/perfil"){J();const c=await H(n),h=/^[a-z]{2,10}$/.test(c.av||"")?c.av:T.av,R=Math.min(7,Math.max(0,c.c|0));
if(await v("UPDATE usuarios SET av = ?, c = ? WHERE id = ?",h,R,T.id).run(),c.pin){const a=X();await m.DB.batch([v("UPDATE usuarios SET sal = ?, pin = ?, erros = 0, ate = 0 WHERE id = ?",a,await _(se(c.pin),a),T.id),v("DELETE FROM sessoes WHERE uid = ? AND hash <> ?",T.id,S)])}
return{u:{id:T.id,nome:T.nome,av:h,c:R}}}
if(p==="DELETE /u")return J(),await m.DB.batch(["sessoes WHERE uid","membros WHERE uid","usuarios WHERE id"].map(c=>v(`DELETE FROM ${c} = ?`,T.id))),{ok:!0};
if(p==="POST /g"){J(),await $(m,n,"g",15);const c=await H(n),h=X(),R="g"+(await W(h)).slice(0,15),a=Q.novo(c.nome,T.id,I);
return Q.aplicar(a,{id:"inicio",o:"jogador",j:"j"+T.id.slice(1),nome:T.nome,av:T.av,c:T.c,sou:1},T.id,I),await m.DB.batch([v("INSERT INTO grupos VALUES (?,?,1,?,?)",R,h,JSON.stringify(a),I),v("INSERT INTO membros VALUES (?,?)",T.id,R)]),{id:R,chave:h,v:1,eu:T.id,g:ae(a)}}
const z=n.headers.get("X-Chave")||"",K=n.headers.get("X-Grupo")||"",x=()=>{throw new b(404,"Grupo não encontrado")};let w=null,P=!1;
T&&K&&(w=await v("SELECT g.id, g.chave, g.v FROM grupos g JOIN membros m ON m.gid = g.id WHERE g.id = ? AND m.uid = ?",K,T.id).first(),P=!!w);
!w&&/^[\w-]{22}$/.test(z)&&(w=await v("SELECT id, chave, v FROM grupos WHERE chave = ?",z).first(),w&&T&&(P=!!await v("SELECT 1 AS s FROM membros WHERE uid = ? AND gid = ?",T.id,w.id).first()));
w||x();const C=async()=>await v("SELECT v, dados FROM grupos WHERE id = ?",w.id).first()||x(),G=(c,h)=>({id:w.id,chave:w.chave,v:h,eu:P?T.id:"",g:ae(c)});
if(p==="POST /g/entrar"){J(),await v("INSERT OR IGNORE INTO membros VALUES (?,?)",T.id,w.id).run(),P=!0;const c=await C();return G(JSON.parse(c.dados),c.v)}
if(p==="GET /g"){if(w.v===Number(N.searchParams.get("v")))return{v:w.v};const c=await C();return G(JSON.parse(c.dados),c.v)}
if(J(),!P)throw new b(403,"Entre no grupo para jogar");
const V=async(c,h)=>{for(let R=0;R<12;R++){const a=await C();let e=JSON.parse(a.dados);const d=[];
for(const s of c){const g=JSON.stringify(e);try{Q.aplicar(e,s,T.id,I)}catch(f){e=JSON.parse(g),f.regra||console.error(f),d.push({id:s&&s.id,erro:f.regra?f.message:"Pedido inválido"})}}
const l=JSON.stringify(e);if(l===a.dados)return{...G(e,a.v),recusas:d};if(l.length>9e5)throw new b(413,"O histórico do grupo encheu");
if((await v("UPDATE grupos SET dados = ?, v = v + 1, quando = ? WHERE id = ? AND v = ?",l,I,w.id,a.v).run()).meta.changes)return{...G(e,a.v+1),recusas:d}}
throw new b(503,"Muita gente ao mesmo tempo. Tentando de novo.")};
if(p==="POST /g/op"){const c=(await H(n)).ops;if(!Array.isArray(c)||!c.length||c.length>40)throw new b(400,"Formato inválido");return V(c)}
const y=JSON.parse((await C()).dados),M=()=>{if(y.dono!==T.id)throw new b(403,"Só quem criou o grupo pode fazer isso")},B=async()=>{w.chave=X(),await v("UPDATE grupos SET chave = ?, v = v + 1 WHERE id = ?",w.chave,w.id).run()};
if(p==="POST /g/link"){M(),await B();const c=await C();return G(JSON.parse(c.dados),c.v)}
if(p==="POST /g/tirar"){M();const c=await H(n),h=Object.keys(y.disp).find(R=>y.disp[R]===c.j);if(!h||h===T.id)throw new b(400,"Jogador sem usuário");
return await v("DELETE FROM membros WHERE uid = ? AND gid = ?",h,w.id).run(),await B(),V([{id:(await W(X())).slice(0,12),o:"soltar",j:c.j}])}
if(p==="DELETE /g")return M(),await m.DB.batch([v("DELETE FROM grupos WHERE id = ?",w.id),v("DELETE FROM membros WHERE gid = ?",w.id)]),{ok:!0};
throw new b(404,"Não encontrado")}
var le={async fetch(n,m){const N=n.headers.get("Origin")||"";if(n.method==="OPTIONS")return new Response(null,{status:204,headers:Z(N)});
try{return ee(await ce(n,m,new URL(n.url)),200,N)}catch(p){return p instanceof b||console.error(p),ee({erro:p instanceof b?p.message:"Algo deu errado. Tente de novo."},p.s||500,N)}}};
const Q=(()=>{const n=["A","2","3","4","5","6","7","8","9","10","J","Q","K"],m=["E","C","P","O"],I={mao:"De mão",limpa:"Sem coringa",encaixe:"Última carta encaixada"},v={limite:100,voltas:0,esp:{on:!1,tipos:["mao"],bonus:"dobra",valor:10}};
const r=a=>{const e=new Error(a);throw e.regra=!0,e},S=a=>a==="X"?"X":a.slice(0,-1),T=a=>{const e=S(a);return e==="X"?20:e==="A"?15:"JQK".includes(e)?10:Number(e)},J=a=>a.reduce((e,d)=>e+T(d),0);
const z=a=>a==="X"||typeof a=="string"&&n.includes(a.slice(0,-1))&&m.includes(a.slice(-1)),K=a=>{if(!Array.isArray(a)||a.length>30)return!1;const e={};return a.every(d=>z(d)&&(e[d]=(e[d]||0)+1)<=(d==="X"?4:2))};
function x(a,e){let d=2166136261;for(const f of a)d=Math.imul(d^f.charCodeAt(0),16777619)>>>0;
const l=()=>{d=d+1831565813>>>0;let f=Math.imul(d^d>>>15,d|1);return f^=f+Math.imul(f^f>>>7,f|61),((f^f>>>14)>>>0)/4294967296},o=[...n];
for(let f=o.length-1;f>0;f--){const O=Math.floor(l()*(f+1));[o[f],o[O]]=[o[O],o[f]]}
const s={};e.forEach((f,O)=>s[f]=o[O]+m[Math.floor(l()*4)]);const g=f=>{const O=n.indexOf(S(s[f]));return O===0?13:O};return{c:s,ordem:[...e].sort((f,O)=>g(O)-g(f))}}
const w=(a,e)=>String(a??"").replace(/[\u0000-\u0009\u000b-\u001f]/g," ").trim().slice(0,e),P=a=>typeof a=="string"&&/^[a-z0-9]{4,24}$/.test(a),C=(a,e,d,l)=>(a=Math.round(Number(a)),a>=e&&a<=d?a:l);
const G=(a,e,d)=>({nome:w(a,40)||"Pontinho",dono:e,criado:d,regras:"",cfg:JSON.parse(JSON.stringify(v)),jog:[],disp:{},mesas:[],hist:[],ops:[]});
function V(a){a=a||{};const e=a.esp||{},d=Object.keys(I).filter(l=>(e.tipos||[]).includes(l));return{limite:C(a.limite,20,1e3,100),voltas:C(a.voltas,-1,9,0),esp:{on:!!e.on&&d.length>0,tipos:d,bonus:e.bonus==="desconta"?"desconta":"dobra",valor:C(e.valor,1,200,10)}}}
function y(a){const e={},d=[];let l=0,o=a.emb,s=!1;a.jog.forEach(u=>e[u]={id:u,pts:0,estado:a.tarde&&a.tarde[u]?"ausente":"dentro",saiu:!1,rod:0,voltas:0,estouros:0,batidas:0,esp:0,ult:null});
const g=()=>a.jog.map(u=>e[u]).filter(u=>u.estado==="dentro"),f=u=>{const A=a.jog.indexOf(u);for(let L=1;L<=a.jog.length;L++){const j=e[a.jog[(A+L)%a.jog.length]];if(j.estado==="dentro")return j.id}return u};
for(const u of a.ev)if(u.t==="r"&&s&&(o=f(o),s=!1),u.t==="r"){l++;const A=g(),L=u.e&&a.cfg.esp.bonus==="dobra"?2:1;
for(const j of A)if(j.rod++,j.id===u.b){j.batidas++;const U=j.pts;u.e&&(j.esp++,a.cfg.esp.bonus==="desconta"&&(j.pts=Math.max(0,j.pts-a.cfg.esp.valor))),j.ult=j.pts-U}else j.ult=(u.p[j.id]||0)*L,j.pts+=j.ult;
d.push({n:l,b:u.b,e:u.e,emb:o,v:Object.fromEntries(A.map(j=>[j.id,[j.ult,j.pts]]))}),s=!0;
for(const j of A)j.pts>=a.cfg.limite&&(j.estouros++,j.estado=a.cfg.voltas>=0&&j.voltas>=a.cfg.voltas?"fora":"estourado")}else if(u.t==="v")e[u.j].pts=Math.max(...g().map(A=>A.pts)),e[u.j].voltas++,e[u.j].estado="dentro",d.push({de:u.j,txt:"volta "+e[u.j].pts});
else if(u.t==="n"){const A=e[u.j];A.pts=Math.max(...g().map(L=>L.pts)),A.estado="dentro",A.saiu=!1,d.push({de:u.j,txt:"entra "+A.pts})}else u.t==="l"?(e[u.j].estado="fora",e[u.j].saiu=!0,d.push({de:u.j,txt:"foi embora"})):u.t==="s"?e[u.j].estado="fora":u.t==="e"&&(o=u.j,s=!1);
const O=a.jog.map(u=>e[u]),k=O.filter(u=>u.estado==="estourado"),D=g();return(s||e[o]&&e[o].estado==="fora")&&(o=f(o)),{j:e,linhas:d,emb:o,comeca:f(o),lista:O,pend:k,dentro:D,rodada:l+1,feitas:l,venc:a.venc||(!k.length&&D.length===1&&l?D[0].id:null)}}
const M=a=>!!a.partida&&!a.partida.fim,B=(a,e)=>{a.av=/^[a-z]{2,10}$/.test(e.av||"")?e.av:a.av||"rei",a.c=C(e.c,0,7,a.c||0)};
const vo=["farol","lei","copa","wifi","ferias","chorao","girafa"],au=["bomba","ima","vasco","zumbi"];
const mi=s=>{let h=2166136261;for(const q of s)h=Math.imul(h^q.charCodeAt(0),16777619)>>>0;h=Math.imul(h^h>>>15,2246822507);return(h^h>>>13)>>>0},va=(s,k)=>!((s.med||{})[k]||{}).off;
function nu(p,q){const t={},L=q.linhas.filter(i=>i.v),W=q.lista.filter(i=>i.rod),F={},R={};L.forEach(i=>{for(const k in i.v)F[k]=i.n});
const b=L.find(i=>Object.keys(i.v).some(k=>i.v[k][1]>=p.cfg.limite));b&&(t.bomba=[Object.keys(b.v).sort((i,k)=>b.v[k][1]-b.v[i][1]||(i<k?-1:1))[0]]);
p.ev.forEach(i=>{for(const k in i.x||{})R[k]=(R[k]||0)+i.x[k]});const g=Math.max(0,...Object.values(R));g>1&&(t.ima=Object.keys(R).filter(i=>R[i]===g).sort().slice(0,2));
const u=W.filter(i=>i.id!==q.venc&&!i.saiu).sort((i,k)=>F[k.id]-F[i.id]||i.pts-k.pts||(i.id<k.id?-1:1));W.length>2&&u[0]&&(t.vasco=[u[0].id]);
return q.j[q.venc].pts>=p.cfg.limite*.9&&(t.zumbi=[q.venc]),t}
function ap(h){for(const k of h.k||[]){const q={};Object.values((h.vt||{})[k]||{}).forEach(i=>q[i]=(q[i]||0)+1);
const g=Math.max(0,...Object.values(q)),u=Object.keys(q).filter(i=>q[i]===g).sort((i,t)=>mi(h.id+k+i)-mi(h.id+k+t));u.length&&(h.r[k]=u.slice(0,2))}
delete h.k,delete h.vt}
function md(s,p,q){const t=nu(p,q),k=[...vo,...Object.keys(s.med||{}).filter(i=>!vo.includes(i)&&!au.includes(i))].filter(i=>va(s,i)).sort((i,u)=>mi(p.id+i)-mi(p.id+u)).slice(0,3);
return au.forEach(i=>va(s,i)||delete t[i]),{r:t,d:p.dono,...k.length?{k,vt:{}}:{}}}
function c(a,e,d){const l=e.partida,o=y(l);if(a.hist=a.hist.filter(g=>g.id!==l.id),l.fim=null,!o.venc)return;l.fim=l.fimT=l.fimT||d;const s={};o.lista.filter(g=>g.rod).forEach(g=>s[g.id]=[g.batidas,g.estouros,g.esp]),a.hist.push({id:l.id,t:l.fim,v:o.venc,n:o.feitas,m:e.nome,j:s,...md(a,l,o)})}
function h(a,e,d,l){if((!e||!P(e.id))&&r("Pedido inválido"),a.ops.includes(e.id))return a;
const o=a.mesas.find(t=>t.id===e.m)||null,s=o&&o.partida,g=a.dono===d,f=!!s&&s.dono===d,O=t=>a.jog.some(i=>i.id===t),k=()=>g||r("Só quem criou o grupo pode fazer isso"),D=()=>f||r("Só quem abriu a mesa pode fazer isso");
const u=()=>((!s||s.fim)&&r("A partida já terminou"),y(s)),A=()=>{o||r("Essa mesa não existe mais"),o.dono!==d&&!g&&!f&&r("Só quem criou a mesa pode fazer isso")};
const L=t=>{const i=a.mesas.find(E=>E!==o&&(M(E)?y(E.partida).lista.some(F=>F.id===t&&F.estado!=="fora"):E.lug.includes(t)));i&&M(i)&&r(a.jog.find(E=>E.id===t).nome+" está jogando na "+i.nome),i&&(i.lug=i.lug.filter(E=>E!==t))};
const j=()=>{const t=u();return e.r!==t.rodada&&r("Essa rodada já foi fechada"),t.pend.length&&r("Falta decidir quem volta"),t};
const U=t=>{(!t.j[e.j]||t.j[e.j].estado!=="dentro")&&r("Esse jogador não está na rodada"),!f&&a.disp[d]!==e.j&&r("Cada um lança as próprias cartas")};
switch(e.o){case"jogador":{const t=w(e.nome,18);t||r("Escreva o nome"),(!P(e.j)||O(e.j))&&r("Pedido inválido"),a.jog.length>=40&&r("O grupo está cheio"),a.jog.some(E=>E.nome.toLowerCase()===t.toLowerCase())&&r("Já tem "+t+" no grupo"),e.sou&&a.disp[d]&&r("Você já está neste grupo");
const i={id:e.j,nome:t,antigas:0};B(i,e),a.jog.push(i),e.sou&&(a.disp[d]=e.j);break}
case"sou":O(e.j)||r("Jogador não encontrado"),Object.keys(a.disp).some(t=>t!==d&&a.disp[t]===e.j)&&r("Outra pessoa já usa esse jogador"),a.disp[d]=e.j;break;
case"soltar":{k();for(const t in a.disp)a.disp[t]===e.j&&t!==a.dono&&delete a.disp[t];break}
case"visual":{const t=a.jog.find(i=>i.id===e.j);(!t||!g&&a.disp[d]!==e.j)&&r("Só o próprio jogador ou o dono do grupo"),B(t,e);break}
case"renomear":{!g&&a.disp[d]!==e.j&&r("Só o próprio jogador ou o dono do grupo");const t=a.jog.find(E=>E.id===e.j),i=w(e.nome,18);(!t||!i)&&r("Escreva o nome"),a.jog.some(E=>E!==t&&E.nome.toLowerCase()===i.toLowerCase())&&r("Já tem "+i+" no grupo"),t.nome=i;break}
case"antigas":{k();const t=a.jog.find(i=>i.id===e.j);t||r("Jogador não encontrado"),t.antigas=C(e.n,0,9999,0);break}
case"ativo":{k();const t=a.jog.find(i=>i.id===e.j);t||r("Jogador não encontrado"),t.off=!e.v;break}
case"excluir":{k();const t=a.jog.find(i=>i.id===e.j);if(t||r("Jogador não encontrado"),a.mesas.some(i=>M(i)&&y(i.partida).lista.some(E=>E.id===e.j&&E.estado!=="fora"))&&r(t.nome+" está numa partida"),a.mesas.forEach(i=>i.lug=i.lug.filter(E=>E!==e.j)),t.antigas||a.hist.some(i=>e.j in i.j)||a.mesas.some(i=>i.partida&&i.partida.jog.includes(e.j))||a.disp[d]===e.j)t.off=!0;else{a.jog=a.jog.filter(i=>i!==t);for(const i in a.disp)a.disp[i]===e.j&&delete a.disp[i]}break}
case"grupo":k(),a.nome=w(e.nome,40)||a.nome;break;
case"regras":k(),a.regras=w(e.txt,3e3);break;
case"mesa":{const t=w(e.nome,24);t||r("Dê um nome para a mesa"),(!P(e.m)||o)&&r("Pedido inválido"),a.mesas.length>=12&&r("São no máximo 12 mesas"),a.mesas.some(i=>i.nome.toLowerCase()===t.toLowerCase())&&r("Já tem uma "+t),a.mesas.push({id:e.m,nome:t,dono:d,lug:[],partida:null});break}
case"nomemesa":{A();const t=w(e.nome,24);t||r("Dê um nome para a mesa"),a.mesas.some(i=>i!==o&&i.nome.toLowerCase()===t.toLowerCase())&&r("Já tem uma "+t),o.nome=t;break}
case"tirarmesa":A(),M(o)&&r("Termine ou cancele a partida antes"),a.mesas=a.mesas.filter(t=>t!==o);break;
case"sentar":{if(o||r("Essa mesa não existe mais"),M(o)&&r("A partida já começou"),O(e.j)||r("Jogador não encontrado"),a.disp[d]!==e.j&&A(),o.lug.includes(e.j))break;o.lug.length>=12&&r("A mesa está cheia"),L(e.j),o.lug.push(e.j);break}
case"levantar":o||r("Essa mesa não existe mais"),a.disp[d]!==e.j&&A(),o.lug=o.lug.filter(t=>t!==e.j);break;
case"ordem":{A(),M(o)&&r("A partida já começou");const t=[...new Set(e.lug||[])];(t.length!==o.lug.length||!t.every(i=>o.lug.includes(i)))&&r("A mesa mudou. Tente de novo."),o.lug=t;break}
case"embaralha":{const t=j();D(),(!t.j[e.j]||t.j[e.j].estado!=="dentro")&&r("Esse jogador não está na rodada"),s.ev.push({t:"e",j:e.j});break}
case"iniciar":{A(),s&&!s.fim&&r("Já tem uma partida aberta");const t=[...new Set(e.jog||[])];(!P(e.p)||a.hist.some(re=>re.id===e.p))&&r("Pedido inválido"),(t.length<2||t.length>12||!t.every(O))&&r("Escolha de 2 a 12 jogadores"),e.com&&!t.includes(e.com)&&r("Quem começa precisa estar na mesa"),t.forEach(L),s&&a.hist.filter(h=>h.id===s.id&&h.k).forEach(ap),a.cfg=V(e.cfg);
const i=e.com&&!e.roda?null:x(e.id,t),E=e.roda?i.ordem:t,F=e.com||i.ordem[0];o.lug=E,o.partida={id:e.p,dono:d,ini:l,cfg:a.cfg,jog:E,emb:E[(E.indexOf(F)-1+E.length)%E.length],sort:i&&{c:i.c,com:F,roda:!!e.roda},ev:[],lanc:{},b:null,e:null,fim:null,venc:null};break}
case"lancar":{const t=j();U(t),K(e.cartas)||r("Confira as cartas"),s.lanc[e.j]=e.cartas,s.b===e.j&&(s.b=s.e=null);break}
case"limpar":{const t=j();U(t),delete s.lanc[e.j],s.b===e.j&&(s.b=s.e=null);break}
case"bateu":{const t=j();U(t),!f&&s.b&&s.b!==e.j&&r("Outra pessoa já marcou que bateu");const i=e.e||null;i&&!(s.cfg.esp.on&&s.cfg.esp.tipos.includes(i))&&r("Essa batida não vale nesta partida"),s.b=e.j,s.e=i,delete s.lanc[e.j];break}
case"fechar":{const t=j();D(),s.b||r("Falta marcar quem bateu");const i={},E={};for(const F of t.dentro)F.id!==s.b&&(s.lanc[F.id]||r("Ainda falta gente lançar"),i[F.id]=J(s.lanc[F.id]),E[F.id]=s.lanc[F.id].filter(t=>t==="X").length,E[F.id]||delete E[F.id]);s.ev.push({t:"r",b:s.b,e:s.e,p:i,x:E}),s.lanc={},s.b=s.e=null,c(a,o,l);break}
case"volta":case"sai":{const t=u();D(),t.pend.some(i=>i.id===e.j)||r("Esse jogador não estourou"),s.ev.push({t:e.o==="volta"?"v":"s",j:e.j}),c(a,o,l);break}
case"entra":{const t=u(),i=t.j[e.j];D(),O(e.j)||r("Jogador não encontrado"),t.pend.length&&r("Falta decidir quem volta"),i&&!i.saiu&&r("Esse jogador já está na partida"),t.dentro.length>=12&&r("A mesa está cheia"),L(e.j),i||(s.jog.push(e.j),(s.tarde=s.tarde||{})[e.j]=1),o.lug.includes(e.j)||o.lug.push(e.j),s.ev.push({t:"n",j:e.j});break}
case"retira":{const t=u(),i=t.j[e.j];D(),(!i||i.estado!=="dentro")&&r("Esse jogador não está na rodada"),t.pend.length&&r("Falta decidir quem volta"),t.dentro.length<3&&r("Sobraria só uma pessoa. Encerre ou cancele a partida."),delete s.lanc[e.j],s.b===e.j&&(s.b=s.e=null),o.lug=o.lug.filter(E=>E!==e.j),s.ev.push({t:"l",j:e.j});break}
case"desfazer":{if(s||r("Nenhuma partida"),D(),y(s).feitas!==e.r&&r("Essa rodada já foi desfeita"),e.r||r("Ainda não tem rodada"),s.venc)s.venc=null;else{const t=s.ev.map(i=>i.t).lastIndexOf("r");s.ev=[...s.ev.slice(0,t),...s.ev.slice(t+1).filter(i=>i.t==="n"||i.t==="l")]}s.lanc={},s.b=s.e=null,s.fimT=null,c(a,o,l);break}
case"encerrar":{const t=u();D(),t.pend.length&&r("Falta decidir quem volta"),t.feitas||r("Jogue ao menos uma rodada");const i=Math.min(...t.dentro.map(E=>E.pts));t.dentro.some(E=>E.id===e.j&&E.pts===i)||r("Vence quem tem menos pontos"),s.venc=e.j,c(a,o,l);break}
case"voto":{const h=a.hist.find(t=>t.id===e.p),i=a.disp[d];(!h||!h.k)&&r("Essa votação já fechou"),(!i||!h.j[i])&&r("Só vota quem jogou a partida"),(!h.k.includes(e.k)||!h.j[e.j])&&r("Pedido inválido"),(h.vt[e.k]=h.vt[e.k]||{})[i]=e.j;
Object.values(a.disp).filter(t=>h.j[t]).every(t=>h.k.every(E=>(h.vt[E]||{})[t]))&&ap(h);break}
case"apurar":{const h=a.hist.find(t=>t.id===e.p);(!h||!h.k)&&r("Essa votação já fechou"),!g&&h.d!==d&&r("Só quem abriu a mesa pode fazer isso"),ap(h);break}
case"medalha":{k();const i=w(e.n,24),t=a.med=a.med||{};i||r("Dê um nome para a medalha"),(!/^[a-z][a-z0-9]{2,23}$/.test(e.k||"")||e.k in{})&&r("Pedido inválido"),!t[e.k]&&Object.keys(t).length>=40&&r("São no máximo 40 medalhas"),t[e.k]={e:w(e.e,8)||"\u{1F3C5}",n:i,f:w(e.f,24)||i,d:w(e.d,70),off:!!e.off};break}
case"genero":{const t=a.jog.find(i=>i.id===e.j);(!t||!g&&a.disp[d]!==e.j)&&r("Só o próprio jogador ou o dono do grupo"),t.g=e.g==="f"?"f":"m";break}
case"cancelar":(!s||s.fim)&&r("Nenhuma partida aberta"),!f&&!g&&r("Só quem abriu a mesa pode fazer isso"),o.partida=null;break;
case"assumir":u(),s.dono=d;break;
default:r("Pedido inválido")}return a.ops.push(e.id),a.ops.length>80&&a.ops.shift(),a}
return{novo:G,calc:y,viva:M,sortear:x,aplicar:h}})();
export{le as default};