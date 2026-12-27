// Pontinho — servidor do placar (Cloudflare Worker + banco D1, binding DB)
// NÃO edite worker.js: mude base.js ou pontinho/motor.js e rode `node servidor-pontinho/montar.mjs`.
const ORIGENS = ['https://nabucha.com.br', 'https://www.nabucha.com.br', 'http://localhost:8098'], MAX_DOC = 900000;
const TABELAS = [
  `CREATE TABLE IF NOT EXISTS grupos (id TEXT PRIMARY KEY, chave TEXT UNIQUE, v INTEGER, dados TEXT, quando INTEGER)`,
  `CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, login TEXT UNIQUE, nome TEXT, av TEXT, c INTEGER, sal TEXT, pin TEXT, erros INTEGER, ate INTEGER, criado INTEGER)`,
  `CREATE TABLE IF NOT EXISTS sessoes (hash TEXT PRIMARY KEY, uid TEXT)`,
  `CREATE TABLE IF NOT EXISTS membros (uid TEXT, gid TEXT, PRIMARY KEY (uid, gid))`,
  `CREATE TABLE IF NOT EXISTS usos (chave TEXT, dia INTEGER, n INTEGER, PRIMARY KEY (chave, dia))`,
  `CREATE TABLE IF NOT EXISTS maos (p TEXT PRIMARY KEY, gid TEXT, v INTEGER, gv INTEGER, dados TEXT)`,
  `CREATE TABLE IF NOT EXISTS amigos (uid TEXT, com TEXT, fora INTEGER, PRIMARY KEY (uid, com))`,
  `CREATE TABLE IF NOT EXISTS vistos (uid TEXT PRIMARY KEY, t INTEGER, e INTEGER)`,
  `CREATE TABLE IF NOT EXISTS convites (de TEXT, para TEXT, gid TEXT, m TEXT, t INTEGER, r INTEGER, PRIMARY KEY (de, para))`
];
let pronto = false;
async function preparar(env) { if (!pronto) { await env.DB.batch(TABELAS.map(t => env.DB.prepare(t))); pronto = true; } }
const cors = o => ({ 'Access-Control-Allow-Origin': ORIGENS.includes(o) ? o : ORIGENS[0], 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'content-type,authorization,x-chave,x-grupo', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });
const json = (d, s, o) => new Response(JSON.stringify(d), { status: s || 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors(o) } });
class Erro extends Error { constructor(s, m) { super(m); this.s = s; } }
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
const novaChave = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
async function corpo(req) { const t = await req.text(); if (t.length > 60000) throw new Erro(413, 'Grande demais'); try { return JSON.parse(t) || {}; } catch (e) { throw new Erro(400, 'Formato inválido'); } }
const publico = S => { const { ops, ...r } = S; return r; };

const login = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
async function cifrar(pin, sal) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']); return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 20000 }, k, 256)))); }
const pinOk = p => { if (!/^\d{4,8}$/.test(p || '')) throw new Erro(400, 'O PIN precisa ter de 4 a 8 números'); return p; };
const verU = u => ({ id: u.id, nome: u.nome, av: u.av, c: u.c });
async function limite(env, req, tipo, max) { const dia = Math.floor(Date.now() / 864e5), k = tipo + await sha('ip:' + (req.headers.get('CF-Connecting-IP') || '')); const q = await env.DB.prepare(`INSERT INTO usos VALUES (?,?,1) ON CONFLICT(chave,dia) DO UPDATE SET n = n + 1 RETURNING n`).bind(k, dia).first(); if (q.n === 1) await env.DB.prepare(`DELETE FROM usos WHERE dia < ?`).bind(dia).run(); if (q.n > max) throw new Erro(429, 'Muitas tentativas hoje. Tente amanhã.'); }

