"""Peças de marcenaria, metal e barro usadas por veículos, casas e objetos. Espaço do jogo: X esquerda, Y cima, Z frente."""
import math
import os

import comum as C
import numpy as np
from generate_textures import TAMANHO
from mathutils import Euler, Matrix, Vector

bpy = C.bpy
# material do jogo -> (textura, cor de reserva, rugosidade, metal)
MATERIAIS = {
    'Madeira': ('madeira', '#9a7450', .8, 0), 'MadeiraEscura': ('madeira', '#5e432c', .8, 0), 'Ferro': (None, '#5a5c60', .45, .9), 'Bronze': (None, '#a8763a', .38, .95),
    'Couro': (None, '#5a3420', .6, 0), 'Pano': (None, '#c8b890', .95, 0), 'Tinta': (None, '#8c2a1c', .42, 0), 'Palha': ('palha', '#c8a860', .95, 0), 'Barro': (None, '#a8643c', .85, 0),
    'Terra': ('barro', '#a88860', .95, 0), 'Parede': ('calcario', '#d8c8a0', .9, 0), 'Telha': ('telha', '#a85a38', .9, 0), 'Pedra': ('calcario', '#d0c098', .9, 0), 'Rocha': ('reboco', '#8f8678', .92, 0), 'Escuro': (None, '#0c0906', 1, 0),
    'Janela': (None, '#1c120a', 1, 0), 'Chama': (None, '#ffb050', 1, 0), 'Fruta': (None, '#ffffff', .6, 0), 'Corda': (None, '#a08a5c', 1, 0), 'Grao': (None, '#d0a850', 1, 0),
}


def cor(h):
    return tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5))


def materiais():
    r = []
    for n, (t, c, rug, met) in MATERIAIS.items():
        im = {}
        if t:
            for s in ('cor', 'nrm', 'orm'):
                f = os.path.join(C.ASSETS, 'textures', f'{t}_{s}.webp')
                if not os.path.exists(f):
                    raise RuntimeError(f'falta {f}: rode generate_textures.py antes')
                i = bpy.data.images.load(f, check_existing=True)
                i.colorspace_settings.name = 'sRGB' if s == 'cor' else 'Non-Color'
                im[s] = i
        r.append(C.material(n, im.get('cor'), im.get('nrm'), im.get('orm'), base=cor(c), rug=rug, metal=met, emissivo=(1, .6, .25) if n == 'Chama' else None))
    return r


NOMES = list(MATERIAIS)


