// Na Bucha — conta, nuvem e Pix do Pro (Cloudflare Worker + banco D1, binding DB)
// Segredo: MP_TOKEN (Mercado Pago). Variáveis opcionais: GOOGLE_CLIENT_ID, URL_PUBLICA, LIMITE_PAGANTES (30).
// Sem Mercado Pago: se MP_TOKEN não existir e PIX_CHAVE existir, a cobrança é um Pix direto na conta do Na Bucha.
//   PIX_CHAVE (segredo, no formato do Pix: +5537..., e-mail, CPF/CNPJ só números ou aleatória), PIX_NOME e PIX_CIDADE (sem acento).
//   Como ninguém avisa o servidor que o dinheiro caiu, a confirmação é manual, com a CHAVE_ADMIN (segredo):
//     GET  /admin/pix            → lista os Pix à espera (quem tocou em "Já paguei" vem primeiro)
//     POST /admin/pix/confirmar  → {"id":"NB..."} libera os 30 dias. As duas pedem o cabeçalho X-Chave.
//   Quem toca em "Já paguei" ganha 3 dias na hora (uma vez por conta até pagar), descontados dos 30 quando confirmar.
// O token do Mercado Pago só existe aqui no servidor; o site nunca vê.
const ORIGENS = ['https://nabucha.com.br', 'https://www.nabucha.com.br', 'http://localhost:8098'];
const GOOGLE_ID = '150309907917-jnf0kp53no9u3id6jkoe79vh541bakrh.apps.googleusercontent.com', URL_PUB = 'https://nabucha-conta.contato-nabucha.workers.dev';
const PRECO = 19.9, DIAS_PRO = 30, DIAS_TESTE = 7, DIAS_ESPERA = 3, DIAS_SESSAO = 180, MAX_COPIA = 900000, DIA = 864e5;

const TABELAS = [
  `CREATE TABLE IF NOT EXISTS contas (id TEXT PRIMARY KEY, email TEXT, nome TEXT, criado INTEGER, teste_ate INTEGER, pro_ate INTEGER)`,
  `CREATE TABLE IF NOT EXISTS sessoes (hash TEXT PRIMARY KEY, conta TEXT, exp INTEGER)`,
  `CREATE TABLE IF NOT EXISTS copias (conta TEXT PRIMARY KEY, dados TEXT, versao INTEGER, quando INTEGER, anterior TEXT)`,
  `CREATE TABLE IF NOT EXISTS usados (h TEXT PRIMARY KEY, teste_ate INTEGER, pro_ate INTEGER)`,
  `CREATE TABLE IF NOT EXISTS pix (id TEXT PRIMARY KEY, conta TEXT, status TEXT, criado INTEGER, pago INTEGER, codigo TEXT, imagem TEXT)`,
  `CREATE TABLE IF NOT EXISTS avisos (id TEXT PRIMARY KEY, conta TEXT, quando INTEGER, espera INTEGER)`,
  `CREATE INDEX IF NOT EXISTS pix_conta ON pix (conta, criado)`
];
let pronto = false;
async function preparar(env) { if (!pronto) { await env.DB.batch(TABELAS.map(t => env.DB.prepare(t))); pronto = true; } }

const cors = o => ({ 'Access-Control-Allow-Origin': ORIGENS.includes(o) ? o : ORIGENS[0], 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'content-type,authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });
const json = (d, s, o) => new Response(JSON.stringify(d), { status: s || 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors(o) } });
class Erro extends Error { constructor(s, m) { super(m); this.s = s; } }

const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));

