# Junta as seis feições de cada personagem num arquivo (pontinho/p/nome.webp) e faz a folha de miniaturas da escolha.
# uso: python3 ferramentas/juntar-personagens.py   (lê a ordem de PERSONAGENS em pontinho/fichas.js)
import re
from PIL import Image
ks = re.findall(r"(\w+): '", re.search(r"Object\.entries\(\{(.*?)\}\)\.forEach", open('pontinho/fichas.js').read()).group(1))
F = ['feliz', 'esperto', 'preocupado', 'tenso', 'tonto', 'festa']; T = 300; M = 132
mini = Image.new('RGBA', (M * len(ks), M))
for j, k in enumerate(ks):
    s = Image.new('RGBA', (T * 6, T))
    for i, f in enumerate(F):
        x = Image.open(f'pontinho/arte/{k}-{f}.webp').convert('RGBA'); s.paste(x.resize((T, T), Image.LANCZOS), (i * T, 0))
        if not i: mini.paste(x.resize((M, M), Image.LANCZOS), (j * M, 0))
    s.save(f'pontinho/p/{k}.webp', quality=80, method=6)
mini.save('pontinho/p/todos.webp', quality=80, method=6); print(len(ks))
