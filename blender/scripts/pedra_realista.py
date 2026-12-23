# Texturas de calcário para a amostra gráfica de Jerusalém: parede talhada (pedra_*) e laje de rua (laje_*).
# Só numpy e Pillow; tudo é calculado aqui, sem foto nem arquivo de terceiros. python3 blender/scripts/pedra_realista.py
import numpy as np
from PIL import Image
N = 1024; OUT = 'assets/textures/'; rng = np.random.default_rng(33)
Y, X = np.mgrid[0:N, 0:N] / N

def ruido(esc, exp=1.6, ax=1.0, ay=1.0):
    """Ruído periódico (filtrado na frequência): esc = ciclos do maior detalhe"""
    fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij'); f = np.hypot(fx * ax, fy * ay); g = np.where(f < esc, 0, np.maximum(f, 1.0) ** -exp)
    r = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * g).real; return (r - r.mean()) / r.std()
def borra(a, s):
    f = np.fft.fftfreq(N) * N; g = np.exp(-2 * (np.pi * s / N) ** 2 * (f[:, None] ** 2 + f[None] ** 2)); return np.fft.ifft2(np.fft.fft2(a) * g).real
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def blocos(alturas, larg, entorta):
    """Fiadas com juntas desencontradas. Devolve distância até a borda e o número do bloco."""
    wx, wy = ruido(2, 1.9) * entorta + ruido(24, 1.5) * entorta * .35, ruido(2, 1.9) * entorta + ruido(24, 1.5) * entorta * .35
    x, y = (X + wx) % 1, (Y + wy) % 1; h = np.cumsum([0, *alturas]) / sum(alturas); d = np.full((N, N), 9.); idn = np.zeros((N, N), int); k = 0; ant = []
    for i in range(len(alturas)):
        n = rng.integers(*larg); 
        for _ in range(300):
            v = 1 + rng.uniform(-.38, .38, n); j = (np.cumsum(v) / v.sum() + rng.random()) % 1; j.sort()
            if not ant or min(min(abs(a - b), 1 - abs(a - b)) for a in j for b in ant) > .05: break
        ant = list(j); m = (y >= h[i]) & (y < h[i + 1]); c = np.searchsorted(j, x) % n
        e, q = j[(c - 1) % n], j[c]; dx = np.minimum((x - e) % 1, (q - x) % 1); dy = np.minimum(y - h[i], h[i + 1] - y)
        # cantos arredondados
        R = .012; dd = np.where((dx < R) & (dy < R), R - np.hypot(R - dx, R - dy), np.minimum(dx, dy)); d[m] = dd[m]; idn[m] = (k + c)[m]; k += n
    return d, idn, k

def grava(nome, cor, alt, asp, forca, cav=1.0):
    gx = (np.roll(alt, -1, 1) - np.roll(alt, 1, 1)) * forca; gy = (np.roll(alt, -1, 0) - np.roll(alt, 1, 0)) * forca; l = np.sqrt(gx * gx + gy * gy + 1)
    nrm = np.dstack([-gx / l, gy / l, 1 / l]) * .5 + .5
    ao = np.clip(1 - cav * np.clip(borra(alt, 9) - alt, 0, 1) * 1.7 - cav * np.clip(borra(alt, 3) - alt, 0, 1), .25, 1)
    cor = np.clip(cor * (0.45 + .55 * ao)[..., None], 0, 1)
    salva = lambda a, s, q: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(f'{OUT}{nome}_{s}.webp', quality=q, method=6)
    salva(cor, 'cor', 82); salva(nrm, 'nrm', 76); salva(np.dstack([ao, asp, 0 * asp]), 'orm', 66)
    print(nome, 'cor média', cor.reshape(-1, 3).mean(0).round(3))

rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def tinge(paleta, idn, k, var):
    P = np.array([rgb(p) for p in paleta]); a = P[rng.integers(0, len(P), k)] * .42 + P.mean(0) * .58; return (a * (1 + rng.normal(0, var, (k, 1))))[idn]

