// Procura um jeito de bater com a mão inteira. Só no celular: devolve os passos e o servidor confere cada um.
const Batida = (() => {
  const X = Mesa.X;
  function achar(mao, jogos, usar) { // usar: carta do lixo que precisa entrar num jogo
    let n = 0; const vistos = new Set(), pr = c => c === X ? 99 : Mesa.nai(c).charCodeAt(0) * 20 + Mesa.num(c);
    const chave = (m, g, d) => [...m].sort().join() + '|' + g.map(x => (x.i || '') + x.c.join('') + (x.f || '')).join('/') + '|' + (d ? 1 : 0);
    function ir(m, g, d, ps, deve) {
      if (!m.length) return deve ? null : { ps, d }; if (n++ > 6000) return null; const k = chave(m, g, d) + (deve || ''); if (vistos.has(k)) return null; vistos.add(k);
      const nat = m.filter(c => c !== X).sort((a, b) => pr(a) - pr(b)), nx = m.length - nat.length;
      if (!nat.length) { for (let i = 0; i < g.length; i++) { const q = Mesa.juntar(g[i], [X], true); if (q) { const r = ir(m.slice(1), g.map((y, z) => z === i ? { ...y, ...q } : y), d, [...ps, { a: 'encaixar', k: g[i].k, c: [X] }], deve); if (r) return r; } } return !d && m.length === 1 && !deve ? { ps, d: X } : null; }
      const c = deve || nat[0], tenta = (cs, a, i, q) => { if (a !== 'trocar' && q.t === 's' && cs.includes(X) && ps.some(o => o.a === 'trocar')) q = { ...q, f: q.c.map((_, z) => q.i + z) }; const r = Mesa.tirar(m, cs); if (!r) return null; const dv = deve && cs.includes(deve) ? null : deve; if (a === 'baixar') return ir(r, [...g, { k: 'n' + (ps.length), ...q }], d, [...ps, { a, c: cs, q: 'n' + ps.length }], dv); return ir(a === 'trocar' ? [...r, X] : r, g.map((y, z) => z === i ? { ...y, ...q } : y), d, [...ps, { a, k: g[i].k, c: cs }], dv); };
      // trincas com a carta
      const mesmo = nat.filter(y => Mesa.num(y) === Mesa.num(c)), i0 = mesmo.indexOf(c), out = mesmo.filter((_, i) => i !== i0), feitos = new Set();
      for (let b = 0; b < 1 << out.length; b++) { const s = [c, ...out.filter((_, i) => b >> i & 1)]; for (const cs of [s]) { const id = [...cs].sort().join(); if (feitos.has(id)) continue; feitos.add(id); const q = Mesa.montar(cs, true); if (q && q.t === 't') { const r = tenta(cs, 'baixar', 0, q); if (r) return r; } } }
      // sequências com a carta: percorre os trechos possíveis, com coringa onde faltar
      const np = nat.filter(y => Mesa.nai(y) === Mesa.nai(c)), em = p => np.find(y => Mesa.num(y) === (p === 14 ? 1 : p)), trecho = (a, b) => { const cs = []; let x = 0; for (let p = a; p <= b; p++) { const y = em(p); if (y) cs.push(y); else { cs.push(X); x++; } } return x <= nx ? cs : null; };
      for (const p of Mesa.num(c) === 1 ? [1, 14] : [Mesa.num(c)]) for (let a = Math.max(1, p - 9); a <= p; a++) for (let b = Math.max(p, a + 2); b <= Math.min(14, a + 9); b++) { const cs = trecho(a, b); if (!cs) continue; const q = Mesa.montar(cs, true); if (q && q.t === 's') { const r = tenta(cs, 'baixar', 0, q); if (r) return r; } }
      // encaixes nos jogos da mesa, sozinha ou puxando as do caminho
      for (let i = 0; i < g.length; i++) {
        const y = g[i]; if (Mesa.lugar(y, c) >= 0) { const l = Mesa.lugar(y, c), r = tenta([c], 'trocar', i, { c: y.c.map((z, w) => w === l ? c : z) }); if (r) return r; }
        const q = Mesa.juntar(y, [c], true); if (q) { const r = tenta([c], 'encaixar', i, q); if (r) return r; }
        if (y.t === 's' && Mesa.nai(c) === y.n) for (const p of Mesa.num(c) === 1 ? [1, 14] : [Mesa.num(c)]) { const f = y.i + y.c.length - 1, cs = p > f + 1 ? trecho(f + 1, p) : p < y.i - 1 ? trecho(p, y.i - 1) : null; if (cs) { const w = Mesa.juntar(y, cs, true); if (w) { const r = tenta(cs, 'encaixar', i, w); if (r) return r; } } }
      }
      if (!d && !deve) return ir(Mesa.tirar(m, [c]), g, c, ps, deve); return null;
    }
    const r = ir(mao, jogos.map(g => ({ ...g })), null, [], usar || null); if (!r) return null;
    // os jogos novos ganham número no servidor, na ordem em que são baixados
    let k = Math.max(0, ...jogos.map(g => g.k)); const nome = {}; return { d: r.d, ps: r.ps.map(({ q, ...o }) => { if (q) nome[q] = ++k; return o.k in nome ? { ...o, k: nome[o.k] } : o; }) };
  }
  return { achar };
})();
