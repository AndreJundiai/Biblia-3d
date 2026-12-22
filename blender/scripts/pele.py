"""Pinta a textura de cada pessoa (pele, olhos, boca, sobrancelha, barba e cabelo) a partir da posição 3D de cada ponto do
atlas. Devolve cor, normais e oclusão/rugosidade. As pessoas são inventadas: nenhum rosto real foi copiado."""
import functools

import numpy as np

import corpo as H
from corpo import O, ruido, suave

PELE, ORBITA, OLHO = 0, 1, 2


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


@functools.lru_cache(8)
def mascara(nome):
    import bpy
    im = bpy.data.images.load(f'{H.DADOS}/textures/mpfb_{nome}.jpg')
    im.colorspace_settings.name = 'Non-Color'
    im.scale(512, 512)
    a = np.empty(512 * 512 * 4, 'f4')
    im.pixels.foreach_get(a)
    return a.reshape(512, 512, 4)[::-1, :, 0].copy()


def amostra(m, uv):
    n = len(m)
    return m[np.clip(((1 - uv[:, 1]) * n).astype(int), 0, n - 1), np.clip((uv[:, 0] * n).astype(int), 0, n - 1)]


def rasteriza(R, uv, tris, atr):
    """uv e atributos por canto (3 por triângulo); devolve o atlas (R,R,k) e o que foi coberto."""
    out = np.zeros((R, R, atr.shape[1]), 'f4')
    tem = np.zeros((R, R), bool)
    P = np.stack([uv[:, 0] * R - 0.5, (1 - uv[:, 1]) * R - 0.5], 1)
    for t in tris:
        a, b, c = P[t]
        x0, x1 = max(int(min(a[0], b[0], c[0])), 0), min(int(max(a[0], b[0], c[0])) + 2, R)
        y0, y1 = max(int(min(a[1], b[1], c[1])), 0), min(int(max(a[1], b[1], c[1])) + 2, R)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        w1 = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / d
        w2 = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / d
        m = (w1 > -0.02) & (w2 > -0.02) & (w1 + w2 < 1.02)
        if m.any():
            w1, w2 = w1[m][:, None], w2[m][:, None]
            out[Y[m], X[m]] = (1 - w1 - w2) * atr[t[0]] + w1 * atr[t[1]] + w2 * atr[t[2]]
            tem[Y[m], X[m]] = True
    return out, tem


def mist(c, d, k):
    k = np.clip(k, 0, 1)
    return c * (1 - k[:, None]) + d * k[:, None]


def linha_cabelo(q, med):
    """Função 0..1: onde nasce cabelo na cabeça."""
    ey, ez, J = med['olho'][1], med['olho'][2], med['J']
    zs = ez + np.array([-0.24, -0.19, -0.155, -0.125, -0.105, -0.085, -0.060, -0.02, 0.03])
    e = q.get('entradas', 0.0) * 0.02
    ys = ey + np.array([-0.095, -0.095, -0.085, -0.05, -0.030, -0.012 if not q.get('mulher') else 0.012, 0.036 + e, 0.058 + e * 0.6, 0.060 + e * 0.4])

    def f(P, orelha):
        if q.get('careca'):
            ys2 = ys + 0.05 * suave(ez - 0.17, ez - 0.10, zs) + 0.03
        else:
            ys2 = ys
        d = P[:, 1] - np.interp(P[:, 2], zs, ys2) + 0.006 * (ruido(P, 0.012, 31) - 0.5)
        topo = 1 - (suave(ey + 0.045, ey + 0.075, P[:, 1]) if q.get('careca') else 0)
        return suave(-0.006, 0.012, d) * (1 - np.clip(orelha * 1.6, 0, 1)) * (P[:, 1] > J[O['Neck'], 1] - 0.03) * topo
    return f


def area_barba(q, med):
    """Função 0..1: queixo, maxilar e bigode."""
    ey, ez, J = med['olho'][1], med['olho'][2], med['J']

    def f(P, labio):
        dy, ax = P[:, 1] - ey, np.abs(P[:, 0])
        cont = suave(-0.030, -0.050, dy) * suave(J[O['Neck'], 1] + 0.0, J[O['Neck'], 1] + 0.03, P[:, 1] + 0.25 * (P[:, 2] - J[O['Neck'], 2] - 0.05)) * suave(ez - 0.115, ez - 0.095, P[:, 2])
        lado = np.where(P[:, 2] > ez - 0.045, suave(-0.042, -0.056, dy + 0.35 * np.maximum(ax - 0.022, 0)), 1)
        big = suave(0.036, 0.027, ax) * suave(-0.046, -0.052, dy) * suave(-0.071, -0.064, dy)
        return np.maximum(cont * lado, big) * (1 - np.clip(labio * 1.3, 0, 1))
    return f


