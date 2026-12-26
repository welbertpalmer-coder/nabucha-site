// amigos, quem está online e convites: node servidor-pontinho/teste-amigos.mjs [arquivo do worker]
import { createRequire } from 'module'; import fs from 'fs'; import crypto from 'crypto'; import assert from 'assert';
const { Miniflare } = createRequire(process.env.MF || import.meta.url)('miniflare');
const mf = new Miniflare({ modules: true, script: fs.readFileSync(process.argv[2] || new URL('worker.js', import.meta.url), 'utf8'), d1Databases: ['DB'] });
const P = {}; const call = async (d, m, p, b, h = {}) => { const r = await mf.dispatchFetch('http://w' + p, { method: m, headers: { Origin: 'https://nabucha.com.br', Authorization: 'Bearer ' + d, ...h }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, ...await r.json() }; };
for (const n of ['Ana', 'Beto', 'Cida', 'Estranho']) { const d = crypto.randomBytes(16).toString('hex'), r = await call(d, 'POST', '/u', { nome: n, pin: '1234' }); P[n] = { d, id: r.u.id }; }
const { Ana, Beto, Cida, Estranho } = P, g = await call(Ana.d, 'POST', '/g', { nome: 'Turma' }), H = { 'X-Chave': g.chave, 'X-Grupo': g.id }; await call(Beto.d, 'POST', '/g/entrar', null, H); await call(Cida.d, 'POST', '/g/entrar', null, H);
assert.equal((await call('a'.repeat(32), 'GET', '/a')).s, 401);
let r = await call(Ana.d, 'GET', '/a?n=1&e=1'); assert.deepEqual(r.amigos.map(x => x.nome).sort(), ['Beto', 'Cida']); assert(r.amigos.every(x => x.on === 0)); assert(!JSON.stringify(r).includes('pin'));
r = await call(Beto.d, 'GET', '/a?n=1&e=2'); assert.equal(r.amigos.find(x => x.nome === 'Ana').on, 2); r = await call(Ana.d, 'GET', '/a'); assert.equal(r.amigos.find(x => x.nome === 'Beto').on, 3);
r = await call(Beto.d, 'GET', '/a?oc=1'); r = await call(Ana.d, 'GET', '/a'); assert.equal(r.amigos.find(x => x.nome === 'Beto').on, 0);
assert.equal((await call(Estranho.d, 'GET', '/a?n=1')).amigos.length, 0); assert.equal((await call(Estranho.d, 'POST', '/a', { o: 'chamar', x: Ana.id, g: g.id })).s, 403); assert.equal((await call(Ana.d, 'POST', '/a', { o: 'chamar', x: Estranho.id, g: g.id })).s, 404);
assert.equal((await call(Ana.d, 'POST', '/a', { o: 'chamar', x: Beto.id, g: g.id, m: 'mesa1' })).s, 200); assert.equal((await call(Ana.d, 'POST', '/a', { o: 'chamar', x: Beto.id, g: g.id })).s, 429);
r = await call(Cida.d, 'GET', '/a'); assert.equal(r.conv.length, 0); r = await call(Beto.d, 'GET', '/a'); assert.equal(r.conv.length, 1); assert.deepEqual([r.conv[0].nome, r.conv[0].grupo, r.conv[0].m, r.conv[0].chave], ['Ana', 'Turma', 'mesa1', g.chave]);
await call(Beto.d, 'POST', '/a', { o: 'resposta', x: Ana.id, sim: 1 }); r = await call(Beto.d, 'GET', '/a'); assert.equal(r.conv.length, 0); r = await call(Ana.d, 'GET', '/a'); assert.deepEqual(r.resp, [{ para: Beto.id, r: 1 }]); r = await call(Ana.d, 'GET', '/a'); assert.equal(r.resp.length, 0);
await call(Beto.d, 'GET', '/a?n=1'); await call(Beto.d, 'POST', '/a', { o: 'tirar', x: Ana.id }); r = await call(Beto.d, 'GET', '/a?n=1'); assert(!r.amigos.some(x => x.nome === 'Ana')); assert.equal((await call(Ana.d, 'POST', '/a', { o: 'chamar', x: Beto.id, g: g.id })).s, 200); r = await call(Beto.d, 'GET', '/a'); assert.equal(r.conv.length, 0);
await call(Ana.d, 'DELETE', '/g', null, H); r = await call(Ana.d, 'GET', '/a?n=1'); assert.equal(r.amigos.length, 2); await call(Cida.d, 'DELETE', '/u'); r = await call(Ana.d, 'GET', '/a'); assert.deepEqual(r.amigos.map(x => x.nome), ['Beto']);
console.log('amigos ok'); await mf.dispose(); process.exit(0);