async function rotas(req, env, u) {
  const rota = req.method + ' ' + u.pathname, t = Date.now(), db = (q, ...a) => env.DB.prepare(q).bind(...a);
  if (rota === 'GET /') return { ok: true, servico: 'nabucha-pontinho' };
  if (!ORIGENS.includes(req.headers.get('Origin') || '')) throw new Erro(403, 'Origem não autorizada');
  const m = /^Bearer ([0-9a-f]{32})$/.exec(req.headers.get('Authorization') || ''); if (!m) throw new Erro(401, 'Celular não identificado');
  await preparar(env);
  // o segredo do celular nunca é guardado nem mostrado aos outros; só o resumo dele
  const h = await sha('pt:' + m[1]), eu = await db(`SELECT u.* FROM sessoes s JOIN usuarios u ON u.id = s.uid WHERE s.hash = ?`, h).first();
  const logado = () => { if (!eu) throw new Erro(401, 'Entre com seu usuário'); return eu; };
  if (rota === 'POST /u') {
    const b = await corpo(req), nome = String(b.nome || '').replace(/\s+/g, ' ').trim().slice(0, 18), l = login(nome); if (l.length < 2) throw new Erro(400, 'Escreva um apelido'); pinOk(b.pin); await limite(env, req, 'u', 30);
    const id = 'u' + (await sha(novaChave())).slice(0, 15), sal = novaChave(), av = /^[a-z]{2,10}$/.test(b.av || '') ? b.av : 'rei', c = Math.min(7, Math.max(0, b.c | 0));
    const r = await db(`INSERT INTO usuarios VALUES (?,?,?,?,?,?,?,0,0,?) ON CONFLICT(login) DO NOTHING`, id, l, nome, av, c, sal, await cifrar(b.pin, sal), t).run(); if (!r.meta.changes) throw new Erro(409, 'Esse apelido já tem dono. Tente outro.');
    await db(`INSERT OR REPLACE INTO sessoes VALUES (?,?)`, h, id).run(); return { u: { id, nome, av, c }, grupos: [] };
  }
  if (rota === 'POST /u/entrar') {
    const b = await corpo(req); await limite(env, req, 'e', 80); const x = await db(`SELECT * FROM usuarios WHERE login = ?`, login(b.nome)).first(); if (!x) throw new Erro(403, 'Apelido ou PIN errado');
    if (x.ate > t) throw new Erro(423, 'Muitas tentativas erradas. Espere ' + Math.ceil((x.ate - t) / 6e4) + ' min.');
    if (await cifrar(String(b.pin || '').slice(0, 8), x.sal) !== x.pin) { const n = x.erros + 1; await db(`UPDATE usuarios SET erros = erros + 1, ate = ? WHERE id = ?`, n >= 5 ? t + Math.min(1440, 15 * 2 ** (n - 5)) * 6e4 : 0, x.id).run(); throw new Erro(403, 'Apelido ou PIN errado'); }
    await env.DB.batch([db(`UPDATE usuarios SET erros = 0, ate = 0 WHERE id = ?`, x.id), db(`INSERT OR REPLACE INTO sessoes VALUES (?,?)`, h, x.id)]); return { u: verU(x), grupos: await meus(env, x.id) };
  }
  if (rota === 'GET /u') return { u: verU(logado()), grupos: await meus(env, eu.id) };
  if (rota === 'POST /u/sair') { await db(`DELETE FROM sessoes WHERE hash = ?`, h).run(); return { ok: true }; }
  if (rota === 'POST /u/perfil') {
    logado(); const b = await corpo(req), av = /^[a-z]{2,10}$/.test(b.av || '') ? b.av : eu.av, c = Math.min(7, Math.max(0, b.c | 0)); await db(`UPDATE usuarios SET av = ?, c = ? WHERE id = ?`, av, c, eu.id).run();
    if (b.pin) { const sal = novaChave(); await env.DB.batch([db(`UPDATE usuarios SET sal = ?, pin = ?, erros = 0, ate = 0 WHERE id = ?`, sal, await cifrar(pinOk(b.pin), sal), eu.id), db(`DELETE FROM sessoes WHERE uid = ? AND hash <> ?`, eu.id, h)]); }
    return { u: { id: eu.id, nome: eu.nome, av, c } };
  }
  if (rota === 'DELETE /u') { logado(); await env.DB.batch(['sessoes WHERE uid', 'membros WHERE uid', 'usuarios WHERE id', 'amigos WHERE uid', 'amigos WHERE com', 'vistos WHERE uid', 'convites WHERE de', 'convites WHERE para'].map(x => db(`DELETE FROM ${x} = ?`, eu.id))); return { ok: true }; }
  if (rota === 'POST /g') {
    logado(); await limite(env, req, 'g', 15); const b = await corpo(req), chave = novaChave(), id = 'g' + (await sha(chave)).slice(0, 15), S = Motor.novo(b.nome, eu.id, t);
    Motor.aplicar(S, { id: 'inicio', o: 'jogador', j: 'j' + eu.id.slice(1), nome: eu.nome, av: eu.av, c: eu.c, sou: 1 }, eu.id, t);
    await env.DB.batch([db(`INSERT INTO grupos VALUES (?,?,1,?,?)`, id, chave, JSON.stringify(S), t), db(`INSERT INTO membros VALUES (?,?)`, eu.id, id)]); return { id, chave, v: 1, eu: eu.id, g: publico(S) };
  }
  // amigos: quem já dividiu um grupo com a pessoa. e: 0 no app, 1 na mesa, 2 jogando, +10 para quem prefere aparecer offline; some da lista de online depois de 1 minuto sem sinal
  if (rota === 'GET /a') {
    logado(); const q = k => u.searchParams.get(k), I = eu.id;
    if (q('n')) await db(`INSERT OR IGNORE INTO amigos SELECT DISTINCT a.uid, b.uid, 0 FROM membros a JOIN membros b ON b.gid = a.gid WHERE a.uid = ? AND b.uid <> a.uid`, I).run();
    const [, L, C, R, P] = await env.DB.batch([q('sai') ? db(`UPDATE vistos SET t = ? WHERE uid = ?`, t - 60000, I) : db(`INSERT INTO vistos VALUES (?,?,?) ON CONFLICT(uid) DO UPDATE SET t = excluded.t, e = excluded.e`, I, t, Math.min(2, Math.max(0, q('e') | 0)) + (q('oc') ? 10 : 0)),
      db(`SELECT u.id, u.nome, u.av, u.c, v.t, v.e FROM amigos a JOIN usuarios u ON u.id = a.com LEFT JOIN vistos v ON v.uid = u.id WHERE a.uid = ? AND a.fora = 0 LIMIT 200`, I),
      db(`SELECT c.de, c.gid, c.m, c.t, u.nome, u.av, u.c, g.chave, json_extract(g.dados, '$.nome') AS grupo FROM convites c JOIN usuarios u ON u.id = c.de JOIN grupos g ON g.id = c.gid WHERE c.para = ? AND c.r = 0 AND c.t > ?`, I, t - 180000),
      db(`DELETE FROM convites WHERE de = ? AND r > 0 RETURNING para, r`, I),
      // quem está na mesa ou no app agora, só para quem é do mesmo grupo
      db(`SELECT s.uid, s.e FROM membros a JOIN membros b ON b.gid = a.gid JOIN vistos s ON s.uid = b.uid WHERE a.uid = ? AND a.gid = ? AND s.t > ? AND s.e <> 10`, I, q('g') || '', t - 45000)]);
    return { amigos: L.results.map(x => ({ id: x.id, nome: x.nome, av: x.av, c: x.c, on: x.t && x.e < 10 && t - x.t < 60000 ? x.e + 1 : 0, ha: x.t && x.e < 10 ? t - x.t : null })), conv: C.results, resp: R.results, pres: P.results.map(x => [x.uid, x.e % 10]) };
  }
  if (rota === 'POST /a') {
    logado(); const b = await corpo(req), I = eu.id, x = String(b.x || '');
    if (b.o === 'chamar') {
      const g = String(b.g || ''); if (!await db(`SELECT 1 AS s FROM membros WHERE uid = ? AND gid = ?`, I, g).first()) throw new Erro(403, 'Entre no grupo para jogar'); if (!await db(`SELECT 1 AS s FROM amigos WHERE uid = ? AND com = ?`, I, x).first()) throw new Erro(404, 'Essa pessoa não está nos seus amigos');
      const v = await db(`SELECT t FROM convites WHERE de = ? AND para = ? AND r = 0`, I, x).first(); if (v && t - v.t < 20000) throw new Erro(429, 'Você acabou de chamar. Espere um pouco.');
      if (!await db(`SELECT 1 AS s FROM amigos WHERE uid = ? AND com = ? AND fora = 1`, x, I).first()) await db(`INSERT OR REPLACE INTO convites VALUES (?,?,?,?,?,0)`, I, x, g, String(b.m || '').slice(0, 24), t).run(); return { ok: true };
    }
    if (b.o === 'resposta') { await db(`UPDATE convites SET r = ? WHERE de = ? AND para = ?`, b.sim ? 1 : 2, x, I).run(); return { ok: true }; }
    if (b.o === 'tirar') { await env.DB.batch([db(`UPDATE amigos SET fora = ? WHERE uid = ? AND com = ?`, b.volta ? 0 : 1, I, x), db(`DELETE FROM convites WHERE de = ? AND para = ?`, x, I)]); return { ok: true }; }
    throw new Erro(400, 'Formato inválido');
  }
  // quem tem o link assiste; quem tem usuário e entrou no grupo joga
  const ch = req.headers.get('X-Chave') || '', gid = req.headers.get('X-Grupo') || '', nao = () => { throw new Erro(404, 'Grupo não encontrado'); };
  let g = null, membro = false;
  if (eu && gid) { g = await db(`SELECT g.id, g.chave, g.v FROM grupos g JOIN membros m ON m.gid = g.id WHERE g.id = ? AND m.uid = ?`, gid, eu.id).first(); membro = !!g; }
  if (!g && /^[\w-]{22}$/.test(ch)) { g = await db(`SELECT id, chave, v FROM grupos WHERE chave = ?`, ch).first(); if (g && eu) membro = !!await db(`SELECT 1 AS s FROM membros WHERE uid = ? AND gid = ?`, eu.id, g.id).first(); }
  if (!g) nao();
  const ler = async () => await db(`SELECT v, dados FROM grupos WHERE id = ?`, g.id).first() || nao(), resp = (S, v) => ({ id: g.id, chave: g.chave, v, eu: membro ? eu.id : '', g: publico(S) });
  if (rota === 'POST /g/entrar') { logado(); await db(`INSERT OR IGNORE INTO membros VALUES (?,?)`, eu.id, g.id).run(); membro = true; const d = await ler(); return resp(JSON.parse(d.dados), d.v); }
  if (rota === 'GET /g') { if (g.v === Number(u.searchParams.get('v'))) return { v: g.v }; const d = await ler(); return resp(JSON.parse(d.dados), d.v); }
  logado(); if (!membro) throw new Erro(403, 'Entre no grupo para jogar');
  // dois celulares ao mesmo tempo: quem chegar depois relê e tenta de novo, ninguém apaga o do outro
  const mudar = async (ops, uid) => {
    for (let i = 0; i < 12; i++) {
      const r = await ler(); let S = JSON.parse(r.dados); const recusas = [];
      for (const op of ops) { const antes = JSON.stringify(S); try { Motor.aplicar(S, op, uid || eu.id, t); } catch (e) { S = JSON.parse(antes); if (!e.regra) console.error(e); recusas.push({ id: op && op.id, erro: e.regra ? e.message : 'Pedido inválido' }); } }
      const novo = JSON.stringify(S); if (novo === r.dados) return { ...resp(S, r.v), recusas };
      if (novo.length > MAX_DOC) throw new Erro(413, 'O histórico do grupo encheu');
      const w = await db(`UPDATE grupos SET dados = ?, v = v + 1, quando = ? WHERE id = ? AND v = ?`, novo, t, g.id, r.v).run();
      if (w.meta.changes) return { ...resp(S, r.v + 1), recusas };
    }
    throw new Erro(503, 'Muita gente ao mesmo tempo. Tentando de novo.');
  };
  // jogo online: as cartas ficam numa tabela à parte e cada um recebe só a própria mão
  const mesaOnline = async (p, o, v) => {
    for (let i = 0; i < 10; i++) {
      const L = await db(`SELECT v, gv, dados FROM maos WHERE p = ? AND gid = ?`, p, g.id).first(); if (!o && L && L.v === v && L.gv === g.v) return { v };
      const r = await ler(), S = JSON.parse(r.dados), M = S.mesas.find(x => x.partida && x.partida.id === p), P = M && M.partida, j = S.disp[eu.id]; g.v = r.v;
      if (!P || !P.on) throw new Erro(404, 'Essa partida não existe mais'); let H = L && JSON.parse(L.dados); const c = Motor.calc(P), antes = L && L.dados;
      const fala = o && o.a === 'falar'; if (fala && !j) throw new Erro(403, 'Entre no grupo para jogar');
      if (P.fim) { await db(`DELETE FROM maos WHERE p = ?`, p).run(); return { v: 0, h: null, fim: 1 }; }
      if (c.pend.length && !(fala && H)) { if (o) throw new Erro(400, 'Essa rodada já acabou'); return { v: L ? L.v : 0, h: H ? Mesa.ver(H, j) : null }; }
      const ids = c.dentro.map(x => x.id), op = (n, x) => ({ id: 'on' + n + p.slice(0, 12) + c.rodada, m: M.id, r: c.rodada, o: n, ...x });
      // alguém bateu: os pontos entram no placar como se tivessem sido lançados na mão
      if (!c.pend.length && H && H.r === c.rodada && H.fim) { const e = c.dentro.filter(x => x.id !== H.fim.b); await mudar([op('bateu', { j: H.fim.b, e: H.fim.e }), ...e.map((x, k) => ({ ...op('lancar', { j: x.id, cartas: H.maos[x.id] || [] }), id: 'on' + k + 'l' + p.slice(0, 12) + c.rodada })), op('fechar')], P.dono); if (o && !fala) throw new Erro(400, 'Essa rodada já acabou'); continue; }
      if (c.pend.length) ; else if (!H || H.r !== c.rodada) { if (o && !fala && H) throw new Erro(400, 'Essa rodada já acabou'); const chat = H && H.chat; H = Mesa.dar(p, c.rodada, ids, c.comeca, sorte, t); if (chat) H.chat = chat; } else H.ord.filter(x => !ids.includes(x)).forEach(x => Mesa.sair(H, x, t));
      if (H && !c.pend.length && !H.mc && !H.jogos.length && !H.deve.length && Motor.maoCheia(P)) H.mc = 1;
      if (o) { try { if (fala) Mesa.falar(H, j, o.x, t); else Mesa.jogar(H, j, o, t, sorte, P.cfg.esp.on ? P.cfg.esp.tipos : []); } catch (e) { if (!e.regra) console.error(e); throw new Erro(400, e.regra ? e.message : 'Pedido inválido'); } }
      const novo = JSON.stringify(H), n = L ? L.v + 1 : 1, w = L ? await db(`UPDATE maos SET v = ?, gv = ?, dados = ? WHERE p = ? AND v = ?`, novo === antes ? L.v : n, g.v, novo, p, L.v).run() : await db(`INSERT INTO maos VALUES (?,?,1,?,?) ON CONFLICT(p) DO NOTHING`, p, g.id, g.v, novo).run();
      if (!w.meta.changes) continue; if (H.fim) { o = null; v = -1; const h = Mesa.ver(H, j); await mesaOnline(p, null, -1); return { v: n, h, acabou: 1 }; }
      return { v: novo === antes ? L.v : n, h: Mesa.ver(H, j) };
    }
    throw new Erro(503, 'Muita gente ao mesmo tempo. Tentando de novo.');
  };
  if (rota === 'POST /g/op') { const ops = (await corpo(req)).ops; if (!Array.isArray(ops) || !ops.length || ops.length > 40) throw new Erro(400, 'Formato inválido'); return mudar(ops); }
  if (rota === 'GET /j') return mesaOnline(String(u.searchParams.get('p') || ''), null, Number(u.searchParams.get('v')));
  if (rota === 'POST /j') { const b = await corpo(req); return mesaOnline(String(b.p || ''), b.o || {}, -1); }
  const S = JSON.parse((await ler()).dados), dono = () => { if (S.dono !== eu.id) throw new Erro(403, 'Só quem criou o grupo pode fazer isso'); };
  const girar = async () => { g.chave = novaChave(); await db(`UPDATE grupos SET chave = ?, v = v + 1 WHERE id = ?`, g.chave, g.id).run(); };
  if (rota === 'POST /g/link') { dono(); await girar(); const d = await ler(); return resp(JSON.parse(d.dados), d.v); }
  // tirar o acesso também troca o link, senão a pessoa entraria de novo pelo antigo
  if (rota === 'POST /g/tirar') { dono(); const b = await corpo(req), alvo = Object.keys(S.disp).find(k => S.disp[k] === b.j); if (!alvo || alvo === eu.id) throw new Erro(400, 'Jogador sem usuário'); await db(`DELETE FROM membros WHERE uid = ? AND gid = ?`, alvo, g.id).run(); await girar(); return mudar([{ id: (await sha(novaChave())).slice(0, 12), o: 'soltar', j: b.j }]); }
  if (rota === 'DELETE /g') { dono(); await env.DB.batch([db(`DELETE FROM grupos WHERE id = ?`, g.id), db(`DELETE FROM membros WHERE gid = ?`, g.id), db(`DELETE FROM maos WHERE gid = ?`, g.id)]); return { ok: true }; }
  throw new Erro(404, 'Não encontrado');
}
// embaralho sem viés, com o sorteio seguro do servidor
const sorte = n => { const b = new Uint32Array(1), l = 4294967296 - 4294967296 % n; do crypto.getRandomValues(b); while (b[0] >= l); return b[0] % n; };
async function meus(env, uid) { return (await env.DB.prepare(`SELECT g.id, g.chave, json_extract(g.dados, '$.nome') AS nome FROM membros m JOIN grupos g ON g.id = m.gid WHERE m.uid = ? ORDER BY g.quando DESC LIMIT 30`).bind(uid).all()).results; }
export default { async fetch(req, env) {
  const o = req.headers.get('Origin') || ''; if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
  try { return json(await rotas(req, env, new URL(req.url)), 200, o); } catch (e) { if (!(e instanceof Erro)) console.error(e); return json({ erro: e instanceof Erro ? e.message : 'Algo deu errado. Tente de novo.' }, e.s || 500, o); }
} };

