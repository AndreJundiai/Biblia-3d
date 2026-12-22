"""Casas do século I: assets/environment/casas.glb (nós casa_a … casa_f, com _LOD0 e _LOD1) e casas.json (medidas).

    python blender/scripts/generate_buildings.py [--blend]

O material "Parede" é trocado no jogo pelo da vila: calcário na Judeia, basalto em Cafarnaum, barro em Jericó, reboco em
Cesareia. Porta em +Z. Teto plano de vigas, ramos e barro (Mc 2:4), com parapeito (Dt 22:8); em Cesareia há telhas romanas.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import generate_colliders  # noqa: E402
from pecas import Obra, materiais, objeto  # noqa: E402

E = .42   # espessura da parede


def parede(o, w, h, d, vaos, frente=True, base=-1.2):
    """Miolo fechado e, na face +Z, uma parede de verdade com vãos: [(x, y, largura, altura, tipo)]."""
    o.caixa('Parede', (w, h - base, d - E), (0, (h + base) / 2, -E / 2), chanfro=.05)
    z = d / 2 - E / 2
    xs = sorted({-w / 2, w / 2, *[x + s * l / 2 for x, y, l, a, t in vaos for s in (-1, 1)]})
    for a, b in zip(xs, xs[1:]):
        cx, ys = (a + b) / 2, [(base, h)]
        for x, y, l, al, t in vaos:
            if abs(cx - x) < l / 2:
                ys = [q for y0, y1 in ys for q in ((y0, y), (y + al, y1)) if q[1] - q[0] > .01]
        for y0, y1 in ys:
            borda = .05 if a == -w / 2 or b == w / 2 else .012
            o.caixa('Parede', (b - a, y1 - y0, E), (cx, (y0 + y1) / 2, z), chanfro=borda if y0 == base and y1 == h else .010)
    for x, y, l, al, t in vaos:
        if t == 'porta':
            for i in range(4):
                o.caixa('Madeira', (l / 4 - .008, al - .04, .06), (x - l / 2 + l * (i + .5) / 4, y + al / 2, z - .10), cor=(1 - .08 * (i % 2),) * 3)
            for q in (.25, .78):
                o.caixa('MadeiraEscura', (l - .06, .10, .05), (x, y + al * q, z - .055))
            o.aro('Ferro', .055, .040, .02, (x + l * .32, y + al * .5, z - .03), (0, 90, 0), 10)
            o.caixa('MadeiraEscura', (l + .44, .17, E + .06), (x, y + al + .085, z + .015), chanfro=.02)      # verga
            o.caixa('Rocha', (l + .26, .14, .42), (x, y + .02, z + .18), chanfro=.03)                      # soleira
            o.caixa('Bronze', (.03, .13, .02), (x + l / 2 + .07, y + 1.45, z + E / 2 + .008), rot=(0, 0, 14), chanfro=.004)  # mezuzá
        else:
            o.caixa('Janela', (l, al, .04), (x, y + al / 2, z - .13), chanfro=0)
            for i in range(3):
                o.pau('MadeiraEscura', (x - l / 2 + l * (i + 1) / 4, y, z - .04), (x - l / 2 + l * (i + 1) / 4, y + al, z - .04), .020, lados=6)
            o.caixa('MadeiraEscura', (l, .035, .035), (x, y + al * .5, z - .04))
            o.caixa('MadeiraEscura', (l + .26, .11, .24), (x, y + al + .05, z + E / 2 - .09), chanfro=.015)
            o.caixa('Rocha', (l + .20, .08, .26), (x, y - .03, z + E / 2 - .06), chanfro=.015)


def janela_lado(o, w, z, y, s, l=.55, al=.6):
    x = s * w / 2
    o.caixa('Janela', (.03, al, l), (x + s * .005, y + al / 2, z), chanfro=0)
    for q in (-1, 1):
        o.caixa('MadeiraEscura', (.10, al + .12, .07), (x + s * .03, y + al / 2, z + q * (l / 2 + .02)))
    o.caixa('MadeiraEscura', (.12, .09, l + .22), (x + s * .03, y + al + .06, z))
    o.caixa('Rocha', (.15, .07, l + .20), (x + s * .03, y - .03, z))
    o.pau('MadeiraEscura', (x + s * .03, y, z), (x + s * .03, y + al, z), .020, lados=6)


def terraco(o, w, d, h, vigas=True, x0=0):
    """Vigas que atravessam a parede, laje de barro e parapeito."""
    o.caixa('Terra', (w + .26, .20, d + .26), (x0, h + .10, 0), chanfro=.05)
    if vigas:
        n = max(4, int(w / .75))
        for i in range(n):
            x = x0 - w / 2 + w * (i + .5) / n
            for s in (-1, 1):
                o.pau('MadeiraEscura', (x, h - .10, s * (d / 2 - .15)), (x + .02 * math.sin(i * 3), h - .10, s * (d / 2 + .30 + .05 * math.sin(i * 5))), .068, .060, 7)
    for s in (-1, 1):
        o.caixa('Parede', (w + .10, .62, .22), (x0, h + .48, s * (d / 2 - .02)), chanfro=.07)
        o.caixa('Parede', (.22, .62, d - .1), (x0 + s * (w / 2 - .04), h + .48, 0), chanfro=.07)


def escada(o, w, d, h, s=1):
    n = 9
    for i in range(n):
        y = h * (i + 1) / n
        o.caixa('Parede', (.86, y + .4, .36), (s * (w / 2 + .42), y / 2 - .2, d / 2 - .30 - i * .36), chanfro=.03)


def cerca(o, w, d):
    """Rolo de aplainar barro, vasos e esteira no terraço."""
    o.pau('Rocha', (-.45, 0, 0), (.45, 0, 0), .15, lados=12)


def casa_a(o, w=5.6, d=5.4, h=3.0):
    parede(o, w, h, d, [(-.95, 0, 1.0, 2.05, 'porta'), (1.35, 1.35, .6, .65, 'janela')])
    janela_lado(o, w, -.6, 1.45, 1)
    terraco(o, w, d, h)
    o.M = o.em((1.3, h + .36, -1.2))
    cerca(o, w, d)
    o.M = o.em((-1.6, h + .20, 1.2))
    o.giro('Barro', [(.001, 0), (.10, .01), (.17, .12), (.18, .22), (.13, .32), (.10, .35), (.125, .38)], lados=12)


def casa_b(o, w=6.4, d=6.0, h=3.2):
    parede(o, w, h, d, [(-1.2, 0, 1.05, 2.1, 'porta'), (.7, 1.45, .55, .6, 'janela'), (2.1, 1.45, .55, .6, 'janela')])
    janela_lado(o, w, .8, 1.5, -1)
    terraco(o, w, d, h)
    escada(o, w, d, h)
    for x, z in ((-1.8, -1.6), (1.4, -1.6), (-1.8, 1.0), (1.4, 1.0)):     # caramanchão de palma no terraço
        o.pau('MadeiraEscura', (x, h + .2, z), (x, h + 2.05, z), .045, .038, 7)
    for i in range(8):
        o.pau('Madeira', (-2.1, h + 2.08, -1.8 + i * .43), (1.7, h + 2.08, -1.8 + i * .43), .025, lados=5)
    o.caixa('Palha', (3.7, .10, 3.1), (-.2, h + 2.16, -.3), chanfro=.03)


def casa_c(o, w=6.8, d=6.0, h=3.1):
    parede(o, w, h, d, [(-1.4, 0, 1.05, 2.1, 'porta'), (1.7, 1.4, .65, .7, 'janela')])
    janela_lado(o, w, -1.0, 1.45, 1)
    terraco(o, w, d, h)
    o.M = o.em((-1.35, h + .2, -.2))                                      # cenáculo: o quarto de cima
    parede(o, 3.9, 2.5, 5.2, [(-.6, .02, .85, 1.9, 'porta'), (.95, 1.05, .55, .65, 'janela')], base=0)
    janela_lado(o, 3.9, .3, 1.1, -1)
    terraco(o, 3.9, 5.2, 2.5)
    o.M = o.em()
    escada(o, w, d, h)


def casa_d(o, w=7.2, d=6.4, h=3.4):
    parede(o, w, h, d, [(-1.5, 0, 1.15, 2.2, 'porta'), (.6, 1.4, .6, .8, 'janela'), (2.2, 1.4, .6, .8, 'janela')])
    janela_lado(o, w, 0, 1.45, 1)
    janela_lado(o, w, 0, 1.45, -1)
    a, b, alt = w / 2 + .45, d / 2 + .55, 1.45                            # telhado romano de duas águas
    L = math.hypot(b, alt)
    for s in (-1, 1):
        V = [(-a, h, s * b), (a, h, s * b), (a, h + alt, 0), (-a, h + alt, 0)]
        F = [[0, 1, 2, 3]] if s > 0 else [[1, 0, 3, 2]]
        uv = [[(p[0] / 2.4, 0 if i < 2 else L / 2.4) for i, p in enumerate(V)]]
        uv = [[uv[0][i] for i in F[0]]]
        o.poe(V, F, 'Telha', uv=uv, liso=False)
        o.poe([(x, y - .09, z) for x, y, z in V], [F[0][::-1]], 'MadeiraEscura', liso=False)
        o.caixa('MadeiraEscura', (2 * a, .10, .06), (0, h - .02, s * b))
        for i in range(17):
            x = -a + .1 + i * (2 * a - .2) / 16
            o.pau('Telha', (x, h + .05, s * (b + .02)), (x, h + alt + .05, 0), .055, lados=6)
    o.pau('Telha', (-a, h + alt + .03, 0), (a, h + alt + .03, 0), .12, lados=9)
    for s in (-1, 1):                                                     # empenas
        x = s * (w / 2 - .02)
        o.poe([(x, h - .05, d / 2 - .02), (x, h - .05, -d / 2 + .02), (x, h + alt * .93, 0)], [[0, 1, 2]] if s > 0 else [[0, 2, 1]], 'Parede', liso=False)


def casa_e(o, w=5.2, d=5.0, h=2.8):
    parede(o, w, h, d, [(.7, 0, .95, 2.0, 'porta'), (-1.2, 1.4, .5, .55, 'janela')])
    terraco(o, w, d, h)
    for s in (-1, 1):                                                     # alpendre de panos
        o.pau('MadeiraEscura', (.7 + s * 1.15, 0, d / 2 + 1.6), (.7 + s * 1.15, 2.05, d / 2 + 1.6), .05, .04, 8)
    o.pano('Pano', (-.65, 2.55, d / 2 + .02), (2.7, 0, 0), (0, -.48, 1.75), (2.5, .035), (14, 6), cai=.14)
    o.M = o.em((-1.0, h + .20, -.9))
    o.giro('Barro', [(.001, 0), (.16, .01), (.27, .20), (.33, .46), (.31, .70), (.22, .86), (.24, .92)], lados=14)


def casa_f(o, w=7.6, d=6.6, h=3.3):
    """Casa de pátio: muro baixo na frente e dois corpos em L."""
    o.M = o.em((-1.5, 0, 0))
    parede(o, 4.6, h, 6.6, [(.2, 0, 1.05, 2.1, 'porta'), (-1.4, 1.4, .55, .6, 'janela')])
    terraco(o, 4.6, 6.6, h)
    o.M = o.em((2.3, 0, -1.65))
    parede(o, 3.0, 2.7, 3.3, [(0, 0, .95, 1.95, 'porta')])
    terraco(o, 3.0, 3.3, 2.7)
    o.M = o.em()
    o.caixa('Parede', (.30, 2.7, 3.2), (3.65, .15, 1.6), chanfro=.06)
    o.caixa('Parede', (.9, 2.7, .30), (3.30, .15, 3.15), chanfro=.06)
    o.caixa('Parede', (.8, 2.7, .30), (1.2, .15, 3.15), chanfro=.06)
    o.caixa('MadeiraEscura', (1.6, .16, .36), (2.2, 1.56, 3.15), chanfro=.02)


CASAS = dict(casa_a=casa_a, casa_b=casa_b, casa_c=casa_c, casa_d=casa_d, casa_e=casa_e, casa_f=casa_f)
MEDIDA = dict(casa_a=(5.6, 5.4, 3.0), casa_b=(6.4, 6.0, 3.2), casa_c=(6.8, 6.0, 5.8), casa_d=(7.2, 6.4, 3.4), casa_e=(5.2, 5.0, 2.8), casa_f=(7.6, 6.6, 3.3))


def principal():
    C.limpa()
    mats, raizes, info = materiais(), [], {}
    for i, (n, f) in enumerate(CASAS.items()):
        r = C.vazio(n)
        obs = []
        for lod in (0, 1):
            o = Obra(lod, semente=i + 31)
            f(o)
            obs.append(objeto(o, f'{n}_LOD{lod}', mats, r))
        a, b = generate_colliders.limites([obs[0]])
        w, d, h = MEDIDA[n]
        info[n] = {'w': w, 'd': d, 'h': h, 'escada': n in ('casa_b', 'casa_c'), 'altura': round(float(b[2]), 2), 'tris': [C.tris(q) for q in obs]}
        raizes.append(r)
    if '--blend' in C.args():
        C.salva_blend(os.path.join(C.BLEND, 'environment', 'casas.blend'))
    C.exporta(os.path.join(C.ASSETS, 'environment', 'casas.glb'), raizes, imagem_fmt='NONE')
    os.makedirs(os.path.join(C.ASSETS, 'environment'), exist_ok=True)
    with open(os.path.join(C.ASSETS, 'environment', 'casas.json'), 'w') as f:
        json.dump(info, f, indent=1)
    print({k: v['tris'] for k, v in info.items()})


if __name__ == '__main__':
    C.executa(principal)
