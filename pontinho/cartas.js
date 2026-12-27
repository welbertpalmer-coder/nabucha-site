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
