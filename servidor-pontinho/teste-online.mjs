// partidas online inteiras pela API: node servidor-pontinho/teste-online.mjs [arquivo do worker]
import { createRequire } from 'module'; import fs from 'fs'; import crypto from 'crypto'; import assert from 'assert';
const { Miniflare } = createRequire(process.env.MF || import.meta.url)('miniflare'), aqui = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const mf = new Miniflare({ modules: true, script: fs.readFileSync(process.argv[2] || new URL('worker.js', import.meta.url), 'utf8'), d1Databases: ['DB'] });
const { Mesa, Batida, Motor } = new Function(aqui('../pontinho/motor.js') + aqui('../pontinho/cartas.js') + aqui('../pontinho/batida.js') + ';return{Mesa,Batida,Motor}')();
const id = () => crypto.randomBytes(5).toString('hex'); let ch = '', gid = '';
const call = async (d, m, p, b) => { const r = await mf.dispatchFetch('http://w' + p, { method: m, headers: { Origin: 'https://nabucha.com.br', Authorization: 'Bearer ' + d, 'X-Chave': ch, 'X-Grupo': gid }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, ...await r.json() }; };
const op = (d, o, x = {}) => call(d, 'POST', '/g/op', { ops: [{ id: id(), o, m: 'mesa1', ...x }] });
const T = []; for (const n of ['Ana', 'Beto', 'Cida']) { const d = crypto.randomBytes(16).toString('hex'); await call(d, 'POST', '/u', { nome: n, pin: '1234' }); T.push({ d }); }
let r = await call(T[0].d, 'POST', '/g', { nome: 'x' }); ch = r.chave; gid = r.id; T[0].j = r.g.jog[0].id; for (const [i, j] of [[1, 'bbbb'], [2, 'cccc']]) { await call(T[i].d, 'POST', '/g/entrar'); await op(T[i].d, 'jogador', { j, nome: 'J' + i, sou: 1 }); T[i].j = j; }
await op(T[0].d, 'mesa', { nome: 'M' }); r = await op(T[0].d, 'iniciar', { p: id(), jog: T.map(x => x.j), on: 1, cfg: { limite: 100, voltas: 0, esp: { on: true, tipos: ['mao', 'limpa'], bonus: 'dobra' } } }); const p = r.g.mesas[0].partida.id; assert.equal(r.g.mesas[0].partida.on, 1);
const vis = crypto.randomBytes(16).toString('hex'); r = await call(vis, 'GET', '/j?p=' + p); assert.equal(r.s, 401);
let falou = 0, jogadas = 0, rodadas = 0, fora = 0; const ver = i => call(T[i].d, 'GET', '/j?p=' + p + '&v=-1'), faz = async (i, o) => { jogadas++; return call(T[i].d, 'POST', '/j', { p, o }); };
const par = await Promise.all([ver(0), ver(1), ver(2)]); assert.deepEqual(par.map(x => x.h.mao.length), [9, 9, 9]); assert.equal(par[0].h.monte, 81); assert(!JSON.stringify(par[0]).includes('"maos"')); assert(!JSON.stringify(par[0].h).includes('"foto"')); assert.equal((await call(T[0].d, 'GET', '/j?p=' + p + '&v=' + par[0].v)).h, undefined);
{ const e = T.findIndex(x => x.j !== par[0].h.vez), q = await faz(e, { a: 'comprar' }); assert.equal(q.s, 400); assert.match(q.erro, /vez/); }
for (let n = 0; n < 1500; n++) {
  const g = await call(T[0].d, 'GET', '/g?v=-1'), P = g.g.mesas[0].partida; if (P.fim) { const z = await call(T[0].d, 'GET', '/j?p=' + p + '&v=-1'); assert.equal(z.h, null); assert.equal(z.fim, 1); assert.equal(g.g.hist.length, 1); console.log('fim', Motor.calc(P).lista.map(x => x.pts), 'rodadas', P.ev.length); break; }
  let a = await ver(0), H = a.h; const vz = T.findIndex(x => x.j === H.vez); H = (await ver(vz)).h; let top = H.lixo[0], ok = 0;
  if (top && top !== 'X') for (let i = 0; i < 3 && !ok; i++) { const h = (await ver(i)).h; if (!h.mao || h.de === T[i].j || h.mao.length < 2) continue; const b = Batida.achar([...h.mao, top], h.jogos, top); if (b) { const q = await faz(i, { a: 'bater', ps: b.ps, d: b.d, fora: 1 }); assert.equal(q.s, 200, q.erro); assert(q.acabou); fora++; ok = 1; } } if (ok) { rodadas++; continue; }
  let q = await faz(vz, { a: 'comprar' }); assert.equal(q.s, 200, q.erro); let m = q.h.mao; assert.equal(m.length, H.mao.length + 1); const b = Batida.achar(m, q.h.jogos); if (b) { q = await faz(vz, { a: 'bater', ps: b.ps, d: b.d }); assert.equal(q.s, 200, q.erro); rodadas++; continue; }
  let mex = 1; while (mex) { mex = 0; for (let i = 0; i < m.length && !mex; i++) for (let j = i + 1; j < m.length && !mex; j++) for (let k = j + 1; k < m.length && !mex; k++) if (Mesa.montar([m[i], m[j], m[k]])) { q = await faz(vz, { a: 'baixar', c: [m[i], m[j], m[k]] }); assert.equal(q.s, 200, q.erro); m = q.h.mao; mex = 1; if (q.acabou) break; } if (q.acabou) break; } if (q.acabou) { rodadas++; continue; }
  const c = m.filter(x => x !== 'X').sort((x, y) => Mesa.val(y) - Mesa.val(x))[0] || 'X'; q = await faz(vz, { a: 'descartar', c }); assert.equal(q.s, 200, q.erro); if (q.acabou) rodadas++;
  if (n % 40 === 0) { q = await faz(n / 40 % 3, { a: 'falar', x: ' Oi ' + 'a'.repeat(90) }); if (q.s === 200) { falou++; assert.equal(q.h.chat.at(-1).x.length, 60); } else assert.match(q.erro, /Calma/); }
  if (n === 5) { const [x, y] = await Promise.all([faz(0, { a: 'comprar' }), faz(0, { a: 'comprar' })]); assert(x.s !== 200 || y.s !== 200); const z = (await ver(0)).h; if (z.vez === T[0].j && z.fase === 'joga') await faz(0, { a: 'descartar', c: z.mao.find(c => c !== 'X') }); }
}
console.log('online ok', { jogadas, rodadas, fora, falou }); await mf.dispose(); process.exit(0);