// Regras do Pontinho. O mesmo arquivo roda no celular e no servidor (ver servidor-pontinho/montar.mjs).
const Motor = (() => {
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], NAIPES = ['E', 'C', 'P', 'O'], CORINGA = 'X', MAX_CORINGA = 4;
  const ESPECIAIS = { mao: 'De mão', limpa: 'Sem coringa', encaixe: 'Última carta encaixada' };
  const CFG = { limite: 100, voltas: 0, esp: { on: false, tipos: ['mao'], bonus: 'dobra', valor: 10 } }; // chegou no limite, sai. voltas: 0 = não volta, -1 = volta sempre
  const erro = m => { const e = new Error(m); e.regra = true; throw e; };
  const rank = c => c === CORINGA ? CORINGA : c.slice(0, -1);
  const valor = c => { const r = rank(c); return r === CORINGA ? 20 : r === 'A' ? 15 : 'JQK'.includes(r) ? 10 : Number(r); };
  const soma = cs => cs.reduce((t, c) => t + valor(c), 0);
  const cartaOk = c => c === CORINGA || (typeof c === 'string' && RANKS.includes(c.slice(0, -1)) && NAIPES.includes(c.slice(-1)));
  const maoOk = cs => { if (!Array.isArray(cs) || cs.length > 30) return false; const n = {}; return cs.every(c => cartaOk(c) && (n[c] = (n[c] || 0) + 1) <= (c === CORINGA ? MAX_CORINGA : 2)); };
  // sorteio: cada um tira uma carta de valor diferente, então nunca empata. Sai do código do pedido,
  // assim o celular e o servidor chegam no mesmo resultado sem ninguém poder escolher.
  function sortear(semente, ids) {
    let h = 2166136261; for (const c of semente) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const al = () => { h = h + 0x6D2B79F5 >>> 0; let t = Math.imul(h ^ h >>> 15, h | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const r = [...RANKS]; for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(al() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; }
    const c = {}; ids.forEach((id, i) => c[id] = r[i] + NAIPES[Math.floor(al() * 4)]);
    const forca = id => { const v = RANKS.indexOf(rank(c[id])); return v === 0 ? 13 : v; };
    return { c, ordem: [...ids].sort((a, b) => forca(b) - forca(a)) };
  }
  const txt = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
  const idOk = x => typeof x === 'string' && /^[a-z0-9]{4,24}$/.test(x);
  const int = (x, a, b, p) => { x = Math.round(Number(x)); return x >= a && x <= b ? x : p; };

  const novo = (nome, pid, t) => ({ nome: txt(nome, 40) || 'Pontinho', dono: pid, criado: t, regras: '', cfg: JSON.parse(JSON.stringify(CFG)), jog: [], disp: {}, mesas: [], hist: [], ops: [] });
  function limparCfg(c) {
    c = c || {}; const e = c.esp || {}, tipos = Object.keys(ESPECIAIS).filter(k => (e.tipos || []).includes(k));
    return { limite: int(c.limite, 20, 1000, 100), voltas: int(c.voltas, -1, 9, 0), esp: { on: !!e.on && tipos.length > 0, tipos, bonus: e.bonus === 'desconta' ? 'desconta' : 'dobra', valor: int(e.valor, 1, 200, 10) } };
  }
  // Placar sai sempre das rodadas guardadas; por isso desfazer é só tirar a última
  function calc(p) {
    const j = {}, linhas = []; let n = 0, emb = p.emb, andar = false;
    p.jog.forEach(id => j[id] = { id, pts: 0, estado: p.tarde && p.tarde[id] ? 'ausente' : 'dentro', saiu: false, rod: 0, voltas: 0, estouros: 0, batidas: 0, esp: 0, ult: null });
    const dentro = () => p.jog.map(i => j[i]).filter(x => x.estado === 'dentro');
    // depois de cada rodada a vez de embaralhar passa para o próximo da roda que ainda está jogando
    const prox = id => { const i = p.jog.indexOf(id); for (let k = 1; k <= p.jog.length; k++) { const x = j[p.jog[(i + k) % p.jog.length]]; if (x.estado === 'dentro') return x.id; } return id; };
    for (const ev of p.ev) {
      if (ev.t === 'r' && andar) { emb = prox(emb); andar = false; }
      if (ev.t === 'r') {
        n++; const vale = dentro(), dob = ev.e && p.cfg.esp.bonus === 'dobra' ? 2 : 1;
        for (const x of vale) {
          x.rod++;
          if (x.id === ev.b) { x.batidas++; const a = x.pts; if (ev.e) { x.esp++; if (p.cfg.esp.bonus === 'desconta') x.pts = Math.max(0, x.pts - p.cfg.esp.valor); } x.ult = x.pts - a; }
          else { x.ult = (ev.p[x.id] || 0) * dob; x.pts += x.ult; }
        }
        linhas.push({ n, b: ev.b, e: ev.e, emb, v: Object.fromEntries(vale.map(x => [x.id, [x.ult, x.pts]])) }); andar = true;
        for (const x of vale) if (x.pts >= p.cfg.limite) { x.estouros++; x.estado = p.cfg.voltas >= 0 && x.voltas >= p.cfg.voltas ? 'fora' : 'estourado'; }
      } else if (ev.t === 'v') { j[ev.j].pts = Math.max(...dentro().map(x => x.pts)); j[ev.j].voltas++; j[ev.j].estado = 'dentro'; linhas.push({ de: ev.j, txt: 'volta com ' + Math.max(0, p.cfg.limite - j[ev.j].pts) }); }
      else if (ev.t === 'n') { const x = j[ev.j]; x.pts = Math.max(...dentro().map(y => y.pts)); x.estado = 'dentro'; x.saiu = false; linhas.push({ de: ev.j, txt: 'entra com ' + Math.max(0, p.cfg.limite - x.pts) }); }
      else if (ev.t === 'l') { j[ev.j].estado = 'fora'; j[ev.j].saiu = true; linhas.push({ de: ev.j, txt: 'foi embora' }); }
      else if (ev.t === 's') j[ev.j].estado = 'fora';
      else if (ev.t === 'e') { emb = ev.j; andar = false; }
    }
    const lista = p.jog.map(i => j[i]), pend = lista.filter(x => x.estado === 'estourado'), d = dentro();
    if (andar || (j[emb] && j[emb].estado === 'fora')) emb = prox(emb);
    return { j, linhas, emb, comeca: prox(emb), lista, pend, dentro: d, rodada: n + 1, feitas: n, venc: p.venc || (!pend.length && d.length === 1 && n ? d[0].id : null) };
  }
  const viva = m => !!m.partida && !m.partida.fim;
  const visual = (x, op) => { x.av = /^[a-z]{2,10}$/.test(op.av || '') ? op.av : x.av || 'rei'; x.c = int(op.c, 0, 7, x.c || 0); };
  // medalhas da zoeira: 3 vão a voto no fim da partida e 4 saem sozinhas dos números
  const VOTO = ['farol', 'lei', 'copa', 'wifi', 'ferias', 'chorao', 'girafa'], AUTO = ['bomba', 'ima', 'vasco', 'zumbi'];
  const mistura = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ h >>> 15, 2246822507); return (h ^ h >>> 13) >>> 0; };
  const vale = (S, k) => !((S.med || {})[k] || {}).off;
  function numeros(p, c) {
    const r = {}, L = c.linhas.filter(l => l.v), J = c.lista.filter(x => x.rod), fim = {}, cor = {}; L.forEach(l => { for (const i in l.v) fim[i] = l.n; });
    const b = L.find(l => Object.keys(l.v).some(i => l.v[i][1] >= p.cfg.limite)); if (b) r.bomba = [Object.keys(b.v).sort((x, y) => b.v[y][1] - b.v[x][1] || (x < y ? -1 : 1))[0]];
    p.ev.forEach(e => { for (const i in e.x || {}) cor[i] = (cor[i] || 0) + e.x[i]; }); const m = Math.max(0, ...Object.values(cor)); if (m > 1) r.ima = Object.keys(cor).filter(i => cor[i] === m).sort().slice(0, 2);
    const v = J.filter(x => x.id !== c.venc && !x.saiu).sort((x, y) => fim[y.id] - fim[x.id] || x.pts - y.pts || (x.id < y.id ? -1 : 1)); if (J.length > 2 && v[0]) r.vasco = [v[0].id];
    if (c.j[c.venc].pts >= p.cfg.limite * .9) r.zumbi = [c.venc]; return r;
  }
  function apurar(h) {
    for (const k of h.k || []) { const n = {}; Object.values((h.vt || {})[k] || {}).forEach(j => n[j] = (n[j] || 0) + 1); const m = Math.max(0, ...Object.values(n)), g = Object.keys(n).filter(j => n[j] === m).sort((x, y) => mistura(h.id + k + x) - mistura(h.id + k + y)); if (g.length) h.r[k] = g.slice(0, 2); }
    delete h.k; delete h.vt;
  }
  function acertarFim(S, M, t) {
    const p = M.partida, c = calc(p); S.hist = S.hist.filter(h => h.id !== p.id); p.fim = null;
    if (!c.venc) return;
    p.fim = p.fimT = p.fimT || t; const j = {}; c.lista.filter(x => x.rod).forEach(x => j[x.id] = [x.batidas, x.estouros, x.esp]);
    const r = numeros(p, c), k = [...VOTO, ...Object.keys(S.med || {}).filter(x => !VOTO.includes(x) && !AUTO.includes(x))].filter(x => vale(S, x)).sort((x, y) => mistura(p.id + x) - mistura(p.id + y)).slice(0, 3); AUTO.forEach(x => vale(S, x) || delete r[x]);
    S.hist.push({ id: p.id, t: p.fim, v: c.venc, n: c.feitas, m: M.nome, j, r, d: p.dono, ...(k.length ? { k, vt: {} } : {}) });
  }
  // op: {id, o, ...}; pid: identificação do celular; t: hora. Muda S ou lança erro com a frase para a pessoa.
  function aplicar(S, op, pid, t) {
    if (!op || !idOk(op.id)) erro('Pedido inválido');
    if (S.ops.includes(op.id)) return S;
    const M = S.mesas.find(x => x.id === op.m) || null, p = M && M.partida, dono = S.dono === pid, mesa = !!p && p.dono === pid, tem = id => S.jog.some(x => x.id === id);
    const soDono = () => dono || erro('Só quem criou o grupo pode fazer isso');
    const soMesa = () => mesa || erro('Só quem abriu a mesa pode fazer isso');
    const aberta = () => { if (!p || p.fim) erro('A partida já terminou'); return calc(p); };
    const soMinhaMesa = () => { if (!M) erro('Essa mesa não existe mais'); if (M.dono !== pid && !dono && !mesa) erro('Só quem criou a mesa pode fazer isso'); };
    // partida largada (2 h sem rodada no online, 6 h com baralho) não prende ninguém; sala online vazia some
    const vazia = x => { if (x.on && !viva(x) && !x.lug.length) S.mesas = S.mesas.filter(y => y !== x); };
    const livre = id => { const o = S.mesas.find(x => x !== M && (viva(x) ? calc(x.partida).lista.some(y => y.id === id && y.estado !== 'fora') : x.lug.includes(id))); if (o && viva(o) && t - (o.t || o.partida.ini) > (o.partida.on ? 72e5 : 216e5)) o.partida = null; if (o && viva(o)) erro(S.jog.find(x => x.id === id).nome + ' está jogando na ' + o.nome); if (o) { o.lug = o.lug.filter(x => x !== id); vazia(o); } };
    const daRodada = () => { const c = aberta(); if (op.r !== c.rodada) erro('Essa rodada já foi fechada'); if (c.pend.length) erro('Falta decidir quem volta'); return c; };
    const joga = c => { if (!c.j[op.j] || c.j[op.j].estado !== 'dentro') erro('Esse jogador não está na rodada'); if (!mesa && S.disp[pid] !== op.j) erro('Cada um lança as próprias cartas'); };
    switch (op.o) {
      case 'jogador': { const nome = txt(op.nome, 18); if (!nome) erro('Escreva o nome'); if (!idOk(op.j) || tem(op.j)) erro('Pedido inválido'); if (S.jog.length >= 40) erro('O grupo está cheio'); if (S.jog.some(x => x.nome.toLowerCase() === nome.toLowerCase())) erro('Já tem ' + nome + ' no grupo'); if (op.sou && S.disp[pid]) erro('Você já está neste grupo'); const x = { id: op.j, nome, antigas: 0 }; visual(x, op); S.jog.push(x); if (op.sou) S.disp[pid] = op.j; break; }
      case 'sou': if (!tem(op.j)) erro('Jogador não encontrado'); if (Object.keys(S.disp).some(k => k !== pid && S.disp[k] === op.j)) erro('Outra pessoa já usa esse jogador'); S.disp[pid] = op.j; break;
      case 'soltar': { soDono(); for (const k in S.disp) if (S.disp[k] === op.j && k !== S.dono) delete S.disp[k]; break; }
      case 'visual': { const x = S.jog.find(y => y.id === op.j); if (!x || !dono && S.disp[pid] !== op.j) erro('Só o próprio jogador ou o dono do grupo'); visual(x, op); break; }
      case 'renomear': { if (!dono && S.disp[pid] !== op.j) erro('Só o próprio jogador ou o dono do grupo'); const x = S.jog.find(y => y.id === op.j), nome = txt(op.nome, 18); if (!x || !nome) erro('Escreva o nome'); if (S.jog.some(y => y !== x && y.nome.toLowerCase() === nome.toLowerCase())) erro('Já tem ' + nome + ' no grupo'); x.nome = nome; break; }
      case 'antigas': { soDono(); const x = S.jog.find(y => y.id === op.j); if (!x) erro('Jogador não encontrado'); x.antigas = int(op.n, 0, 9999, 0); break; }
      case 'ativo': { soDono(); const x = S.jog.find(y => y.id === op.j); if (!x) erro('Jogador não encontrado'); x.off = !op.v; break; }
      // sem nenhuma partida some de vez; com histórico, só sai da lista e as vitórias ficam
      case 'excluir': { soDono(); const x = S.jog.find(y => y.id === op.j); if (!x) erro('Jogador não encontrado'); if (S.mesas.some(m => viva(m) && calc(m.partida).lista.some(y => y.id === op.j && y.estado !== 'fora'))) erro(x.nome + ' está numa partida'); S.mesas.forEach(m => m.lug = m.lug.filter(y => y !== op.j)); if (x.antigas || S.hist.some(h => op.j in h.j) || S.mesas.some(m => m.partida && m.partida.jog.includes(op.j)) || S.disp[pid] === op.j) x.off = true; else { S.jog = S.jog.filter(y => y !== x); for (const k in S.disp) if (S.disp[k] === op.j) delete S.disp[k]; } break; }
      case 'grupo': soDono(); S.nome = txt(op.nome, 40) || S.nome; break;
      case 'regras': soDono(); S.regras = txt(op.txt, 3000); break;
      case 'mesa': { const nome = txt(op.nome, 24); if (!nome) erro('Dê um nome para a mesa'); if (!idOk(op.m) || M) erro('Pedido inválido'); S.mesas = S.mesas.filter(x => !x.on || viva(x) || t - (x.t || 0) < 216e5); if (S.mesas.length >= 12) erro('São no máximo 12 mesas'); if (S.mesas.some(x => x.nome.toLowerCase() === nome.toLowerCase())) erro('Já tem uma ' + nome); S.mesas.push({ id: op.m, nome, dono: pid, lug: [], partida: null, t, ...(op.on ? { on: 1 } : {}) }); break; }
      case 'nomemesa': { soMinhaMesa(); const nome = txt(op.nome, 24); if (!nome) erro('Dê um nome para a mesa'); if (S.mesas.some(x => x !== M && x.nome.toLowerCase() === nome.toLowerCase())) erro('Já tem uma ' + nome); M.nome = nome; break; }
      case 'tirarmesa': soMinhaMesa(); if (viva(M)) erro('Termine ou cancele a partida antes'); S.mesas = S.mesas.filter(x => x !== M); break;
      case 'sentar': { if (!M) erro('Essa mesa não existe mais'); if (viva(M)) erro('A partida já começou'); if (!tem(op.j)) erro('Jogador não encontrado'); if (S.disp[pid] !== op.j) soMinhaMesa(); if (M.lug.includes(op.j)) break; if (M.lug.length >= 12) erro('A mesa está cheia'); livre(op.j); M.lug.push(op.j); break; }
      case 'levantar': if (!M) erro('Essa mesa não existe mais'); if (S.disp[pid] !== op.j) soMinhaMesa(); M.lug = M.lug.filter(x => x !== op.j); vazia(M); break;
      case 'ordem': { soMinhaMesa(); if (viva(M)) erro('A partida já começou'); const l = [...new Set(op.lug || [])]; if (l.length !== M.lug.length || !l.every(x => M.lug.includes(x))) erro('A mesa mudou. Tente de novo.'); M.lug = l; break; }
      case 'embaralha': { const c = daRodada(); soMesa(); if (!c.j[op.j] || c.j[op.j].estado !== 'dentro') erro('Esse jogador não está na rodada'); p.ev.push({ t: 'e', j: op.j }); break; }
      case 'iniciar': {
        if (!(M && M.on && M.lug.includes(S.disp[pid]))) soMinhaMesa(); if (p && !p.fim) erro('Já tem uma partida aberta'); const jog = [...new Set(op.jog || [])];
        if (!idOk(op.p) || S.hist.some(h => h.id === op.p)) erro('Pedido inválido'); if (jog.length < 2 || jog.length > 12 || !jog.every(tem)) erro('Escolha de 2 a 12 jogadores');
        if (op.com && !jog.includes(op.com)) erro('Quem começa precisa estar na mesa'); if (op.on && jog.length > 8) erro('Online cabem até 8 na mesa'); jog.forEach(livre); if (p) S.hist.filter(h => h.id === p.id && h.k).forEach(apurar); S.cfg = limparCfg(op.cfg);
        const so = op.com && !op.roda ? null : sortear(op.id, jog), roda = op.roda ? so.ordem : jog, com = op.com || so.ordem[0]; M.lug = roda; M.partida = { id: op.p, dono: pid, ini: t, cfg: S.cfg, jog: roda, emb: roda[(roda.indexOf(com) - 1 + roda.length) % roda.length], sort: so && { c: so.c, com, roda: !!op.roda }, ev: [], lanc: {}, b: null, e: null, fim: null, venc: null, ...(op.on ? { on: 1 } : {}) }; if (op.on) M.on = 1; break;
      }
      case 'lancar': { const c = daRodada(); joga(c); if (!maoOk(op.cartas)) erro('Confira as cartas'); p.lanc[op.j] = op.cartas; if (p.b === op.j) p.b = p.e = null; break; }
      case 'limpar': { const c = daRodada(); joga(c); delete p.lanc[op.j]; if (p.b === op.j) p.b = p.e = null; break; }
      case 'bateu': { const c = daRodada(); joga(c); if (!mesa && p.b && p.b !== op.j) erro('Outra pessoa já marcou que bateu'); const e = op.e || null; if (e && !(p.cfg.esp.on && p.cfg.esp.tipos.includes(e))) erro('Essa batida não vale nesta partida'); p.b = op.j; p.e = e; delete p.lanc[op.j]; break; }
      case 'fechar': { const c = daRodada(); soMesa(); if (!p.b) erro('Falta marcar quem bateu'); const pts = {}, cs = {}; for (const x of c.dentro) if (x.id !== p.b) { if (!p.lanc[x.id]) erro('Ainda falta gente lançar'); pts[x.id] = soma(p.lanc[x.id]); const n = p.lanc[x.id].filter(y => y === CORINGA).length; if (n) cs[x.id] = n; } p.ev.forEach(e => delete e.m); p.ev.push({ t: 'r', b: p.b, e: p.e, p: pts, x: cs, m: Object.fromEntries(Object.keys(pts).map(i => [i, p.lanc[i]])) }); p.lanc = {}; p.b = p.e = null; acertarFim(S, M, t); break; }
      case 'volta': case 'sai': { const c = aberta(); soMesa(); if (!c.pend.some(x => x.id === op.j)) erro('Esse jogador não estourou'); p.ev.push({ t: op.o === 'volta' ? 'v' : 's', j: op.j }); acertarFim(S, M, t); break; }
      // chegou gente ou alguém foi embora no meio da partida
      case 'entra': { const c = aberta(), x = c.j[op.j]; soMesa(); if (!tem(op.j)) erro('Jogador não encontrado'); if (c.pend.length) erro('Falta decidir quem volta'); if (x && !x.saiu) erro('Esse jogador já está na partida'); if (c.dentro.length >= 12) erro('A mesa está cheia'); livre(op.j); if (!x) { p.jog.push(op.j); (p.tarde = p.tarde || {})[op.j] = 1; } if (!M.lug.includes(op.j)) M.lug.push(op.j); p.ev.push({ t: 'n', j: op.j }); break; }
      case 'retira': { const c = aberta(), x = c.j[op.j]; soMesa(); if (!x || x.estado !== 'dentro') erro('Esse jogador não está na rodada'); if (c.pend.length) erro('Falta decidir quem volta'); if (c.dentro.length < 3) erro('Sobraria só uma pessoa. Encerre ou cancele a partida.'); delete p.lanc[op.j]; if (p.b === op.j) p.b = p.e = null; M.lug = M.lug.filter(y => y !== op.j); p.ev.push({ t: 'l', j: op.j }); break; }
      case 'desfazer': { if (!p) erro('Nenhuma partida'); soMesa(); if (calc(p).feitas !== op.r) erro('Essa rodada já foi desfeita'); if (!op.r) erro('Ainda não tem rodada'); if (p.venc) p.venc = null; else { const k = p.ev.map(e => e.t).lastIndexOf('r'); p.ev = [...p.ev.slice(0, k), ...p.ev.slice(k + 1).filter(e => e.t === 'n' || e.t === 'l')]; } p.lanc = {}; p.b = p.e = null; p.fimT = null; acertarFim(S, M, t); break; }
      case 'encerrar': { const c = aberta(); soMesa(); if (c.pend.length) erro('Falta decidir quem volta'); if (!c.feitas) erro('Jogue ao menos uma rodada'); const m = Math.min(...c.dentro.map(x => x.pts)); if (!c.dentro.some(x => x.id === op.j && x.pts === m)) erro('Vence quem tem menos pontos'); p.venc = op.j; acertarFim(S, M, t); break; }
      case 'voto': { const h = S.hist.find(x => x.id === op.p), eu = S.disp[pid]; if (!h || !h.k) erro('Essa votação já fechou'); if (!eu || !h.j[eu]) erro('Só vota quem jogou a partida'); if (!h.k.includes(op.k) || !h.j[op.j]) erro('Pedido inválido'); (h.vt[op.k] = h.vt[op.k] || {})[eu] = op.j; if (Object.values(S.disp).filter(i => h.j[i]).every(i => h.k.every(k => (h.vt[k] || {})[i]))) apurar(h); break; }
      case 'apurar': { const h = S.hist.find(x => x.id === op.p); if (!h || !h.k) erro('Essa votação já fechou'); if (!dono && h.d !== pid) erro('Só quem abriu a mesa pode fazer isso'); apurar(h); break; }
      case 'medalha': { soDono(); const n = txt(op.n, 24), q = S.med = S.med || {}; if (!n) erro('Dê um nome para a medalha'); if (!/^[a-z][a-z0-9]{2,23}$/.test(op.k || '') || op.k in {}) erro('Pedido inválido'); if (!q[op.k] && Object.keys(q).length >= 40) erro('São no máximo 40 medalhas'); q[op.k] = { e: txt(op.e, 8) || '🏅', n, f: txt(op.f, 24) || n, d: txt(op.d, 70), off: !!op.off }; break; }
      case 'genero': { const x = S.jog.find(y => y.id === op.j); if (!x || !dono && S.disp[pid] !== op.j) erro('Só o próprio jogador ou o dono do grupo'); x.g = op.g === 'f' ? 'f' : 'm'; break; }
      // sala online: cada um senta por si, do próprio celular
      case 'modomesa': soMinhaMesa(); if (viva(M)) erro('A partida já começou'); M.on = op.on ? 1 : 0; if (M.on) M.lug = M.lug.filter(x => x === S.disp[pid]); break;
      // sair por conta própria: a partida segue com os outros; com só dois, quem fica vence, ou ela some se ninguém fechou rodada
      case 'largar': {
        const c = aberta(), eu = S.disp[pid], x = c.j[eu]; if (!x || x.estado !== 'dentro') erro('Você não está nesta partida'); if (c.pend.length) erro('Falta decidir quem volta');
        delete p.lanc[eu]; if (p.b === eu) p.b = p.e = null; M.lug = M.lug.filter(y => y !== eu); const f = c.dentro.filter(y => y.id !== eu);
        if (f.length > 1) p.ev.push({ t: 'l', j: eu }); else if (c.feitas) { p.venc = f[0].id; acertarFim(S, M, t); } else M.partida = null;
        if (mesa) p.dono = Object.keys(S.disp).find(k => f.some(y => y.id === S.disp[k])) || pid; break;
      }
      // só dois na partida: se os dois quiserem, ninguém baixa jogo, só bate com a mão inteira
      case 'mao': { const c = aberta(), eu = S.disp[pid]; if (!c.j[eu] || c.j[eu].estado !== 'dentro') erro('Você não está nesta partida'); if (c.dentro.length !== 2) erro('A mão cheia é só quando tem dois jogando'); p.mc = Object.fromEntries(c.dentro.map(x => x.id).filter(i => p.mc && i in p.mc).map(i => [i, p.mc[i]])); p.mc[eu] = op.v ? 1 : 0; if (!op.v) p.mc = { [eu]: 0 }; break; }
      case 'cancelar': if (!p || p.fim) erro('Nenhuma partida aberta'); if (!mesa && !dono) erro('Só quem abriu a mesa pode fazer isso'); M.partida = null; break;
      case 'assumir': aberta(); p.dono = pid; break;
      default: erro('Pedido inválido');
    }
    if (M) M.t = t; S.ops.push(op.id); if (S.ops.length > 80) S.ops.shift();
    return S;
  }
  // de/ate em milissegundos; "antigas" só entram no placar de todos os tempos
  function ranking(S, de, ate) {
    const m = {}; S.jog.forEach(x => m[x.id] = { id: x.id, nome: x.nome, part: 0, vit: de ? 0 : x.antigas || 0, antigas: de ? 0 : x.antigas || 0, bat: 0, est: 0, esp: 0, seq: 0, _s: 0 });
    [...S.hist].sort((a, b) => a.t - b.t).forEach(h => { if (de && h.t < de || ate && h.t >= ate) return; for (const id in h.j) { const x = m[id]; if (!x) continue; const [b, e, s] = h.j[id]; x.part++; x.bat += b; x.est += e; x.esp += s; if (h.v === id) { x.vit++; x.seq = Math.max(x.seq, ++x._s); } else x._s = 0; } });
    return Object.values(m).map(x => ({ ...x, apr: x.part ? Math.round((x.vit - x.antigas) / x.part * 100) : null })).filter(x => x.part || x.vit).sort((a, b) => b.vit - a.vit || (b.apr || 0) - (a.apr || 0) || a.part - b.part || a.nome.localeCompare(b.nome));
  }
  const maoCheia = p => { const d = calc(p).dentro; return !!p.mc && d.length === 2 && d.every(x => p.mc[x.id]); };
  return { maoCheia, RANKS, NAIPES, CORINGA, MAX_CORINGA, ESPECIAIS, CFG, rank, valor, soma, novo, calc, viva, sortear, aplicar, ranking, VOTO, AUTO };
})();

