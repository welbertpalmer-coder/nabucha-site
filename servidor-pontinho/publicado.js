const Y=["https://nabucha.com.br","https://www.nabucha.com.br","http://localhost:8098"],ne=["CREATE TABLE IF NOT EXISTS grupos (id TEXT PRIMARY KEY, chave TEXT UNIQUE, v INTEGER, dados TEXT, quando INTEGER)","CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, login TEXT UNIQUE, nome TEXT, av TEXT, c INTEGER, sal TEXT, pin TEXT, erros INTEGER, ate INTEGER, criado INTEGER)","CREATE TABLE IF NOT EXISTS sessoes (hash TEXT PRIMARY KEY, uid TEXT)","CREATE TABLE IF NOT EXISTS membros (uid TEXT, gid TEXT, PRIMARY KEY (uid, gid))","CREATE TABLE IF NOT EXISTS usos (chave TEXT, dia INTEGER, n INTEGER, PRIMARY KEY (chave, dia))"];
ne.push("CREATE TABLE IF NOT EXISTS amigos (uid TEXT, com TEXT, fora INTEGER, PRIMARY KEY (uid, com))","CREATE TABLE IF NOT EXISTS vistos (uid TEXT PRIMARY KEY, t INTEGER, e INTEGER)","CREATE TABLE IF NOT EXISTS convites (de TEXT, para TEXT, gid TEXT, m TEXT, t INTEGER, r INTEGER, PRIMARY KEY (de, para))");
ne.push("CREATE TABLE IF NOT EXISTS maos (p TEXT PRIMARY KEY, gid TEXT, v INTEGER, gv INTEGER, dados TEXT)");
const so=n=>{const u=new Uint32Array(1),l=4294967296-4294967296%n;do crypto.getRandomValues(u);while(u[0]>=l);return u[0]%n};
const Mesa=(()=>{const q=["A","2","3","4","5","6","7","8","9","10","J","Q","K"],N=["E","C","P","O"],r=o=>{const e=new Error(o);throw e.regra=!0,e},d=o=>q.indexOf(o.slice(0,-1))+1,A=o=>o.slice(-1),y=o=>o==="X"?20:d(o)===1?15:Math.min(10,d(o)),R=()=>[0,1].flatMap(()=>[...N.flatMap(o=>q.map(e=>e+o)),"X","X"]),w=(o,e)=>{for(let n=o.length-1;n>0;n--){const a=e(n+1);
[o[n],o[a]]=[o[a],o[n]]}return o},D=(o,e)=>{const n=[...o];for(const a of e){const t=n.indexOf(a);if(t<0)return null;n.splice(t,1)}return n};function V(o,e,n,y){const a=e.filter(f=>f!=="X"),t=e.length-a.length,i=o?o.n:a[0]&&A(a[0]);if(!i||a.some(f=>A(f)!==i))return null;
const s={};o&&o.c.forEach((f,l)=>s[o.i+l]=f);const c=a.filter(f=>d(f)===1).length;if(c>2)return null;for(const f of c===2?[[1,14]]:c?[[14],[1]]:[[]]){const l={...s},k=[...f];let u=!0,z=0;for(const m of a){const M=d(m)===1?k[z++]:d(m);
if(l[M]){u=!1;break}l[M]=m}if(!u)continue;let h=Object.keys(l).map(Number),p=Math.min(...h),b=Math.max(...h),v=t;for(let m=p;m<=b;m++)l[m]||(l[m]="X",v--);if(v<0||(v&&y&&p>1&&l[p]!=="X"&&(l[--p]="X",v--),v&&b<14&&l[b]!=="X"&&(l[++b]="X",v--),v&&p>1&&l[p]!=="X"&&(l[--p]="X",v--),v))continue;
const g=[];for(let m=p;m<=b;m++)g.push(l[m]);if(!(g.length<3||g.filter(m=>m!=="X").length<2||g.some((m,M)=>m==="X"&&g[M+1]==="X")))return{t:"s",n:i,i:p,c:g}}return null}function I(o,e,n){const a=e.filter(f=>f!=="X"),t=e.length-a.length,i=[...o?o.c:[],...a],s=i[0]&&d(i[0]);
if(!a.length||i.some(f=>f==="X"||d(f)!==s))return null;const c=new Set(i.map(A)).size;return(o?c!==3||t:t?!n||t!==1||c!==2:c!==3)?null:{t:"t",c:[...i,...Array(t).fill("X")]}}const S=(o,e,n)=>o.length<3?null:I(null,o,e)||V(null,o,e,n),U=(o,e,n,a)=>e.length?(o.t==="t"?I:V)(o,e,n,a):null,J=(o,e)=>o.t!=="s"||e==="X"||A(e)!==o.n?-1:o.c.findIndex((n,a)=>n==="X"&&(o.i+a===d(e)||o.i+a===14&&d(e)===1));
function B(o,e,n,a,t,i){const s=w(R(),t),c={};return n.forEach(f=>c[f]=s.splice(0,9)),{p:o,r:e,ord:[...n],vez:a,fase:"compra",monte:s,lixo:[],maos:c,jogos:[],deve:[],foto:null,nova:null,de:null,baixou:{},mex:0,log:[],t:i,fim:null}}const x=(o,e,n,a)=>{o.log.push({j:e,a:n,...a}),o.log.length>8&&o.log.shift()},F=(o,e)=>o.ord[(o.ord.indexOf(e)+1)%o.ord.length],P=(o,e)=>o.foto={m:[...o.maos[e]],g:o.jogos.map(n=>({...n,c:[...n.c]})),l:[...o.lixo],f:o.fase,n:o.nova};
function O(o,e){const n=o.foto;o.maos[e]=n.m,o.jogos=n.g,o.lixo=n.l,o.fase=n.f,o.nova=n.n,o.deve=[],o.mex=0,o.fase==="compra"?o.foto=null:P(o,e)}function K(o,e,n){if(!o.monte.length&&o.lixo.length>1){const t=o.lixo.pop();o.monte=w(o.lixo,n),o.lixo=[t],x(o,e,"mistura")}const a=o.monte.pop()||null;
a&&o.maos[e].push(a),o.nova=a,o.fase="joga",o.mex=0,o.deve=[],P(o,e),x(o,e,a?"monte":"sem")}function X(o,e,n){const a=D(o.maos[e],n);a||r("Essa carta não está na sua mão"),o.maos[e]=a,n.forEach(t=>{const i=o.deve.indexOf(t);i>=0&&o.deve.splice(i,1)}),o.mex=1}function Q(o,e,n,a){const t=Array.isArray(n.c)?n.c.slice(0,14):[],i=o.jogos.find(s=>s.k===n.k);
if(n.a==="baixar"){const s=S(t,a,n.ini);s||r("Isso não forma um jogo"),X(o,e,t),o.jogos.push({k:Math.max(0,...o.jogos.map(c=>c.k))+1,d:e,...s})}else if(n.a==="encaixar"){const s=i&&U(i,t,a,n.ini);s||r("Não encaixa nesse jogo"),X(o,e,t),Object.assign(i,s)}else if(n.a==="trocar"){const s=i?J(i,t[0]||"X"):-1;
s<0&&r("Essa carta não entra no lugar do coringa"),X(o,e,[t[0]]),i.c[s]=t[0],o.maos[e].push("X"),o.deve.push("X")}else r("Pedido inválido")}function E(o,e,n,a,t){const i={mao:!o.baixou[e],limpa:!o.jogos.some(s=>s.d===e&&s.c.includes("X")),encaixe:!t&&!!a.length&&a[a.length-1].a==="encaixar"};
o.fim={b:e,e:(n||[]).find(s=>i[s])||null},o.foto=null,x(o,e,"bateu")}function G(o,e,n,a,t,i){o.fim&&r("Essa rodada já acabou"),o.ord.includes(e)||r("Você não está nesta rodada");const s=o.vez===e,c=()=>{s||r("Ainda não é a sua vez"),o.fase!=="joga"&&r("Compre uma carta primeiro")},f=()=>{s||r("Ainda não é a sua vez"),o.fase!=="compra"&&r("Você já comprou")},l=o.lixo[o.lixo.length-1],k=()=>{l||r("O lixo está vazio"),l==="X"&&r("Coringa do lixo ninguém pega"),o.maos[e].length<2&&r("Com uma carta só, não pode pegar do lixo"),o.de===e&&r("Essa carta foi você que jogou")};
if(n.a==="auto"){const u=o.vez,g=o.aus=o.aus||{};(s||a-o.t<(g[u]?8e3:45e3))&&r("Espere mais um pouco");g[u]=1;o.foto&&O(o,u),o.fase==="compra"&&K(o,u,t);const z=o.maos[u],h=o.nova&&o.nova!=="X"?o.nova:z.filter(p=>p!=="X").sort((p,b)=>y(b)-y(p))[0]||"X";return o.mex=0,X(o,u,[h]),o.lixo.push(h),o.de=u,x(o,u,"auto",{c:h}),o.maos[u].length?C(o,a):E(o,u,i,[],h),o}if(o.aus&&delete o.aus[e],n.a==="comprar")f(),K(o,e,t);
else if(n.a==="lixo")f(),k(),P(o,e),o.lixo.pop(),o.maos[e].push(l),o.deve=[l],o.nova=l,o.fase="joga",o.mex=0,x(o,e,"lixo",{c:l});else if(n.a==="voltar")c(),o.foto||r("Nada para desfazer"),o.foto.f==="compra"&&o.log.pop(),O(o,e);else if(n.a==="baixar"||n.a==="encaixar"||n.a==="trocar")c(),Q(o,e,n,!1),o.maos[e].length||E(o,e,i,[n]);
else if(n.a==="descartar"){c(),o.deve.length&&r(o.deve.includes("X")?"Use o coringa que você pegou, ou desfaça":"Use a carta que pegou do lixo, ou desfaça");const u=o.mex;if(X(o,e,[n.c]),o.lixo.push(n.c),o.de=e,x(o,e,"jogou",{c:n.c}),!o.maos[e].length)return E(o,e,i,[],n.c),o;
u&&(o.baixou[e]=1),C(o,a)}else if(n.a==="bater"){n.fora?(s&&o.fase==="joga"&&r("Você já comprou"),k(),!s&&o.foto&&O(o,o.vez),o.lixo.pop(),o.maos[e].push(l),o.deve=[l],o.vez=e,o.fase="joga"):c();const u=Array.isArray(n.ps)?n.ps.slice(0,14):[];
u.forEach(z=>Q(o,e,z,!0)),n.d&&(o.deve.length&&r("Ainda não dá para bater"),X(o,e,[n.d]),o.lixo.push(n.d)),o.maos[e].length&&r("Ainda não dá para bater"),E(o,e,i,u,n.d)}else r("Pedido inválido");return o.t=a,o}function L(o,e,n,a){n=String(n??"").replace(/[\u0000-\u001f]/g," ").trim().slice(0,60),n||r("Escreva a mensagem");
const t=o.chat=o.chat||[],i=[...t].reverse().find(s=>s.j===e);i&&a-i.t<800&&r("Calma, uma de cada vez"),t.push({n:(t.length?t[t.length-1].n:0)+1,j:e,x:n,t:a}),t.length>40&&t.shift()}function C(o,e){o.vez=F(o,o.vez),o.fase="compra",o.deve=[],o.foto=null,o.nova=null,o.mex=0,o.t=e}function T(o,e,n){o.vez===e&&(o.foto&&O(o,e),C(o,n)),o.monte.unshift(...o.maos[e]),delete o.maos[e],o.ord=o.ord.filter(a=>a!==e),o.de===e&&(o.de=null)}function W(o,e){const n=o.vez===e;
return{p:o.p,r:o.r,ord:o.ord,vez:o.vez,fase:o.fase,monte:o.monte.length,lixo:o.lixo.slice(-1),nl:o.lixo.length,jogos:o.jogos,qt:Object.fromEntries(o.ord.map(a=>[a,o.maos[a].length])),mao:o.maos[e]||null,de:o.de,log:o.log,chat:o.chat||[],t:o.t,aus:o.aus||{},fim:o.fim,deve:n?o.deve:[],nova:n?o.nova:null,volta:n&&o.foto&&(o.mex||o.foto.f==="compra")?1:0}}return{R:q,N,X:"X",MAX:8,PARADO:45e3,num:d,nai:A,val:y,baralho:R,tirar:D,montar:S,juntar:U,lugar:J,dar:B,jogar:G,falar:L,sair:T,ver:W}})();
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
if(p==="DELETE /u")return J(),await m.DB.batch(["sessoes WHERE uid","membros WHERE uid","usuarios WHERE id","amigos WHERE uid","amigos WHERE com","vistos WHERE uid","convites WHERE de","convites WHERE para"].map(c=>v(`DELETE FROM ${c} = ?`,T.id))),{ok:!0};
if(p==="POST /g"){J(),await $(m,n,"g",15);const c=await H(n),h=X(),R="g"+(await W(h)).slice(0,15),a=Q.novo(c.nome,T.id,I);
return Q.aplicar(a,{id:"inicio",o:"jogador",j:"j"+T.id.slice(1),nome:T.nome,av:T.av,c:T.c,sou:1},T.id,I),await m.DB.batch([v("INSERT INTO grupos VALUES (?,?,1,?,?)",R,h,JSON.stringify(a),I),v("INSERT INTO membros VALUES (?,?)",T.id,R)]),{id:R,chave:h,v:1,eu:T.id,g:ae(a)}}
if(p==="GET /a"){J();const q=k=>N.searchParams.get(k),i=T.id;if(q("n"))await v("INSERT OR IGNORE INTO amigos SELECT DISTINCT a.uid, b.uid, 0 FROM membros a JOIN membros b ON b.gid = a.gid WHERE a.uid = ? AND b.uid <> a.uid",i).run();
const[,l,c,h,w]=await m.DB.batch([q("sai")?v("UPDATE vistos SET t = ? WHERE uid = ?",I-6e4,i):v("INSERT INTO vistos VALUES (?,?,?) ON CONFLICT(uid) DO UPDATE SET t = excluded.t, e = excluded.e",i,I,Math.min(2,Math.max(0,q("e")|0))+(q("oc")?10:0)),
v("SELECT u.id, u.nome, u.av, u.c, v.t, v.e FROM amigos a JOIN usuarios u ON u.id = a.com LEFT JOIN vistos v ON v.uid = u.id WHERE a.uid = ? AND a.fora = 0 LIMIT 200",i),
v("SELECT c.de, c.gid, c.m, c.t, u.nome, u.av, u.c, g.chave, json_extract(g.dados, '$.nome') AS grupo FROM convites c JOIN usuarios u ON u.id = c.de JOIN grupos g ON g.id = c.gid WHERE c.para = ? AND c.r = 0 AND c.t > ?",i,I-18e4),
v("DELETE FROM convites WHERE de = ? AND r > 0 RETURNING para, r",i),v("SELECT s.uid, s.e FROM membros a JOIN membros b ON b.gid = a.gid JOIN vistos s ON s.uid = b.uid WHERE a.uid = ? AND a.gid = ? AND s.t > ? AND s.e <> 10",i,q("g")||"",I-45e3)]);
return{amigos:l.results.map(d=>({id:d.id,nome:d.nome,av:d.av,c:d.c,on:d.t&&d.e<10&&I-d.t<6e4?d.e+1:0,ha:d.t&&d.e<10?I-d.t:null})),conv:c.results,resp:h.results,pres:w.results.map(d=>[d.uid,d.e%10])}}
if(p==="POST /a"){J();const c=await H(n),i=T.id,d=String(c.x||"");
if(c.o==="chamar"){const g=String(c.g||"");if(!await v("SELECT 1 AS s FROM membros WHERE uid = ? AND gid = ?",i,g).first())throw new b(403,"Entre no grupo para jogar");
if(!await v("SELECT 1 AS s FROM amigos WHERE uid = ? AND com = ?",i,d).first())throw new b(404,"Essa pessoa não está nos seus amigos");
const e=await v("SELECT t FROM convites WHERE de = ? AND para = ? AND r = 0",i,d).first();if(e&&I-e.t<2e4)throw new b(429,"Você acabou de chamar. Espere um pouco.");
if(!await v("SELECT 1 AS s FROM amigos WHERE uid = ? AND com = ? AND fora = 1",d,i).first())await v("INSERT OR REPLACE INTO convites VALUES (?,?,?,?,?,0)",i,d,g,String(c.m||"").slice(0,24),I).run();return{ok:!0}}
if(c.o==="resposta")return await v("UPDATE convites SET r = ? WHERE de = ? AND para = ?",c.sim?1:2,d,i).run(),{ok:!0};
if(c.o==="tirar")return await m.DB.batch([v("UPDATE amigos SET fora = ? WHERE uid = ? AND com = ?",c.volta?0:1,i,d),v("DELETE FROM convites WHERE de = ? AND para = ?",d,i)]),{ok:!0};
throw new b(400,"Formato inválido")}
const z=n.headers.get("X-Chave")||"",K=n.headers.get("X-Grupo")||"",x=()=>{throw new b(404,"Grupo não encontrado")};let w=null,P=!1;
T&&K&&(w=await v("SELECT g.id, g.chave, g.v FROM grupos g JOIN membros m ON m.gid = g.id WHERE g.id = ? AND m.uid = ?",K,T.id).first(),P=!!w);
!w&&/^[\w-]{22}$/.test(z)&&(w=await v("SELECT id, chave, v FROM grupos WHERE chave = ?",z).first(),w&&T&&(P=!!await v("SELECT 1 AS s FROM membros WHERE uid = ? AND gid = ?",T.id,w.id).first()));
w||x();const C=async()=>await v("SELECT v, dados FROM grupos WHERE id = ?",w.id).first()||x(),G=(c,h)=>({id:w.id,chave:w.chave,v:h,eu:P?T.id:"",g:ae(c)});
if(p==="POST /g/entrar"){J(),await v("INSERT OR IGNORE INTO membros VALUES (?,?)",T.id,w.id).run(),P=!0;const c=await C();return G(JSON.parse(c.dados),c.v)}
if(p==="GET /g"){if(w.v===Number(N.searchParams.get("v")))return{v:w.v};const c=await C();return G(JSON.parse(c.dados),c.v)}
if(J(),!P)throw new b(403,"Entre no grupo para jogar");
const V=async(c,h)=>{for(let R=0;R<12;R++){const a=await C();let e=JSON.parse(a.dados);const d=[];
for(const s of c){const g=JSON.stringify(e);try{Q.aplicar(e,s,h||T.id,I)}catch(f){e=JSON.parse(g),f.regra||console.error(f),d.push({id:s&&s.id,erro:f.regra?f.message:"Pedido inválido"})}}
const l=JSON.stringify(e);if(l===a.dados)return{...G(e,a.v),recusas:d};if(l.length>9e5)throw new b(413,"O histórico do grupo encheu");
if((await v("UPDATE grupos SET dados = ?, v = v + 1, quando = ? WHERE id = ? AND v = ?",l,I,w.id,a.v).run()).meta.changes)return{...G(e,a.v+1),recusas:d}}
throw new b(503,"Muita gente ao mesmo tempo. Tentando de novo.")};
const MO=async(u,o,z1)=>{for(let i=0;i<10;i++){const L=await v("SELECT v, gv, dados FROM maos WHERE p = ? AND gid = ?",u,w.id).first();if(!o&&L&&L.v===z1&&L.gv===w.v)return{v:z1};
const r1=await C(),D=JSON.parse(r1.dados),A=D.mesas.find(t=>t.partida&&t.partida.id===u),E=A&&A.partida,j=D.disp[T.id];w.v=r1.v;if(!E||!E.on)throw new b(404,"Essa partida não existe mais");
let F=L&&JSON.parse(L.dados);const c=Q.calc(E),k=L&&L.dados,fa=o&&o.a==="falar";if(fa&&!j)throw new b(403,"Entre no grupo para jogar");
if(E.fim)return await v("DELETE FROM maos WHERE p = ?",u).run(),{v:0,h:null,fim:1};if(c.pend.length&&!(fa&&F)){if(o)throw new b(400,"Essa rodada já acabou");return{v:L?L.v:0,h:F?Mesa.ver(F,j):null}}
const O=c.dentro.map(t=>t.id),U=(t,q)=>({id:"on"+t+u.slice(0,12)+c.rodada,m:A.id,r:c.rodada,o:t,...q});
if(!c.pend.length&&F&&F.r===c.rodada&&F.fim){await V([U("bateu",{j:F.fim.b,e:F.fim.e}),...c.dentro.filter(t=>t.id!==F.fim.b).map((t,q)=>({...U("lancar",{j:t.id,cartas:F.maos[t.id]||[]}),id:"on"+q+"l"+u.slice(0,12)+c.rodada})),U("fechar")],E.dono);if(o&&!fa)throw new b(400,"Essa rodada já acabou");continue}
if(!c.pend.length){if(!F||F.r!==c.rodada){if(o&&!fa&&F)throw new b(400,"Essa rodada já acabou");const t=F&&F.chat;F=Mesa.dar(u,c.rodada,O,c.comeca,so,I);if(t)F.chat=t}else F.ord.filter(t=>!O.includes(t)).forEach(t=>Mesa.sair(F,t,I))}
if(o)try{fa?Mesa.falar(F,j,o.x,I):Mesa.jogar(F,j,o,I,so,E.cfg.esp.on?E.cfg.esp.tipos:[])}catch(t){throw t.regra||console.error(t),new b(400,t.regra?t.message:"Pedido inválido")}
const s=JSON.stringify(F),d=s===k?L.v:L?L.v+1:1,f=L?await v("UPDATE maos SET v = ?, gv = ?, dados = ? WHERE p = ? AND v = ?",d,w.v,s,u,L.v).run():await v("INSERT INTO maos VALUES (?,?,1,?,?) ON CONFLICT(p) DO NOTHING",u,w.id,w.v,s).run();
if(!f.meta.changes)continue;const y1=Mesa.ver(F,j);if(F.fim)return await MO(u,null,-1),{v:d,h:y1,acabou:1};return{v:d,h:y1}}
throw new b(503,"Muita gente ao mesmo tempo. Tentando de novo.")};
if(p==="GET /j")return MO(String(N.searchParams.get("p")||""),null,Number(N.searchParams.get("v")));
if(p==="POST /j"){const c=await H(n);return MO(String(c.p||""),c.o||{},-1)}
if(p==="POST /g/op"){const c=(await H(n)).ops;if(!Array.isArray(c)||!c.length||c.length>40)throw new b(400,"Formato inválido");return V(c)}
const y=JSON.parse((await C()).dados),M=()=>{if(y.dono!==T.id)throw new b(403,"Só quem criou o grupo pode fazer isso")},B=async()=>{w.chave=X(),await v("UPDATE grupos SET chave = ?, v = v + 1 WHERE id = ?",w.chave,w.id).run()};
if(p==="POST /g/link"){M(),await B();const c=await C();return G(JSON.parse(c.dados),c.v)}
if(p==="POST /g/tirar"){M();const c=await H(n),h=Object.keys(y.disp).find(R=>y.disp[R]===c.j);if(!h||h===T.id)throw new b(400,"Jogador sem usuário");
return await v("DELETE FROM membros WHERE uid = ? AND gid = ?",h,w.id).run(),await B(),V([{id:(await W(X())).slice(0,12),o:"soltar",j:c.j}])}
if(p==="DELETE /g")return M(),await m.DB.batch([v("DELETE FROM grupos WHERE id = ?",w.id),v("DELETE FROM membros WHERE gid = ?",w.id),v("DELETE FROM maos WHERE gid = ?",w.id)]),{ok:!0};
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
const vz=x=>{x.on&&!M(x)&&!x.lug.length&&(a.mesas=a.mesas.filter(y=>y!==x))},L=t=>{const i=a.mesas.find(E=>E!==o&&(M(E)?y(E.partida).lista.some(F=>F.id===t&&F.estado!=="fora"):E.lug.includes(t)));i&&M(i)&&l-(i.t||i.partida.ini)>(i.partida.on?72e5:216e5)&&(i.partida=null),i&&M(i)&&r(a.jog.find(E=>E.id===t).nome+" está jogando na "+i.nome),i&&(i.lug=i.lug.filter(E=>E!==t),vz(i))};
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
case"mesa":{const t=w(e.nome,24);t||r("Dê um nome para a mesa"),(!P(e.m)||o)&&r("Pedido inválido"),a.mesas=a.mesas.filter(x=>!x.on||M(x)||l-(x.t||0)<216e5),a.mesas.length>=12&&r("São no máximo 12 mesas"),a.mesas.some(i=>i.nome.toLowerCase()===t.toLowerCase())&&r("Já tem uma "+t),a.mesas.push({id:e.m,nome:t,dono:d,lug:[],partida:null,t:l,...e.on&&{on:1}});break}
case"nomemesa":{A();const t=w(e.nome,24);t||r("Dê um nome para a mesa"),a.mesas.some(i=>i!==o&&i.nome.toLowerCase()===t.toLowerCase())&&r("Já tem uma "+t),o.nome=t;break}
case"tirarmesa":A(),M(o)&&r("Termine ou cancele a partida antes"),a.mesas=a.mesas.filter(t=>t!==o);break;
case"sentar":{if(o||r("Essa mesa não existe mais"),M(o)&&r("A partida já começou"),O(e.j)||r("Jogador não encontrado"),a.disp[d]!==e.j&&A(),o.lug.includes(e.j))break;o.lug.length>=12&&r("A mesa está cheia"),L(e.j),o.lug.push(e.j);break}
case"levantar":o||r("Essa mesa não existe mais"),a.disp[d]!==e.j&&A(),o.lug=o.lug.filter(t=>t!==e.j),vz(o);break;
case"ordem":{A(),M(o)&&r("A partida já começou");const t=[...new Set(e.lug||[])];(t.length!==o.lug.length||!t.every(i=>o.lug.includes(i)))&&r("A mesa mudou. Tente de novo."),o.lug=t;break}
case"embaralha":{const t=j();D(),(!t.j[e.j]||t.j[e.j].estado!=="dentro")&&r("Esse jogador não está na rodada"),s.ev.push({t:"e",j:e.j});break}
case"iniciar":{o&&o.on&&o.lug.includes(a.disp[d])||A(),s&&!s.fim&&r("Já tem uma partida aberta");const t=[...new Set(e.jog||[])];(!P(e.p)||a.hist.some(re=>re.id===e.p))&&r("Pedido inválido"),(t.length<2||t.length>12||!t.every(O))&&r("Escolha de 2 a 12 jogadores"),e.com&&!t.includes(e.com)&&r("Quem começa precisa estar na mesa"),e.on&&t.length>8&&r("Online cabem até 8 na mesa"),t.forEach(L),s&&a.hist.filter(h=>h.id===s.id&&h.k).forEach(ap),a.cfg=V(e.cfg);
const i=e.com&&!e.roda?null:x(e.id,t),E=e.roda?i.ordem:t,F=e.com||i.ordem[0];o.lug=E,o.partida={id:e.p,dono:d,ini:l,cfg:a.cfg,jog:E,emb:E[(E.indexOf(F)-1+E.length)%E.length],sort:i&&{c:i.c,com:F,roda:!!e.roda},ev:[],lanc:{},b:null,e:null,fim:null,venc:null,...e.on?{on:1}:{}},e.on&&(o.on=1);break}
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
case"modomesa":A(),M(o)&&r("A partida já começou"),o.on=e.on?1:0,o.on&&(o.lug=o.lug.filter(t=>t===a.disp[d]));break;case"largar":{const t=u(),i=a.disp[d],x=t.j[i];(!x||x.estado!=="dentro")&&r("Você não está nesta partida"),t.pend.length&&r("Falta decidir quem volta"),delete s.lanc[i],s.b===i&&(s.b=s.e=null),o.lug=o.lug.filter(y=>y!==i);const q=t.dentro.filter(y=>y.id!==i);q.length>1?s.ev.push({t:"l",j:i}):t.feitas?(s.venc=q[0].id,c(a,o,l)):o.partida=null,f&&(s.dono=Object.keys(a.disp).find(z=>q.some(y=>y.id===a.disp[z]))||d);break}case"cancelar":(!s||s.fim)&&r("Nenhuma partida aberta"),!f&&!g&&r("Só quem abriu a mesa pode fazer isso"),o.partida=null;break;
case"assumir":u(),s.dono=d;break;
default:r("Pedido inválido")}return o&&(o.t=l),a.ops.push(e.id),a.ops.length>80&&a.ops.shift(),a}
return{novo:G,calc:y,viva:M,sortear:x,aplicar:h}})();
export{le as default};