// Confere a assinatura do Google (RS256), o destinatário e a validade
async function conferirGoogle(cred, env) {
  const p = String(cred || '').split('.');
  if (p.length !== 3) throw new Erro(401, 'Entrada inválida');
  let cab, d;
  try { cab = JSON.parse(new TextDecoder().decode(b64u(p[0]))); d = JSON.parse(new TextDecoder().decode(b64u(p[1]))); } catch (e) { throw new Erro(401, 'Entrada inválida'); }
  if (cab.alg !== 'RS256') throw new Erro(401, 'Entrada inválida');
  const r = await fetch(env.JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs');
  if (!r.ok) throw new Erro(502, 'O Google não respondeu');
  const k = (await r.json()).keys.find(x => x.kid === cab.kid);
  if (!k) throw new Erro(401, 'Entrada inválida');
  const ch = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', ch, b64u(p[2]), new TextEncoder().encode(p[0] + '.' + p[1]))) throw new Erro(401, 'Entrada inválida');
  if (d.aud !== (env.GOOGLE_CLIENT_ID || GOOGLE_ID) || !['accounts.google.com', 'https://accounts.google.com'].includes(d.iss) || !(d.exp * 1000 > Date.now()) || !d.sub || !d.email_verified) throw new Erro(401, 'Entrada inválida');
  return d;
}
const estado = c => { const t = Date.now(), pro = (c.pro_ate || 0) > t, teste = (c.teste_ate || 0) > t; return { email: c.email, nome: c.nome, pro: pro || teste, pago: pro, ate: Math.max(c.pro_ate || 0, c.teste_ate || 0) || null, podeTestar: !c.teste_ate && !c.pro_ate, preco: PRECO }; };
async function logado(req, env) {
  const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') || '');
  if (!m) throw new Erro(401, 'Entre na sua conta');
  const c = await env.DB.prepare(`SELECT c.* FROM sessoes s JOIN contas c ON c.id = s.conta WHERE s.hash = ? AND s.exp > ?`).bind(await sha(m[1]), Date.now()).first();
  if (!c) throw new Erro(401, 'Entre de novo na sua conta');
  c._hash = await sha(m[1]); return c;
}
async function mp(env, caminho, op) {
  if (!env.MP_TOKEN) throw new Erro(503, 'O pagamento ainda não está ligado');
  const r = await fetch((env.MP_URL || 'https://api.mercadopago.com') + caminho, { ...op, headers: { authorization: 'Bearer ' + env.MP_TOKEN, 'content-type': 'application/json', ...(op && op.headers) } });
  if (!r.ok) throw new Erro(502, 'O Mercado Pago não respondeu. Tente de novo.');
  return r.json();
}
// ---------- Pix direto (sem intermediário) ----------
const pixDireto = env => !env.MP_TOKEN && !!env.PIX_CHAVE;
function brcode(chave, nome, cidade, valor, txid) {
  const c = (i, v) => i + String(v.length).padStart(2, '0') + v;
  const lim = (t, n) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim();
  const s = '000201' + c('26', c('00', 'br.gov.bcb.pix') + c('01', chave)) + '520400005303986' + c('54', valor.toFixed(2)) + '5802BR' + c('59', lim(nome, 25) || 'NA BUCHA') + c('60', lim(cidade, 15) || 'BRASIL') + c('62', c('05', txid)) + '6304';
  let r = 0xFFFF;
  for (let i = 0; i < s.length; i++) { r ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) r = r & 0x8000 ? (r << 1 ^ 0x1021) & 0xFFFF : r << 1 & 0xFFFF; }
  return s + r.toString(16).toUpperCase().padStart(4, '0');
}
async function admin(req, env, rota) {
  if (!env.CHAVE_ADMIN || await sha(req.headers.get('X-Chave') || '') !== await sha(env.CHAVE_ADMIN)) throw new Erro(403, 'Sem acesso');
  if (rota === 'GET /admin/pix') return { pix: (await env.DB.prepare(`SELECT p.id, p.status, p.criado, a.quando AS avisou, c.email FROM pix p LEFT JOIN avisos a ON a.id = p.id LEFT JOIN contas c ON c.id = p.conta WHERE p.id LIKE 'NB%' AND p.status = 'aberto' AND p.criado > ? ORDER BY a.quando IS NULL, p.criado DESC LIMIT 100`).bind(Date.now() - 30 * DIA).all()).results };
  if (rota === 'POST /admin/pix/confirmar') {
    const id = String((await corpo(req, 500)).id || ''), t = Date.now(), x = await env.DB.prepare(`SELECT p.*, a.espera FROM pix p LEFT JOIN avisos a ON a.id = p.id WHERE p.id = ? AND p.id LIKE 'NB%'`).bind(id).first();
    if (!x) throw new Erro(404, 'Pix não encontrado');
    if (x.status === 'pago') return { ok: true, ja: true };
    const dias = DIAS_PRO - (x.espera || 0);
    await env.DB.batch([
      env.DB.prepare(`UPDATE contas SET pro_ate = MAX(COALESCE(pro_ate,0), COALESCE(teste_ate,0), ?) + ? WHERE id = ? AND EXISTS (SELECT 1 FROM pix WHERE id = ? AND status = 'aberto')`).bind(t, dias * DIA, x.conta, id),
      env.DB.prepare(`UPDATE pix SET status = 'pago', pago = ? WHERE id = ? AND status = 'aberto' AND EXISTS (SELECT 1 FROM contas WHERE id = pix.conta)`).bind(t, id)
    ]);
    const f = await env.DB.prepare(`SELECT status FROM pix WHERE id = ?`).bind(id).first();
    return { ok: f.status === 'pago' };
  }
  throw new Erro(404, 'Não existe');
}
// Pergunta ao Mercado Pago se pagou. Só vale se o valor e a conta baterem, e só soma os dias uma vez.
async function conferirPix(env, id) {
  const reg = await env.DB.prepare(`SELECT * FROM pix WHERE id = ?`).bind(id).first();
  if (!reg || reg.status === 'pago' || id.startsWith('NB')) return reg; // Pix direto: só muda na confirmação manual
  const p = await mp(env, '/v1/payments/' + encodeURIComponent(id));
  if (p.status === 'approved' && p.external_reference === reg.conta && p.currency_id === 'BRL' && Number(p.transaction_amount) >= PRECO) {
    const t = Date.now();
    // as duas mudanças juntas: se dois avisos chegarem ao mesmo tempo, só um muda o status e soma os dias
    await env.DB.batch([
      env.DB.prepare(`UPDATE contas SET pro_ate = MAX(COALESCE(pro_ate,0), COALESCE(teste_ate,0), ?) + ? WHERE id = ? AND EXISTS (SELECT 1 FROM pix WHERE id = ? AND status = 'aberto')`).bind(t, DIAS_PRO * DIA, reg.conta, id),
      env.DB.prepare(`UPDATE pix SET status = 'pago', pago = ? WHERE id = ? AND status = 'aberto' AND EXISTS (SELECT 1 FROM contas WHERE id = pix.conta)`).bind(t, id)
    ]);
  } else if (['cancelled', 'rejected'].includes(p.status)) await env.DB.prepare(`UPDATE pix SET status = 'vencido' WHERE id = ? AND status = 'aberto'`).bind(id).run();
  return env.DB.prepare(`SELECT * FROM pix WHERE id = ?`).bind(id).first();
}
// aviso perdido: ao abrir o app, confere os Pix abertos dos últimos 7 dias
async function conferirAbertos(env, conta) {
  const l = (await env.DB.prepare(`SELECT id FROM pix WHERE conta = ? AND status = 'aberto' AND criado > ? ORDER BY criado DESC LIMIT 3`).bind(conta, Date.now() - 7 * DIA).all()).results;
  for (const x of l) try { await conferirPix(env, x.id); } catch (e) {}
}
async function corpo(req, max) { const t = await req.text(); if (t.length > max) throw new Erro(413, 'Grande demais para guardar'); try { return JSON.parse(t) || {}; } catch (e) { throw new Erro(400, 'Formato inválido'); } }