class Obra(C.Malha):
    """Malha com peças prontas. nivel 0: chanfros e curvas finas; 1: versão de longe."""

    def __init__(self, nivel=0, semente=1):
        super().__init__()
        self.n = nivel
        self.g = np.random.default_rng(semente)
        self.M = Matrix.Identity(4)

    def poe(self, V, F, mat, uv=None, liso=True, cor=(1, 1, 1), em=None):
        T = self.M @ (em or Matrix.Identity(4))
        V = [tuple(T @ Vector(p)) for p in V]
        t = MATERIAIS[mat][0]
        return self.junta(V, F, mat=NOMES.index(mat), uv=uv, liso=liso, cor=cor, escala=1 / TAMANHO[t] if t else 1)

    @staticmethod
    def em(pos=(0, 0, 0), rot=(0, 0, 0)):
        return Matrix.Translation(pos) @ Euler([math.radians(a) for a in rot], 'YXZ').to_matrix().to_4x4()

    def caixa(self, mat, tam, pos=(0, 0, 0), rot=(0, 0, 0), chanfro=.012, cor=(1, 1, 1), veio=None):
        """Caixa centrada, com quinas quebradas. O veio da madeira segue o lado maior."""
        a, b, c = [q / 2 for q in tam]
        k = 0 if self.n else min(chanfro, a * .6, b * .6, c * .6)
        P, idx = [], {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for e, p in enumerate(((sx * a, sy * (b - k), sz * (c - k)), (sx * (a - k), sy * b, sz * (c - k)), (sx * (a - k), sy * (b - k), sz * c))):
                        idx[sx, sy, sz, e] = len(P)
                        P.append(p)
        F, N = [], []
        q = lambda n, *ids: (F.append(list(ids)), N.append(n))  # noqa: E731
        for e in range(3):
            o = [i for i in range(3) if i != e]
            for s in (-1, 1):
                vs = []
                for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    k3 = [0, 0, 0]
                    k3[e], k3[o[0]], k3[o[1]] = s, u, w
                    vs.append(idx[(*k3, e)])
                q(e, *(vs if (s > 0) == (e != 1) else vs[::-1]))
        if k:
            for e in range(3):  # arestas paralelas ao eixo e
                o = [i for i in range(3) if i != e]
                for u in (-1, 1):
                    for w in (-1, 1):
                        def v(t, face, e=e, o=o, u=u, w=w):
                            k3 = [0, 0, 0]
                            k3[e], k3[o[0]], k3[o[1]] = t, u, w
                            return idx[(*k3, face)]
                        vs = [v(-1, o[0]), v(1, o[0]), v(1, o[1]), v(-1, o[1])]
                        q(o[0], *(vs if (u * w > 0) == (e != 1) else vs[::-1]))
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        vs = [idx[sx, sy, sz, e] for e in range(3)]
                        q(0, *(vs if sx * sy * sz > 0 else vs[::-1]))
        Pn = np.array(P)
        for f in F:  # a caixa é convexa: face que olha para o centro está do avesso
            if np.dot(np.cross(Pn[f[1]] - Pn[f[0]], Pn[f[2]] - Pn[f[0]]), Pn[f].mean(0)) < 0:
                f.reverse()
        t = MATERIAIS[mat][0]
        esc = 1 / TAMANHO[t] if t else 1
        fixo = np.array(pos) if t and t != 'madeira' and not any(rot) else np.zeros(3)   # alvenaria: fiadas contínuas entre peças
        maior = veio if veio is not None else int(np.argmax(tam))
        du, dv = self.g.random(2) if t in ('madeira', 'palha') else (0, 0)
        uv = []
        for f, e in zip(F, N):
            o = [i for i in range(3) if i != e]
            if t == 'madeira':
                eu = maior if maior != e else o[0]
                ev = next(i for i in o if i != eu)
            else:
                eu, ev = (0, 1) if e == 2 else (2, 1) if e == 0 else (0, 2)
            uv.append([((P[i][eu] + fixo[eu]) * esc + du, (P[i][ev] + fixo[ev]) * esc + dv) for i in f])
        self.poe(P, F, mat, uv=uv, liso=False, cor=cor, em=self.em(pos, rot))

    def giro(self, mat, perfil, pos=(0, 0, 0), rot=(0, 0, 0), lados=20, cor=(1, 1, 1), onda=0, liso=True):
        """Sólido de revolução em torno de Y. perfil: [(raio, y)]."""
        n = max(6, lados // 2) if self.n else lados
        if self.n and len(perfil) > 7:
            perfil = perfil[::2] + ([perfil[-1]] if len(perfil) % 2 == 0 else [])
        V, uv = [], []
        L = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(perfil, perfil[1:])])])
        rm = max(r for r, _ in perfil)
        for (r, y), l in zip(perfil, L):
            for i in range(n + 1):
                a = 2 * math.pi * i / n
                rr = r * (1 + onda * math.sin(a * 5 + y * 30))
                V.append((rr * math.sin(a), y, rr * math.cos(a)))
                uv.append((i / n * max(1, round(rm * 6)), l * 1.2))
        F = [[j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i] for j in range(len(perfil) - 1) for i in range(n)]
        self.poe(V, F, mat, uv=np.array(uv), liso=liso, cor=cor, em=self.em(pos, rot))

    def pau(self, mat, a, b, r, r2=None, lados=9, cor=(1, 1, 1)):
        """Vara, eixo ou poste entre dois pontos, com tampas."""
        a, b = Vector(a), Vector(b)
        r2 = r if r2 is None else r2
        d = b - a
        q = Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        n = min(5, lados) if self.n else lados
        V, uv = [], []
        t = MATERIAIS[mat][0]
        esc = 1 / TAMANHO[t] if t else 1
        o = self.g.random()
        for y, rr in ((0, r), (d.length, r2)):
            for i in range(n + 1):
                w = 2 * math.pi * i / n
                V.append((rr * math.sin(w), y, rr * math.cos(w)))
                uv.append((y * esc, i / n * max(.08, 2 * math.pi * r * esc) + o))
        F = [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)] + [list(range(n))[::-1], [n + 1 + i for i in range(n)]]
        self.poe(V, F, mat, uv=np.array(uv), cor=cor, em=Matrix.Translation(a) @ q)

    def tubo(self, mat, pts, r, lados=7, cor=(1, 1, 1)):
        for a, b in zip(pts, pts[1:]):
            self.pau(mat, a, b, r, r, lados, cor)

    def aro(self, mat, R, r, larg, pos=(0, 0, 0), rot=(0, 0, 0), lados=26, ini=0, fim=360, cor=(1, 1, 1)):
        """Anel de seção retangular em torno do eixo X (aro de roda, faixa de ferro)."""
        n = max(8, lados // 2) if self.n else lados
        V, F = [], []
        fecha = fim - ini >= 360
        for i in range(n + 1):
            a = math.radians(ini + (fim - ini) * i / n)
            for rr, x in ((R, -larg / 2), (R, larg / 2), (r, larg / 2), (r, -larg / 2)):
                V.append((x, rr * math.cos(a), rr * math.sin(a)))
        t = MATERIAIS[mat][0]
        esc = 1 / TAMANHO[t] if t else 1
        uv = []
        for i in range(n):
            for k in range(4):
                p, q = i * 4 + k, i * 4 + (k + 1) % 4
                F.append([p, p + 4, q + 4, q])
                u0, u1 = [math.radians((fim - ini) * z / n) * R * esc for z in (i, i + 1)]
                w = larg * esc if k % 2 == 0 else (R - r) * esc
                uv.append([(u0, 0), (u1, 0), (u1, w), (u0, w)])
        if not fecha:
            F += [[0, 1, 2, 3], [n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4]]
            uv += [[(0, 0)] * 4] * 2
        self.poe(V, F, mat, uv=uv, liso=False, cor=cor, em=self.em(pos, rot))

    def bola(self, mat, raios, pos=(0, 0, 0), lados=12, cor=(1, 1, 1), rot=(0, 0, 0), amassa=0):
        n = 6 if self.n else lados
        m = max(3, n // 2)
        V, uv = [], []
        f = self.g.random(3) * 9
        for j in range(m + 1):
            b = math.pi * j / m
            for i in range(n + 1):
                a = 2 * math.pi * i / n
                k = 1 + amassa * math.sin(3 * math.sin(a) + f[0]) * math.sin(b * 2 + f[1]) if amassa else 1
                V.append((raios[0] * math.sin(b) * math.sin(a) * k, raios[1] * math.cos(b) * k, raios[2] * math.sin(b) * math.cos(a) * k))
                uv.append((i / n, j / m))
        F = [[j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1] for j in range(m) for i in range(n)]
        self.poe(V, F, mat, uv=np.array(uv), cor=cor, em=self.em(pos, rot))

    def pano(self, mat, canto, u, v, ondas=(3, .03), n=(8, 5), cor=(1, 1, 1), cai=.0):
        """Tecido estendido entre canto, canto+u e canto+v; `cai`: barriga no meio. Dois lados."""
        nu, nv = (3, 2) if self.n else n
        c, u, v = Vector(canto), Vector(u), Vector(v)
        w = u.cross(v).normalized()
        V, uv = [], []
        for j in range(nv + 1):
            for i in range(nu + 1):
                a, b = i / nu, j / nv
                V.append(tuple(c + u * a + v * b + w * math.sin(a * ondas[0] * 6.283) * ondas[1] * b + Vector((0, -cai * math.sin(a * math.pi) * math.sin(b * math.pi), 0))))
                uv.append((a * u.length, b * v.length))
        F = [[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)]
        self.poe(V, F, mat, uv=np.array(uv), cor=cor)
        self.poe(V, [f[::-1] for f in F], mat, uv=np.array(uv), cor=cor)

    def roda(self, R, larg=.07, raios=8, macica=False):
        """Roda no plano YZ, eixo em X, centro na origem."""
        if macica:
            for k, (y, h) in enumerate(((-.62, .72), (0, .60), (.62, .72))):   # três pranchas unidas por travessas
                n = 5 if self.n else 9
                y0, y1 = (y - h / 2) * R, (y + h / 2) * R
                ys = np.linspace(max(-R, y0), min(R, y1), n)
                b = [(q, math.sqrt(max(0, R * R - q * q))) for q in ys]
                pts = [(z, q) for q, z in b] + [(-z, q) for q, z in b[::-1]]
                m = len(pts)
                V = [(s * larg / 2, q, z) for s in (-1, 1) for z, q in pts]
                F = [list(range(m))[::-1], [m + i for i in range(m)]] + [[i, (i + 1) % m, m + (i + 1) % m, m + i] for i in range(m)]
                self.poe(V, F, 'Madeira', liso=False, cor=(1 - .08 * k,) * 3)
            for z in (-.32, .32):
                self.caixa('MadeiraEscura', (larg * 1.7, R * 1.55, .09), (0, 0, z * R))
        else:
            self.aro('Madeira', R - .012, R - .085, larg, lados=28)
            for i in range(raios):
                a = 2 * math.pi * i / raios
                s, c = math.sin(a), math.cos(a)
                self.pau('Madeira', (0, c * .05, s * .05), (0, c * (R - .07), s * (R - .07)), .026, .019, 7)
        self.aro('Ferro', R, R - .014, larg * 1.05, lados=28)
        self.pau('MadeiraEscura', (-.12, 0, 0), (.12, 0, 0), .085, lados=12)
        for x in (-.10, .10):
            self.aro('Ferro', .092, .080, .025, (x, 0, 0), lados=12)
        self.pau('Ferro', (-.15, 0, 0), (.15, 0, 0), .03, lados=8)


def objeto(obra, nome, mats, pai=None, pos=(0, 0, 0)):
    """Fecha a obra num objeto do Blender só com os materiais usados."""
    usados = sorted(set(obra.mat))
    troca = {m: i for i, m in enumerate(usados)}
    obra.mat = [troca[m] for m in obra.mat]
    ob = obra.objeto(nome, [mats[m] for m in usados], pai, tinta=False)
    ob.data.validate()
    if pos != (0, 0, 0):
        ob.location = C.B(pos)
    return ob