// Pontinho online: a mão de cada um, o monte, o lixo e os jogos da mesa. Roda no servidor, que é quem embaralha;
// o celular usa as mesmas funções só para conferir a jogada antes de mandar.
const Mesa = (() => {
  const R = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], N = ['E', 'C', 'P', 'O'], X = 'X', MAX = 8, PARADO = 45000;
  const erro = m => { const e = new Error(m); e.regra = true; throw e; };
  const num = c => R.indexOf(c.slice(0, -1)) + 1, nai = c => c.slice(-1), val = c => c === X ? 20 : num(c) === 1 ? 15 : Math.min(10, num(c));
  const baralho = () => [0, 1].flatMap(() => [...N.flatMap(n => R.map(r => r + n)), X, X]);
  const misturar = (l, rnd) => { for (let i = l.length - 1; i > 0; i--) { const k = rnd(i + 1); [l[i], l[k]] = [l[k], l[i]]; } return l; };
  // tira as cartas da lista; falso se faltar alguma
  const tirar = (l, cs) => { const r = [...l]; for (const c of cs) { const i = r.indexOf(c); if (i < 0) return null; r.splice(i, 1); } return r; };
  // sequência: o coringa entra no meio ou nas pontas, nunca dois juntos; ini põe a sobra no começo, senão vai no fim
  function seq(g, cs, livre, ini) {
    const nat = cs.filter(c => c !== X), x = cs.length - nat.length, n = g ? g.n : nat[0] && nai(nat[0]); if (!n || nat.some(c => nai(c) !== n)) return null;
    const base = {}; if (g) g.c.forEach((c, i) => base[g.i + i] = c); const as = nat.filter(c => num(c) === 1).length; if (as > 2) return null;
    for (const op of as === 2 ? [[1, 14]] : as ? [[14], [1]] : [[]]) {
      const m = { ...base }, pos = [...op]; let ok = true, k = 0;
      for (const c of nat) { const p = num(c) === 1 ? pos[k++] : num(c); if (m[p]) { ok = false; break; } m[p] = c; } if (!ok) continue;
      let ps = Object.keys(m).map(Number), a = Math.min(...ps), b = Math.max(...ps), s = x; for (let p = a; p <= b; p++) if (!m[p]) { m[p] = X; s--; } if (s < 0) continue;
      if (s && ini && a > 1 && m[a] !== X) { m[--a] = X; s--; } if (s && b < 14 && m[b] !== X) { m[++b] = X; s--; } if (s && a > 1 && m[a] !== X) { m[--a] = X; s--; } if (s) continue;
      const c = []; for (let p = a; p <= b; p++) c.push(m[p]); if (c.length < 3 || c.filter(y => y !== X).length < 2 || c.some((y, i) => y === X && c[i + 1] === X)) continue;
      return { t: 's', n, i: a, c };
    }
    return null;
  }
  // trinca: três naipes diferentes, sem coringa. Carta repetida dos mesmos naipes entra por cima; o quarto naipe não.
  function trinca(g, cs) { const tudo = [...(g ? g.c : []), ...cs], v = tudo[0] && num(tudo[0]); if (!cs.length || tudo.some(c => c === X || num(c) !== v)) return null; return new Set(tudo.map(nai)).size === 3 ? { t: 't', c: tudo } : null; }
  const montar = (cs, livre, ini) => cs.length < 3 ? null : trinca(null, cs, livre) || seq(null, cs, livre, ini);
  const juntar = (g, cs, livre, ini) => cs.length ? (g.t === 't' ? trinca : seq)(g, cs, livre, ini) : null;
  // no lugar de qual carta o coringa está; g.f guarda onde ficou coringa já roubado, que não sai mais (todos = conta também esses)
  const lugar = (g, c, todos) => g.t !== 's' || c === X || nai(c) !== g.n ? -1 : g.c.findIndex((y, i) => y === X && (todos || !(g.f || []).includes(g.i + i)) && (g.i + i === num(c) || g.i + i === 14 && num(c) === 1));

  function dar(p, r, ord, comeca, rnd, t) { const m = misturar(baralho(), rnd), maos = {}; ord.forEach(j => maos[j] = m.splice(0, 9)); return { p, r, ord: [...ord], vez: comeca, fase: 'compra', monte: m, lixo: [], maos, jogos: [], deve: [], foto: null, nova: null, de: null, baixou: {}, mex: 0, dup: 1, log: [], t, fim: null }; }
  const anota = (H, j, a, x) => { H.log.push({ j, a, ...x }); if (H.log.length > 8) H.log.shift(); };
  const prox = (H, j) => H.ord[(H.ord.indexOf(j) + 1) % H.ord.length];
  const foto = (H, j) => H.foto = { m: [...H.maos[j]], g: H.jogos.map(g => ({ ...g, c: [...g.c] })), l: [...H.lixo], f: H.fase, n: H.nova };
  function voltar(H, j) { const f = H.foto; H.maos[j] = f.m; H.jogos = f.g; H.lixo = f.l; H.fase = f.f; H.nova = f.n; H.deve = []; H.mex = 0; if (H.fase === 'compra') H.foto = null; else foto(H, j); }
  function comprar(H, j, rnd) { if (!H.monte.length && H.lixo.length > 1) { const u = H.lixo.pop(); H.monte = misturar(H.lixo, rnd); H.lixo = [u]; anota(H, j, 'mistura'); } const c = H.monte.pop() || null; if (c) H.maos[j].push(c); H.nova = c; H.fase = 'joga'; H.mex = 0; H.deve = []; foto(H, j); anota(H, j, c ? 'monte' : 'sem'); }
  function usar(H, j, cs) { const m = tirar(H.maos[j], cs); if (!m) erro('Essa carta não está na sua mão'); H.maos[j] = m; cs.forEach(c => { const i = H.deve.indexOf(c); if (i >= 0) H.deve.splice(i, 1); }); H.mex = 1; }
  // usa as cartas e, se o coringa roubado foi junto, marca o lugar dele: cada coringa só é roubado uma vez
  function firmar(H, j, c, g, de) { const q = () => H.deve.filter(y => y === X).length, a = q(); usar(H, j, c); for (let n = a - q(); n > 0; n--) { const i = g.c.findIndex((y, k) => y === X && !de.includes(g.i + k) && !(g.f || []).includes(g.i + k)); if (i >= 0) g.f = [...(g.f || []), g.i + i]; } return g; }
  function passo(H, j, o, livre) {
    const c = Array.isArray(o.c) ? o.c.slice(0, 14) : [], g = H.jogos.find(x => x.k === o.k);
    if (o.a === 'baixar') { const n = montar(c, livre, o.ini); if (!n) erro('Isso não forma um jogo'); firmar(H, j, c, n, []); H.jogos.push({ k: Math.max(0, ...H.jogos.map(x => x.k)) + 1, d: j, ...n }); }
    else if (o.a === 'encaixar') { const n = g && juntar(g, c, livre, o.ini); if (!n) erro('Não encaixa nesse jogo'); Object.assign(g, firmar(H, j, c, { ...n, ...(g.f ? { f: g.f } : {}) }, g.c.flatMap((y, i) => y === X ? [g.i + i] : []))); }
    else if (o.a === 'trocar') { const i = g ? lugar(g, c[0] || X) : -1; if (i < 0) erro('Essa carta não entra no lugar do coringa'); usar(H, j, [c[0]]); g.c[i] = c[0]; H.maos[j].push(X); H.deve.push(X); }
    else erro('Pedido inválido');
  }
  // E: batidas especiais ligadas nesta partida
  function bateu(H, j, E, ps, desc) { const x = { mao: !H.baixou[j], limpa: !H.jogos.some(g => g.d === j && g.c.includes(X)), encaixe: !desc && !!ps.length && ps[ps.length - 1].a === 'encaixar' }; H.fim = { b: j, e: (E || []).find(k => x[k]) || null }; H.foto = null; anota(H, j, 'bateu'); }
  function jogar(H, j, o, t, rnd, E) {
    if (H.fim) erro('Essa rodada já acabou'); if (!H.ord.includes(j)) erro('Você não está nesta rodada'); const minha = H.vez === j, joga = () => { if (!minha) erro('Ainda não é a sua vez'); if (H.fase !== 'joga') erro('Compre uma carta primeiro'); }, compra = () => { if (!minha) erro('Ainda não é a sua vez'); if (H.fase !== 'compra') erro('Você já comprou'); };
    const topo = H.lixo[H.lixo.length - 1], pegar = () => { if (!topo) erro('O lixo está vazio'); if (topo === X) erro('Coringa do lixo ninguém pega'); if (H.maos[j].length < 2) erro('Com uma carta só, não pode pegar do lixo'); if (H.de === j) erro('Essa carta foi você que jogou'); };
    if (o.a === 'auto') { const d = H.vez, au = H.aus = H.aus || {}; if (minha || t - H.t < (au[d] ? 8000 : PARADO)) erro('Espere mais um pouco'); au[d] = 1; if (H.foto) voltar(H, d); if (H.fase === 'compra') comprar(H, d, rnd); const m = H.maos[d], c = H.nova && H.nova !== X ? H.nova : m.filter(y => y !== X).sort((a, b) => val(b) - val(a))[0] || X; H.mex = 0; usar(H, d, [c]); H.lixo.push(c); H.de = d; anota(H, d, 'auto', { c }); if (!H.maos[d].length) bateu(H, d, E, [], c); else virar(H, t); return H; }
    if (H.aus) delete H.aus[j];
    if (o.a === 'comprar') { compra(); comprar(H, j, rnd); }
    // quem abre a rodada pode recusar a primeira carta: ela vai para o lixo e vem outra
    else if (o.a === 'outra') { joga(); if (!H.dup || H.mex || !H.nova) erro('Só quem começa a rodada pode recusar a primeira carta'); const c = H.nova; H.maos[j] = tirar(H.maos[j], [c]); H.lixo.push(c); H.de = j; H.dup = 0; comprar(H, j, rnd); H.log.pop(); anota(H, j, 'outra', { c }); }
    else if (o.a === 'lixo') { if (H.mc) erro('Na mão cheia, o lixo só serve para bater'); compra(); pegar(); foto(H, j); H.lixo.pop(); H.maos[j].push(topo); H.deve = [topo]; H.nova = topo; H.fase = 'joga'; H.mex = 0; anota(H, j, 'lixo', { c: topo }); }
    else if (o.a === 'voltar') { joga(); if (!H.foto) erro('Nada para desfazer'); if (H.foto.f === 'compra') H.log.pop(); voltar(H, j); }
    else if (o.a === 'baixar' || o.a === 'encaixar' || o.a === 'trocar') { if (H.mc) erro('Na mão cheia ninguém baixa jogo: só bate com a mão inteira'); joga(); passo(H, j, o, false); if (!H.maos[j].length) bateu(H, j, E, [o]); }
    else if (o.a === 'descartar') { joga(); if (H.deve.length) erro(H.deve.includes(X) ? 'Use o coringa que você pegou, ou desfaça' : 'Use a carta que pegou do lixo, ou desfaça'); const m = H.mex; usar(H, j, [o.c]); H.lixo.push(o.c); H.de = j; anota(H, j, 'jogou', { c: o.c }); if (!H.maos[j].length) { bateu(H, j, E, [], o.c); return H; } if (m) H.baixou[j] = 1; virar(H, t); }
    else if (o.a === 'bater') {
      // tudo de uma vez: na sua vez, ou fora dela com a carta que está em cima do lixo
      if (o.fora) { if (minha && H.fase === 'joga') erro('Você já comprou'); pegar(); if (!minha && H.foto) voltar(H, H.vez); H.lixo.pop(); H.maos[j].push(topo); H.deve = [topo]; H.vez = j; H.fase = 'joga'; } else joga();
      const ps = Array.isArray(o.ps) ? o.ps.slice(0, 14) : []; ps.forEach(q => passo(H, j, q, true)); if (o.d) { if (H.deve.length) erro('Ainda não dá para bater'); usar(H, j, [o.d]); H.lixo.push(o.d); } if (H.maos[j].length) erro('Ainda não dá para bater'); bateu(H, j, E, ps, o.d);
    } else erro('Pedido inválido');
    H.t = t; return H;
  }
  // chat da mesa: mensagens curtas, guardadas só enquanto a partida dura
  function falar(H, j, x, t) { x = String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60); if (!x) erro('Escreva a mensagem'); const q = H.chat = H.chat || [], u = [...q].reverse().find(m => m.j === j); if (u && t - u.t < 800) erro('Calma, uma de cada vez'); q.push({ n: (q.length ? q[q.length - 1].n : 0) + 1, j, x, t }); if (q.length > 40) q.shift(); }
  function virar(H, t) { H.dup = 0; H.vez = prox(H, H.vez); H.fase = 'compra'; H.deve = []; H.foto = null; H.nova = null; H.mex = 0; H.t = t; }
  // alguém foi embora no meio: as cartas vão para o fundo do monte
  function sair(H, j, t) { if (H.vez === j) { if (H.foto) voltar(H, j); virar(H, t); } H.monte.unshift(...H.maos[j]); delete H.maos[j]; H.ord = H.ord.filter(x => x !== j); if (H.de === j) H.de = null; }
  // o que cada celular pode saber: só a própria mão
  function ver(H, j) { const eu = H.vez === j; return { p: H.p, r: H.r, ord: H.ord, vez: H.vez, fase: H.fase, monte: H.monte.length, lixo: H.lixo.slice(-1), nl: H.lixo.length, jogos: H.jogos, qt: Object.fromEntries(H.ord.map(x => [x, H.maos[x].length])), mao: H.maos[j] || null, de: H.de, log: H.log, chat: H.chat || [], t: H.t, aus: H.aus || {}, fim: H.fim, mc: H.mc ? 1 : 0, dup: eu && H.dup && H.fase === 'joga' && !H.mex && H.nova ? 1 : 0, deve: eu ? H.deve : [], nova: eu ? H.nova : null, volta: eu && !!H.foto && (H.mex || H.foto.f === 'compra') ? 1 : 0 }; }
  return { R, N, X, MAX, PARADO, num, nai, val, baralho, tirar, montar, juntar, lugar, dar, jogar, falar, sair, ver };
})();
