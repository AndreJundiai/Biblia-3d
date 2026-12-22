"""Objetos das vilas do século I: assets/environment/objetos.glb (um nó por objeto, com _LOD0 e _LOD1) e objetos.json (medidas para colisão).

    python blender/scripts/generate_urban_props.py [--blend]
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import generate_colliders  # noqa: E402
from pecas import Obra, cor, materiais, objeto  # noqa: E402

FRUTAS = [cor(c) for c in ('#8c2f24', '#b8862c', '#6f7a34', '#5a2f4a', '#c26a2a')]


def anfora(o):
    o.giro('Barro', [(.001, 0), (.05, .02), (.11, .14), (.17, .34), (.18, .48), (.13, .62), (.065, .70), (.055, .82), (.08, .86), (.065, .87), (.04, .80)], lados=18)
    for s in (-1, 1):
        o.tubo('Barro', [(s * .06, .80, 0), (s * .15, .78, 0), (s * .165, .68, 0), (s * .135, .60, 0)], .014, 6)


def talha(o):
    o.giro('Barro', [(.001, 0), (.16, .01), (.27, .20), (.33, .46), (.31, .70), (.22, .86), (.20, .92), (.24, .96), (.20, .97), (.17, .88), (.001, .60)], lados=20)
    o.giro('Barro', [(.336, .50), (.345, .52), (.336, .54)], lados=20)


def pote(o):
    o.giro('Barro', [(.001, 0), (.10, .01), (.17, .12), (.18, .22), (.13, .32), (.10, .35), (.125, .38), (.09, .37), (.07, .30)], lados=16)


def cesto(o):
    o.giro('Palha', [(.001, .01), (.20, .01), (.27, .28), (.29, .30), (.26, .31), (.24, .27)], lados=18, onda=.012)
    for i in range(16):
        a, r = i * 2.4, .055 * math.sqrt(i)
        o.bola('Fruta', (.055,) * 3, (r * math.sin(a), .29 + .05 * (1 - r / .25), r * math.cos(a)), 8, FRUTAS[1 + i // 6 % 2])


def saco(o):
    o.bola('Pano', (.24, .34, .20), (0, .30, 0), 14, amassa=.07)
    o.giro('Pano', [(.09, .56), (.05, .62), (.10, .70)], lados=10)
    o.aro('Corda', .065, .045, .03, (0, .62, 0), (0, 0, 90), 10)


def sacos_graos(o):
    for x, z, m in ((-.32, 0, 'Grao'), (.30, .06, 'Palha'), (0, -.42, 'Grao')):
        o.giro('Pano', [(.001, 0), (.22, .01), (.27, .20), (.25, .42), (.27, .47), (.23, .46), (.22, .40)], (x, 0, z), lados=14, onda=.02)
        o.giro(m, [(.225, .40), (.12, .46), (.001, .48)], (x, 0, z), lados=14)


def fardo(o):
    o.caixa('Pano', (.62, .44, .42), (0, .22, 0), chanfro=.06)
    for x in (-.17, .17):
        o.caixa('Corda', (.022, .46, .44), (x, .22, 0), chanfro=.02)
    o.caixa('Corda', (.64, .46, .022), (0, .22, 0), chanfro=.004)


def caixote(o):
    for y in (.08, .24, .40):
        for s in (-1, 1):
            o.caixa('Madeira', (.70, .13, .022), (0, y, s * .24))
            o.caixa('Madeira', (.022, .13, .46), (s * .34, y, 0))
    o.caixa('Madeira', (.68, .02, .46), (0, .015, 0))
    for a in (-1, 1):
        for b in (-1, 1):
            o.caixa('MadeiraEscura', (.04, .46, .04), (a * .32, .23, b * .22))
    for i in range(18):
        o.bola('Fruta', (.06,) * 3, (-.27 + (i % 6) * .108, .40 + .02 * ((i * 7) % 3), -.15 + i // 6 * .15), 8, FRUTAS[(i * 5) % 2 * 4])


def tocha(o):
    o.pau('MadeiraEscura', (0, -.25, 0), (0, 2.25, 0), .055, .042, 10)
    for y in (2.02, 2.20):
        o.aro('Ferro', .062, .045, .03, (0, y, 0), (0, 0, 90), 12)
    for i in range(4):
        a = i * math.pi / 2
        o.tubo('Ferro', [(.05 * math.sin(a), 2.15, .05 * math.cos(a)), (.13 * math.sin(a), 2.32, .13 * math.cos(a)), (.15 * math.sin(a), 2.52, .15 * math.cos(a))], .010, 5)
    o.giro('Ferro', [(.001, 2.26), (.11, 2.28), (.155, 2.42), (.145, 2.42), (.10, 2.30)], lados=14)
    o.bola('Chama', (.085, .19, .085), (0, 2.50, 0), 10, amassa=.12)


def poco(o):
    o.giro('Pedra', [(1.22, -.3), (1.20, .80), (1.10, .86), (.90, .86), (.88, .80), (.88, -.2)], lados=28)
    o.giro('Escuro', [(.88, .10), (.001, .10)], lados=20)
    for s in (-1, 1):
        o.pau('MadeiraEscura', (s * 1.05, 0, 0), (s * 1.02, 2.35, 0), .075, .06, 10)
        o.pau('MadeiraEscura', (s * 1.03, 1.75, 0), (s * .62, 2.22, 0), .04, lados=8)
    o.pau('Madeira', (-1.22, 2.30, 0), (1.22, 2.30, 0), .065, lados=10)
    o.aro('Madeira', .17, .05, .07, (0, 2.10, 0), lados=16)
    o.pau('Corda', (0, 1.02, .16), (0, 2.12, .16), .012, lados=5)
    o.giro('Couro', [(.001, .70), (.10, .72), (.14, .92), (.13, 1.0), (.11, .92)], (0, .02, .16), lados=12)


def cocho(o):
    o.caixa('Rocha', (1.7, .10, .62), (0, .16, 0), chanfro=.02)
    for s in (-1, 1):
        o.caixa('Rocha', (1.7, .44, .11), (0, .34, s * .26), chanfro=.025)
        o.caixa('Rocha', (.11, .44, .60), (s * .80, .34, 0), chanfro=.025)
        o.caixa('Rocha', (.24, .16, .56), (s * .5, .04, 0), chanfro=.02)
    o.caixa('Palha', (1.5, .06, .42), (0, .42, 0), chanfro=.02)


def banco(o):
    o.caixa('Madeira', (1.5, .06, .34), (0, .44, 0), chanfro=.015)
    for s in (-1, 1):
        for b in (-1, 1):
            o.pau('MadeiraEscura', (s * .60, .42, b * .10), (s * .68, 0, b * .15), .032, .026, 8)


def mesa(o):
    for i in range(4):
        o.caixa('Madeira', (1.7, .05, .205), (0, .74, -.315 + i * .21))
    for s in (-1, 1):
        o.caixa('MadeiraEscura', (.08, .06, .80), (s * .64, .69, 0))
        for b in (-1, 1):
            o.caixa('MadeiraEscura', (.075, .70, .075), (s * .66, .35, b * .30))
    o.giro('Barro', [(.001, .77), (.06, .775), (.13, .82), (.12, .82), (.05, .785)], (.35, 0, .05), lados=14)
    o.giro('Barro', [(.03, .77), (.05, .82), (.055, .90), (.035, .97), (.045, 1.0), (.03, .98)], (-.1, 0, -.12), lados=12)
    for x in (-.45, -.33):
        o.bola('Grao', (.085, .035, .085), (x, .79, .12), 10)


def barraca(o):
    o.caixa('Madeira', (3.0, .06, 1.15), (0, .80, 0))
    for i in range(12):
        o.caixa('MadeiraEscura', (.235, .78, .035), (-1.375 + i * .25, .39, .52), cor=(1 - .1 * (i % 3),) * 3)
    for a in (-1, 1):
        o.pau('MadeiraEscura', (a * 1.46, 0, .62), (a * 1.46, 2.16, .66), .045, .038, 8)
        o.pau('MadeiraEscura', (a * 1.46, 0, -.62), (a * 1.46, 2.60, -.66), .045, .038, 8)
        o.pau('Madeira', (a * 1.46, 2.60, -.70), (a * 1.46, 2.12, .84), .028, lados=7)
    for z, y in ((-.68, 2.60), (.80, 2.13)):
        o.pau('Madeira', (-1.62, y, z), (1.62, y, z), .028, lados=7)
    o.pano('Pano', (-1.70, 2.64, -.74), (3.4, 0, 0), (0, -.50, 1.66), (3.5, .035), (18, 7), cai=.12)
    o.pano('Pano', (-1.70, 2.14, .92), (3.4, 0, 0), (0, -.30, .02), (5.5, .03), (22, 3))
    for i, x in enumerate((-1.05, -.35, .35, 1.05)):
        o.caixa('Palha', (.58, .10, .74), (x, .87, .02), rot=(12, 0, 0), chanfro=.02)
        for k in range(0, 20, 2 if o.n else 1):
            r = (.055 + .012 * (k * 7 % 3)) * (1.3 if o.n else 1)
            o.bola('Fruta', (r,) * 3, (x - .21 + (k % 5) * .105, .97 - (k // 5 - 1.5) * .032, -.25 + k // 5 * .17), 6, FRUTAS[i])


def moinho(o):
    """Moenda de jumento, de pedra: base cônica e a pedra em ampulheta."""
    o.giro('Rocha', [(.95, 0), (.95, .30), (.80, .34), (.62, .34), (.40, .78), (.001, .92)], lados=24)
    o.giro('Rocha', [(.66, .42), (.70, .52), (.40, .96), (.40, 1.06), (.66, 1.44), (.62, 1.48), (.36, 1.10), (.001, 1.06)], lados=24)
    o.pau('MadeiraEscura', (-1.5, 1.0, 0), (1.5, 1.0, 0), .05, lados=8)
    for s in (-1, 1):
        o.pau('MadeiraEscura', (s * .44, .86, 0), (s * .44, 1.18, 0), .05, lados=7)


def forno(o):
    o.giro('Terra', [(.75, 0), (.76, .35), (.68, .78), (.46, 1.10), (.24, 1.22), (.20, 1.30), (.14, 1.29), (.14, 1.1)], lados=22, onda=.012)
    o.caixa('Escuro', (.44, .36, .1), (0, .30, .74), chanfro=.03)
    o.caixa('Pedra', (.62, .10, .26), (0, .52, .74), chanfro=.02)
    for i in range(7):
        o.pau('MadeiraEscura', (-1.0 + (i % 4) * .09, .05 + .09 * (i // 4), -.2), (-1.0 + (i % 4) * .09, .05 + .09 * (i // 4), .5), .042, lados=7)


def tear(o):
    for s in (-1, 1):
        o.pau('MadeiraEscura', (s * .72, 0, .15), (s * .62, 1.95, -.10), .04, lados=8)
    for y, z in ((1.88, -.09), (.35, .10)):
        o.pau('Madeira', (-.78, y, z), (.78, y, z), .032, lados=8)
    o.pano('Pano', (-.54, 1.84, -.05), (1.08, 0, 0), (0, -.75, .10), (2, .006), (8, 3))
    passo = 3 if o.n else 1   # de longe, um fio a cada três, mais grosso, e sem os pesos
    for i in range(0, 19, passo):
        x = -.52 + i * .058
        o.pau('Corda', (x, 1.10, .05), (x, .28, .14), .004 * passo, lados=3 if o.n else 4)
        if not o.n:
            o.bola('Barro', (.026, .032, .026), (x, .26, .14), 6)


def rede(o):
    for x in (-1.3, 0, 1.3):
        o.pau('MadeiraEscura', (x, -.1, 0), (x * 1.02, 1.62, 0), .035, lados=7)
    o.pau('Madeira', (-1.45, 1.56, 0), (1.45, 1.56, 0), .022, lados=6)
    n = 10 if o.n else 20
    for i in range(n + 1):
        x = -1.35 + 2.7 * i / n
        o.pau('Corda', (x, 1.54, .03), (x + .10 * math.sin(i), .30 + .1 * math.sin(i * 1.3), .22), .005, lados=3)
    for j in range(0, 8, 2 if o.n else 1):
        y = 1.40 - j * .15
        o.tubo('Corda', [(-1.35 + 2.7 * i / 6, y - .05 * math.sin(i * 1.7), .04 + j * .024) for i in range(7)], .005, 3)


def lenha(o):
    k = 0
    for linha in range(4):
        for i in range(7 - linha):
            o.pau('MadeiraEscura' if k % 3 else 'Madeira', (-.42 + i * .14 + linha * .07, .07 + linha * .12, -.38 - .04 * (k % 3)), (-.42 + i * .14 + linha * .07, .07 + linha * .12, .38 + .05 * (k % 2)), .066, .060, 8)
            k += 1


def bau(o):
    o.caixa('Madeira', (.86, .40, .48), (0, .24, 0), chanfro=.015)
    o.caixa('Madeira', (.90, .10, .52), (0, .49, 0), chanfro=.03)
    for x in (-.30, .30):
        o.caixa('Ferro', (.05, .53, .50), (x, .275, .015), chanfro=.004)
    o.caixa('Bronze', (.10, .12, .02), (0, .42, .255), chanfro=.004)


def balanca(o):
    o.pau('Bronze', (0, 0, 0), (0, .46, 0), .012, lados=8)
    o.giro('Bronze', [(.001, .01), (.10, .01), (.02, .04)], lados=14)
    o.pau('Bronze', (-.26, .46, 0), (.26, .46, 0), .009, lados=6)
    for s in (-1, 1):
        for a in (-1, 1):
            o.pau('Corda', (s * .25, .46, 0), (s * .25 + a * .08, .24, 0), .003, lados=3)
        o.giro('Bronze', [(.001, .215), (.07, .225), (.095, .245)], (s * .25, 0, 0), lados=14)


def marco(o):
    o.caixa('Rocha', (.78, .34, .78), (0, .05, 0), chanfro=.03)
    o.giro('Rocha', [(.27, .2), (.265, 1.50), (.25, 1.62), (.001, 1.66)], lados=18)
    for i, y in enumerate((1.30, 1.18, 1.06)):
        o.caixa('Escuro', (.20 - .04 * i, .028, .01), (0, y, .262), chanfro=0)


def tenda(o):
    o.pau('MadeiraEscura', (0, 0, -1.3), (0, 2.15, -1.3), .04, lados=8)
    o.pau('MadeiraEscura', (0, 0, 1.3), (0, 2.15, 1.3), .04, lados=8)
    o.pau('MadeiraEscura', (0, 2.12, -1.6), (0, 2.12, 1.6), .035, lados=8)
    for s in (-1, 1):
        o.pano('Pano', (0, 2.18, -1.7 * s), (0, 0, 3.4 * s), (s * 1.95, -1.55, 0), (3, .03), (12, 5), cai=.14)
        for z in (-1.6, 0, 1.6):
            o.pau('Corda', (s * 1.9, .68, z), (s * 2.6, 0, z * 1.1), .008, lados=4)
    o.caixa('Palha', (2.2, .04, 2.6), (0, .02, 0), chanfro=.01)


def varal(o):
    """Varal de tintureiro: panos secando."""
    for x in (-1.6, 1.6):
        o.pau('MadeiraEscura', (x, -.1, 0), (x, 2.05, 0), .04, lados=8)
    o.pau('Corda', (-1.6, 1.98, 0), (1.6, 1.98, 0), .010, lados=5)
    for x, w, h in ((-1.35, .8, 1.2), (-.4, .7, .9), (.5, .9, 1.3)):
        o.pano('Pano', (x, 1.99, 0), (w, 0, 0), (0, -h, .03), (2.5, .05), (10, 5))


OBJETOS = dict(anfora=anfora, talha=talha, pote=pote, cesto=cesto, saco=saco, sacos_graos=sacos_graos, fardo=fardo, caixote=caixote, tocha=tocha, poco=poco, cocho=cocho, banco=banco, mesa=mesa, barraca=barraca, moinho=moinho, forno=forno,
               tear=tear, rede=rede, lenha=lenha, bau=bau, balanca=balanca, marco=marco, tenda=tenda, varal=varal)


def principal():
    C.limpa()
    mats, raizes, info = materiais(), [], {}
    for i, (n, f) in enumerate(OBJETOS.items()):
        r = C.vazio(n, (0, 0, 0))
        obs = []
        for lod in (0, 1):
            o = Obra(lod, semente=i + 5)
            f(o)
            ob = objeto(o, f'{n}_LOD{lod}', mats, r)
            obs.append(ob)
        a, b = generate_colliders.limites([obs[0]])   # o jogo usa só as medidas; não precisa da malha do colisor
        info[n] = {'min': [round(float(a[0]), 3), round(float(a[2]), 3), round(float(-b[1]), 3)], 'max': [round(float(b[0]), 3), round(float(b[2]), 3), round(float(-a[1]), 3)], 'tris': [C.tris(q) for q in obs]}
        raizes.append(r)
    if '--blend' in C.args():
        C.salva_blend(os.path.join(C.BLEND, 'environment', 'objetos.blend'))
    C.exporta(os.path.join(C.ASSETS, 'environment', 'objetos.glb'), raizes, imagem_fmt='NONE')
    os.makedirs(os.path.join(C.ASSETS, 'environment'), exist_ok=True)
    with open(os.path.join(C.ASSETS, 'environment', 'objetos.json'), 'w') as f:
        json.dump(info, f, indent=1)
    print(len(info), 'objetos;', sum(v['tris'][0] for v in info.values()), 'tri (perto),', sum(v['tris'][1] for v in info.values()), '(longe)')


if __name__ == '__main__':
    C.executa(principal)
