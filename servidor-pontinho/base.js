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
