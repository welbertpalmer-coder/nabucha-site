// Na Bucha — servidor do áudio (Cloudflare Worker, plano grátis)
// Recebe o áudio do orçamento (WAV 16 kHz), transcreve com Whisper e extrai os campos com Llama.
// Nada é guardado: o áudio e o texto só passam por aqui e voltam para o celular.
// Rota /registro: guarda uso anônimo, erros e comentários do site no banco D1 (binding DB).
// Rota /registro/media?vid=CODIGO: média de preços da cidade, só para quem compartilhou os próprios preços.
// Rota /registro/relatorio?k=CHAVE: resumo para o Claude ler (CHAVE_RELATORIO é um segredo do Worker).
// Cidade e estado vêm da Cloudflare (aproximados, pela rede da pessoa). O IP nunca é guardado.

const ORIGENS = ['https://nabucha.com.br', 'https://www.nabucha.com.br', 'http://localhost:8080'];
const MAX_BYTES = 6 * 1024 * 1024; // ~3 min de WAV 16 kHz mono

const SCHEMA = {
  type: 'object',
  properties: {
    cliente_nome: { type: 'string' },
    cliente_local: { type: 'string' },
    modo: { type: 'string', enum: ['', 'custo', 'diaria', 'm2', 'fechado'] },
    dias: { type: ['number', 'null'] },
    ajudantes: { type: ['integer', 'null'] },
    comodos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nome: { type: 'string' },
          largura: { type: ['number', 'null'] },
          comprimento: { type: ['number', 'null'] },
          pe_direito: { type: ['number', 'null'] },
          area_paredes: { type: ['number', 'null'] },
          area_teto: { type: ['number', 'null'] },
          pintar_teto: { type: ['boolean', 'null'] },
          portas: { type: ['integer', 'null'] },
          janelas: { type: ['integer', 'null'] }
        },
        required: ['nome', 'largura', 'comprimento', 'pe_direito', 'area_paredes', 'area_teto', 'pintar_teto', 'portas', 'janelas']
      }
    },
    situacoes: { type: 'array', items: { type: 'string', enum: ['repintura', 'cor', 'forte', 'novo', 'esfarela'] } },
    reparos: { type: 'array', items: { type: 'string', enum: ['mofo', 'furos', 'trinca', 'descasca', 'infil'] } },
    acabamento: { type: 'string', enum: ['', 'fosco', 'acet', 'semi', 'brilho'] },
    massa_corrida: { type: 'boolean' },
    textura: { type: 'boolean' },
    prazo: { type: 'string' },
    obs: { type: 'string' }
  },
  required: ['cliente_nome', 'cliente_local', 'modo', 'dias', 'ajudantes', 'comodos', 'situacoes', 'reparos', 'acabamento', 'massa_corrida', 'textura', 'prazo', 'obs']
};

const SISTEMA = `Você recebe a transcrição de um áudio de um pintor brasileiro descrevendo um serviço para orçar.
Extraia os dados e responda SÓ com JSON no formato pedido. Regras:
- Medidas em metros, como número (ponto decimal). "três e meio" = 3.5; "3 e 20" ou "três vinte" = 3.2; "2,60" = 2.6; "350" falando de cômodo = 3.5.
- "quarto 3 por 4" = largura 3, comprimento 4. Se ele der a área em m² ("40 metros de parede"), use area_paredes/area_teto e deixe largura e comprimento null.
- Um item em "comodos" para cada cômodo ou ambiente citado (sala, quarto, cozinha, banheiro, área externa, muro, fachada...). Use o nome que ele usou ("quarto da menina"). Não invente medida: o que ele não disse fica null.
- pintar_teto: true se disse que pinta o teto, false se disse que não, null se não falou.
- situacoes: repintura (mesma cor), cor (mudar de cor), forte (cor forte/escura), novo (reboco novo), esfarela (parede esfarelando, caiada, pó).
- reparos: mofo, furos (furos de parafuso, buchas), trinca (trinca, rachadura), descasca (descascando, bolhas), infil (infiltração, umidade).
- acabamento: fosco, acet (acetinado), semi (semibrilho), brilho. Vazio se não falou.
- massa_corrida true se falou em massa corrida ou emassamento; textura true se falou em textura ou grafiato.
- modo: diaria se ele cobra por dia/diária; m2 se cobra por metro; fechado se falou de preço fechado/empreitada; custo se falou em custo mais lucro; vazio se não falou.
- dias: quantos dias de serviço ele disse (número) ou null. ajudantes: quantos ajudantes ou null.
- cliente_nome: nome do cliente se citado ("dona Marta"). cliente_local: bairro ou endereço se citado. Nunca coloque nome de cômodo como cliente.
- prazo: prazo dito em texto curto ou vazio. obs: qualquer outra informação útil ao orçamento, curta, ou vazio.`;

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ORIGENS.includes(origin) ? origin : ORIGENS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}
const json = (obj, status, origin) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) } });

