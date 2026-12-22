"""Gera as pessoas do jogo: corpo do MakeHuman (CC0) + roupas do século I modeladas aqui + esqueleto com nomes do Mixamo.

    python blender/scripts/generate_characters.py [nome ...] [--blend]

Saída: assets/characters/<nome>.glb com duas malhas (LOD0 de perto, LOD1 de longe) no mesmo esqueleto, e, com --blend,
blender/characters/<nome>.blend para editar. Dois materiais: "Pele" (textura própria) e "Tecido" (o jogo aplica a trama de
linho e tinge cada peça: a camada de UV "Tinta" diz se a face é túnica 1, manto/véu 2, couro/metal com cor fixa 0 ou 4).
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402  (traz o bpy)
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import corpo as H  # noqa: E402
import pele as T  # noqa: E402
from catalogo import PESSOAS  # noqa: E402
from corpo import O, ruido, suave  # noqa: E402

D45 = 0.70710678
FIXO, TUNICA, MANTO, METAL = 0, 1, 2, 4
COURO, COURO2, FERRO, LATAO, CARMIM = (0.10, 0.042, 0.018), (0.055, 0.025, 0.012), (0.42, 0.42, 0.44), (0.55, 0.36, 0.12), (0.30, 0.020, 0.018)
# ilha de UV do MakeHuman -> retângulo do atlas (a cabeça ganha metade da textura)
ILHAS = {'cabeca': ((0.641, 0.149, 0.994, 0.818), (0.505, 0.005, 0.998, 0.940)), 'corpo': ((0.009, 0.138, 0.752, 0.974), (0.004, 0.41, 0.495, 0.962)),
         'mao_d': ((0.361, 0.012, 0.554, 0.197), (0.004, 0.21, 0.200, 0.400)), 'mao_e': ((0.570, 0.011, 0.763, 0.196), (0.004, 0.21, 0.200, 0.400)),
         'pe_d': ((0.023, 0.010, 0.191, 0.169), (0.210, 0.21, 0.400, 0.400)), 'pe_e': ((0.198, 0.010, 0.366, 0.169), (0.210, 0.21, 0.400, 0.400)),
         'orbita_d': ((0.012, 0.547, 0.077, 0.633), (0.41, 0.33, 0.46, 0.40)), 'orbita_e': ((0.086, 0.547, 0.151, 0.633), (0.41, 0.33, 0.46, 0.40))}
OLHO_UV = (0.41, 0.21, 0.495, 0.295)


def ilhas(F, Tv):
    pai = list(range(len(Tv)))

    def raiz(x):
        while pai[x] != x:
            pai[x] = pai[pai[x]]
            x = pai[x]
        return x
    for q in F:
        for c in q[1:]:
            pai[raiz(c[1])] = raiz(q[0][1])
    grupos = {}
    for q in F:
        grupos.setdefault(raiz(q[0][1]), []).append(q)
    nome = {}
    for r, qs in grupos.items():
        i = [c[1] for q in qs for c in q]
        b = [*Tv[i].min(0), *Tv[i].max(0)]
        nome[r] = next((n for n, (o, _) in ILHAS.items() if np.allclose(b, o, atol=0.004)), None)
    return [nome[raiz(q[0][1])] for q in F]


def secao(P, ang, minimo=8):
    """Contorno convexo (raio por ângulo, em torno da origem) dos pontos P (x, z)."""
    if len(P) < minimo:
        return None
    d = np.stack([np.sin(ang), np.cos(ang)], 1)
    h = (P @ d.T).max(0)
    dif = np.cos(ang[:, None] - ang[None])
    r = np.where(dif > 0.05, h[None] / np.maximum(dif, 0.05), np.inf).min(1)
    return r


def grade(n, m, fecha=True):
    """Faces de uma grade de n anéis por m pontos (fecha: o último ponto liga no primeiro)."""
    k = m if fecha else m - 1
    return [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(k)]


def tubo(M, linha, raio, peso, seg=6, fecha=False, **k):
    """Cordão/correia ao longo de uma linha."""
    L = np.asarray(linha, float)
    n = len(L)
    V = []
    for i in range(n):
        a, b = L[(i - 1) % n if fecha else max(i - 1, 0)], L[(i + 1) % n if fecha else min(i + 1, n - 1)]
        t = (b - a) / (np.linalg.norm(b - a) + 1e-9)
        u = np.cross(t, [0, 1, 0.01])
        u /= np.linalg.norm(u) + 1e-9
        v = np.cross(t, u)
        r = raio if np.isscalar(raio) or isinstance(raio, tuple) else raio[i]
        r = np.atleast_1d(r)
        V += [L[i] + u * math.cos(q) * r[0] + v * math.sin(q) * r[-1] for q in np.linspace(0, 2 * math.pi, seg, endpoint=False)]
    F = grade(n, seg)
    if fecha:
        F += [((n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg, (j + 1) % seg, j) for j in range(seg)]
    M.junta(V, F, mat=1, peso=peso, escala=2, **k)


class Pessoa:
    def __init__(self, nome):
        self.nome, self.q = nome, PESSOAS[nome]
        q = self.q
        self.fem = bool(q.get('mulher'))
        self.X, self.W = H.corpo(self.fem, **q['corpo'])
        self.J, _ = H.esqueleto(self.fem)
        _, self.Tv, self.F, _, _ = H.base()
        self.M = C.Malha()
        J, X = self.J, self.X
        self.omb = J[O['LeftArm']]
        self.comp = [np.linalg.norm(J[O['LeftForeArm']] - J[O['LeftArm']]), np.linalg.norm(J[O['LeftHand']] - J[O['LeftForeArm']])]
        self.quadril = J[O['LeftUpLeg']][1]
        self.cintura = self.quadril + (0.13 if self.fem else 0.09)
        self.barra = self.quadril * (1 - q['tunica']) + 0.02
        # superfície lisa que envolve o corpo ("helper-tights"): base de toda roupa
        self.tf = [[c[0] for c in f] for f in self.F['helper-tights']]
        self.tv = np.array(sorted({i for f in self.tf for i in f}))
        self.med = {'J': J}
        vo = np.array(sorted({c for f in self.F['helper-l-eye'] for c, _ in f}))
        oc = (X[vo].min(0) + X[vo].max(0)) / 2
        ro = (X[vo, 1].max() - X[vo, 1].min()) / 2
        self.oc, self.ro = oc, ro
        self.med.update(olho=np.array([oc[0], oc[1], X[vo, 2].max()]), olhoC=oc[2], olhoR=ro)
        self.med['fcabelo'], self.med['fbarba'] = T.linha_cabelo(q, self.med), T.area_barba(q, self.med)

    def braco(self, P):
        """Posição ao longo do braço: 0 ombro, 1 cotovelo, 2 pulso; -1 fora dele."""
        P = np.asarray(P)
        x, y = np.abs(P[..., 0]) - self.omb[0], P[..., 1] - self.omb[1]
        d, lado = (x - y) * D45, np.abs((x + y) * D45)
        a = np.where(d < self.comp[0], d / self.comp[0], 1 + (d - self.comp[0]) / self.comp[1])
        return np.where((d > -0.03) & (lado < 0.14) & (x > -0.02), a, -1)

    # ------------------------------------------------------------------ pele
    def pele(self):
        q, X, W, J, Tv = self.q, self.X, self.W, self.J, self.Tv
        fs = self.F['body']
        il = ilhas(fs, Tv)
        manga, barra = q['manga'], self.barra
        gola = J[O['Neck']][1]
        guarda, partes = [], []
        for f, n in zip(fs, il):
            if n is None:
                continue
            c = X[[a for a, _ in f]].mean(0)
            if n == 'corpo':  # só o que a roupa deixa ver (com sobra por baixo)
                b = float(self.braco(c))
                visivel = (b > manga - 0.22) if b >= 0 else c[1] > gola - 0.10 or c[1] < barra + 0.09
                if not visivel:
                    continue
            guarda.append((f, n))
            partes.append(T.ORBITA if n.startswith('orbita') else T.PELE)
        for g, s in (('helper-l-eye', 1), ('helper-r-eye', -1)):
            for f in self.F[g]:
                if X[[a for a, _ in f], 2].mean() > self.oc[2] + self.ro * 0.15:
                    guarda.append((f, s))
                    partes.append(T.OLHO)
        uv, uv0, cant, tri = [], [], [], []
        for f, n in guarda:
            u0 = Tv[[t for _, t in f]]
            if isinstance(n, str):
                (a0, b0, a1, b1), (x0, y0, x1, y1) = ILHAS[n]
                u = np.stack([x0 + (u0[:, 0] - a0) / (a1 - a0) * (x1 - x0), y0 + (u0[:, 1] - b0) / (b1 - b0) * (y1 - y0)], 1)
            else:
                x0, y0, x1, y1 = OLHO_UV
                p = X[[a for a, _ in f]]
                u = np.stack([x0 + (x1 - x0) * (0.5 + 0.46 * (p[:, 0] - n * self.oc[0]) / self.ro), y0 + (y1 - y0) * (0.5 + 0.46 * (p[:, 1] - self.oc[1]) / self.ro)], 1)
            k = len(uv)
            uv.extend(u)
            uv0.extend(u0)
            cant.extend(a for a, _ in f)
            tri.extend((k, k + i, k + i + 1) for i in range(1, len(f) - 1))
        uv, uv0, cant, tri = np.array(uv), np.array(uv0), np.array(cant), np.array(tri)
        ptri = np.concatenate([[p] * (len(f) - 2) for (f, _), p in zip(guarda, partes)])
        # normais e oclusão simples (côncavo = escuro)
        N = np.zeros_like(X)
        for t in tri:
            a, b, c = X[cant[t]]
            np.add.at(N, cant[t], np.cross(b - a, c - a))
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        us = np.unique(cant)
        oc = np.ones(len(X))
        faces = [[a for a, _ in f] for f, _ in guarda]
        bvh = BVHTree.FromPolygons([tuple(p) for p in X], faces)
        rng = np.random.default_rng(3)
        D = rng.normal(size=(20, 3))
        D /= np.linalg.norm(D, axis=1, keepdims=True)
        for i in us:
            d = D * np.sign(D @ N[i])[:, None] + N[i] * 0.3
            o = Vector(X[i] + N[i] * 0.002)
            oc[i] = 1 - np.mean([1 - h[3] / 0.05 if (h := bvh.ray_cast(o, Vector(e), 0.05))[0] else 0 for e in d])
        R = 1024
        atr = np.concatenate([X[cant], N[cant], uv0, oc[cant][:, None]], 1)
        A, tem = np.zeros((R, R, 9), 'f4'), np.zeros((R, R), bool)
        parte = np.full((R, R), -1)
        for p in (T.PELE, T.ORBITA, T.OLHO):
            a, m = T.rasteriza(R, uv, tri[ptri == p], atr)
            A[m], parte[m], tem = a[m], p, tem | m
        cor, nor, orm = T.pinta(q, self.med, A, tem, parte)
        self.mpele = C.material('Pele', C.imagem('pele_cor', cor), C.imagem('pele_normal', nor[::2, ::2], True), C.imagem('pele_orm', orm[::2, ::2], True))

        # ---- volume do cabelo e da barba na própria malha
        V = X.copy()
        uvv = np.zeros((len(X), 2))
        uvv[cant] = uv0
        cab = np.zeros(len(X), bool)
        for f, n in guarda:
            if n == 'cabeca':
                cab[[a for a, _ in f]] = True
        ey, ez, topo = self.med['olho'][1], self.med['olho'][2], X[cab, 1].max()
        self.topo = topo
        coberto = q.get('turbante') or q.get('veu') or q.get('armadura')
        P = X[cab]
        m = suave(0.25, 1.0, self.med['fcabelo'](P, T.amostra(T.mascara('ears'), uvv[cab])))
        d = P - [0, ey + 0.015, ez - 0.095]
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        vol = min(q.get('volume', 0.012), 0.004 if coberto else 1)
        tuf = ruido(P * [1, 0.5, 1], 0.016, 6) - 0.4
        nuca = suave(ey - 0.02, ey - 0.08, P[:, 1]) * (P[:, 2] < ez - 0.1) * (0 if coberto else 0.012)
        V[cab] += d * (m * (vol * (1 + 0.9 * tuf) + nuca))[:, None]
        if q.get('barba'):
            b = suave(0.2, 0.9, self.med['fbarba'](P, T.amostra(T.mascara('lips'), uvv[cab])))
            baixo = suave(ey - 0.055, ey - 0.12, P[:, 1])
            t = q['barba']
            o = ruido(P * [1, 0.4, 1], 0.012, 5) - 0.35
            V[cab] += N[cab] * (b * (0.004 + 0.010 * baixo) * (1 + 1.1 * o))[:, None]
            frente = suave(ez - 0.11, ez - 0.03, P[:, 2])
            V[cab] += (b * baixo * frente)[:, None] * np.stack([-P[:, 0] * 0.25, -t * (0.75 + 0.5 * o), np.full(len(P), 0.010 + 0.1 * t)], 1)
        self.V = V
        rem = {int(i): k for k, i in enumerate(us)}
        self.M.junta(V[us], [[rem[a] for a, _ in f] for f, _ in guarda], mat=0, peso=W[us],
                     uv=[[tuple(z) for z in uv[s:s + len(f)]] for (f, _), s in zip(guarda, np.cumsum([0] + [len(f) for f, _ in guarda[:-1]]))])
        self.bcab = BVHTree.FromPolygons([tuple(p) for p in V], [[a for a, _ in f] for f, n in guarda if n == 'cabeca'])

    # ------------------------------------------------------------------ roupa
    def casca(self, escolhe, folga, slot, cor=(1, 1, 1), dobra=0.006, semente=1, alisa=8, borda=0.012, metal=False, escala=3.0):
        """Peça tirada da superfície do corpo: escolhe as faces, afasta, alisa, cria dobras e vira a borda para dentro.
        `folga` pode ser número ou função(P) -> metros."""
        X, W = self.X, self.W
        fs = [f for f in self.tf if escolhe(X[f].mean(0))]
        us = sorted({i for f in fs for i in f})
        rem = {a: k for k, a in enumerate(us)}
        F = [[rem[a] for a in f] for f in fs]
        P0, w = X[us], W[us]
        # subdivide uma vez: dobras precisam de malha mais fina
        P0, w, F = self.divide(P0, w, F)
        n = len(P0)
        N = np.zeros_like(P0)
        ar = {}
        for f in F:
            c = np.cross(P0[f[1]] - P0[f[0]], P0[f[2]] - P0[f[0]])
            for a, b in zip(f, f[1:] + f[:1]):
                N[a] += c
                ar.setdefault((min(a, b), max(a, b)), []).append((a, b))
        A = np.array(list(ar))
        grau = np.bincount(A.ravel(), minlength=n)[:, None]

        def media(Q):
            s = np.zeros_like(Q)
            np.add.at(s, A[:, 0], Q[A[:, 1]])
            np.add.at(s, A[:, 1], Q[A[:, 0]])
            return s / np.maximum(grau, 1)
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        for _ in range(4):
            N = N * 0.4 + media(N) * 0.6
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        fo = folga(P0) if callable(folga) else np.full(n, folga)
        P = P0 + N * fo[:, None]
        bs = [v[0] for v in ar.values() if len(v) == 1]
        eb = np.zeros(n, bool)
        for a, b in bs:
            eb[[a, b]] = True
        for _ in range(alisa):
            Q = media(P)
            Q[eb] = P[eb] * 0.6 + Q[eb] * 0.4
            P = P * 0.4 + Q * 0.6
        # borda lisa: sem isto o corte segue os quadrados da malha e fica serrilhado
        if len(bs):
            E_ = np.array(bs)
            gb = np.bincount(E_.ravel(), minlength=n)[:, None]
            for _ in range(14):
                sb = np.zeros_like(P)
                np.add.at(sb, E_[:, 0], P[E_[:, 1]])
                np.add.at(sb, E_[:, 1], P[E_[:, 0]])
                P[eb] = P[eb] * 0.45 + (sb[eb] / gb[eb]) * 0.55
            for _ in range(5):
                Q = media(P)
                Q[eb] = P[eb]
                P = P * 0.5 + Q * 0.5
        if dobra:
            r = ruido(P0 * [1, 0.32, 1], 0.035, semente) * 0.7 + ruido(P0 * [1, 0.4, 1], 0.017, semente + 1) * 0.3 - 0.45
            P += N * (r * dobra * 2.2)[:, None]
        # nunca atravessa o corpo
        s = ((P - P0) * N).sum(1)
        P += N * np.maximum(0.006 - s, 0)[:, None] * (0.7 if folga is None else 1)
        nb = len(P)
        V = np.concatenate([P, P[eb] - N[eb] * borda])
        dentro = {int(i): nb + k for k, i in enumerate(np.nonzero(eb)[0])}
        F2 = F + [[b, a, dentro[a], dentro[b]] for a, b in bs]
        ao = np.ones(len(V))
        if dobra:
            ao[:nb] = np.clip(1 + 0.9 * r, 0.62, 1.08)
        ao[nb:] = 0.5
        cv = np.asarray(cor)[None] * ao[:, None]
        self.M.junta(V, F2, mat=1, cor=cv, slot=METAL if metal else slot, peso=np.concatenate([w, w[eb]]), escala=escala)
        return P

    @staticmethod
    def divide(P, w, F):
        m, P, w, G = {}, list(P), list(w), []

        def meio(a, b):
            k = (min(a, b), max(a, b))
            if k not in m:
                m[k] = len(P)
                P.append((P[a] + P[b]) / 2)
                w.append((w[a] + w[b]) / 2)
            return m[k]
        for f in F:
            c = len(P)
            P.append(np.mean([P[i] for i in f], 0))
            w.append(np.mean([w[i] for i in f], 0))
            e = [meio(a, b) for a, b in zip(f, f[1:] + f[:1])]
            for i, a in enumerate(f):
                G.append([a, e[i], c, e[i - 1]])
        return np.array(P), np.array(w), G

    def saia(self, y0, y1, folga, abre, slot, cor=(1, 1, 1), dobras=11, amp=0.020, n=15, m=60, semente=0, arco=None, borda_topo=None, borda_baixo=None, escala=3.0):
        """Pano que cai da cintura até a barra, com pregas. arco (a0, a1): só parte da volta."""
        P = self.X[self.tv]
        P = P[(self.braco(P) < 0.05) & (np.abs(P[:, 0]) < 0.32)]
        ang = np.linspace(0, 2 * math.pi, m, endpoint=False) if arco is None else np.linspace(*arco, m)
        cz = self.J[O['Hips']][2]
        V, w, ao = np.zeros((n, m, 3)), np.zeros((n, m, 22)), np.ones((n, m))
        ant = None
        fase = ruido(np.stack([np.sin(ang), np.cos(ang), ang * 0], 1), 0.5, semente + 40) * 5
        joe = self.J[O['LeftLeg']][1]
        for i in range(n):
            t = i / (n - 1)
            topo = y0 if borda_topo is None else borda_topo(ang)
            baixo = y1 if borda_baixo is None else borda_baixo(ang)
            y = topo + (baixo - topo) * t
            ym = float(np.mean(y))
            k = np.abs(P[:, 1] - ym) < 0.03
            r = secao(P[k][:, [0, 2]] - [0, cz], ang)
            r = ant if r is None else r if ant is None else np.maximum(r, ant * 0.985)
            ant = r
            t2 = np.clip((y0 - y) / (y0 - y1), 0, 1)
            f1 = np.sin(ang * dobras + fase)
            f2 = np.sin(ang * (dobras * 2 + 1) + fase * 1.7)
            dob = (f1 * 0.7 + f2 * 0.3)
            a = amp * (0.25 + 0.75 * t2 ** 0.7)
            rr = r + folga + abre * t2 + a * dob - (0.022 if i == 0 else 0)
            V[i] = np.stack([np.sin(ang) * rr, y + 0.012 * t2 * np.sin(ang * 3 + semente), cz + np.cos(ang) * rr], 1)
            ao[i] = np.clip(0.86 + 0.24 * dob * (0.35 + 0.65 * t2), 0.55, 1.05)
            coxa = suave(self.quadril + 0.06, self.quadril - 0.24, y) * 0.86
            lado = suave(-0.11, 0.11, V[i, :, 0])
            can = suave(joe + 0.05, joe - 0.38, y) * 0.62
            for l, s in (('Left', lado), ('Right', 1 - lado)):
                w[i, :, O[l + 'UpLeg']], w[i, :, O[l + 'Leg']] = coxa * s * (1 - can), coxa * s * can
            w[i, :, 0] = 1 - coxa
        F = [f[::-1] for f in grade(n, m, arco is None)]
        V, w, ao = V.reshape(-1, 3), w.reshape(-1, 22), ao.reshape(-1)
        # avesso só perto da barra (o que dá para ver de baixo)
        k = (n - 5) * m
        c = np.array([0, 0, cz])
        D = (V[k:] - c) * [0.965, 1, 0.965] + c
        b = len(V)
        F2 = [[x - k + b for x in f[::-1]] for f in F if min(f) >= k]
        ult = (n - 1) * m
        F3 = [(ult + (j + 1) % m, ult + j, ult + j - k + b, ult + (j + 1) % m - k + b)[::-1] for j in range(m if arco is None else m - 1)]
        cv = np.asarray(cor)[None] * np.concatenate([ao, ao[k:] * 0.45])[:, None]
        self.M.junta(np.concatenate([V, D]), F + F2 + F3, mat=1, cor=cv, slot=slot, peso=np.concatenate([w, w[k:]]), escala=escala)

    def faixa(self, y, alt, folga, slot, cor, metal=False, m=36):
        """Cinto."""
        P = self.X[self.tv]
        P = P[(self.braco(P) < 0.05) & (np.abs(P[:, 1] - y) < 0.03)]
        ang = np.linspace(0, 2 * math.pi, m, endpoint=False)
        cz = self.J[O['Hips']][2]
        r = secao(P[:, [0, 2]] - [0, cz], ang)
        V = []
        for dy, dr in ((alt / 2, -0.012), (alt / 2, 0), (alt / 4, 0.004), (-alt / 4, 0.004), (-alt / 2, 0), (-alt / 2, -0.012)):
            V += [(math.sin(a) * (q + folga + dr), y + dy, cz + math.cos(a) * (q + folga + dr)) for a, q in zip(ang, r)]
        w = np.zeros(22)
        w[O['Hips']], w[O['Spine']] = 0.5, 0.5
        self.M.junta(V, [f[::-1] for f in grade(6, m)], mat=1, cor=cor, slot=METAL if metal else slot, peso=w, escala=4)
        return r[0] + folga + cz

    def tunica(self):
        q, J = self.q, self.J
        gola, manga, cin = J[O['Neck']][1] - (0.012 if self.fem else 0.02), q['manga'], self.cintura
        cor = CARMIM if q.get('armadura') else (1, 1, 1)
        slot = TUNICA

        def esc(c):
            b = float(self.braco(c))
            if b >= 0 and abs(c[0]) > self.omb[0] - 0.01:
                return b < manga
            return cin - 0.09 < c[1] < gola - 0.35 * max(0, c[2] - J[O['Neck']][2])

        def fo(P):
            b = self.braco(P)
            f = 0.013 + 0.012 * suave(J[O['Spine2']][1], cin, P[:, 1])
            # manga larga: o pano pende para baixo do braço
            y = (np.abs(P[:, 0]) - self.omb[0] + P[:, 1] - self.omb[1]) * D45
            f = np.where(b > 0.02, 0.012 + (0.020 + 0.030 * (y < 0)) * np.clip(b / max(manga, 0.3), 0, 1), f)
            return f
        self.casca(esc, fo, slot, (1, 1, 1), 0.0075, 1)
        self.saia(cin + 0.03, self.barra, 0.016, 0.05 if q['tunica'] > 0.8 else 0.055, slot, dobras=10 if q['tunica'] > 0.8 else 12, amp=0.017 if q['tunica'] > 0.8 else 0.015, semente=len(self.nome))
        if not q.get('armadura'):
            c = COURO if not self.fem else (0.35, 0.22, 0.10)
            z = self.faixa(cin, 0.045, 0.030, FIXO, c)
            w = np.zeros(22)
            w[O['Hips']] = 0.7
            w[O['LeftUpLeg']] = 0.3
            for dx, l in () if self.q.get('manto') else ((-0.012, 0.22), (0.014, 0.17)):  # pontas do nó
                tubo(self.M, [(0.03 + dx * t * 2, cin - 0.01 - l * t, z + 0.006 + 0.035 * math.sin(t * 2.2)) for t in np.linspace(0, 1, 6)], (0.013, 0.004), w, 5, cor=c)
        del cor

    def manto(self):
        """Manto (himation) sobre o ombro esquerdo, cruzando o peito até o quadril direito, e a queda da frente."""
        J, cin = self.J, self.cintura
        gola = J[O['Neck']][1] + 0.005
        esc_y = J[O['Spine2']][1]

        def esc(c):
            b = float(self.braco(c))
            if b >= 0 and c[0] < 0:
                return False
            if b >= 0 and c[0] > self.omb[0]:
                return b < 0.62
            return c[1] > cin - 0.09 and c[1] < gola and (c[0] + 0.055) * 1.9 > (c[1] - esc_y) * (0.9 if c[2] < 0.02 else 1.25) - 0.13 and c[0] > -0.30

        def fo(P):
            b = self.braco(P)
            return np.where(b > 0.02, 0.034 + 0.035 * np.clip(b, 0, 1), 0.036)
        self.casca(esc, fo, MANTO, (1, 1, 1), 0.013, 21, alisa=7, borda=0.02)
        baixo = self.quadril * 0.42
        self.saia(cin + 0.035, baixo, 0.056, 0.062, MANTO, dobras=8, amp=0.020, n=11, m=52, semente=9,
                  borda_baixo=lambda a: baixo + 0.16 * (0.5 + 0.5 * np.sin(a + 3.6)))
        # ponta que cai do ombro pelas costas e pela frente
        for s, comp in ((1, 0.62), (-1, 0.5)):
            n, m = 12, 9
            V, w = np.zeros((n, m, 3)), np.zeros((n, m, 22))
            for i in range(n):
                for j in range(m):
                    u, v = i / (n - 1), j / (m - 1)
                    x = 0.075 + 0.125 * v + 0.006 * math.sin(v * 14 + u * 3)
                    y = self.omb[1] + 0.055 - 0.03 * abs(v - 0.4) - comp * u
                    P = self.X[self.tv]
                    k = (np.abs(P[:, 1] - max(y, cin)) < 0.03) & (np.abs(P[:, 0] - x) < 0.04) & (self.braco(P) < 0.1)
                    z = (P[k, 2] * s).max() if k.any() else 0.09
                    V[i, j] = (x, y, s * (z + 0.058 + 0.012 * math.cos(v * 17) + 0.02 * u))
                    a = suave(self.omb[1] - 0.05, cin, y)
                    w[i, j, O['Spine2']], w[i, j, O['Hips']] = 1 - a, a
            F = grade(n, m, False)
            F = F if s < 0 else [f[::-1] for f in F]
            ao = np.clip(0.88 + 0.22 * np.cos(np.arange(m) / (m - 1) * 17), 0.6, 1.05)
            cv = np.repeat(np.tile(ao, n)[:, None], 3, 1)
            V = V.reshape(-1, 3)
            self.M.junta(V, F, mat=1, cor=cv, slot=MANTO, peso=w.reshape(-1, 22), escala=3)
            self.M.junta(V - [0, 0, s * 0.006], [f[::-1] for f in F], mat=1, cor=cv * 0.6, slot=MANTO, peso=w.reshape(-1, 22), escala=3)

    def veu(self):
        """Véu: cobre a cabeça, emoldura o rosto e cai sobre os ombros e as costas."""
        J, (ex, ey, ez), topo = self.J, self.med['olho'], self.topo
        n, m = 22, 41
        c = np.array([0, ey + 0.012, ez - 0.095])
        ye = self.omb[1] + 0.045
        V, w, ao = np.zeros((n, m, 3)), np.zeros((n, m, 22)), np.ones((n, m))
        P = self.X[self.tv]
        P = P[P[:, 1] > self.cintura]
        cabt = BVHTree.FromPolygons([tuple(p) for p in self.X], self.tf)
        for j in range(m):
            a = -math.pi + 2 * math.pi * j / (m - 1)
            a = math.pi - a * 0.80  # abertura de 72 graus na frente
            s, k = math.sin(a), math.cos(a)
            for i in range(n):
                u = i / (n - 1)
                if u < 0.45:  # calota
                    t = u / 0.45 * math.pi * 0.56
                    d = Vector((math.sin(t) * s, math.cos(t), math.sin(t) * k))
                    if t < 1.2:  # frente recua para a linha do cabelo
                        d = Vector((d.x, d.y, d.z)).normalized()
                    h = self.bcab.ray_cast(Vector(c) + d * 0.35, -d, 0.35)
                    r = 0.35 - h[3] if h[0] else 0.10
                    p = c + np.array(d) * (r + 0.011)
                    if i:
                        p = p
                    V[i, j] = p
                    base = p
                    w[i, j, O['Head']] = 1
                else:
                    t = (u - 0.45) / 0.55
                    y0 = base[1]
                    y = y0 + (ye - 0.24 * (1 if k < 0 else 0.55) - y0) * t
                    r0 = math.hypot(base[0], base[2] - c[2])
                    # apoia nos ombros
                    o = Vector((s * 0.6, y, c[2] - 0.03 + k * 0.6))
                    h = cabt.ray_cast(o, Vector((-s, 0, -k)), 0.6)
                    rc = 0.6 - h[3] + 0.050 if h[0] else 0
                    pesc = r0 * (1 - 0.10 * math.sin(min(t * 2.2, 1) * math.pi)) + 0.03 * t
                    r = max(pesc, min(rc, 0.30))
                    r += (0.007 * math.sin(a * 13) + 0.005 * math.sin(a * 23 + 2)) * min(1, t * 2)
                    V[i, j] = (s * r, y, c[2] - 0.03 * t + k * r)
                    q = suave(J[O['Head']][1] + 0.01, self.omb[1] + 0.03, y)
                    w[i, j, O['Head']], w[i, j, O['Spine2']] = 1 - q, q
                    ao[i, j] = np.clip(0.9 + 0.2 * math.sin(a * 13), 0.65, 1.05)
        for _ in range(3):
            Q = V.copy()
            Q[1:-1, 1:-1] = (V[:-2, 1:-1] + V[2:, 1:-1] + V[1:-1, :-2] + V[1:-1, 2:]) / 4
            V[8:] = V[8:] * 0.5 + Q[8:] * 0.5
        F = grade(n, m, False)
        V, w, ao = V.reshape(-1, 3), w.reshape(-1, 22), np.repeat(ao.reshape(-1)[:, None], 3, 1)
        self.M.junta(V, F, mat=1, cor=ao, slot=MANTO, peso=w, escala=3)
        g = V - c
        g[:, 1] = 0
        self.M.junta(V - g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-6) * 0.005 - [0, 0.003, 0], [f[::-1] for f in F], mat=1, cor=ao * 0.5, slot=MANTO, peso=w, escala=3)

    def turbante(self):
        """Pano enrolado: voltas inclinadas sobre a testa, calota e a ponta que protege a nuca."""
        (ex, ey, ez), topo = self.med['olho'], self.topo
        w = np.zeros(22)
        w[O['Head']] = 1
        c = np.array([0, ey, ez - 0.095])
        P = self.V[[i for i in range(len(self.V)) if self.V[i, 1] > ey + 0.02 and abs(self.V[i, 0]) < 0.12 and self.V[i, 1] < topo + 0.03]]
        ang = np.linspace(0, 2 * math.pi, 34, endpoint=False)
        r = secao(P[:, [0, 2]] - c[[0, 2]], ang)
        for k, (h, incl, gr, enc) in enumerate(((0.058, 0.22, 0.021, 1.0), (0.076, -0.20, 0.022, 0.97), (0.092, 0.10, 0.021, 0.88), (0.105, -0.10, 0.019, 0.70))):
            L = [(math.sin(a) * (q * enc + 0.006), ey + h + incl * 0.10 * math.sin(a + 0.4 * k) + 0.012 * -math.cos(a), c[2] + math.cos(a) * (q * enc + 0.006)) for a, q in zip(ang, r)]
            rr = [(gr * (0.8 + 0.25 * math.sin(a * 5 + k * 2)), gr * (1.05 + 0.2 * math.sin(a * 3 + k))) for a in ang]
            tubo(self.M, L, rr, w, 9, True, slot=MANTO, cor=(0.94 - 0.05 * (k % 2),) * 3)
        V = [(0, ey + 0.128, c[2])] + [(math.sin(a) * q * e, ey + y, c[2] + math.cos(a) * q * e) for e, y in ((0.45, 0.122), (0.8, 0.105)) for a, q in zip(ang, r)]
        m = len(ang)
        self.M.junta(V, [(0, 1 + j, 1 + (j + 1) % m) for j in range(m)] + [(1 + j, 1 + m + j, 1 + m + (j + 1) % m, 1 + (j + 1) % m) for j in range(m)], mat=1, slot=MANTO, peso=w, escala=3)
        n, m = 8, 9
        V, wt = np.zeros((n, m, 3)), np.zeros((n, m, 22))
        for i in range(n):
            for j in range(m):
                u, v = i / (n - 1), j / (m - 1) * 2 - 1
                V[i, j] = (v * (0.075 + 0.035 * u), ey + 0.06 - 0.26 * u, c[2] - 0.108 - 0.02 * math.sin(u * 3) + 0.05 * v * v + 0.006 * math.sin(v * 11))
                q = suave(ey - 0.10, ey - 0.2, V[i, j, 1])
                wt[i, j, O['Head']], wt[i, j, O['Spine2']] = 1 - q, q
        F, V, wt = grade(n, m, False), V.reshape(-1, 3), wt.reshape(-1, 22)
        self.M.junta(V, F, mat=1, slot=MANTO, peso=wt, escala=3)
        self.M.junta(V + [0, 0, 0.006], [f[::-1] for f in F], mat=1, slot=MANTO, cor=(0.6,) * 3, peso=wt, escala=3)

    def sandalias(self):
        X, J = self.X, self.J
        pes = [i for f, n in zip(self.F['body'], ilhas(self.F['body'], self.Tv)) if n in ('pe_e', 'pe_d') for i, _ in f]
        P = X[np.unique(pes)]
        for l, s in (('Left', 1), ('Right', -1)):
            p = P[P[:, 0] * s > 0]
            pp = p[p[:, 1] < 0.05]
            ang = np.linspace(0, 2 * math.pi, 26, endpoint=False)
            c = np.array([pp[:, 0].mean(), 0, pp[:, 2].mean()])
            r = secao(pp[:, [0, 2]] - c[[0, 2]], ang)
            w = np.zeros((78, 22))
            pt = [(c[0] + math.sin(a) * (q + 0.005), y, c[2] + math.cos(a) * (q + 0.005)) for y in (0.012, -0.006) for a, q in zip(ang, r)]
            pt = np.array(pt)
            zt = J[O[l + 'ToeBase']][2]
            k = suave(zt - 0.03, zt + 0.02, pt[:, 2])
            w = np.zeros((52, 22))
            w[:, O[l + 'Foot']], w[:, O[l + 'ToeBase']] = 1 - k, k
            self.M.junta(pt, [(j, 26 + j, 26 + (j + 1) % 26, (j + 1) % 26) for j in range(26)] + [list(range(26)), list(range(51, 25, -1))], mat=1, cor=COURO2, peso=w, escala=5, liso=False)
            for zf, incl, y0 in ((0.055, 0.35, 0.0), (0.10, 0.1, 0.0)):  # correias do peito do pé
                z0 = J[O[l + 'Foot']][2] + zf
                k = np.abs(p[:, 2] - z0 + incl * (p[:, 1] - 0.03)) < 0.013
                if k.sum() < 6:
                    continue
                q = p[k]
                cx, cy = q[:, 0].mean(), q[:, 1].mean()
                a2 = np.linspace(0, 2 * math.pi, 14, endpoint=False)
                rr = secao(q[:, :2] - [cx, cy], a2)
                w1 = np.zeros(22)
                w1[O[l + 'Foot']] = 1
                tubo(self.M, [(cx + math.sin(a) * (d + 0.003), max(0.004, cy + math.cos(a) * (d + 0.003)), z0 - incl * (cy + math.cos(a) * d - 0.03)) for a, d in zip(a2, rr)], (0.007, 0.003), w1, 5, True, cor=COURO)
            canela = X[self.tv]
            for y in ((0.115,) if not self.q.get('armadura') else (0.115, 0.16, 0.205)):  # correia do tornozelo (caligae: três)
                q = canela[(np.abs(canela[:, 1] - y) < 0.016) & (canela[:, 0] * s > 0)]
                if len(q) < 6:
                    continue
                cx, cz = q[:, 0].mean(), q[:, 2].mean()
                rr = secao(q[:, [0, 2]] - [cx, cz], a2)
                w1 = np.zeros(22)
                w1[O[l + 'Foot']], w1[O[l + 'Leg']] = (0.5, 0.5) if y < 0.13 else (0, 1)
                tubo(self.M, [(cx + math.sin(a) * (d - 0.001), y + 0.008 * math.cos(a), cz + math.cos(a) * (d - 0.001)) for a, d in zip(a2, rr)], (0.004, 0.006), w1, 5, True, cor=COURO)

    def alforje(self):
        """Bolsa de viagem a tiracolo."""
        J, cin = self.J, self.cintura
        L = []
        P = self.X[self.tv]
        P = P[self.braco(P) < 0.1]
        for t in np.linspace(0, 1, 20, endpoint=False):
            a = 2 * math.pi * t
            y = J[O['Spine2']][1] - 0.02 + math.cos(a) * 0.235
            x = -math.cos(a) * 0.115 * (1 if math.cos(a) > 0 else 1.45)
            z = 1 if math.sin(a) > 0 else -1
            k = (np.abs(P[:, 1] - y) < 0.03) & (np.abs(P[:, 0] - x) < 0.035)
            zz = (P[k, 2] * z).max() if k.any() else 0.07
            L.append((x, y, z * (zz + 0.034) * min(1, abs(math.sin(a)) * 2.2)))
        w = np.zeros(22)
        w[O['Spine1']], w[O['Spine2']], w[O['Hips']] = 0.35, 0.35, 0.3
        tubo(self.M, L, (0.013, 0.003), w, 5, True, cor=COURO)
        n, m = 7, 16
        V = []
        for i in range(n):
            v = i / (n - 1)
            f = math.sin(min(1, 0.25 + v * 1.1) * math.pi * 0.62)
            for j in range(m):
                a = 2 * math.pi * j / m
                V.append((0.205 + 0.035 * f * math.sin(a), cin - 0.02 - 0.20 * v, self.J[0][2] + 0.095 * f * np.sign(math.cos(a)) * abs(math.cos(a)) ** 0.7))
        w = np.zeros(22)
        w[O['Hips']], w[O['LeftUpLeg']] = 0.75, 0.25
        self.M.junta(V, [f[::-1] for f in grade(n, m)] + [list(range(m)), list(range((n - 1) * m + m - 1, (n - 1) * m - 1, -1))], mat=1, cor=(0.20, 0.10, 0.045), peso=w, escala=4)

    def armadura(self):
        """Legionário: lorica segmentata, cinto com tiras (cingulum), elmo com crista e lenço no pescoço."""
        J, cin = self.J, self.cintura
        P = self.X[self.tv]
        cz = J[O['Hips']][2]
        ang = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        ys = np.linspace(cin + 0.015, self.omb[1] + 0.012, 8)
        peito = None
        for i in range(7):  # lâminas sobrepostas
            y = (ys[i] + ys[i + 1]) / 2
            k = (np.abs(P[:, 1] - y) < 0.035) & (self.braco(P) < 0.02)
            r = secao(P[k][:, [0, 2]] - [0, cz], ang)
            r = r if peito is None else np.maximum(r, peito * 0.97)
            peito = r
            h = ys[1] - ys[0]
            V = []
            for dy, dr in ((h * 0.62, 0.018), (h * 0.55, 0.030), (0, 0.033), (-h * 0.5, 0.037), (-h * 0.55, 0.026)):
                V += [(math.sin(a) * (q + dr) * (1 if abs(math.sin(a)) < 0.8 or i < 5 else 0.97), y + dy, cz + math.cos(a) * (q + dr)) for a, q in zip(ang, r)]
            t = i / 6
            w = np.zeros(22)
            w[O['Spine']], w[O['Spine1']], w[O['Spine2']] = max(0, 1 - 2 * t), 1 - abs(2 * t - 1), max(0, 2 * t - 1)
            self.M.junta(V, [f[::-1] for f in grade(5, 40)][::-1], mat=1, cor=FERRO, slot=METAL, peso=w, escala=3)
            for s in (1, -1):  # fivelas
                self.caixa((s * 0.022, y, cz + r[0] + 0.038), (0.012, h * 0.35, 0.004), w, LATAO)
        for k in range(5):  # ombreiras
            a0, a1 = -0.75 + 0.30 * k, -0.30 + 0.30 * k

            def esc(c, a0=a0, a1=a1):
                x, y = abs(c[0]) - self.omb[0], c[1] - self.omb[1]
                d, lado = (x - y) * D45, (x + y) * D45
                return a0 * self.comp[0] < d < (a1 + 0.12) * self.comp[0] and lado > -0.030 and c[1] < J[O['Neck']][1] + 0.0
            self.casca(esc, 0.040 - 0.004 * k, FIXO, FERRO, 0, alisa=3, borda=0.012, metal=True)
        z = self.faixa(cin, 0.05, 0.036, FIXO, COURO2)
        w = np.zeros(22)
        w[O['Hips']] = 1
        for j in range(5):
            x = (j - 2) * 0.034
            self.caixa((x, cin, z + 0.002 - abs(x) * 0.25), (0.013, 0.02, 0.004), w, LATAO)
            wl = np.zeros(22)
            wl[O['Hips']], wl[O['LeftUpLeg' if x > 0 else 'RightUpLeg']] = 0.55, 0.45
            if j in (1, 2, 3):
                self.caixa((x, cin - 0.13, z + 0.022), (0.013, 0.11, 0.003), wl, COURO)
                self.caixa((x, cin - 0.235, z + 0.024), (0.011, 0.014, 0.004), wl, LATAO)
        # gládio à direita
        self.caixa((-0.215, cin - 0.20, cz + 0.02), (0.012, 0.25, 0.032), np.eye(22)[O['Hips']] * 0.75 + np.eye(22)[O['RightUpLeg']] * 0.25, COURO)
        for y, t, c in ((cin + 0.055, (0.014, 0.008, 0.045), LATAO), (cin + 0.10, (0.013, 0.045, 0.014), (0.45, 0.35, 0.22)), (cin + 0.15, (0.019, 0.017, 0.021), (0.35, 0.22, 0.1))):
            self.caixa((-0.215, y, cz + 0.02), t, np.eye(22)[O['Hips']] * 0.9 + np.eye(22)[O['RightUpLeg']] * 0.1, c)
        # lenço
        nk = J[O['Neck']]
        w = np.zeros(22)
        w[O['Spine2']], w[O['Neck']] = 0.6, 0.4
        tubo(self.M, [(math.sin(a) * 0.072, nk[1] - 0.012 + 0.010 * -math.cos(a), nk[2] + 0.005 + math.cos(a) * 0.070) for a in np.linspace(0, 2 * math.pi, 20, endpoint=False)], (0.018, 0.022), w, 7, True, cor=CARMIM)
        # elmo
        (ex, ey, ez) = self.med['olho']
        c = np.array([0, ey + 0.012, ez - 0.095])
        w = np.zeros(22)
        w[O['Head']] = 1
        n, m = 11, 36
        V = []
        for i in range(n):
            t = 0.02 + i / (n - 1) * 1.53
            for j in range(m):
                a = 2 * math.pi * j / m
                d = Vector((math.sin(t) * math.sin(a), math.cos(t), math.sin(t) * math.cos(a)))
                h = self.bcab.ray_cast(Vector(c) + d * 0.35, -d, 0.35)
                r = min(0.35 - h[3], 0.135) if h[0] else 0.10
                p = c + np.array(d) * (r + 0.012)
                p[1] = max(p[1], ey + 0.036 if math.cos(a) > 0 else ey - 0.02)
                V.append(p)
        V = np.array(V).reshape(n, m, 3)
        for _ in range(3):
            V[1:-1] = V[1:-1] * 0.5 + (V[:-2] + V[2:] + np.roll(V, 1, 1)[1:-1] + np.roll(V, -1, 1)[1:-1]) / 8
        aba = V[-1].copy()
        aba[:, [0, 2]] = (aba[:, [0, 2]] - c[[0, 2]]) * 1.07 + c[[0, 2]]
        Q = np.concatenate([V, aba[None], (aba - [0, 0.008, 0])[None], (V[-1] - [0, 0.006, 0])[None]])
        self.M.junta(Q.reshape(-1, 3), [f[::-1] for f in grade(n + 3, m)], mat=1, cor=FERRO, slot=METAL, peso=w, escala=4)
        # protetor de nuca e de bochechas
        nn, mm = 5, 15
        V = [((0.088 + 0.030 * i / 4) * math.sin(a), ey - 0.018 - 0.055 * math.sin(i / 4 * 1.4), c[2] + (0.105 + 0.055 * i / 4) * math.cos(a)) for i in range(nn) for a in np.linspace(math.pi - 1.15, math.pi + 1.15, mm)]
        F = grade(nn, mm, False)
        self.M.junta(V, F, mat=1, cor=FERRO, slot=METAL, peso=w)
        self.M.junta(np.array(V) - [0, 0.004, 0], [f[::-1] for f in F], mat=1, cor=(0.2, 0.2, 0.21), slot=METAL, peso=w)
        for s in (1, -1):
            V = [(s * (0.080 - 0.012 * v), ey + 0.035 - 0.125 * v, ez - 0.075 + dz * (1 - 0.35 * v) + 0.014 * v) for v in np.linspace(0, 1, 6) for dz in (-0.026, 0.0, 0.026)]
            F = grade(6, 3, False)
            F = F if s > 0 else [f[::-1] for f in F]
            self.M.junta(np.array(V) + [s * 0.006, 0, 0], F, mat=1, cor=FERRO, slot=METAL, peso=w)
            self.M.junta(np.array(V), [f[::-1] for f in F], mat=1, cor=(0.2, 0.2, 0.21), slot=METAL, peso=w)
        # crista
        tp = self.topo
        n = 16
        V = []
        for i in range(n):
            a = -0.95 + 2.25 * i / (n - 1)
            r0, r1 = tp - c[1] + 0.012, tp - c[1] + 0.075 + 0.006 * math.sin(i * 2.1)
            for r, x in ((r0, 0.010), (r1, 0.016), (r1, -0.016), (r0, -0.010)):
                V.append((x, c[1] + math.cos(a) * r, c[2] - 0.01 - math.sin(a) * r * 1.02))
        self.M.junta(V, [f[::-1] for f in grade(n, 4)] + [(0, 1, 2, 3), tuple((n - 1) * 4 + k for k in (3, 2, 1, 0))], mat=1, cor=CARMIM, peso=w, escala=8)

    def caixa(self, c, t, peso, cor):
        c, t = np.asarray(c, float), np.asarray(t, float)
        V = [c + t * (x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        self.M.junta(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat=1, cor=cor, slot=METAL if cor in (LATAO, FERRO) else FIXO, peso=peso, liso=False, escala=4)

    def monta(self):
        q = self.q
        self.pele()
        self.tunica()
        self.sandalias()
        if q.get('manto'):
            self.manto()
        if q.get('veu'):
            self.veu()
        if q.get('turbante'):
            self.turbante()
        if q.get('alforje'):
            self.alforje()
        if q.get('armadura'):
            self.armadura()


def separa_reduz(ob, nome, tpele, ttec):
    import bmesh
    partes = []
    for k, alvo in ((0, tpele), (1, ttec)):
        c = ob.copy()
        c.data = ob.data.copy()
        C.liga(c)
        bm = bmesh.new()
        bm.from_mesh(c.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != k], context='FACES')
        bm.to_mesh(c.data)
        bm.free()
        c.modifiers.clear()
        r = C.reduz(c, nome, tris=alvo)
        C.bpy.data.objects.remove(c)
        partes.append(r)
    with C.bpy.context.temp_override(active_object=partes[0], object=partes[0], selected_editable_objects=partes, selected_objects=partes):
        C.bpy.ops.object.join()
    o = partes[0]
    o.data.validate()
    o.name = o.data.name = nome + '_novo'
    m = o.modifiers.new('Esqueleto', 'ARMATURE')
    m.object = ob.parent
    o.name = nome + '_'
    return o


def gera(nome, blend=False):
    C.limpa()
    p = Pessoa(nome)
    p.monta()
    arm = C.esqueleto_blender(H.OSSOS, H.PAI, p.J)
    arm.name = nome
    tec = C.material('Tecido', rug=0.9)
    ob = p.M.objeto('LOD0', [p.mpele, tec])
    C.pesos(ob, p.M.w, H.OSSOS, arm)
    n = C.tris(ob)
    # pele e roupa são reduzidas em separado, para o rosto não perder detalhe
    lods = [separa_reduz(ob, f'LOD{k}', *orc) for k, orc in enumerate(((6800, 7600), (1300, 1900)))]
    C.bpy.data.objects.remove(ob)
    ob, lod = lods
    for o in lods:
        o.name = o.name.split('.')[0]
        o.parent = arm
    arm['altura'] = p.q['altura']
    arm['quadril'] = round(float(p.J[0][1]), 4)
    arm['olhos'] = round(float(p.med['olho'][1]), 4)
    print(f'{nome}: {n} -> {C.tris(ob)} tri (perto), {C.tris(lod)} (longe)')
    if blend:
        C.salva_blend(os.path.join(C.BLEND, 'characters', nome + '.blend'))
    C.exporta(os.path.join(C.ASSETS, 'characters', nome + '.glb'), [arm], extras=True, export_skins=True, export_def_bones=False, export_influence_nb=4)


def principal():
    a = C.args()
    nomes = [x for x in a if not x.startswith('--')] or list(PESSOAS)
    ruins = [n for n in nomes if n not in PESSOAS]
    if ruins:
        raise SystemExit(f'pessoa desconhecida: {ruins}; opções: {list(PESSOAS)}')
    if not os.path.isdir(H.DADOS):
        raise SystemExit(f'dados do MakeHuman não encontrados em {H.DADOS}: veja docs/blender.md (MPFB_DADOS)')
    for n in nomes:
        gera(n, '--blend' in a)
    os.makedirs(os.path.join(C.ASSETS, 'characters'), exist_ok=True)
    with open(os.path.join(C.ASSETS, 'characters', 'lista.json'), 'w') as f:
        json.dump({k: {'altura': v['altura'], 'mulher': bool(v.get('mulher'))} for k, v in PESSOAS.items()}, f, indent=1)


if __name__ == '__main__':
    C.executa(principal)
