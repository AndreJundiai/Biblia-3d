"""Corpo humano base: lê a malha, as formas (idade, peso, etnia...) e os pesos de osso do MakeHuman (projeto MPFB2, dados CC0)
e entrega o corpo na pose de repouso do jogo: 22 ossos com os nomes do Mixamo, em metros, pés no chão, olhando para +Z.

O caminho dos dados vem de MPFB_DADOS (pasta src/mpfb/data de https://github.com/makehumancommunity/mpfb2).
"""
import functools
import gzip
import json
import os

import numpy as np

DADOS = os.environ.get('MPFB_DADOS', os.path.expanduser('~/mpfb2/src/mpfb/data'))
M = 'mixamorig:'
OSSOS = [M + n for n in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
                         'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
                         'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase')]
PAI = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
O = {n[len(M):]: i for i, n in enumerate(OSSOS)}


@functools.lru_cache(1)
def base():
    V, T, g, F = [], [], None, {}
    with open(DADOS + '/3dobjs/base.obj') as f:
        for li in f:
            p = li.split()
            if not p:
                continue
            if p[0] == 'v':
                V.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt':
                T.append([float(x) for x in p[1:3]])
            elif p[0] == 'g':
                g = p[1]
            elif p[0] == 'f':
                F.setdefault(g, []).append([tuple(int(k) - 1 for k in x.split('/')[:2]) for x in p[1:]])
    with open(DADOS + '/rigs/standard/weights.mixamo.json') as f:
        bruto = json.load(f)['weights']
    W = np.zeros((len(V), len(OSSOS)))
    dedos = {}
    for nome, lista in bruto.items():
        if not lista:
            continue
        i, w = np.array([a[0] for a in lista]), np.array([a[1] for a in lista])
        if nome in OSSOS:
            np.add.at(W[:, OSSOS.index(nome)], i, w)
        else:  # falanges: vão para a mão, mas guardadas para fechar os dedos antes
            lado = 'l' if 'Left' in nome else 'r'
            np.add.at(W[:, O['LeftHand' if lado == 'l' else 'RightHand']], i, w)
            d = np.zeros(len(V))
            d[i] = w
            dedos[f"{nome.split('Hand')[1][:-1].lower()}_0{nome[-1]}_{lado}"] = d
    s = W.sum(1)
    W[s < 1e-6, 0] = 1
    W /= W.sum(1, keepdims=True)
    return np.array(V), np.array(T), F, W, dedos


@functools.lru_cache(400)
def alvo(caminho):
    i, d = [], []
    with gzip.open(f'{DADOS}/targets/{caminho}.target.gz', 'rt') as f:
        for li in f:
            p = li.split()
            if len(p) == 4 and p[0][0] != '#':
                i.append(int(p[0]))
                d.append([float(x) for x in p[1:]])
    return np.array(i, int), np.array(d, float).reshape(-1, 3)


def _faixa(x, nomes):
    """x de 0 a 1 entre três formas (mín., média, máx.)."""
    if x <= 0.5:
        return ((nomes[0], 1 - 2 * x), (nomes[1], 2 * x))
    return ((nomes[1], 2 - 2 * x), (nomes[2], 2 * x - 1))


def forma(mulher=False, idade=0.0, musculo=0.5, peso=0.5, raca=None, rosto=None):
    """Vértices (dm) com as formas somadas. idade: 0 jovem, 1 idoso. raca: {'caucasian': .5, 'african': .5}."""
    V = base()[0].copy()

    def soma(c, k):
        if abs(k) > 1e-4:
            i, d = alvo(c)
            V[i] += d * k
    g = 'female' if mulher else 'male'
    for fase, kf in (('young', 1 - idade), ('old', idade)):
        for r, kr in (raca or {'caucasian': 1.0}).items():
            soma(f'macrodetails/{r}-{g}-{fase}', kr * kf)
        for m, km in _faixa(musculo, ('minmuscle', 'averagemuscle', 'maxmuscle')):
            for w, kw in _faixa(peso, ('minweight', 'averageweight', 'maxweight')):
                soma(f'macrodetails/universal-{g}-{fase}-{m}-{w}', kf * km * kw)
    for c, k in (rosto or {}).items():
        for lado in (('l-', 'r-') if '*' in c else ('',)):
            soma(c.replace('*', lado), k)
    return V