function b64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function pegarJson(txt) {
  if (txt && typeof txt === 'object') return txt;
  const m = String(txt || '').match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : null;
}

// ---------- REGISTRO DE USO, ERROS E COMENTÁRIOS ----------
const TIPOS = ['ev', 'erro', 'coment'];
const corta = (v, n) => (v == null ? '' : String(v)).slice(0, n);
let tabelaPronta = false;
async function tabela(db) {
  if (tabelaPronta) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT NOT NULL, tipo TEXT NOT NULL, nome TEXT, pagina TEXT,
    detalhe TEXT, nota INTEGER, contato TEXT, vid TEXT, sid TEXT, versao TEXT, aparelho TEXT)`).run();
  const cols = (await db.prepare(`PRAGMA table_info(registros)`).all()).results.map(c => c.name);
  for (const c of ['cidade', 'uf', 'pais', 'origem', 'lat', 'lon']) if (!cols.includes(c)) await db.prepare(`ALTER TABLE registros ADD COLUMN ${c} TEXT`).run();
  tabelaPronta = true;
}
async function registrar(req, env, origin) {
  if (!env.DB) return json({ erro: 'Banco não ligado' }, 503, origin);
  const txt = await req.text();
  if (txt.length > 4000) return json({ erro: 'Grande demais' }, 413, origin);
  let lista;
  try { lista = JSON.parse(txt); } catch (e) { return json({ erro: 'Formato inválido' }, 400, origin); }
  if (!Array.isArray(lista)) lista = [lista];
  lista = lista.filter(r => r && TIPOS.includes(r.t)).slice(0, 20);
  // Só conta gente de verdade no Brasil: robô e visita de fora não entram. Comentário entra sempre.
  // (aprovado em 23/11/2026 e reposto no painel em 17/12/2026; aqui para o próximo envio não apagar)
  const robo = /bot|crawl|spider|slurp|facebookexternalhit|headless|lighthouse|preview/i.test(req.headers.get('User-Agent') || '');
  if (robo || (req.cf && req.cf.country && req.cf.country !== 'BR')) lista = lista.filter(r => r.t === 'coment');
  if (!lista.length) return json({ ok: true, n: 0 }, 200, origin);
  await tabela(env.DB);
  const vid = corta(lista[0].vid, 12);
  // anti-abuso: no máximo 120 registros por visitante a cada 10 minutos
  const q = await env.DB.prepare(`SELECT COUNT(*) AS n FROM registros WHERE vid = ? AND quando > datetime('now','-10 minutes')`).bind(vid).first();
  if (q && q.n > 120) return json({ ok: true, n: 0, limite: true }, 200, origin);
  const agora = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const cf = req.cf || {};
  const cidade = corta(cf.city, 60), uf = corta(cf.regionCode || cf.region, 10), pais = corta(cf.country, 4);
  // ponto aproximado da cidade (1 casa decimal, ~10 km), só para o mapa da média
  const um = v => (isFinite(Number(v)) && v !== null && v !== '' ? (Math.round(Number(v) * 10) / 10).toFixed(1) : null);
  const lat = um(cf.latitude), lon = um(cf.longitude);
  const ins = env.DB.prepare(`INSERT INTO registros (quando,tipo,nome,pagina,detalhe,nota,contato,vid,sid,versao,aparelho,cidade,uf,pais,origem,lat,lon) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  await env.DB.batch(lista.map(r => {
    const nota = Number.isInteger(r.nota) && r.nota >= 1 && r.nota <= 5 ? r.nota : null;
    return ins.bind(agora, r.t, corta(r.n, 40), corta(r.p, 40), corta(r.d, r.t === 'coment' ? 1000 : 300), nota,
      r.t === 'coment' ? corta(r.contato, 40) : '', vid, corta(r.sid, 10), corta(r.v, 20), corta(r.a, 60),
      cidade, uf, pais, corta(r.o, 30), r.t === 'ev' && r.n === 'precos-compartilhados' ? lat : null, r.t === 'ev' && r.n === 'precos-compartilhados' ? lon : null);
  }));
  // limpeza: apaga o que tiver mais de 180 dias (de vez em quando)
  if (Math.random() < 0.02) await env.DB.prepare(`DELETE FROM registros WHERE quando < datetime('now','-180 days')`).run();
  return json({ ok: true, n: lista.length }, 200, origin);
}
async function relatorio(url, env, origin) {
  if (!env.DB || !env.CHAVE_RELATORIO || url.searchParams.get('k') !== env.CHAVE_RELATORIO) return json({ erro: 'Sem acesso' }, 403, origin);
  await tabela(env.DB);
  const dias = Math.min(180, Math.max(1, parseInt(url.searchParams.get('dias') || '7', 10) || 7));
  const desde = `datetime('now','-${dias} days')`;
  const tudo = async sql => (await env.DB.prepare(sql).all()).results;
  const funil = await tudo(`SELECT nome, detalhe, pagina, COUNT(DISTINCT vid) AS pessoas, COUNT(*) AS vezes FROM registros WHERE tipo='ev' AND quando > ${desde} GROUP BY nome, detalhe, pagina ORDER BY pagina, pessoas DESC`);
  const porDia = await tudo(`SELECT substr(quando,1,10) AS dia, COUNT(DISTINCT vid) AS pessoas FROM registros WHERE quando > ${desde} GROUP BY dia ORDER BY dia`);
  const erros = await tudo(`SELECT nome, pagina, detalhe, COUNT(*) AS vezes, COUNT(DISTINCT vid) AS pessoas, MAX(quando) AS ultimo, MAX(aparelho) AS aparelho FROM registros WHERE tipo='erro' AND quando > ${desde} GROUP BY nome, pagina, detalhe ORDER BY vezes DESC LIMIT 50`);
  const comentarios = await tudo(`SELECT quando, pagina, nome, detalhe, nota, contato, aparelho FROM registros WHERE tipo='coment' AND quando > ${desde} ORDER BY quando DESC LIMIT 100`);
  const aparelhos = await tudo(`SELECT aparelho, COUNT(DISTINCT vid) AS pessoas FROM registros WHERE quando > ${desde} GROUP BY aparelho ORDER BY pessoas DESC LIMIT 15`);
  // onde estão: cidade/UF (pessoas distintas)
  const cidades = await tudo(`SELECT cidade, uf, pais, COUNT(DISTINCT vid) AS pessoas FROM registros WHERE quando > ${desde} AND cidade IS NOT NULL GROUP BY cidade, uf, pais ORDER BY pessoas DESC LIMIT 30`);
  // de onde vieram e quantos chegaram a mandar orçamento no WhatsApp
  const origens = await tudo(`SELECT COALESCE(NULLIF(origem,''),'?') AS origem, COUNT(DISTINCT vid) AS pessoas,
    COUNT(DISTINCT CASE WHEN nome='whatsapp-enviou' THEN vid END) AS enviaram,
    COUNT(DISTINCT CASE WHEN nome='lista-entrou' THEN vid END) AS entraram_lista
    FROM registros WHERE quando > ${desde} GROUP BY 1 ORDER BY pessoas DESC`);
  // quando usam (horário de Brasília): dia da semana 0=domingo e hora
  const horarios = await tudo(`SELECT strftime('%w', datetime(quando,'-3 hours')) AS dia_semana, strftime('%H', datetime(quando,'-3 hours')) AS hora, COUNT(DISTINCT vid) AS pessoas FROM registros WHERE tipo='ev' AND nome='abriu' AND quando > ${desde} GROUP BY 1,2 ORDER BY pessoas DESC LIMIT 30`);
  // voltam a usar? pessoas por número de dias diferentes em que abriram o orçamento
  const retorno = await tudo(`SELECT dias_uso, COUNT(*) AS pessoas FROM (SELECT vid, COUNT(DISTINCT substr(quando,1,10)) AS dias_uso FROM registros WHERE pagina='orcamento' AND quando > ${desde} GROUP BY vid) GROUP BY dias_uso ORDER BY dias_uso`);
  return json({ dias, gerado: new Date().toISOString(), por_dia: porDia, funil, erros, comentarios, aparelhos, cidades, origens, horarios, retorno }, 200, origin);
}

