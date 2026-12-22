"""Animações próprias do jogo, criadas no esqueleto com nomes do Mixamo: assets/animations/pessoas.glb.

    python blender/scripts/generate_animations.py [--blend]

O corpo é posto por ângulos (graus) e os pés por cinemática inversa: nos ciclos de andar e correr o pé de apoio recua em
velocidade constante, por isso não escorrega quando o jogo toca o clipe na velocidade certa. Essa velocidade (m/s, para um
quadril a 1 m de altura) vai em assets/animations/pessoas.json. Clipes baixados do Mixamo e passados por import_mixamo.py
substituem os daqui pelo nome.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

import corpo as H  # noqa: E402
from corpo import M, O, OSSOS, PAI, suave  # noqa: E402

bpy = C.bpy
FPS = 30
TAU = 2 * math.pi


def rot(e, g):
    return Matrix.Rotation(math.radians(g), 3, e)


class Pose:
    """Pose no espaço do jogo (X esquerda, Y cima, Z frente). Rotações locais por osso, no referencial do pai."""

    def __init__(self, J):
        self.J = J
        self.r = [Matrix.Identity(3) for _ in OSSOS]
        self.quadril = Vector((0, 0, 0))

    def gira(self, osso, x=0, y=0, z=0):
        """x: inclina para a frente (+) · y: vira para a esquerda (+) · z: tomba para a direita dele (+)."""
        self.r[O[osso]] = rot('Y', y) @ rot('X', x) @ rot('Z', z) @ self.r[O[osso]]

    def mundo(self, i):
        """(rotação, posição) globais do osso i."""
        if PAI[i] < 0:
            return self.r[i], Vector(self.J[i]) + self.quadril
        R, p = self.mundo(PAI[i])
        return R @ self.r[i], p + R @ Vector(self.J[i] - self.J[PAI[i]])

    def bracos(self, lado, frente=0, abre=8, giro=0, cotovelo=15, punho=0, gira_ante=0):
        """Braço a partir do repouso (45 graus). frente: balanço para a frente · abre: afasta do corpo · cotovelo: dobra."""
        s = 1 if lado == 'Left' else -1
        d = Vector((s * math.sin(math.radians(abre)), -math.cos(math.radians(abre)), 0))
        d = rot('X', -frente) @ d
        r0 = Vector((s * 0.7071, -0.7071, 0))
        q = r0.rotation_difference(d).to_matrix()
        R = Matrix.Rotation(math.radians(giro * s), 3, d) @ q
        self.r[O[lado + 'Arm']] = R
        # eixo do cotovelo: perpendicular ao braço, dobra para a frente
        e = Vector((-0.7071 * 1, -0.7071 * s, 0)) * 1
        e = Vector((-0.7071, -0.7071 * s, 0))
        self.r[O[lado + 'ForeArm']] = Matrix.Rotation(math.radians(cotovelo), 3, e) @ Matrix.Rotation(math.radians(gira_ante * s), 3, r0)
        self.r[O[lado + 'Hand']] = Matrix.Rotation(math.radians(punho), 3, Vector((0, 0, s)))

    def mao(self, lado, alvo, polo=(0, -1, -0.3)):
        """Leva a mão até um ponto (espaço do jogo) por cinemática inversa; o cotovelo aponta para `polo`."""
        self.ik(lado + 'Arm', lado + 'ForeArm', lado + 'Hand', Vector(alvo), Vector(polo))

    def pe(self, lado, alvo, inclina=0, polo=None, aberto=5):
        """Tornozelo em `alvo`, sola inclinada (+ = ponta para baixo)."""
        s = 1 if lado == 'Left' else -1
        self.ik(lado + 'UpLeg', lado + 'Leg', lado + 'Foot', Vector(alvo), Vector(polo or (s * 0.10, 0, 1)))
        R, _ = self.mundo(O[lado + 'Leg'])
        self.r[O[lado + 'Foot']] = R.inverted() @ rot('Y', s * aberto) @ rot('X', inclina)

    def ik(self, a, b, c, alvo, polo):
        ia, ib, ic = O[a], O[b], O[c]
        Rp, _ = self.mundo(PAI[ia])
        pa = self.mundo(ia)[1]
        l1, l2 = np.linalg.norm(self.J[ib] - self.J[ia]), np.linalg.norm(self.J[ic] - self.J[ib])
        d = alvo - pa
        L = min(max(d.length, 0.08), (l1 + l2) * 0.9995)
        u = d.normalized()
        ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)
        v = (polo - u * polo.dot(u)).normalized()
        joelho = pa + u * (ca * l1) + v * (math.sqrt(max(0, 1 - ca * ca)) * l1)
        fim = pa + u * L
        r1 = Vector(self.J[ib] - self.J[ia]).normalized()
        r2 = Vector(self.J[ic] - self.J[ib]).normalized()
        q1 = (joelho - pa).normalized()
        q2 = (fim - joelho).normalized()
        # referencial completo (osso + eixo da dobra) para não torcer
        n = u.cross(v).normalized()
        if c.endswith('Foot'):
            m0 = Vector((-1, 0, 0))
        else:
            m0 = Vector((-0.7071, -0.7071 * (1 if 'Left' in c else -1), 0))
            n = -n if n.dot(Rp @ m0) < -0.9 else n
        def base(x, y):
            y = (y - x * y.dot(x)).normalized()
            return Matrix((x, y, x.cross(y))).transposed()
        R1 = base(q1, n) @ base(r1, m0).transposed()
        R2 = base(q2, n) @ base(r2, m0).transposed()
        self.r[ia] = Rp.inverted() @ R1
        self.r[ib] = R1.inverted() @ R2


class Clipes:
    def __init__(self):
        self.J, _ = H.esqueleto(False)
        k = 1 / self.J[0][1]
        self.J = self.J * k  # quadril a 1 m: o jogo multiplica pela altura de cada pessoa
        self.torn = self.J[O['LeftFoot']]
        self.lista, self.meta = [], {}

    def add(self, nome, dur, fn, ciclo=True, **meta):
        """fn(p, u): preenche a pose no instante u (0..1)."""
        n = max(2, round(dur * FPS))
        quadros = []
        for i in range(n + 1):
            p = Pose(self.J)
            fn(p, (i / n) % 1 if ciclo else i / n)
            quadros.append((p.r, p.quadril.copy()))
        self.lista.append((nome, quadros))
        self.meta[nome] = dict(dur=round(n / FPS, 3), ciclo=ciclo, **meta)


def onda(u, f=0):
    return math.sin(TAU * (u + f))


def passo(v, tempo, apoio, altura, u, calcanhar=18, ponta=42):
    """Trajetória do tornozelo num ciclo: (z, y, inclinação). Apoio com recuo constante a `v`."""
    comp = v * tempo * apoio
    if u < apoio:
        t = u / apoio
        z = comp * (0.5 - t)
        inc = -calcanhar * (1 - suave(0, 0.16, t)) + ponta * suave(0.62, 1.0, t)
        y = 0.105 * math.sin(math.radians(max(inc, 0))) + 0.012 * suave(0.0, 0.15, 0.15 - t)
        return z + 0.028 * suave(0.62, 1, t), y, inc
    t = (u - apoio) / (1 - apoio)
    s = suave(0, 1, t)
    z = comp * (-0.5 + s) + 0.028 * (1 - s)
    y = 0.105 * math.sin(math.radians(ponta)) * (1 - suave(0, 0.55, t)) + altura * math.sin(math.pi * min(1, t * 1.08)) ** 1.2
    inc = ponta * (1 - suave(0.1, 0.65, t)) - calcanhar * suave(0.6, 1, t)
    return z, y, inc


def anda(cl, nome, v, tempo, apoio, altura, desce, sobe, tronco, braco, cot, larg=0.075, gira=6, tras=False, solto=1.0, ponta=42, calc=18):
    """Marcha completa (dois passos). O braço balança contra a perna do mesmo lado."""
    def f(p, u):
        w = 1 - u if tras else u
        p.quadril = Vector((0.018 * onda(u, 0.02) * solto, -desce + sobe * -math.cos(2 * TAU * (u - 0.02)) * (1 if apoio > 0.5 else -1), 0.0))
        p.gira('Hips', x=tronco * 0.45, y=-gira * math.cos(TAU * u) * (-1 if tras else 1), z=2.6 * onda(u) * solto)
        p.gira('Spine', x=tronco * 0.25, y=gira * 0.5 * math.cos(TAU * u))
        p.gira('Spine1', x=tronco * 0.2, y=gira * 0.7 * math.cos(TAU * u), z=-1.6 * onda(u) * solto)
        p.gira('Spine2', x=tronco * 0.1, y=gira * 0.7 * math.cos(TAU * u))
        p.gira('Neck', x=-tronco * 0.4, y=-gira * 0.4 * math.cos(TAU * u))
        p.gira('Head', x=-tronco * 0.45 + 1.2 * math.cos(2 * TAU * u), y=-gira * 0.35 * math.cos(TAU * u))
        for l, fase, s in (('Left', 0, 1), ('Right', 0.5, -1)):
            z, y, inc = passo(v, tempo, apoio, altura, (w + fase) % 1, calc, ponta)
            p.pe(l, (s * larg, cl.torn[1] + y, cl.torn[2] + z), inc)
            b = -math.cos(TAU * (w + fase - 0.03))
            p.bracos(l, frente=braco * b + (4 if cot < 40 else 6), abre=9 + abs(b) * 2, giro=-8, cotovelo=cot + cot * 0.35 * max(0, b), gira_ante=-20)
    cl.add(nome, tempo, f, True, v=v)


def respira(p, u, k=1.0):
    r = onda(u)
    p.quadril += Vector((0, -0.004 + 0.002 * r * k, 0))
    p.gira('Spine1', x=0.7 * r * k)
    p.gira('Spine2', x=-1.4 * r * k)
    p.gira('Neck', x=0.6 * r * k)


def pes(cl, p, larg=0.095, desloca=(0, 0), abre=(9, 9)):
    for l, s, d, a in (('Left', 1, desloca[0], abre[0]), ('Right', -1, desloca[1], abre[1])):
        p.pe(l, (s * larg, cl.torn[1], cl.torn[2] + d), 0, aberto=a)


def interp(chaves, u):
    """Interpola dicionários/tuplas entre chaves [(tempo, valores)] com aceleração suave."""
    for (a, x), (b, y) in zip(chaves, chaves[1:]):
        if u <= b:
            t = suave(0, 1, (u - a) / (b - a))
            return [p + (q - p) * t for p, q in zip(x, y)]
    return list(chaves[-1][1])


def cria():
    cl = Clipes()
    J = cl.J

    # -------------------------------------------------- locomoção
    anda(cl, 'walk', 1.35, 1.06, 0.60, 0.055, 0.030, 0.014, 4, 22, 16)
    anda(cl, 'walk_old', 0.85, 1.22, 0.66, 0.030, 0.055, 0.009, 17, 11, 26, solto=1.2, ponta=26, calc=8)
    anda(cl, 'walk_woman', 1.2, 1.02, 0.61, 0.045, 0.026, 0.012, 2.5, 16, 22, larg=0.055, gira=7, solto=1.3)
    anda(cl, 'walk_back', 0.95, 1.05, 0.62, 0.045, 0.045, 0.010, -3, 12, 20, tras=True, ponta=24, calc=4)
    anda(cl, 'run', 3.6, 0.70, 0.36, 0.17, 0.070, 0.030, 11, 38, 78, larg=0.055, gira=10, ponta=52, calc=10)
    anda(cl, 'sprint', 6.2, 0.56, 0.27, 0.27, 0.085, 0.034, 18, 56, 88, larg=0.045, gira=13, ponta=58, calc=4)

    def foge(p, u):
        z = (u * 1) % 1
        p.quadril = Vector((0.02 * onda(u), -0.075 - 0.032 * -math.cos(2 * TAU * u), 0))
        p.gira('Hips', x=8, y=-9 * math.cos(TAU * u))
        p.gira('Spine1', x=7, y=12 * math.cos(TAU * u))
        p.gira('Neck', x=-7)
        p.gira('Head', y=26 * onda(u * 1, 0.1), x=-5)
        for l, fase, s in (('Left', 0, 1), ('Right', 0.5, -1)):
            zz, y, inc = passo(5.0, 0.6, 0.30, 0.22, (z + fase) % 1, 6, 55)
            p.pe(l, (s * 0.05, cl.torn[1] + y, cl.torn[2] + zz), inc)
            b = math.cos(TAU * (u + fase))
            p.bracos(l, frente=95 + 14 * b, abre=26, cotovelo=70 + 14 * b, giro=10)
    cl.add('flee', 0.6, foge, v=5.0)

    def agacha(p, u):
        p.quadril = Vector((0.015 * onda(u), -0.30 + 0.008 * math.cos(2 * TAU * u), -0.05))
        p.gira('Hips', x=26)
        p.gira('Spine1', x=14)
        p.gira('Neck', x=-18)
        p.gira('Head', x=-16)
        for l, fase, s in (('Left', 0, 1), ('Right', 0.5, -1)):
            z, y, inc = passo(1.1, 1.05, 0.62, 0.05, (u + fase) % 1, 6, 24)
            p.pe(l, (s * 0.10, cl.torn[1] + y, cl.torn[2] + z + 0.02), inc)
            p.bracos(l, frente=30 - 10 * math.cos(TAU * (u + fase)), abre=20, cotovelo=62)
    cl.add('crouch_walk', 1.05, agacha, v=1.1)
    for nome, s in (('turn_left', 1), ('turn_right', -1)):
        def vira(p, u, s=s):
            p.quadril = Vector((0, -0.02, 0))
            p.gira('Hips', y=6 * s * onda(u))
            p.gira('Spine1', y=9 * s * suave(0, .3, u) * suave(1, .7, u))
            p.gira('Head', y=20 * s * suave(0, .25, u) * suave(1, .6, u))
            for l, f, q in (('Left', 0, 1), ('Right', 0.5, -1)):
                t = (u + f) % 1
                y = 0.05 * math.sin(math.pi * min(1, t * 2)) if t < .5 else 0
                p.pe(l, (q * 0.09, cl.torn[1] + y, cl.torn[2] + 0.03 * math.cos(TAU * t) * q * s), 12 * (y > 0) * math.sin(math.pi * min(1, t * 2)), aberto=8 + 10 * s * q * math.cos(TAU * t))
                p.bracos(l, frente=4 + 5 * q * onda(u), cotovelo=18)
        cl.add(nome, 0.8, vira, giro=s * 90)

    # -------------------------------------------------- parado
    def idle(p, u):
        respira(p, 2 * u % 1)
        x = onda(u) * 0.016
        p.quadril += Vector((x, -0.006, 0))
        p.gira('Hips', z=-x * 90, y=2 * onda(u, 0.1))
        p.gira('Spine1', z=x * 80, y=-1.5 * onda(u, 0.1))
        p.gira('Head', y=5 * onda(u, 0.3), x=1.2 * onda(2 * u))
        pes(cl, p, 0.10, (0.03, -0.03))
        p.bracos('Left', frente=3 + onda(u) * 1.2, abre=8, cotovelo=17, giro=-10)
        p.bracos('Right', frente=2 - onda(u), abre=8, cotovelo=15, giro=-10)
    cl.add('idle', 5.0, idle)

    def idle2(p, u):  # peso numa perna, mão na cintura
        respira(p, 2 * u % 1)
        p.quadril += Vector((0.05 + 0.006 * onda(u), -0.018, 0))
        p.gira('Hips', z=-6, y=8)
        p.gira('Spine1', z=6, y=-8)
        p.gira('Head', y=-10 + 14 * onda(u, 0.2), z=2)
        pes(cl, p, 0.11, (-0.02, 0.07), (8, 24))
        p.mao('Left', (0.21, 1.06, 0.02), (1, 0.05, -0.45))
        p.bracos('Right', frente=5, abre=9, cotovelo=20)
    cl.add('idle_hip', 6.0, idle2)

    def idle3(p, u):  # braços cruzados à frente
        respira(p, 2 * u % 1)
        p.quadril += Vector((-0.02 * onda(u), -0.01, 0))
        p.gira('Hips', z=1.8 * onda(u))
        p.gira('Spine2', x=-2)
        p.gira('Head', y=8 * onda(u, 0.15), x=2)
        pes(cl, p, 0.12, (0.02, -0.02), (14, 14))
        p.mao('Left', (-0.10, 1.235 + 0.004 * onda(2 * u), 0.205), (0.8, -0.5, -0.1))
        p.mao('Right', (0.12, 1.215 + 0.004 * onda(2 * u), 0.185), (-0.8, -0.5, -0.1))
    cl.add('idle_arms', 5.6, idle3)

    def olha(p, u):  # procura alguém: mão sobre os olhos, vira para os lados
        respira(p, u)
        k = suave(0, .14, u) * suave(1, .86, u)
        g = interp([(0, [0]), (.3, [38]), (.45, [36]), (.75, [-40]), (.86, [-34]), (1, [0])], u)[0]
        p.gira('Hips', y=g * .15)
        p.gira('Spine1', y=g * .3)
        p.gira('Neck', y=g * .25)
        p.gira('Head', y=g * .55, x=-3 * k)
        pes(cl, p, 0.10, (0.03, -0.03))
        p.bracos('Left', frente=3, cotovelo=16)
        a = p.mundo(O['Head'])
        p.bracos('Right', frente=3, cotovelo=16)
        if k > 0.02:
            m0 = p.mundo(O['RightHand'])[1]
            alvo = a[1] + a[0] @ Vector((-0.045, 0.135, 0.145))
            p.mao('Right', m0.lerp(alvo, k), (-1, -0.35, 0.15))
    cl.add('look', 4.6, olha)

    def conversa(p, u, s=1, amp=1.0):
        respira(p, 2 * u % 1)
        p.quadril += Vector((0.012 * onda(u), -0.008, 0))
        p.gira('Hips', y=4 * onda(u))
        p.gira('Spine1', y=-5 * onda(u, .1), x=2 + 1.5 * onda(2 * u))
        p.gira('Head', x=2 + 4.5 * onda(3 * u, .2) * amp, y=7 * onda(u, .35), z=3 * onda(2 * u, .1))
        pes(cl, p, 0.105, (0.05, -0.04))
        a, b = onda(2 * u) * .5 + .5, onda(3 * u, .3) * .5 + .5
        p.mao('Left' if s > 0 else 'Right', (s * (0.19 + 0.10 * a), 1.10 + 0.14 * b * amp, 0.24 + 0.09 * a), (s * .45, -1, -0.5))
        c = onda(u, .1) * .5 + .5
        o = 'Right' if s > 0 else 'Left'
        p.mao(o, (-s * (0.20 + 0.03 * a), 0.95 + 0.20 * c * amp, 0.12 + 0.17 * c), (-s * .4, -1, -0.6))
    cl.add('talk', 4.0, lambda p, u: conversa(p, u))
    cl.add('talk2', 4.8, lambda p, u: conversa(p, u, -1, 0.55))

    def aponta(p, u):
        k = suave(0, .22, u) * suave(1, .75, u)
        respira(p, u)
        p.gira('Spine1', y=12 * k)
        p.gira('Head', y=-6 * k)
        pes(cl, p, 0.10, (0.03, -0.03))
        p.bracos('Left', frente=3, cotovelo=18)
        p.bracos('Right', frente=3 + 84 * k, abre=8 + 6 * k, cotovelo=16 - 11 * k)
    cl.add('point', 2.2, aponta, False)

    def le(p, u):  # lê um rolo (no lugar do celular da ideia original)
        respira(p, 2 * u % 1)
        p.gira('Neck', x=14)
        p.gira('Head', x=16, y=-9 + 18 * (u * 2 % 1 if u < .9 else 1 - (u - .9) * 10))
        pes(cl, p, 0.10, (0.03, -0.03))
        y = 1.13 + .004 * onda(2 * u)
        p.mao('Left', (0.13, y, 0.29), (.5, -1, -.4))
        p.mao('Right', (-0.13, y, 0.29), (-.5, -1, -.4))
    cl.add('read', 5.0, le)

    def louva(p, u):
        respira(p, 2 * u % 1)
        b = onda(2 * u)
        p.quadril += Vector((0.02 * onda(u), 0.012 * abs(onda(2 * u)) - .012, 0))
        p.gira('Spine1', x=-6)
        p.gira('Head', x=-14, y=5 * onda(u))
        pes(cl, p, 0.10)
        for l, s in (('Left', 1), ('Right', -1)):
            p.bracos(l, frente=158 + 9 * b * s, abre=20 + 5 * onda(2 * u, .2), cotovelo=22 + 8 * b)
    cl.add('praise', 1.8, louva)

    def acena(p, u):
        respira(p, u)
        k = suave(0, .15, u) * suave(1, .85, u)
        pes(cl, p, 0.10, (0.03, -0.03))
        p.gira('Head', z=-4 * k)
        p.bracos('Left', frente=3, cotovelo=17)
        p.bracos('Right', frente=3 + 118 * k, abre=8 + 22 * k, cotovelo=16 + (34 + 20 * onda(4 * u)) * k)
    cl.add('wave', 2.0, acena, False)

    # -------------------------------------------------- pulo e queda
    def ar(p, desce, x, j1, j2, frente, abre):
        p.quadril = Vector((0, desce, 0))
        p.gira('Hips', x=x)
        p.gira('Spine1', x=x * .5)
        p.gira('Head', x=-x * .8)
        for l, s, (dz, dy, inc) in (('Left', 1, j1), ('Right', -1, j2)):
            p.pe(l, (s * .085, cl.torn[1] + dy, cl.torn[2] + dz), inc)
            p.bracos(l, frente=frente, abre=abre, cotovelo=38)

    def pula(p, u):
        d, x, z1, y1, i1, z2, y2, i2, f, a = interp([(0, [-.02, 4, 0, 0, 0, 0, 0, 0, 0, 10]), (.35, [-.17, 24, .02, 0, 0, -.03, 0, 6, -42, 14]), (.62, [.03, 6, .05, .03, 40, -.12, .02, 50, 70, 24]), (1, [.05, 8, .16, .24, 20, -.16, .13, 46, 52, 40])], u)
        ar(p, d, x, (z1, y1, i1), (z2, y2, i2), f, a)
    cl.add('jump', 0.42, pula, False)
    cl.add('fall', 0.8, lambda p, u: ar(p, .03, 7, (.12 + .02 * onda(u), .20, 24), (-.12 - .02 * onda(u), .10, 36), 44 + 8 * onda(u), 48))

    def pousa(p, u):
        d, x, f, a = interp([(0, [.0, 8, 40, 36]), (.28, [-.24, 30, -10, 26]), (1, [-.012, 3, 3, 9])], u)
        ar(p, d, x, (.03, 0, 0), (-.03, 0, 0), f, a)
    cl.add('land', 0.45, pousa, False)

    # -------------------------------------------------- corpo no chão, sentar, ajoelhar
    def senta(p, u, k=1.0, assento=.47):
        respira(p, u)
        a = assento + cl.torn[1] * .3
        p.quadril = Vector((0, (a - 1) * k, -.10 * k))
        p.gira('Hips', x=-6 * k)
        p.gira('Spine1', x=10 * k, y=2 * onda(u))
        p.gira('Head', x=-4 * k, y=9 * onda(u, .2))
        for l, s in (('Left', 1), ('Right', -1)):
            p.pe(l, (s * .12, cl.torn[1], cl.torn[2] + .30 * k + .03 * s * k), 0, polo=(s * .18, .3, 1))
            j = p.mundo(O[l + 'Leg'])[1]
            m0 = Vector((s * .25, .95, .02))
            p.mao(l, m0.lerp(j + Vector((-s * .02, .075, -.10)), k), (s, -.2, -.8))
    cl.add('sit', 4.5, senta, assento=.47)
    cl.add('sit_down', 1.0, lambda p, u: senta(p, 0, suave(0, 1, u)), False)

    def chao(p, u):  # sentado no chão, pernas cruzadas
        respira(p, u)
        p.quadril = Vector((0, -.86, 0))
        p.gira('Hips', x=-8)
        p.gira('Spine1', x=14, y=3 * onda(u))
        p.gira('Head', x=-4, y=8 * onda(u, .2))
        p.pe('Left', (-.11, .07, .26), 25, polo=(1.2, .25, .55), aberto=-50)
        p.pe('Right', (.13, .06, .33), 25, polo=(-1.2, .25, .55), aberto=-50)
        for l, s in (('Left', 1), ('Right', -1)):
            p.mao(l, (s * .27, .30, .22), (s, .1, -.6))
    cl.add('sit_ground', 4.6, chao)

    def ajoelha(p, u, k=1.0):
        respira(p, u)
        p.quadril = Vector((0, -.50 * k, -.02 * k))
        p.gira('Hips', x=4 * k)
        p.gira('Spine1', x=9 * k)
        p.gira('Neck', x=10 * k)
        p.gira('Head', x=14 * k + 1.5 * onda(u))
        for l, s in (('Left', 1), ('Right', -1)):
            q = Vector((s * .10, cl.torn[1], cl.torn[2])).lerp(Vector((s * .10, .075, -.40)), k)
            p.pe(l, q, 78 * k, polo=(s * .06, -.5 * k, 1))
            m0 = Vector((s * .25, .92, .03))
            p.mao(l, m0.lerp(Vector((s * .025, .86 + .004 * onda(u), .27)), k), (s, -.7, -.2))
    cl.add('pray', 5.0, ajoelha)
    cl.add('kneel_down', 1.1, lambda p, u: ajoelha(p, 0, suave(0, 1, u)), False)

    def caido(p, k, levanta=0.0):
        """k: 0 em pé, 1 de costas no chão."""
        p.quadril = Vector((0, -.885 * k, -.22 * k))
        p.gira('Hips', x=-86 * k)
        p.gira('Spine1', x=8 * k)
        p.gira('Head', x=12 * k)
        for l, s in (('Left', 1), ('Right', -1)):
            em_pe = Vector((s * .095, cl.torn[1], cl.torn[2]))
            deit = Vector((s * (.13 + .03 * s), cl.torn[1] * .8 + (.0 if s < 0 else .02), .62 if s < 0 else .48))
            p.pe(l, em_pe.lerp(deit, k), -58 * k * (1 if s < 0 else .35), polo=(s * .12, .8 * k, 1 - .6 * k))
            p.bracos(l, frente=4 - 30 * k, abre=9 + 52 * k, cotovelo=18 + 20 * k)

    def cai(p, u):
        k = interp([(0, [0]), (.55, [1.02]), (.72, [.965]), (1, [1])], u)[0]
        caido(p, k)
        if u < .5:
            for l in ('Left', 'Right'):
                p.bracos(l, frente=4 + 80 * math.sin(u * TAU), abre=20 + 40 * k, cotovelo=30)
    cl.add('knockdown', 0.75, cai, False)
    cl.add('lie', 3.0, lambda p, u: (caido(p, 1), respira(p, u)))

    def levanta(p, u):
        if u < .35:  # senta
            t = suave(0, 1, u / .35)
            caido(p, 1)
            p.r[O['Hips']] = rot('X', -86 + 58 * t)
            p.gira('Spine1', x=26 * t)
            p.gira('Head', x=8 * t)
            for l, s in (('Left', 1), ('Right', -1)):
                p.pe(l, (s * .13, cl.torn[1], .58 - .16 * t), -20 * (1 - t), polo=(s * .12, .8, .4))
                m = p.mundo(O[l + 'Hand'])[1]
                p.mao(l, m.lerp(Vector((s * .30, .06, -.38)), t), (s, .3, -1))
        else:
            t = (u - .35) / .65
            q, z, x, sp = interp([(0, [-.885, -.22, -28, 26]), (.45, [-.52, .12, 34, 24]), (1, [-.01, 0, 2, 0])], t)
            p.quadril = Vector((0, q, z))
            p.gira('Hips', x=x)
            p.gira('Spine1', x=sp)
            p.gira('Head', x=-sp * .8)
            for l, s in (('Left', 1), ('Right', -1)):
                zz = interp([(0, [.42]), (.45, [.24 if s > 0 else .02]), (1, [cl.torn[2] + .03 * s])], t)[0]
                p.pe(l, (s * .11, cl.torn[1], zz), 0, polo=(s * .15, .5, 1))
                a = Vector((s * .30, .06, -.38)).lerp(Vector((s * .22, .62, .30)), suave(0, .45, t)).lerp(Vector((s * .26, .93, .03)), suave(.5, 1, t))
                p.mao(l, a, (s, .1, -1))
    cl.add('getup', 1.5, levanta, False)

    def leva(p, u):  # tranco de um golpe
        k = math.sin(math.pi * u) ** .8 if u < .5 else math.cos((u - .5) * math.pi) ** 2
        p.quadril = Vector((0, -.05 * k, -.05 * k))
        p.gira('Hips', x=-6 * k, y=10 * k)
        p.gira('Spine1', x=-14 * k, y=12 * k)
        p.gira('Head', x=16 * k, y=-12 * k)
        pes(cl, p, .11, (.06, -.05 - .05 * k))
        for l, s in (('Left', 1), ('Right', -1)):
            p.bracos(l, frente=3 + 46 * k, abre=9 + 26 * k, cotovelo=18 + 48 * k)
    cl.add('hit', 0.5, leva, False)

    def susto(p, u):
        k = suave(0, .15, u) * suave(1, .7, u)
        p.quadril = Vector((0, -.07 * k, -.03 * k))
        p.gira('Spine1', x=-10 * k)
        p.gira('Head', x=-4 * k, y=6 * onda(4 * u) * k)
        pes(cl, p, .11, (.03, -.03 - .10 * k))
        for l, s in (('Left', 1), ('Right', -1)):
            p.bracos(l, frente=3 + 72 * k, abre=9 + 16 * k, cotovelo=18 + 82 * k)
    cl.add('startle', 1.0, susto, False)

    # -------------------------------------------------- cajado, lança
    def golpe(p, u):
        g, x, bf, ba, bc = interp([(0, [0, 2, 20, 12, 40]), (.34, [34, -10, 168, 24, 62]), (.55, [-34, 24, 52, 4, 6]), (.70, [-36, 22, 40, 2, 14]), (1, [0, 2, 20, 12, 40])], u)
        p.quadril = Vector((0, -.05, .04 * suave(.34, .55, u) * suave(1, .7, u)))
        p.gira('Hips', y=-g * .4)
        p.gira('Spine1', y=-g * .5, x=x * .6)
        p.gira('Spine2', y=-g * .4, x=x * .4)
        p.gira('Head', y=g * .9, x=-x * .5)
        pes(cl, p, .12, (.16, -.12), (4, 26))
        p.bracos('Right', frente=bf, abre=ba, cotovelo=bc)
        p.bracos('Left', frente=30 - g * .6, abre=18, cotovelo=60)
    cl.add('strike', 0.55, golpe, False)

    # -------------------------------------------------- montar e conduzir
    def monta(p, u, k=1.0):
        q = onda(2 * u)
        p.quadril = Vector((0, .008 * q * k, 0))
        p.gira('Spine', x=3 + 1.6 * q * k)
        p.gira('Spine2', x=3 - 1.6 * q * k)
        p.gira('Head', x=-3, y=5 * onda(u))
        for l, s in (('Left', 1), ('Right', -1)):
            p.pe(l, (s * .30, .42, .10), 6, polo=(s * .55, .25, 1), aberto=14)
            p.mao(l, (s * .075, 1.06 + .012 * q * k, .33), (s * .8, -.7, -.5))
    cl.add('ride', 1.2, monta, assento=1.0)

    def galopa(p, u):
        q = onda(u)
        p.quadril = Vector((0, .055 + .035 * q, .03 * onda(u, .25)))
        p.gira('Hips', x=16 + 4 * q)
        p.gira('Spine1', x=16 - 5 * q)
        p.gira('Neck', x=-14)
        p.gira('Head', x=-14 + 4 * q)
        for l, s in (('Left', 1), ('Right', -1)):
            p.pe(l, (s * .30, .40, -.04), 14, polo=(s * .5, .25, 1), aberto=14)
            p.mao(l, (s * .08, 1.10 + .03 * q, .50 + .05 * onda(u, .2)), (s * .8, -.6, -.5))
    cl.add('gallop', 0.52, galopa, assento=1.0)

    def sobe(p, u):  # do chão, ao lado esquerdo, até a sela (o jogo move o corpo; aqui só a pose)
        k = suave(.45, .95, u)
        a = suave(0, .4, u) * (1 - k)
        q = suave(.25, .6, u)
        p.quadril = Vector((0, -.08 * a, 0))
        p.gira('Hips', x=16 * a, z=-10 * a)
        p.gira('Spine1', x=12 * a)
        for l, s in (('Left', 1), ('Right', -1)):
            em_pe = Vector((s * .095, cl.torn[1], cl.torn[2]))
            sela = Vector((s * .30, .42, .10))
            alvo = em_pe.lerp(sela, q if s > 0 else k)
            if s < 0:
                alvo += Vector((-.10, .45, -.32)) * math.sin(math.pi * k)
            p.pe(l, alvo, 10 * a, polo=(s * .4, .2, 1))
            m = Vector((s * .22, 1.32, .30)).lerp(Vector((s * .075, 1.06, .33)), k)
            p.mao(l, Vector((s * .26, .93, .03)).lerp(m, suave(0, .3, u)), (s, -.6, -.4))
    cl.add('mount', 0.9, sobe, False)
    cl.add('dismount', 0.8, lambda p, u: sobe(p, 1 - u), False)

    def conduz(p, u, em_pe=False, forte=0.0):
        q = onda(2 * u)
        if em_pe:  # biga: em pé, joelhos absorvendo o tranco
            p.quadril = Vector((.01 * onda(u), -.075 + .012 * q, 0))
            p.gira('Hips', x=7)
            p.gira('Spine1', x=6 + 1.5 * q)
            p.gira('Head', x=-9)
            pes(cl, p, .13, (.12, -.10), (8, 26))
            for l, s in (('Left', 1), ('Right', -1)):
                p.mao(l, (s * .10, 1.13 + .015 * q + .10 * forte * abs(q), .36 + .04 * onda(2 * u, .1 * s)), (s, -.8, -.4))
        else:
            senta(p, u, 1.0, .45)
            p.quadril += Vector((0, .006 * q, 0))
            for l, s in (('Left', 1), ('Right', -1)):
                p.mao(l, (s * .10, .80 + .012 * q, .36 + .015 * onda(2 * u, .15 * s)), (s, -.7, -.5))
    cl.add('drive', 1.4, lambda p, u: conduz(p, u), assento=.45)
    cl.add('drive_stand', 1.0, lambda p, u: conduz(p, u, True))

    def rema(p, u):
        k = -math.cos(TAU * u)
        senta(p, u, 1.0, .40)
        p.gira('Spine1', x=16 * k)
        for l, s in (('Left', 1), ('Right', -1)):
            p.mao(l, (s * .20, .80 - .07 * onda(u), .42 + .17 * k), (s, -.5, -.6))
    cl.add('row', 2.0, rema)

    def carrega(p, u):  # leva um cântaro no ombro enquanto anda
        z = {}
        p.quadril = Vector((0.014 * onda(u), -.03 - .012 * math.cos(2 * TAU * u), 0))
        p.gira('Hips', y=-5 * math.cos(TAU * u), z=2 * onda(u))
        p.gira('Spine1', y=6 * math.cos(TAU * u), z=3)
        p.gira('Head', z=5)
        for l, fase, s in (('Left', 0, 1), ('Right', 0.5, -1)):
            zz, y, inc = passo(1.15, 1.06, .61, .045, (u + fase) % 1, 14, 34)
            p.pe(l, (s * .06, cl.torn[1] + y, cl.torn[2] + zz), inc)
        p.bracos('Left', frente=-14 * math.cos(TAU * u), abre=9, cotovelo=20)
        p.mao('Right', (-.20, 1.62, .10), (-1, -.2, .5))
        del z
    cl.add('carry', 1.06, carrega, v=1.15)

    def trabalha(p, u):  # abaixado: colhe, amassa, conserta rede
        k = onda(u) * .5 + .5
        p.quadril = Vector((0, -.42, -.06))
        p.gira('Hips', x=34)
        p.gira('Spine1', x=16 + 5 * k)
        p.gira('Head', x=2)
        pes(cl, p, .13, (.12, -.10), (16, 16))
        for l, s in (('Left', 1), ('Right', -1)):
            q = k if s > 0 else 1 - k
            p.mao(l, (s * .13, .34 + .10 * q, .46 + .08 * q), (s, 0, -.8))
    cl.add('work', 1.6, trabalha)
    return cl


def grava(cl, blend=False, saida=None):
    C.limpa()
    J = cl.J
    arm = C.esqueleto_blender(OSSOS, PAI, J)
    # do espaço do jogo para o do Blender: troca de base (X, -Z, Y)
    T = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
    Ti = T.transposed()
    arm.animation_data_create()
    for nome, quadros in cl.lista:
        ac = bpy.data.actions.new(nome)
        ac.use_fake_user = True
        arm.animation_data.action = ac
        ant = {}
        for i, (r, q) in enumerate(quadros):
            for k, o in enumerate(OSSOS):
                b = arm.pose.bones[o]
                z = (T @ r[k] @ Ti).to_quaternion()
                if k in ant and ant[k].dot(z) < 0:
                    z.negate()
                ant[k] = z
                b.rotation_quaternion = z
                b.keyframe_insert('rotation_quaternion', frame=i)
            b = arm.pose.bones[OSSOS[0]]
            b.location = T @ q
            b.keyframe_insert('location', frame=i)
        tr = arm.animation_data.nla_tracks.new()
        tr.name = nome
        s = tr.strips.new(nome, 0, ac)
        s.name = nome
        if hasattr(s, 'action_slot') and getattr(ac, 'slots', None):
            s.action_slot = ac.slots[0]
        tr.mute = True
    arm.animation_data.action = None
    if blend:
        C.salva_blend(os.path.join(C.BLEND, 'characters', 'animacoes.blend'))
    saida = saida or os.path.join(C.ASSETS, 'animations', 'pessoas.glb')
    C.exporta(saida, [arm], animacoes=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_range=False,
              export_optimize_animation_size=True, export_skins=True, export_def_bones=False, export_anim_single_armature=True, export_frame_step=2)
    os.makedirs(os.path.dirname(saida), exist_ok=True)
    with open(saida.replace('.glb', '.json'), 'w') as f:
        json.dump(cl.meta, f, indent=1)
    print(len(cl.lista), 'clipes')


if __name__ == '__main__':
    C.executa(lambda: grava(cria(), '--blend' in C.args()))