def fios(P, cor, J, grisalho=0.0):
    an, y = np.arctan2(P[:, 0], P[:, 2] - J[O['Head'], 2] - 0.0), P[:, 1]
    onda = 0.8 * ruido(P, 0.03, 11)
    r = 0.5 * ruido(np.stack([an * 9 + onda, y * 2.0, an * 0], 1), 0.11, 9) + 0.5 * ruido(np.stack([an * 26 + onda, y * 3.0, an * 0], 1), 0.13, 10)
    c = rgb(cor)[None] * (0.55 + 0.9 * r)[:, None]
    if grisalho:
        c = mist(c, rgb('#cfcac0') * (0.6 + 0.6 * r)[:, None], grisalho * suave(0.3, 0.65, ruido(np.stack([an * 14, y * 2, an * 0], 1), 0.12, 12)))
    return c, r


def pinta(q, med, A, tem, parte):
    """A: (R,R,k) com posição 0:3, normal 3:6, uv original 6:8, oclusão 8."""
    R = len(A)
    img, rel, rug, oc = np.full((R, R, 3), 120.0), np.zeros((R, R)), np.full((R, R), 0.62), np.ones((R, R))
    ex, ey, ez = med['olho']
    J, tom, idade, mulher = med['J'], rgb(q['pele']), q.get('idade', 0.2), q.get('mulher')
    for k in (PELE, ORBITA, OLHO):
        sel = tem & (parte == k)
        if not sel.any():
            continue
        a = A[sel]
        P, N, uv0, ao = a[:, :3], a[:, 3:6], a[:, 6:8], np.clip(a[:, 8], 0, 1)
        ax, dy = np.abs(P[:, 0]), P[:, 1] - ey
        h, ru = np.zeros(len(P)), np.full(len(P), 0.62)
        if k == OLHO:
            d = np.degrees(np.arccos(np.clip(N[:, 2], -1, 1)))
            c = np.tile([168.0, 158, 148], (len(P), 1))
            iris = rgb(q.get('olhos', '#4a2f1c'))
            c = mist(c, rgb('#b06a58'), 0.25 * suave(45, 70, d))
            c = mist(c, iris * 0.4, suave(29, 25, d))
            c = mist(c, iris * (0.6 + 0.5 * ruido(N, 0.08, 7))[:, None], suave(25, 22, d))
            c = mist(c, rgb('#0a0808'), suave(12, 9.5, d))
            c *= (0.55 + 0.45 * suave(0.55, 0.12, N[:, 1]))[:, None]
            c = mist(c, rgb('#ffffff'), 0.85 * suave(0.065, 0.045, np.hypot(N[:, 0] - 0.12, N[:, 1] - 0.15)))
            ru[:] = 0.12
        else:
            fino, n1 = ruido(P, 0.0032, 2), ruido(P, 0.045, 1)
            frente = suave(ez - 0.055, ez - 0.02, P[:, 2])
            rosto = suave(J[O['Head'], 1] - 0.03, J[O['Head'], 1], P[:, 1])
            cabeca = P[:, 1] > J[O['Neck'], 1] - 0.04
            c = np.tile(tom, (len(P), 1)) * (0.93 + 0.10 * n1 + 0.06 * fino)[:, None]
            sangue = tom * [1.05, 0.78, 0.74]
            h += (fino - 0.5) * 0.5 + (ruido(P, 0.0016, 22) - 0.5) * 0.35
            for cx, cy, r, f in ((0.040, -0.037, 0.024, 0.26), (0.0, -0.036, 0.013, 0.32), (0.0, -0.105, 0.02, 0.2), (0.0, 0.05, 0.03, 0.12)):
                c = mist(c, sangue, f * np.exp(-((ax - cx) ** 2 + (dy - cy) ** 2) / r ** 2) * frente * rosto)
            c = mist(c, sangue, 0.6 * amostra(mascara('ears'), uv0) * cabeca)
            c = mist(c, tom * 0.60, 0.4 * np.exp(-(((ax - ex) / 0.018) ** 2 + ((dy + 0.017) / 0.007) ** 2)) * frente)
            # pés e mãos: juntas mais vermelhas, poeira da estrada nos pés
            c = mist(c, rgb('#a58a66'), 0.35 * suave(0.12, 0.0, P[:, 1]) * (0.5 + 0.8 * n1))
            c = mist(c, tom * [1.1, 0.95, 0.9] + 12, 0.7 * amostra(mascara('fingernails'), uv0) * (~cabeca))
            # rugas de sol e idade
            if idade > 0.25:
                f = (idade - 0.25) * 1.5
                testa = np.abs(np.sin((dy - 0.052 + 0.004 * np.cos(ax * 60)) * 480)) ** 6 * np.exp(-((dy - 0.055) / 0.02) ** 2) * (ax < 0.05)
                raio = np.arctan2(dy + 0.004, ax - ex - 0.012)
                pes = np.abs(np.sin(raio * 9)) ** 5 * suave(0.014, 0.02, ax - ex) * suave(0.036, 0.026, ax - ex) * (np.abs(dy) < 0.022)
                sulco = np.exp(-((ax - 0.021 - 0.42 * (-0.036 - dy)) / 0.0022) ** 2) * suave(-0.03, -0.04, dy) * suave(-0.075, -0.066, dy)
                r = np.clip(testa + pes + sulco * 1.4, 0, 1) * frente * rosto * min(f, 1)
                c = mist(c, tom * 0.62, 0.5 * r)
                h -= r * 1.6
            # pálpebras e cílios
            olho = np.stack([np.sign(P[:, 0]) * ex, np.full(len(P), ey), np.full(len(P), med['olhoC'])], 1)
            do = np.linalg.norm(P - olho, axis=1) / med['olhoR']
            c = mist(c, tom * (0.26 if mulher else 0.42), suave(1.28, 1.06, do) * frente * np.where(dy > -0.002, 0.95, 0.45))
            c = mist(c, tom * 0.68, 0.5 * suave(1.75, 1.25, do) * frente * (dy > 0))
            lab = amostra(mascara('lips'), uv0) * cabeca
            c = mist(c, tom * ([0.95, 0.60, 0.58] if mulher else [0.88, 0.62, 0.60]), lab * 0.8)
            ru -= 0.18 * lab
            # sobrancelhas
            u = (ax - (ex - 0.018)) / 0.047
            esp = (0.0034 if mulher else 0.0060) * (1 - 0.55 * np.clip(u, 0, 1)) * suave(-0.08, 0.10, u) * suave(1.02, 0.85, u)
            arco = 0.0180 + 0.0060 * np.sin(np.clip(u, 0, 1) * 2.4)
            pelo = 0.7 + 0.6 * ruido(P * [1, 0.4, 1], 0.0016, 3)
            s = suave(1.25, 0.6, np.abs(dy - arco) / np.maximum(esp, 1e-4)) * (esp > 4e-4) * pelo * suave(ez - 0.05, ez - 0.03, P[:, 2])
            c = mist(c, rgb(q.get('sobrancelha', q['cabelo'])) * 0.8, s * 0.95)
            h += s * 0.8
            # barba e cabelo
            if q.get('barba'):
                b = med['fbarba'](P, lab)
                cb, r = fios(P, q.get('barbaCor', q['cabelo']), J, q.get('grisalho', 0))
                m = suave(0.18, 0.55, b + 0.35 * (ruido(P * [1, 0.35, 1], 0.004, 4) - 0.5))
                c = mist(c, cb, m)
                h, ru = h + m * (r - 0.5) * 4, ru + m * 0.15
            elif not mulher:
                c = mist(c, rgb(q['cabelo']) * 0.7 + tom * 0.3, 0.20 * med['fbarba'](P, lab))
            ch = med['fcabelo'](P, amostra(mascara('ears'), uv0))
            m = suave(0.30, 0.62, ch + 0.30 * (ruido(P * [1, 0.35, 1], 0.0045, 6) - 0.5))
            if m.max() > 0:
                cc, r = fios(P, q['cabelo'], J, q.get('grisalho', 0))
                c = mist(c, cc, m)
                h, ru = h * (1 - m) + m * (r - 0.5) * 5, ru - m * 0.05
            if k == ORBITA:
                c *= 0.5
            c *= (0.62 + 0.38 * ao)[:, None]
        img[sel], rel[sel], rug[sel], oc[sel] = c, h, ru, ao
    arr = [img, rel[..., None], rug[..., None], oc[..., None]]
    cheio = tem.copy()
    for _ in range(12):  # sangria: espalha a cor para fora das ilhas
        n = sum(np.roll(cheio, s, (0, 1)).astype(float) for s in ((0, 1), (0, -1), (1, 0), (-1, 0)))
        novo = ~cheio & (n > 0)
        for v in arr:
            s = sum(np.roll(v * cheio[..., None], q, (0, 1)) for q in ((0, 1), (0, -1), (1, 0), (-1, 0)))
            v[novo] = s[novo] / n[novo][:, None]
        cheio |= novo
    img, rel, rug, oc = arr[0], arr[1][..., 0], arr[2][..., 0], arr[3][..., 0]
    from comum import normal_de_altura
    return np.clip(img, 0, 255) / 255, normal_de_altura(rel, 0.22), np.stack([0.4 + 0.6 * oc, np.clip(rug, 0.05, 1), np.zeros_like(rug)], -1)