// Média da cidade: usa o último envio de cada pintor que escolheu compartilhar (e não desistiu depois).
const MIN_MEDIA = 3; // só mostra a média com pelo menos 3 pintores na cidade
const numBR = v => { const t = String(v == null ? '' : v).trim().replace(/\s|R\$/g, ''); if (!t) return NaN;
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return isFinite(n) && n > 0 ? n : NaN; };
const normCid = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
async function media(url, env, origin) {
  if (!env.DB) return json({ erro: 'Banco não ligado' }, 503, origin);
  await tabela(env.DB);
  const vid = corta(url.searchParams.get('vid'), 12);
  if (!vid) return json({ erro: 'Sem código' }, 400, origin);
  const rows = (await env.DB.prepare(`SELECT r.vid, r.nome, r.detalhe, r.cidade, r.uf, r.lat, r.lon FROM registros r JOIN (
      SELECT vid, MAX(id) AS id FROM registros WHERE tipo='ev' AND nome IN ('precos-compartilhados','media-nao') GROUP BY vid
    ) u ON u.id = r.id`).all()).results;
  const lista = [];
  for (const r of rows) {
    if (r.nome !== 'precos-compartilhados') continue;
    let d = {}; try { d = JSON.parse(r.detalhe || '{}'); } catch (e) {}
    const cid = normCid(d.c) || normCid(r.cidade);
    lista.push({ vid: r.vid, cid, nomeCid: String(d.c || r.cidade || '').slice(0, 40), metodo: ['custo', 'diaria', 'm2', 'fechado'].includes(d.m) ? d.m : 'custo', diaria: numBR(d.d), m2: numBR(d.sv && d.sv.pint), lucro: numBR(d.l), lat: r.lat == null ? null : Number(r.lat), lon: r.lon == null ? null : Number(r.lon) });
  }
  const eu = lista.find(x => x.vid === vid);
  if (!eu) return json({ erro: 'Só para quem compartilha os próprios preços', compartilha: false }, 403, origin);
  // A média é separada pelo jeito de cobrar: cada pintor só vê (e só entra) na média do mesmo jeito que ele cobra.
  const grupo = (eu.cid ? lista.filter(x => x.cid === eu.cid) : [eu]).filter(x => x.metodo === eu.metodo);
  const med = k => { const v = grupo.map(x => x[k]).filter(n => !isNaN(n)); return v.length >= MIN_MEDIA ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) / 100 : null; };
  const CAMPOS = { custo: ['diaria', 'lucro'], diaria: ['diaria'], m2: ['m2'], fechado: ['diaria'] };
  const n = grupo.length, pronto = n >= MIN_MEDIA, valores = {};
  if (pronto) for (const k of CAMPOS[eu.metodo]) valores[k] = med(k);
  // pontos do mapa: só cidades (coordenada aproximada), nunca endereço; somados por ponto
  const mapa = {};
  for (const x of lista) if (x.lat != null && x.lon != null) { const k = x.lat + ',' + x.lon; mapa[k] = (mapa[k] || 0) + 1; }
  const pontos = Object.entries(mapa).map(([k, q]) => { const [a, b] = k.split(',').map(Number); return [a, b, q]; });
  return json({ cidade: eu.nomeCid, metodo: eu.metodo, pintores: n, minimo: MIN_MEDIA, pronto, valores, pontos, eu: eu.lat != null ? [eu.lat, eu.lon] : null }, 200, origin);
}

