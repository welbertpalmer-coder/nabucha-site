// Avatar de cada jogador: personagem ilustrado (muda de feição durante a partida) ou ficha de pôquer.
// Personagem novo: recortar-personagem.py, incluir em PERSONAGENS e rodar juntar-personagens.py (pasta ferramentas).
const Ficha = (() => {
  const SEIS = ['feliz', 'esperto', 'preocupado', 'tenso', 'tonto', 'festa'];
  const PERSONAGENS = {}; Object.entries({ vovo: 'Vovó', peao: 'Peão', gato: 'Gato', coringa: 'Coringa', dama: 'Dama', rei: 'Rei', bamba: 'Bamba', valete: 'Valete', galinha: 'Galinha', paoqueijo: 'Pão de queijo', churras: 'Tio do churrasco', fofoca: 'Vizinha fofoqueira', caramelo: 'Caramelo', vampiro: 'Vampiro banguela', mumia: 'Múmia', noiva: 'Noiva atrasada', panela: 'Panela de pressão', peru: 'Peru fujão', fantasma: 'Fantasma medroso', et: 'ET caipira', caveira: 'Caveira vaidosa', surfista: 'Vovô surfista', burro: 'Burro professor', polvo: 'Polvo trapaceiro', porquinho: 'Porquinho rico', maromba: 'Maromba', magico: 'Mágico fracassado', bode: 'Bode sanfoneiro' }).forEach(([k, nome]) => PERSONAGENS[k] = { nome, caras: SEIS });
  const ORDEM = Object.keys(PERSONAGENS);
  // cada arquivo p/nome.webp tem as seis feições lado a lado; p/todos.webp tem a primeira de cada um, para a escolha
  const fundo = (t, h, mini) => mini ? `background-image:url(p/todos.webp);background-size:${ORDEM.length * 100}% 100%;background-position:${ORDEM.indexOf(t) / (ORDEM.length - 1) * 100}% 0` : `background-image:url(p/${t}.webp);background-size:600% 100%;background-position:${Math.max(0, SEIS.indexOf(h)) * 20}% 0`;
  const CORES = ['#d81f3c', '#0f8a58', '#9b45a8', '#d9600a', '#0a8396', '#6b4fd6', '#a87900', '#d84a8c'];
  const SIMB = { letra: 'Inicial', espada: 'Espadas', copa: 'Copas', paus: 'Paus', ouro: 'Ouros', coroa: 'Coroa', estrela: 'Estrela', raio: 'Raio', trevo: 'Trevo', ferradura: 'Ferradura' };
  const D = { coroa: 'M3 19 1.500 7.500 7.500 11.500 12 4l4.500 7.500L22.500 7.500 21 19z', estrela: 'M12 1.800l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z', raio: 'M14 1 4 14h6l-2 9 11-14h-6.500z', trevo: 'M12 11C7 9 6 2.500 9.500 2.500 11 2.500 12 4 12 4s1-1.500 2.500-1.500C18 2.500 17 9 12 11zm1 0c5-2 9.500 0 9.500 3 0 1.500-1.800 2-1.800 2s.8 1.500-.4 2.400C17.800 20.500 14 15.500 13 11zm-2 0c-5-2-9.500 0-9.500 3 0 1.500 1.800 2 1.800 2s-.8 1.500.4 2.400C6.200 20.500 10 15.500 11 11zm.2 1h1.600l1.400 10.500h-2z', ferradura: 'M5 22H2.500v-3h1.600A10 10 0 1 1 19.900 19h1.600v3H15v-3.500a6.500 6.500 0 1 0-6 0V22z' };
  const N = { espada: 'E', copa: 'C', ouro: 'O', paus: 'P' };
  const tracos = '<circle cx="50" cy="50" r="42.500" fill="none" stroke="#fff" stroke-width="11" stroke-dasharray="16.690 16.690" stroke-dashoffset="8"/>';
  function svg(x, h = 'feliz', mini) {
    if (PERSONAGENS[x.av]) return `<span class="bn pers ${h}"><i style="background:${CORES[x.c] || CORES[0]}"></i><b class="cab" style="${fundo(x.av, h, mini)}"></b></span>`;
    const k = CORES[x.c] || CORES[0], L = [...String(x.nome || '?')][0].toUpperCase().replace(/[&<>"']/g, '');
    const m = N[x.av] ? `<use href="#n${N[x.av]}" x="30" y="30" width="40" height="40" fill="${k}"/>` : D[x.av] ? `<svg x="29" y="29" width="42" height="42" viewBox="0 0 24 24"><path d="${D[x.av]}" fill="${k}"/></svg>` : `<text x="50" y="65" text-anchor="middle" font-family="Alfa,Rockwell,serif" font-size="42" fill="${k}">${L}</text>`;
    return `<svg class="bn ${h}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="54" r="48" fill="rgba(5,12,45,.45)"/><g class="cab"><circle cx="50" cy="50" r="48" fill="${k}"/>${tracos}<circle cx="50" cy="50" r="48" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="2"/><circle cx="50" cy="50" r="32" fill="#fff"/><circle cx="50" cy="50" r="29" fill="none" stroke="${k}" stroke-width="1.500"/>${m}${h === 'tonto' ? '<path d="M58 1 47 27 58 44 44 62 55 77 47 99" fill="none" stroke="#141a2e" stroke-width="5" stroke-linejoin="round"/>' : ''}</g></svg>`;
  }
  const carregar = t => { if (PERSONAGENS[t]) new Image().src = 'p/' + t + '.webp'; };
  return { PERSONAGENS, SIMB, CORES, svg, carregar };
})();