def junta(V, nome):
    F = base()[2]['joint-' + nome]
    return V[sorted({a for q in F for a, _ in q})].mean(0)


def _fecha_dedos(V):
    """Mão relaxada: cada falange dobra um pouco para a palma."""
    W, dedos = base()[3], base()[4]
    for m in 'lr':
        nos = junta(V, f'{m}-finger-2-1') - junta(V, f'{m}-finger-5-1')
        nos /= np.linalg.norm(nos)
        for n, nome in ((2, 'index'), (3, 'middle'), (4, 'ring'), (5, 'pinky')):
            for k, ang in ((1, 16), (2, 26), (3, 16)):
                peso = sum(dedos[f'{nome}_0{q}_{m}'] for q in range(k, 4))[:, None]
                c, ponta = junta(V, f'{m}-finger-{n}-{k}'), junta(V, f'{m}-finger-{n}-4')
                polegar = junta(V, f'{m}-finger-1-4')
                a = np.radians(ang + 3 * (n - 2))
                R1, R2 = rot(nos, a), rot(nos, -a)
                R = R1 if np.linalg.norm(R1 @ (ponta - c) + c - polegar) < np.linalg.norm(R2 @ (ponta - c) + c - polegar) else R2
                # as juntas (cubos) seguem os pesos dos vértices vizinhos: aproxima com a falange inteira
                P = (V - c) @ R.T + c
                cubos = np.zeros(len(V), bool)
                for q in range(k + 1, 5):
                    for f in base()[2][f'joint-{m}-finger-{n}-{q}']:
                        cubos[[x for x, _ in f]] = True
                V = np.where(cubos[:, None], P, V + peso * (P - V))
    del W
    return V


