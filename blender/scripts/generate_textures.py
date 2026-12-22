"""Texturas PBR que se repetem sem emenda, feitas por ruído: assets/textures/<nome>_{cor,nrm,orm}.webp

    python blender/scripts/generate_textures.py [nome ...]

cor: sRGB · nrm: relevo (OpenGL, Y para cima) · orm: R oclusão, G rugosidade, B metal. Cada uma cobre TAMANHO metros.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import numpy as np  # noqa: E402

bpy = C.bpy
N = 512
TAMANHO = {'calcario': 3.0, 'basalto': 3.0, 'reboco': 3.0, 'barro': 3.0, 'madeira': 1.6, 'chao': 4.0, 'calcada': 3.2, 'telha': 2.4, 'marmore': 4.0, 'palha': 1.2}


def ruido(semente, escala, oitavas=4, ax=1.0, ay=1.0, ganho=0.5):
    """fBm periódico: ruído branco filtrado na frequência."""
    g = np.random.default_rng(semente)
    s = np.zeros((N, N))
    a = 1.0
    f = escala
    for _ in range(oitavas):
        nx, ny = max(1, round(f * ax)), max(1, round(f * ay))
        v = g.random((ny, nx))
        y, x = np.mgrid[0:N, 0:N]
        u, w = x / N * nx, y / N * ny
        i, j = u.astype(int), w.astype(int)
        fu, fw = u - i, w - j
        fu, fw = fu * fu * (3 - 2 * fu), fw * fw * (3 - 2 * fw)
        p = lambda a_, b_: v[(j + b_) % ny, (i + a_) % nx]  # noqa: E731
        s += a * ((p(0, 0) * (1 - fu) + p(1, 0) * fu) * (1 - fw) + (p(0, 1) * (1 - fu) + p(1, 1) * fu) * fw)
        a *= ganho
        f *= 2
    return (s - s.min()) / (s.max() - s.min())


def borra(h, r):
    for _ in range(r):
        h = (h + np.roll(h, 1, 0) + np.roll(h, -1, 0) + np.roll(h, 1, 1) + np.roll(h, -1, 1)) / 5
    return h


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blocos(fiadas, semente, junta=0.010, irregular=0.0):
    """Alvenaria: (altura 0..1, identidade do bloco 0..1, distância até a junta)."""
    g = np.random.default_rng(semente)
    y, x = np.mgrid[0:N, 0:N] / N
    if irregular:
        x = x + (ruido(semente + 1, 7, 3) - .5) * irregular
        y = y + (ruido(semente + 2, 7, 3) - .5) * irregular
    x, y = x % 1, y % 1
    lin = (y * fiadas).astype(int) % fiadas
    dist = np.ones((N, N))
    ident = np.zeros((N, N))
    for f in range(fiadas):
        n = g.integers(max(2, fiadas // 2 - 1), fiadas // 2 + 2)
        c = np.cumsum(g.uniform(0.75, 1.4, n))
        c = c / c[-1]
        d0 = g.random()
        m = lin == f
        xx = (x[m] - d0) % 1
        k = np.searchsorted(c, xx).clip(0, n - 1)
        ini = np.concatenate([[0], c])[k]
        fy = y[m] * fiadas - f
        dist[m] = np.minimum(np.minimum(xx - ini, c[k] - xx), np.minimum(fy, 1 - fy) / fiadas)
        ident[m] = g.random(n)[k]
    return suave(junta * .4, junta * 1.7, dist), ident, dist


def cor(hexa):
    return np.array([int(hexa[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def mistura(a, b, t):
    return a + (b - a) * t[..., None]


def grava(nome, base, alt, rug, forca, metal=None, ao=None):
    pasta = os.path.join(C.ASSETS, 'textures')
    os.makedirs(pasta, exist_ok=True)
    m = TAMANHO[nome]
    px = m / N
    gx = (np.roll(alt, -1, 1) - np.roll(alt, 1, 1)) * forca / (2 * px)
    gy = (np.roll(alt, -1, 0) - np.roll(alt, 1, 0)) * forca / (2 * px)
    n = np.stack([-gx, -gy, np.ones_like(alt)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    if ao is None:
        ao = np.clip(1 - (borra(alt, 24) - alt) * 2.2, .35, 1)
    orm = np.stack([ao, np.clip(rug, .05, 1), np.zeros_like(alt) if metal is None else metal], -1)
    for suf, a, q in (('cor', base, 84), ('nrm', n * .5 + .5, 88), ('orm', orm, 80)):
        im = bpy.data.images.new(f'{nome}_{suf}', N, N, alpha=False)
        im.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones((N, N, 1))], -1).astype(np.float32).ravel())
        im.file_format = 'WEBP'
        f = os.path.join(pasta, f'{nome}_{suf}.webp')
        im.filepath_raw = f
        im.save(quality=q)
        if not os.path.getsize(f):
            raise RuntimeError(f'não gravou {f}')
    print(f'  textures/{nome}: 3 mapas de {N}px')


def calcario():
    h, i, d = blocos(6, 11, .011)
    marg = suave(.012, .030, d) * .5 + .5            # margem rebaixada, à moda de Herodes
    n, f = ruido(12, 6, 5), ruido(13, 40, 3)
    c = mistura(cor('#b9a57c'), cor('#e6d8b4'), np.clip(i * .6 + n * .5, 0, 1))
    c = mistura(c, cor('#a08a60'), suave(.62, .95, ruido(14, 4, 5)) * .45)
    c = mistura(cor('#8f7f60') * .9, c, h) * (.90 + .10 * f)[..., None]
    grava('calcario', c, h * marg * .8 + n * .10 + f * .07, .92 - .12 * n, .022)


def basalto():
    h, i, d = blocos(8, 21, .016, .05)
    n, f = ruido(22, 8, 5), ruido(23, 60, 3)
    c = mistura(cor('#3b3733'), cor('#6e6760'), np.clip(i * .7 + n * .4, 0, 1))
    c = mistura(cor('#8d8068'), c, h)
    p = suave(.70, .80, f) * .5
    grava('basalto', c * (1 - p * .5)[..., None], h * .8 + n * .22 - p * .10, .95 - .1 * n, .038)


def reboco(nome='reboco', a='#d9c8a4', b='#eee2c6', palha=.0, s=31):
    n, m, f = ruido(s, 3, 5), ruido(s + 1, 14, 4), ruido(s + 2, 70, 2)
    c = mistura(cor(a), cor(b), n)
    racha = np.abs(ruido(s + 3, 5, 4) - .5)
    r = (1 - suave(.0, .012, racha)) * suave(.5, .8, ruido(s + 4, 3, 2))
    c = c * (1 - r * .35)[..., None] * (.93 + .07 * m)[..., None]
    alt = m * .5 + f * .12 - r * .25
    if palha:
        g = np.random.default_rng(s)
        t = np.zeros((N, N))
        for _ in range(900):
            x, y, an, L = g.random() * N, g.random() * N, g.random() * 3.14, 6 + g.random() * 16
            k = np.arange(int(L))
            t[(y + np.sin(an) * k).astype(int) % N, (x + np.cos(an) * k).astype(int) % N] = 1
        c = mistura(c, cor('#d6bc80'), t * palha)
        alt = alt + t * .12
    grava(nome, c, alt, .93 - .06 * m, .014)


def madeira():
    y, x = np.mgrid[0:N, 0:N] / N
    tab = 6
    k = (y * tab).astype(int) % tab
    g = np.random.default_rng(41)
    ids, desl = g.random(tab), g.random(tab)
    dy = np.minimum(y * tab - np.floor(y * tab), 1 - (y * tab - np.floor(y * tab))) / tab
    veio = ruido(42, 3, 4, ax=1, ay=14)
    onda = np.sin((y * tab * 9 + veio * 7 + desl[k] * 9 + ruido(43, 2, 3) * 3) * 6.283) * .5 + .5
    fio = ruido(44, 5, 4, ax=1, ay=40)
    c = mistura(cor('#5e3f25'), cor('#a67c50'), np.clip(onda * .45 + fio * .45 + (ids[k] - .5) * .35, 0, 1))
    fresta = 1 - suave(.0015, .006, dy)
    c = c * (1 - fresta * .75)[..., None]
    c = mistura(c, cor('#857a6a'), suave(.45, .9, ruido(45, 4, 4)) * .35)   # acinzentada pelo sol
    grava('madeira', c, onda * .25 + fio * .35 - fresta * 1.1, .72 + .2 * fio, .007)


def chao():
    n, m, f = ruido(51, 3, 5), ruido(52, 12, 5), ruido(53, 48, 3)
    pedra = suave(.70, .82, ruido(54, 22, 2))
    c = mistura(np.ones(3) * .72, np.ones(3) * .96, n * .5 + m * .5) * (.86 + .14 * f)[..., None]
    c = mistura(c, np.array([.78, .74, .68]), pedra * .7)
    grava('chao', c, m * .35 + f * .22 + pedra * .55, .96 - .1 * pedra, .05)


def calcada():
    h, i, d = blocos(5, 61, .014, .10)
    n, f = ruido(62, 7, 5), ruido(63, 50, 2)
    c = mistura(cor('#8d7f66'), cor('#c2b392'), np.clip(i * .7 + n * .35, 0, 1))
    c = mistura(cor('#6b5a40'), c, h) * (.92 + .08 * f)[..., None]
    grava('calcada', c, h * .8 + n * .16, .80 + .15 * (1 - h) - .08 * n, .030)


def telha():
    y, x = np.mgrid[0:N, 0:N] / N
    cx, cy = 8, 6
    u, v = x * cx % 1, y * cy % 1
    g = np.random.default_rng(71)
    ids = g.random((cy, cx))[(y * cy).astype(int) % cy, (x * cx).astype(int) % cx]
    arco = np.sin(u * np.pi) ** .6
    fim = suave(0, .08, v)
    c = mistura(cor('#8c4428'), cor('#c47a50'), np.clip(ids * .7 + ruido(72, 9, 4) * .4, 0, 1)) * (.55 + .45 * arco * fim)[..., None]
    grava('telha', c, arco * .75 + v * .25, .88 + .05 * ids, .06)


def marmore():
    w = ruido(81, 3, 5)
    v = np.abs(ruido(82, 4, 5) + (w - .5) * .5 - .5)
    c = mistura(cor('#d9d3c8'), cor('#f5f1e8'), suave(.0, .09, v)) * (.96 + .04 * w)[..., None]
    grava('marmore', c, w * .1, .32 + .12 * w, .002)


def palha():
    f = ruido(91, 4, 4, ax=30, ay=2)
    g = ruido(92, 4, 4, ax=2, ay=30)
    k = suave(.4, .6, ruido(93, 6, 2))
    h = f * k + g * (1 - k)
    grava('palha', mistura(cor('#8a6a34'), cor('#dcc07c'), h), h, .9 + 0 * h, .012)


FAZ = dict(calcario=calcario, basalto=basalto, reboco=reboco, barro=lambda: reboco('barro', '#9a7850', '#b9966a', .7, 35), madeira=madeira, chao=chao, calcada=calcada, telha=telha, marmore=marmore, palha=palha)


def principal():
    C.limpa()
    for n in C.args() or FAZ:
        if n not in FAZ:
            raise SystemExit(f'textura desconhecida: {n} (há {", ".join(FAZ)})')
        FAZ[n]()


if __name__ == '__main__':
    C.executa(principal)
