# Recorta a folha de expressões (fundo verde) em avatares do Pontinho.
# uso: python3 recortar-personagem.py folha.png nome [corte]  (corte .65 = só os 65% de cima, para folha de corpo inteiro)
#   -> pontinho/arte/nome-<feicao>.webp
import sys, numpy as np
from PIL import Image
from scipy import ndimage
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size
seis = W > H * 1.2
nomes = ['feliz', 'esperto', 'preocupado', 'tenso', 'tonto', 'festa'] if seis else ['feliz', 'tenso', 'tonto', 'festa']
cols, lin = (3, 2) if seis else (2, 2)
a = np.asarray(im).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
ex = g - np.maximum(r, b); al = np.clip((190 - ex) / 85, 0, 1)
g2 = np.minimum(g, np.maximum(r, b))  # nenhum personagem usa verde, então todo reflexo do fundo sai
k = np.clip(al, .05, 1); out = np.dstack([np.where(al < 1, np.clip(r / k, 0, 255), r), g2, np.where(al < 1, np.clip(b / k, 0, 255), b), al * 255]).astype(np.uint8)
cw, ch = W // cols, H // lin; cx = []
for i, n in enumerate(nomes):
    q = out[(i // cols) * ch:(i // cols + 1) * ch, (i % cols) * cw:(i % cols + 1) * cw].copy()
    # tira pedaços do quadro vizinho: manchas pequenas encostadas na borda
    lb, k = ndimage.label(q[..., 3] > 20); tam = np.bincount(lb.ravel()); borda = set(np.concatenate([lb[:3].ravel(), lb[-3:].ravel(), lb[:, :3].ravel(), lb[:, -3:].ravel()]))
    for z in range(1, k + 1):
        if tam[z] < 40 or (z in borda and tam[z] < 4000): q[lb == z] = 0
    ys, xs = np.where(q[..., 3] > 128)
    corte = float(sys.argv[3]) if len(sys.argv) > 3 else 1
    y0, y1 = ys.min(), ys.max() + 1
    if corte < 1:
        lb, k = ndimage.label(q[..., 3] > 128); corpo = lb == np.bincount(lb.ravel())[1:].argmax() + 1; by = np.where(corpo.any(1))[0]; y1 = int(by[0] + (by[-1] - by[0]) * corte); y0 = max(y0, int(by[0] - (y1 - by[0]) * .22))
        xs = np.where((q[y0:y1, :, 3] > 128).any(0))[0]; cxm = int(np.where(corpo[by[0]:y1])[1].mean()); meia = int((y1 - y0) * .62); x0, x1 = max(xs.min(), cxm - meia), min(xs.max() + 1, cxm + meia)
    else: x0, x1 = xs.min(), xs.max() + 1
    cx.append((n, Image.fromarray(q[y0:y1, x0:x1])))
lado = int(max(max(p.size) for _, p in cx) * 1.02)  # mesma escala em todas, para o rosto não pular ao mudar de feição
for n, p in cx:
    t = Image.new('RGBA', (lado, lado)); t.paste(p, ((lado - p.width) // 2, lado - p.height)); t.resize((340, 340), Image.LANCZOS).save(f'pontinho/arte/{sys.argv[2]}-{n}.webp', quality=82, method=6)