def rot(eixo, a):
    x, y, z = eixo
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def alinha(a, b):
    """Rotação mínima que leva a direção a para b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v = np.cross(a, b)
    s = np.linalg.norm(v)
    return np.eye(3) if s < 1e-8 else rot(v / s, np.arctan2(s, a @ b))


@functools.lru_cache(1)
def _rig():
    with open(DADOS + '/rigs/standard/rig.mixamo.json') as f:
        d = json.load(f)
    return d.get('bones', d)


def _ponto(V, d):
    return junta(V, d['cube_name'][6:]) if d['strategy'] == 'CUBE' else V[d['vertex_indices']].mean(0)


def juntas(V):
    return np.array([_ponto(V, _rig()[n]['head']) for n in OSSOS])


def pontas(V, J):
    """Fim de cada osso (para saber a direção dele)."""
    P = np.array([_ponto(V, _rig()[n]['tail']) for n in OSSOS])
    for a, b in (('Hips', 'Spine'), ('Spine', 'Spine1'), ('Spine1', 'Spine2'), ('Spine2', 'Neck'), ('Neck', 'Head')):
        P[O[a]] = J[O[b]]
    for l in ('Left', 'Right'):
        for a, b in (('Shoulder', 'Arm'), ('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg'), ('Leg', 'Foot'), ('Foot', 'ToeBase')):
            P[O[l + a]] = J[O[l + b]]
        P[O[l + 'Hand']] = junta(V, f"{'l' if l == 'Left' else 'r'}-finger-3-1")
    return P


@functools.lru_cache(2)
def esqueleto(mulher):
    """Repouso comum a todos do mesmo gênero: braço esticado a 45 graus e pernas retas, com as MESMAS direções nos dois
    gêneros. Assim um clipe só (rotações) serve para todo mundo."""
    V = forma(mulher, 0.0, 0.5, 0.5, {'caucasian': 0.6, 'african': 0.4})
    chao = V[[a for q in base()[2]['body'] for a, _ in q], 1].min()
    J, P = juntas(V), pontas(V, juntas(V))
    J, P = (J - [0, chao, 0]) * 0.1, (P - [0, chao, 0]) * 0.1
    compr = lambda i: np.linalg.norm(P[i] - J[i])
    for l, s in (('Left', 1), ('Right', -1)):
        d = np.array([s * 0.7071, -0.7071, 0])
        b, a, m = O[l + 'Arm'], O[l + 'ForeArm'], O[l + 'Hand']
        cb, ca, cm = compr(b), compr(a), compr(m)
        J[a] = J[b] + d * cb
        J[m] = J[a] + d * ca
        P[b], P[a], P[m] = J[a], J[m], J[m] + d * cm
        c, n, p, t = O[l + 'UpLeg'], O[l + 'Leg'], O[l + 'Foot'], O[l + 'ToeBase']
        cc, cn = compr(c), compr(n)
        # coxas quase verticais; o quadril fica à altura exata das duas pernas esticadas
        J[c] = [s * 0.088, J[c][1], J[c][2]]
        dp = np.array([-s * 0.012, -1, -0.012])
        dp /= np.linalg.norm(dp)
        J[n] = J[c] + dp * cc
        J[p] = J[n] + dp * cn
        sobe = 0.082 - J[p][1]
        for k in (n, p):
            J[k][1] += sobe
        J[c][1] += sobe
        J[t] = J[p] + [s * 0.018, -0.062, 0.125]
        P[c], P[n], P[p], P[t] = J[n], J[p], J[t], J[t] + [s * 0.008, -0.004, 0.06]
    J[:6, 0] = P[:6, 0] = 0
    # coluna em curva suave e lado direito igual ao esquerdo espelhado
    for k, z in zip(range(0, 6), np.interp(np.arange(6), [0, 2, 4, 5], [J[0, 2], J[0, 2] - 0.012, J[4, 2], J[5, 2]])):
        J[k, 2] = z
    P[0:5] = J[1:6]
    for n in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'):
        J[O['Right' + n]], P[O['Right' + n]] = J[O['Left' + n]] * [-1, 1, 1], P[O['Left' + n]] * [-1, 1, 1]
    dy = (J[O['LeftUpLeg']][1] - (juntas(V)[O['LeftUpLeg']][1] - chao) * 0.1)
    J[:14, 1] += dy
    P[:14, 1] += dy
    return J, P


def corpo(mulher=False, **k):
    """Vértices em metros na pose de repouso comum, e os pesos (n, 22)."""
    W = base()[3]
    V = _fecha_dedos(forma(mulher, **k))
    J0, P0 = juntas(V), pontas(V, juntas(V))
    J, P = esqueleto(mulher)
    # corpo no tamanho do esqueleto comum (a altura de cada pessoa entra depois, na escala do desenho)
    s = (J[O['Head'], 1] - J[O['LeftFoot'], 1]) / (J0[O['Head'], 1] - J0[O['LeftFoot'], 1])
    out = np.zeros_like(V)
    for i, n in enumerate(OSSOS):
        n = n[len(M):].replace('Left', '').replace('Right', '')
        d0, d1 = P0[i] - J0[i], P[i] - J[i]
        X = (V - J0[i]) * s
        if n in ('Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg'):
            X = X @ alinha(d0, d1).T
            if n != 'Hand':  # estica ao longo do osso até a junta seguinte
                u = d1 / np.linalg.norm(d1)
                X = X + np.outer(X @ u, u) * (np.linalg.norm(d1) / (np.linalg.norm(d0) * s) - 1)
        elif i < 5:
            X = X * [1, d1[1] / (d0[1] * s), 1]
        out += W[:, i:i + 1] * (X + J[i])
    chao = out[[a for q in base()[2]['body'] for a, _ in q], 1].min()
    out[:, 1] -= chao * suave(0.35, 0.05, out[:, 1])
    return out, W


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ruido(P, escala, semente=0):
    """Ruído suave 3D de 0 a 1 (interpolação entre pontos sorteados), igual em toda execução."""
    Q = np.asarray(P) / escala + 1000.0 + semente * 17.31
    i = np.floor(Q).astype(np.int64)
    f = Q - i
    f = f * f * (3 - 2 * f)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (i[..., 0] + dx) * 73856093 ^ (i[..., 1] + dy) * 19349663 ^ (i[..., 2] + dz) * 83492791
                h = (h ^ (h >> 13)) * 1274126177 & 0x7FFFFFFF
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * (h % 65536) / 65535.0
    return out