async function rotas(req, env, u) {
  const rota = req.method + ' ' + u.pathname;
  if (rota === 'GET /') return { ok: true, servico: 'nabucha-conta' };
  await preparar(env);
  if (rota === 'POST /mp/aviso') {
    const t = await req.text(); let b = {}; try { b = JSON.parse(t.slice(0, 4000)); } catch (e) {}
    const id = String((b.data && b.data.id) || u.searchParams.get('data.id') || u.searchParams.get('id') || '');
    if (/^\d{1,20}$/.test(id)) await conferirPix(env, id);
    return { ok: true };
  }
  if (u.pathname.startsWith('/admin/')) return admin(req, env, rota);
  if (!ORIGENS.includes(req.headers.get('Origin') || '')) throw new Erro(403, 'Origem não autorizada');
  if (rota === 'POST /entrar') {
    const d = await conferirGoogle((await corpo(req, 6000)).credential, env), t = Date.now();
    await env.DB.prepare(`INSERT INTO contas (id,email,nome,criado) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET email = excluded.email, nome = excluded.nome`).bind(d.sub, d.email, String(d.given_name || d.name || '').slice(0, 60), t).run();
    // quem apagou a conta e voltou não ganha teste novo nem perde dias pagos
    const h = await sha('nb:' + d.sub), us = await env.DB.prepare(`SELECT * FROM usados WHERE h = ?`).bind(h).first();
    if (us) await env.DB.batch([env.DB.prepare(`UPDATE contas SET teste_ate = COALESCE(teste_ate, ?), pro_ate = COALESCE(pro_ate, ?) WHERE id = ?`).bind(us.teste_ate, us.pro_ate, d.sub), env.DB.prepare(`DELETE FROM usados WHERE h = ?`).bind(h)]);
    await conferirAbertos(env, d.sub);
    const tok = hex(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.batch([env.DB.prepare(`DELETE FROM sessoes WHERE exp < ?`).bind(t), env.DB.prepare(`INSERT INTO sessoes VALUES (?,?,?)`).bind(await sha(tok), d.sub, t + DIAS_SESSAO * DIA)]);
    return { token: tok, conta: estado(await env.DB.prepare(`SELECT * FROM contas WHERE id = ?`).bind(d.sub).first()) };
  }
  const c = await logado(req, env), t = Date.now();
  if (rota === 'GET /conta') { await conferirAbertos(env, c.id); const c2 = await env.DB.prepare(`SELECT * FROM contas WHERE id = ?`).bind(c.id).first(), k = await env.DB.prepare(`SELECT versao, quando FROM copias WHERE conta = ?`).bind(c.id).first(); return { conta: estado(c2), copia: k || null }; }
  if (rota === 'POST /sair') { await env.DB.prepare(`DELETE FROM sessoes WHERE hash = ?`).bind(c._hash).run(); return { ok: true }; }
  if (rota === 'DELETE /conta') {
    if (estado(c).pago && u.searchParams.get('certeza') !== 'sim') throw new Erro(409, 'Você ainda tem dias de Pro');
    // o registro do Pix fica (obrigação fiscal); conta, e-mail e cópia saem
    await env.DB.batch(['sessoes', 'copias'].map(x => env.DB.prepare(`DELETE FROM ${x} WHERE conta = ?`).bind(c.id)).concat(env.DB.prepare(`DELETE FROM contas WHERE id = ?`).bind(c.id), env.DB.prepare(`INSERT OR REPLACE INTO usados VALUES (?,?,?)`).bind(await sha('nb:' + c.id), c.teste_ate, c.pro_ate)));
    return { ok: true };
  }
  if (rota === 'POST /teste') {
    await env.DB.prepare(`UPDATE contas SET teste_ate = ? WHERE id = ? AND teste_ate IS NULL AND pro_ate IS NULL`).bind(t + DIAS_TESTE * DIA, c.id).run();
    return { conta: estado(await env.DB.prepare(`SELECT * FROM contas WHERE id = ?`).bind(c.id).first()) };
  }
  if (rota === 'GET /copia') { const k = await env.DB.prepare(`SELECT * FROM copias WHERE conta = ?`).bind(c.id).first(); return k ? { versao: k.versao, quando: k.quando, dados: JSON.parse(k.dados) } : { versao: 0 }; }
  if (rota === 'POST /copia') {
    if (!estado(c).pro) throw new Erro(402, 'A nuvem é do Pro');
    const b = await corpo(req, MAX_COPIA), base = Number(b.base) || 0;
    if (!b.dados || typeof b.dados !== 'object') throw new Erro(400, 'Formato inválido');
    // só grava por cima da versão que o celular conhecia; senão avisa do conflito
    const r = base === 0 ? await env.DB.prepare(`INSERT INTO copias (conta,dados,versao,quando) VALUES (?,?,1,?) ON CONFLICT(conta) DO NOTHING`).bind(c.id, JSON.stringify(b.dados), t).run()
      : await env.DB.prepare(`UPDATE copias SET anterior = dados, dados = ?, versao = versao + 1, quando = ? WHERE conta = ? AND versao = ?`).bind(JSON.stringify(b.dados), t, c.id, base).run();
    if (!r.meta.changes) throw new Erro(409, 'Tem uma cópia mais nova na nuvem');
    return { versao: base + 1, quando: t };
  }
  if (rota === 'POST /pix') {
    const antes = c.pro_ate || 0; await conferirAbertos(env, c.id);
    const dep = await env.DB.prepare(`SELECT pro_ate FROM contas WHERE id = ?`).bind(c.id).first(); if ((dep.pro_ate || 0) > antes) return { pago: true };
    const ab = await env.DB.prepare(`SELECT * FROM pix WHERE conta = ? AND status = 'aberto' AND criado > ? ORDER BY criado DESC`).bind(c.id, t - 20 * 36e5).first();
    if (ab) { const x = await conferirPix(env, ab.id); if (x.status === 'aberto') return { id: x.id, codigo: x.codigo, imagem: x.imagem, preco: PRECO, manual: x.id.startsWith('NB') }; if (x.status === 'pago') return { id: x.id, pago: true }; }
    const ja = await env.DB.prepare(`SELECT 1 AS s FROM pix WHERE conta = ? AND status = 'pago'`).bind(c.id).first();
    if (!ja) { const n = await env.DB.prepare(`SELECT COUNT(DISTINCT conta) AS n FROM pix WHERE status = 'pago'`).first(); if (n.n >= Number(env.LIMITE_PAGANTES || 30)) throw new Erro(403, 'As vagas do lançamento acabaram. Logo abrimos mais!'); }
    const q = await env.DB.prepare(`SELECT COUNT(*) AS n FROM pix WHERE conta = ? AND criado > ?`).bind(c.id, t - DIA).first();
    if (q.n >= 5) throw new Erro(429, 'Muitos códigos hoje. Tente amanhã.');
    if (pixDireto(env)) {
      const id = 'NB' + hex(crypto.getRandomValues(new Uint8Array(5))).toUpperCase(), codigo = brcode(env.PIX_CHAVE, env.PIX_NOME, env.PIX_CIDADE, PRECO, id);
      await env.DB.prepare(`INSERT INTO pix (id,conta,status,criado,codigo,imagem) VALUES (?,?,'aberto',?,?,'')`).bind(id, c.id, t, codigo).run();
      return { id, codigo, imagem: '', preco: PRECO, manual: true };
    }
    const p = await mp(env, '/v1/payments', { method: 'POST', headers: { 'X-Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ transaction_amount: PRECO, description: 'Na Bucha Pro - 30 dias', payment_method_id: 'pix', external_reference: c.id, notification_url: (env.URL_PUBLICA || URL_PUB) + '/mp/aviso', payer: { email: c.email } }) });
    const d = (p.point_of_interaction || {}).transaction_data || {};
    if (!p.id || !d.qr_code) throw new Erro(502, 'O Mercado Pago não gerou o código. Tente de novo.');
    await env.DB.prepare(`INSERT INTO pix (id,conta,status,criado,codigo,imagem) VALUES (?,?,'aberto',?,?,?)`).bind(String(p.id), c.id, t, d.qr_code, d.qr_code_base64 || '').run();
    return { id: String(p.id), codigo: d.qr_code, imagem: d.qr_code_base64 || '', preco: PRECO };
  }
  if (rota === 'POST /pix/avisar') {
    const id = String((await corpo(req, 500)).id || ''), x = await env.DB.prepare(`SELECT * FROM pix WHERE id = ? AND conta = ? AND id LIKE 'NB%'`).bind(id, c.id).first();
    if (!x) throw new Erro(404, 'Pix não encontrado');
    if (x.status === 'aberto') {
      // 3 dias na confiança: só se não houver outro aviso dessa conta ainda sem pagamento confirmado
      // Tudo num pacote só: vários avisos ao mesmo tempo não somam dias mais de uma vez.
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO avisos SELECT ?1, ?2, ?3, CASE WHEN EXISTS (SELECT 1 FROM avisos a JOIN pix p ON p.id = a.id WHERE a.conta = ?2 AND p.status != 'pago') THEN 0 ELSE ?4 END WHERE NOT EXISTS (SELECT 1 FROM avisos WHERE id = ?1)`).bind(id, c.id, t, DIAS_ESPERA),
        env.DB.prepare(`UPDATE contas SET pro_ate = MAX(COALESCE(pro_ate,0), COALESCE(teste_ate,0), ?) + ? WHERE id = ? AND changes() = 1 AND EXISTS (SELECT 1 FROM avisos WHERE id = ? AND espera > 0)`).bind(t, DIAS_ESPERA * DIA, c.id, id)
      ]);
    }
    const av = await env.DB.prepare(`SELECT espera FROM avisos WHERE id = ?`).bind(id).first();
    return { ok: true, liberou: !!(av && av.espera), conta: estado(await env.DB.prepare(`SELECT * FROM contas WHERE id = ?`).bind(c.id).first()) };
  }
  if (rota === 'GET /pix') {
    const id = u.searchParams.get('id') || '', dono = await env.DB.prepare(`SELECT conta FROM pix WHERE id = ?`).bind(id).first();
    if (!dono || dono.conta !== c.id) throw new Erro(404, 'Pix não encontrado');
    const x = await conferirPix(env, id);
    return { status: x.status, conta: estado(await env.DB.prepare(`SELECT * FROM contas WHERE id = ?`).bind(c.id).first()) };
  }
  throw new Erro(404, 'Não existe');
}
export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(o) });
    try { return json(await rotas(req, env, new URL(req.url)), 200, o); }
    catch (e) { if (!(e instanceof Erro)) console.error(e); return json({ erro: e instanceof Erro ? e.message : 'Deu um problema aqui. Tente de novo.' }, e.s || 500, o); }
  }
};