// ---------- BOT DO WHATSAPP (API oficial da Meta) ----------
// Segredos do Worker: WA_TOKEN (acesso), WA_APP_SECRET (confere que o aviso veio da Meta), WA_VERIFY (senha do cadastro do webhook).
// O áudio não é guardado. O orçamento montado fica 7 dias, só para abrir no app por um link secreto. O telefone não é guardado.
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const enc = t => new TextEncoder().encode(t);
let zapPronto = false;
async function zapTabelas(db) {
  if (zapPronto) return;
  await db.batch([`CREATE TABLE IF NOT EXISTS zap_msgs (id TEXT PRIMARY KEY, quem TEXT, quando INTEGER)`, `CREATE TABLE IF NOT EXISTS zap_orc (id TEXT PRIMARY KEY, dados TEXT, texto TEXT, quando INTEGER)`, `CREATE INDEX IF NOT EXISTS zap_quem ON zap_msgs (quem, quando)`].map(x => db.prepare(x)));
  zapPronto = true;
}
async function assinaturaOk(corpo, cab, segredo) {
  const m = /^sha256=([0-9a-f]{64})$/.exec(cab || '');
  if (!m || !segredo) return false;
  const k = await crypto.subtle.importKey('raw', enc(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', k, Uint8Array.from(m[1].match(/../g), x => parseInt(x, 16)), enc(corpo));
}
const graph = env => (env.WA_URL || 'https://graph.facebook.com/v23.0');
async function zapEnviar(env, fone, para, texto, link) {
  const c = link ? { type: 'interactive', interactive: { type: 'cta_url', body: { text: texto.slice(0, 1000) }, action: { name: 'cta_url', parameters: { display_text: 'Ver meu orçamento', url: link } } } } : { type: 'text', text: { body: texto.slice(0, 1000) } };
  const r = await fetch(`${graph(env)}/${fone}/messages`, { method: 'POST', headers: { authorization: 'Bearer ' + env.WA_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', to: para, ...c }) });
  if (!r.ok) console.error('zap: envio falhou', r.status);
}
function zapResumo(d) {
  const L = [], s = v => String(v == null ? '' : v).trim(), pl = (n, a, b) => String(n).replace('.', ',') + ' ' + (n === 1 ? a : b);
  if (s(d.cliente_nome)) L.push('Cliente: ' + s(d.cliente_nome).slice(0, 60));
  if (d.dias > 0) L.push(pl(d.dias, 'dia', 'dias') + (d.ajudantes > 0 ? ' com ' + pl(d.ajudantes, 'ajudante', 'ajudantes') : ''));
  if ((d.comodos || []).length) L.push((d.comodos || []).slice(0, 6).map(c => s(c.nome).slice(0, 30)).filter(Boolean).join(', '));
  return L;
}
const ZAP_OI = 'Fala, pintor! Aqui é o Na Bucha. 🎨\n\nMe manda um *áudio* contando o serviço e eu monto o orçamento. Por exemplo:\n\n"Casa da Dona Marta, 4 dias, eu e um ajudante, sala e dois quartos."';
async function zapMensagem(env, fone, m) {
  if (!m.id || !/^\d{6,20}$/.test(m.from || '')) return;
  await zapTabelas(env.DB);
  const t = Date.now(), quem = hex(await crypto.subtle.digest('SHA-256', enc('nb:' + env.WA_APP_SECRET + m.from)));
  // a Meta pode repetir o mesmo aviso: só atende uma vez
  const novo = await env.DB.prepare(`INSERT OR IGNORE INTO zap_msgs VALUES (?,?,?)`).bind(m.id, quem, t).run();
  if (!novo.meta.changes) return;
  const n = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM zap_msgs WHERE quem = ? AND quando > ?`).bind(quem, t - 864e5).first()).n;
  if (n > 30) { if (n === 31) await zapEnviar(env, fone, m.from, 'Por hoje deu o limite de mensagens. Amanhã a gente continua!'); return; }
  if (Math.random() < 0.05) await env.DB.batch([env.DB.prepare(`DELETE FROM zap_msgs WHERE quando < ?`).bind(t - 2 * 864e5), env.DB.prepare(`DELETE FROM zap_orc WHERE quando < ?`).bind(t - 7 * 864e5)]);
  try {
    let texto = '';
    if (m.type === 'audio' && m.audio && /^\d+$/.test(m.audio.id || '')) {
      const h = { authorization: 'Bearer ' + env.WA_TOKEN }, info = await (await fetch(`${graph(env)}/${m.audio.id}`, { headers: h })).json();
      if (!info.url) throw new Error('sem audio');
      if (info.file_size > MAX_BYTES) { await zapEnviar(env, fone, m.from, 'Esse áudio ficou comprido. Manda um de até 3 minutos?'); return; }
      const a = await fetch(info.url, { headers: { ...h, 'user-agent': 'nabucha/1.0' } });
      if (!a.ok) throw new Error('audio ' + a.status);
      texto = await transcrever(env, await a.arrayBuffer());
      if (!texto) { await zapEnviar(env, fone, m.from, 'Não consegui entender o áudio. Manda de novo, mais perto do celular?'); return; }
    } else if (m.type === 'text' && m.text && String(m.text.body || '').trim().length >= 25) texto = String(m.text.body).slice(0, 2000);
    else { await zapEnviar(env, fone, m.from, ZAP_OI); return; }
    const d = await extrair(env, texto), L = d ? zapResumo(d) : [];
    if (!L.length) { await zapEnviar(env, fone, m.from, 'Ouvi, mas não achei os dados do serviço. Me fala o cliente, quantos dias leva e o que vai pintar.'); return; }
    const id = hex(crypto.getRandomValues(new Uint8Array(16)));
    await env.DB.prepare(`INSERT INTO zap_orc VALUES (?,?,?,?)`).bind(id, JSON.stringify(d), texto.slice(0, 3000), t).run();
    await zapEnviar(env, fone, m.from, 'Entendi assim:\n\n• ' + L.join('\n• ') + '\n\nAbra para conferir o preço e mandar para o cliente.', 'https://nabucha.com.br/orcamento/?zap=' + id + '&utm_source=zap');
  } catch (e) { console.error('zap', String(e).slice(0, 200)); await zapEnviar(env, fone, m.from, 'Deu um problema aqui. Manda de novo daqui a pouco?'); }
}
async function zap(req, env, ctx, url) {
  if (req.method === 'GET') return env.WA_VERIFY && url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === env.WA_VERIFY ? new Response(String(url.searchParams.get('hub.challenge') || '').replace(/\D/g, '')) : new Response('não', { status: 403 });
  const corpo = await req.text();
  if (corpo.length > 200000 || !await assinaturaOk(corpo, req.headers.get('X-Hub-Signature-256'), env.WA_APP_SECRET)) return new Response('não', { status: 403 });
  let b = {}; try { b = JSON.parse(corpo); } catch (e) {}
  for (const en of b.entry || []) for (const ch of en.changes || []) { const v = ch.value || {}, f = (v.metadata || {}).phone_number_id; if (/^\d+$/.test(f || '')) for (const m of v.messages || []) ctx.waitUntil(zapMensagem(env, f, m)); }
  return new Response('ok');
}
async function transcrever(env, buf) {
  const t = await env.AI.run('@cf/openai/whisper-large-v3-turbo', {
    audio: b64(buf), language: 'pt', vad_filter: true,
    initial_prompt: 'Orçamento de pintura: quarto, sala, cozinha, pé-direito, demãos, massa corrida, textura, selador, mofo, trinca, diária.'
  });
  return (t && t.text || '').trim();
}
async function extrair(env, texto) {
  const r = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
    messages: [{ role: 'system', content: SISTEMA }, { role: 'user', content: texto }],
    response_format: { type: 'json_schema', json_schema: SCHEMA },
    max_tokens: 1200, temperature: 0
  });
  return pegarJson(r && r.response);
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (url.pathname === '/zap') return zap(req, env, ctx, url);
    if (url.pathname === '/zap/orc' && req.method === 'GET') {
      if (!ORIGENS.includes(origin)) return json({ erro: 'Origem não autorizada' }, 403, origin);
      const id = url.searchParams.get('id') || '';
      if (!/^[0-9a-f]{32}$/.test(id)) return json({ erro: 'Link inválido' }, 400, origin);
      await zapTabelas(env.DB);
      const o = await env.DB.prepare(`SELECT * FROM zap_orc WHERE id = ? AND quando > ?`).bind(id, Date.now() - 7 * 864e5).first();
      return o ? json({ dados: JSON.parse(o.dados), texto: o.texto }, 200, origin) : json({ erro: 'Esse link venceu. Mande o áudio de novo no WhatsApp.' }, 404, origin);
    }
    if (url.pathname === '/registro/media' && req.method === 'GET') {
      if (!ORIGENS.includes(origin)) return json({ erro: 'Origem não autorizada' }, 403, origin);
      try { return await media(url, env, origin); }
      catch (e) { return json({ erro: 'Falha na média', detalhe: String(e).slice(0, 200) }, 500, origin); }
    }
    if (url.pathname === '/registro/relatorio' && req.method === 'GET') {
      try { return await relatorio(url, env, origin); }
      catch (e) { return json({ erro: 'Falha no relatório', detalhe: String(e).slice(0, 200) }, 500, origin); }
    }
    if (url.pathname === '/registro') {
      if (req.method !== 'POST') return json({ erro: 'Método não aceito' }, 405, origin);
      if (!ORIGENS.includes(origin)) return json({ erro: 'Origem não autorizada' }, 403, origin);
      try { return await registrar(req, env, origin); }
      catch (e) { return json({ erro: 'Falha ao guardar', detalhe: String(e).slice(0, 200) }, 500, origin); }
    }
    if (req.method === 'GET') return json({ ok: true, servico: 'nabucha-audio' }, 200, origin);
    if (req.method !== 'POST') return json({ erro: 'Método não aceito' }, 405, origin);
    if (!ORIGENS.includes(origin)) return json({ erro: 'Origem não autorizada' }, 403, origin);

    const buf = await req.arrayBuffer();
    if (!buf.byteLength) return json({ erro: 'Áudio vazio' }, 400, origin);
    if (buf.byteLength > MAX_BYTES) return json({ erro: 'Áudio longo demais (máx. ~3 min)' }, 413, origin);

    let texto = '';
    try {
      texto = await transcrever(env, buf);
    } catch (e) {
      return json({ erro: 'Não consegui ouvir o áudio agora', detalhe: String(e).slice(0, 200) }, 502, origin);
    }
    if (!texto) return json({ erro: 'Não entendi nada no áudio. Fale mais perto do celular.' }, 422, origin);

    let dados = null;
    try {
      dados = await extrair(env, texto);
    } catch (e) {
      return json({ texto, erro: 'Ouvi o áudio, mas não consegui organizar os dados', detalhe: String(e).slice(0, 200) }, 502, origin);
    }
    if (!dados) return json({ texto, erro: 'Ouvi o áudio, mas não consegui organizar os dados' }, 502, origin);
    return json({ texto, dados }, 200, origin);
  }
};
