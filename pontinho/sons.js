// Sons do pontinho: tudo gerado na hora pelo celular, sem baixar arquivo. O navegador só libera som depois do primeiro toque.
const Som = (() => {
  let x = null, saida = null, geral = null, chiado = null, lig = true, vol = 70; try { lig = localStorage.getItem('pontinho.som') !== '0'; const v = parseInt(localStorage.getItem('pontinho.volume'), 10); if (v > 0 && v <= 100) vol = v; } catch (e) {}
  // 70 é o volume de fábrica; a curva deixa o controle natural para o ouvido
  const ganho = () => 1.5 * Math.pow(vol / 70, 1.7);
  function acorda() {
    if (!lig) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (!x) { x = new C(); saida = x.createDynamicsCompressor(); geral = x.createGain(); geral.gain.value = ganho(); saida.connect(geral); geral.connect(x.destination); chiado = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = chiado.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (x.state !== 'running') x.resume().catch(() => {}); } catch (e) { x = null; }
  }
  const curva = (g, t, d, v) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(.012, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + d); };
  // papel: chiado filtrado que escorrega de f1 para f2
  function papel(q, d, f1, f2, v, r = 1) { const t = x.currentTime + q, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = chiado; f.type = 'bandpass'; f.Q.value = r; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + d); curva(g, t, d, v); s.connect(f); f.connect(g); g.connect(saida); s.start(t, Math.random() * .7, d + .02); }
  function nota(q, d, f1, v, tipo = 'sine', f2) { const t = x.currentTime + q, o = x.createOscillator(), g = x.createGain(); o.type = tipo; o.frequency.setValueAtTime(f1, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); curva(g, t, d, v); o.connect(g); g.connect(saida); o.start(t); o.stop(t + d + .03); }
  const bate = (q, v = .5) => { papel(q, .045, 1900, 700, v, .8); nota(q, .07, 170, v * .7, 'sine', 80); };
  const S = {
    toque: () => papel(0, .035, 3200, 2400, .8), carta: () => papel(0, .09, 1500, 3400, 1.1), compra: () => { papel(0, .14, 900, 3600, .9); papel(.13, .04, 2800, 1800, .8); },
    pega: () => { papel(0, .16, 3400, 1100, .45); bate(.15, .25); }, descarta: () => { papel(0, .08, 2600, 1500, .3); bate(.07, .55); }, baixa: n => { for (let i = 0; i < Math.min(n || 3, 7); i++) bate(i * .085, .42); },
    dar: () => { for (let i = 0; i < 9; i++) papel(i * .07, .06, 1300 + i * 90, 3300, .36); }, embaralha: () => { for (let i = 0; i < 22; i++) papel(i * .028, .026, 1800 + Math.random() * 1600, 2600, .24); bate(.68, .4); },
    roubo: () => { papel(0, .3, 500, 5200, .4, 2); [880, 1175, 1568, 2093].forEach((f, i) => nota(.2 + i * .06, .16, f, .16, 'triangle')); }, vez: () => { nota(0, .2, 784, .26, 'triangle'); nota(.13, .34, 1175, .26, 'triangle'); }, papo: () => { nota(0, .1, 620, .4, 'sine', 980); },
    tic: v => { nota(0, .05, 2100, .5 * v, 'triangle', 1700); papel(0, .025, 4200, 3000, .9 * v, 2); }, tac: v => { nota(0, .055, 1450, .5 * v, 'triangle', 1150); papel(0, .025, 3000, 2000, .9 * v, 2); },
    bateu: () => { bate(0, .9); bate(.11, .7); [523, 659, 784, 1047].forEach((f, i) => nota(.2 + i * .1, i === 3 ? .5 : .16, f, .22, 'triangle')); }, estouro: () => { papel(0, .7, 1400, 60, .9, .5); nota(0, .6, 130, .6, 'sine', 32); [392, 330, 262].forEach((f, i) => nota(.55 + i * .17, .24, f, .14, 'sawtooth')); },
    venceu: () => [[0, 523], [.13, 523], [.26, 523], [.39, 698], [.62, 659], [.75, 698], [.88, 880]].forEach(([q, f], i, l) => { const d = i === l.length - 1 ? .9 : .19; nota(q, d, f, .2, 'triangle'); nota(q, d, f / 2, .14, 'sine'); })
  };
  const toca = (k, v) => { if (!lig || !x || x.state !== 'running' || document.hidden || !S[k]) return false; try { S[k](v); return true; } catch (e) { return false; } };
  // volume de 0 a 100; no zero o som desliga
  const volume = v => { if (v == null) return lig ? vol : 0; v = Math.max(0, Math.min(100, Math.round(+v) || 0)); lig = v > 0; if (v) vol = v; try { localStorage.setItem('pontinho.som', lig ? '1' : '0'); localStorage.setItem('pontinho.volume', vol); } catch (e) {} if (lig) acorda(); if (geral) geral.gain.value = ganho(); return v; };
  const muda = () => { lig = !lig; try { localStorage.setItem('pontinho.som', lig ? '1' : '0'); } catch (e) {} if (lig) { acorda(); setTimeout(() => toca('vez'), 60); } return lig; };
  for (const e of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(e, acorda, { passive: true, capture: true });
  return { toca, muda, volume, ligado: () => lig, sons: Object.keys(S) };
})();