# ---------------------------------------------------------------- Parede: blocos de meia parede, com margem rebaixada em parte deles
d, i, k = blocos([1, .82, 1.12, .9, 1.05, .78, 1], (4, 7), .0022)
fino, medio, largo = ruido(40, 1.1), ruido(9, 1.5), ruido(2, 1.8)
lasca = d + ruido(14, 1.5) * .0016 - .0012
corpo = sm(.0, .0055, lasca); salto = rng.uniform(-.09, .09, k)[i]
ang = rng.uniform(-.5, .5, k)[i] + np.where(rng.random(k)[i] < .5, .9, -.9); risca = np.sin((X * np.cos(ang) + Y * np.sin(ang)) * 2 * np.pi * 95 + medio * 2.2) * (rng.random(k)[i] < .6)
margem = (rng.random(k)[i] < .3) * sm(.016, .021, d) * .13          # bossagem herodiana, discreta
furo = sm(1.55, 2.3, ruido(55, .9)) * .3
alt = corpo * (.62 + salto + margem) + corpo * (medio * .03 + fino * .016 + risca * .012 - furo) + (1 - corpo) * (.1 + fino * .03)
cor = tinge(['d8c6a0', 'cdb78c', 'e3d5b6', 'bfae8c', 'd9bf97', 'c9bda6'], i, k, .06)
cor = cor * (1 + medio * .045 + fino * .035 + largo * .03)[..., None]
cor = cor * (1 - sm(.4, 2.2, ruido(3, 1.7, 1, 3.5)) * .2)[..., None]     # escorrido vertical
cor = cor * (1 - .16 * sm(1.1, 2.2, ruido(12, 1.4)))[..., None]
junta = rgb('a08e6c') * (1 + fino * .06)[..., None]; cor = cor * corpo[..., None] + junta * (1 - corpo)[..., None]
grava('pedra', cor, alt, np.clip(.86 + fino * .03 - corpo * .04 + furo * .2, 0, 1), 9)

# ---------------------------------------------------------------- Laje: placas grandes, gastas no meio, com areia nas juntas
d, i, k = blocos([1.15, .85, 1.05, .95], (3, 5), .0045)
fino, medio, largo = ruido(50, 1.1), ruido(7, 1.6), ruido(2, 1.9)
corpo = sm(.0005, .0085, d + ruido(10, 1.6) * .0024); gasto = sm(.0, .07, d)
furo = sm(1.7, 2.5, ruido(38, 1.)) * .22; trinca = (1 - sm(.0, .035, np.abs(ruido(3, 1.75)))) * (rng.random(k)[i] < .3)
alt = corpo * (.55 + rng.uniform(-.07, .07, k)[i] + gasto * .05 + medio * .028 + fino * .009 - furo - trinca * .1) + (1 - corpo) * (.24 + fino * .03)
cor = tinge(['c9bb9e', 'bcae92', 'd3c8b0', 'b3a78f', 'c8b594'], i, k, .055) * (1 + medio * .04 + fino * .025 + largo * .03 + gasto * .05)[..., None]
cor *= (1 - trinca * .28)[..., None]; areia = rgb('b39c72') * (1 + fino * .07 + medio * .04)[..., None]
po = np.clip(1 - corpo + sm(.5, 2.2, ruido(5, 1.6)) * .55, 0, 1)[..., None]; cor = cor * (1 - po) + areia * po
grava('laje', cor, alt, np.clip(.74 - gasto * .13 + po[..., 0] * .2 + fino * .03, 0, 1), 7, .8)

# ---------------------------------------------------------------- Basalto da Galileia: pedras de campo pouco talhadas, com barro claro nas juntas
d, i, k = blocos([1, .7, 1.2, .85, .65, 1.1, .8, .95], (5, 9), .0075)
fino, medio, largo = ruido(44, 1.0), ruido(8, 1.5), ruido(2, 1.8)
corpo = sm(-.0005, .0105, d + ruido(16, 1.4) * .0026 - .001); bojo = sm(0, .035, d)
furo = sm(1.35, 2.1, ruido(70, .8)) * .35
alt = corpo * (.5 + rng.uniform(-.1, .1, k)[i] + bojo * .16 + medio * .05 + fino * .02 - furo) + (1 - corpo) * (.14 + fino * .03)
cor = tinge(['6d675f', '57534e', '7c7367', '4c4a49', '766a5c', '65605c'], i, k, .1) * (1 + medio * .07 + fino * .05 + largo * .04)[..., None]
liq = sm(1.1, 2., ruido(10, 1.3))[..., None] * .4; cor = cor * (1 - liq) + rgb('98907a') * liq
junta = rgb('9b8a6c') * (1 + fino * .07)[..., None]; cor = cor * corpo[..., None] + junta * (1 - corpo)[..., None]
grava('negra', cor, alt, np.clip(.88 + fino * .03 + furo * .2, 0, 1), 9)
