"""Veículos do século I: biga, carroça, carro de bois e raeda (carruagem coberta de viagem).

    python blender/scripts/generate_vehicles.py [biga carroca carro_boi raeda] [--blend]

Saída: assets/vehicles/<nome>.glb e lista.json (medidas que a física do jogo usa). Hierarquia:
    VehicleRoot > Body, Part_n (peças que caem com o dano), Door_L/R, Axle_Front > Wheel_FL/FR + Drawbar, Wheel_RL/RR,
                  DriverSeat, PassengerSeat_n, Lantern_n, Hitch_n (cada animal), Reins_n, COL_<nome>
Carros de duas rodas têm só Wheel_L/Wheel_R. Cada malha tem a versão _LOD1. Origem no chão, entre as rodas; frente +Z.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import generate_colliders  # noqa: E402
from pecas import Obra, materiais, objeto  # noqa: E402

import math  # noqa: E402


def biga(o, parte):
    if parte == 'Body':
        o.pau('MadeiraEscura', (-.60, .42, 0), (.60, .42, 0), .035)
        for i in range(7):
            o.caixa('Madeira', (.118, .03, .74), (-.36 + i * .12, .50, -.02), veio=2)
        for x in (-.40, .40):
            o.caixa('MadeiraEscura', (.05, .06, .80), (x, .465, -.02))
        n = 7 if o.n else 14   # peitoril em curva: painel pintado, corrimão e filete de bronze
        pts = [(.46 * math.sin(a), .36 * math.cos(a) + .02) for a in [math.radians(-108 + 216 * i / n) for i in range(n + 1)]]
        alt = lambda i: .52 + .36 * math.sin(math.pi * i / n) ** .7  # noqa: E731
        V, F = [], []
        for d in (0, -.022):
            for i, (x, z) in enumerate(pts):
                k = 1 + d / .42
                V += [(x * k, .50, z * k), (x * k, .50 + alt(i), z * k)]
        m = 2 * (n + 1)
        for i in range(n):
            a = 2 * i
            F += [[a, a + 2, a + 3, a + 1], [m + a, m + a + 1, m + a + 3, m + a + 2]]
        o.poe(V, F, 'Tinta')
        o.tubo('Bronze', [(x, .50 + alt(i), z) for i, (x, z) in enumerate(pts)], .017)
        o.tubo('Bronze', [(x * 1.01, .60, z * 1.01) for x, z in pts], .009)
        for k in (.25, .5, .75):
            i = round(n * k)
            x, z = pts[i]
            o.bola('Bronze', (.045, .045, .045), (x * 1.0, .76 + .06 * (k == .5), z * 1.02))
        o.tubo('MadeiraEscura', [(0, .44, -.2), (0, .47, .5), (0, .80, 1.1), (0, 1.12, 1.7), (0, 1.20, 2.28)], .034)
        o.tubo('MadeiraEscura', [(-.66, 1.36, 2.12), (-.42, 1.50, 2.12), (-.16, 1.36, 2.12), (.16, 1.36, 2.12), (.42, 1.50, 2.12), (.66, 1.36, 2.12)], .030)
        o.pau('Corda', (0, 1.14, 2.12), (0, 1.40, 2.12), .035)
    if parte == 'Wheel':
        o.roda(.42, .055, 6)


def carroca(o, parte):
    if parte == 'Body':
        o.caixa('MadeiraEscura', (1.42, .09, .11), (0, .60, 0))
        for x in (-.50, .50):
            o.caixa('MadeiraEscura', (.08, .09, 2.1), (x, .69, -.10))
        for i in range(9):
            o.caixa('Madeira', (1.26, .032, .218), (0, .752, -1.03 + i * .226), cor=(1 - .06 * (i % 3),) * 3)
        for z in (-1.0, -.35, .30):
            for x in (-.62, .62):
                o.caixa('MadeiraEscura', (.05, .52, .06), (x, .98, z))
        o.caixa('Madeira', (1.24, .42, .03), (0, .98, .36))
        o.caixa('MadeiraEscura', (1.26, .05, .34), (0, 1.10, .62))          # banco
        o.caixa('Couro', (1.16, .05, .30), (0, 1.145, .62), chanfro=.02)
        for x in (-.52, .52):
            o.caixa('MadeiraEscura', (.05, .34, .26), (x, .92, .62))
        o.caixa('Madeira', (1.2, .03, .34), (0, .80, .92), rot=(-24, 0, 0))  # apoio dos pés
        for x in (-.36, .36):
            o.tubo('MadeiraEscura', [(x * 1.25, .68, .7), (x * 1.1, .74, 1.4), (x, .86, 2.45)], .032)
        o.pau('Couro', (-.36, .87, 2.40), (.36, .87, 2.40), .018)
        o.tubo('Couro', [(-.36, .88, 2.30), (-.22, 1.10, 2.28), (0, 1.17, 2.28), (.22, 1.10, 2.28), (.36, .88, 2.30)], .022)
    if parte in ('Part_1', 'Part_2'):
        x = .60 if parte == 'Part_1' else -.60
        for y in (.86, 1.02, 1.18):
            o.caixa('Madeira', (.028, .105, 1.55), (x, y, -.36))
    if parte == 'Part_3':
        for y in (.88, 1.08):
            o.caixa('Madeira', (1.2, .12, .028), (0, y, -1.06))
    if parte == 'Wheel':
        o.roda(.60, .075, 10)


def carro_boi(o, parte):
    if parte == 'Body':
        o.caixa('MadeiraEscura', (1.5, .12, .14), (0, .56, -1.05))
        o.caixa('MadeiraEscura', (.5, .16, .5), (0, .66, 1.05))
        for x in (-.55, .55):
            o.caixa('MadeiraEscura', (.11, .12, 3.2), (x, .76, 0))
        for i in range(13):
            o.caixa('Madeira', (1.5, .045, .236), (0, .84, -1.5 + i * .25), cor=(1 - .07 * (i % 4 == 1),) * 3)
        for z in (-1.45, -.5, .5, 1.45):
            for x in (-.74, .74):
                o.pau('MadeiraEscura', (x, .78, z), (x * 1.12, 1.72, z), .032, .024)
        o.caixa('MadeiraEscura', (1.3, .06, .34), (0, 1.22, 1.62))
        for x in (-.5, .5):
            o.caixa('MadeiraEscura', (.06, .36, .3), (x, 1.03, 1.62))
        o.caixa('Madeira', (1.2, .04, .4), (0, .86, 1.98), rot=(-20, 0, 0))
    if parte in ('Part_1', 'Part_2'):
        s = .78 if parte == 'Part_1' else -.78
        for y in (1.0, 1.24, 1.48):
            o.caixa('Madeira', (.03, .11, 3.05), (s + (y - 1) * .15 * (1 if s > 0 else -1), y, 0))
    if parte == 'Part_3':   # carga de feno
        o.bola('Palha', (.80, .60, 1.35), (0, 1.32, -.15), 16, amassa=.10)
        o.bola('Palha', (.62, .42, .9), (.05, 1.72, -.3), 14, amassa=.14)
        for z in (-.8, .3):
            o.tubo('Corda', [(.92 * math.cos(a), 1.25 + .93 * math.sin(a) * .92, z) for a in [math.pi * i / 10 for i in range(11)]], .014)
    if parte == 'Axle_Front':
        o.caixa('MadeiraEscura', (1.5, .12, .14), (0, 0, 0))
        o.tubo('MadeiraEscura', [(0, .02, 0), (0, .10, 1.0), (0, .62, 2.1), (0, .78, 2.55)], .048)
        o.tubo('Madeira', [(-.98, .74, 2.42), (-.52, .92, 2.42), (-.2, .78, 2.42), (.2, .78, 2.42), (.52, .92, 2.42), (.98, .74, 2.42)], .055)
        for x in (-.75, -.30, .30, .75):
            o.pau('MadeiraEscura', (x, .88, 2.42), (x, .32, 2.40), .016)
    if parte == 'Wheel':
        o.roda(.50, .10, macica=True)
    if parte == 'WheelR':
        o.roda(.56, .10, macica=True)


def raeda(o, parte):
    if parte == 'Body':
        o.caixa('MadeiraEscura', (1.36, .10, .12), (0, .66, -.95))
        o.caixa('MadeiraEscura', (.5, .16, .5), (0, .72, .98))
        for x in (-.5, .5):
            o.caixa('MadeiraEscura', (.09, .10, 2.7), (x, .82, .06))
        o.caixa('Madeira', (1.40, .05, 2.30), (0, .89, -.28), veio=2)
        o.caixa('Tinta', (1.40, .62, .045), (0, 1.22, -1.42))
        o.caixa('Tinta', (1.40, .62, .045), (0, 1.22, .84))
        for x in (-.70, .70):                                             # laterais com vão da porta
            o.caixa('Tinta', (.045, .62, .78), (x, 1.22, -1.05))
            o.caixa('Tinta', (.045, .62, .66), (x, 1.22, .53))
            for z in (-1.42, -.64, .18, .84):
                o.caixa('MadeiraEscura', (.06, 1.28, .06), (x, 1.54, z))
            o.caixa('MadeiraEscura', (.06, .06, 2.34), (x, 2.16, -.29))
            o.caixa('Bronze', (.012, .035, 2.28), (x * 1.045, 1.50, -.29), veio=2)
        for z in (-1.42, .84):
            o.caixa('MadeiraEscura', (1.42, .06, .06), (0, 2.16, z))
        n = 6 if o.n else 12                                              # teto de couro em abóbada, com arcos
        V, F = [], []
        for z in (-1.56, .98):
            for i in range(n + 1):
                a = math.pi * i / n
                V.append((.76 * math.cos(a), 2.16 + .36 * math.sin(a), z))
        F = [[i, i + 1, n + 2 + i, n + 1 + i] for i in range(n)]
        o.poe(V, F, 'Couro')
        o.poe(V, [f[::-1] for f in F], 'Couro')
        for z in (-1.55, -.72, .14, .97):
            o.tubo('MadeiraEscura', [(.77 * math.cos(math.pi * i / n), 2.165 + .365 * math.sin(math.pi * i / n), z) for i in range(n + 1)], .020)
        for z in (-1.40, .82):                                            # cortinas da frente e de trás
            for x in (-.68, .28):
                o.pano('Pano', (x, 2.12, z), (.40, 0, 0), (0, -.60, 0), (3, .025))
        for z, y in ((-1.1, 1.18), (.5, 1.18)):                           # bancos de dentro
            o.caixa('Couro', (1.26, .12, .42), (0, y, z), chanfro=.03)
            o.caixa('MadeiraEscura', (1.26, .24, .38), (0, y - .17, z))
        o.caixa('MadeiraEscura', (1.30, .06, .38), (0, 1.30, 1.14))       # banco do condutor
        o.caixa('Couro', (1.22, .06, .34), (0, 1.36, 1.14), chanfro=.025)
        for x in (-.52, .52):
            o.caixa('MadeiraEscura', (.06, .42, .32), (x, 1.08, 1.14))
        o.caixa('Madeira', (1.2, .035, .42), (0, .94, 1.50), rot=(-22, 0, 0))
        for x in (-.80, .80):                                             # lanternas
            o.pau('Ferro', (x * .9, 1.98, .84), (x, 2.02, .98), .012)
            o.caixa('Bronze', (.13, .02, .13), (x, 1.99, 1.0))
            o.caixa('Bronze', (.13, .02, .13), (x, 1.79, 1.0))
            for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
                o.pau('Bronze', (x + a * .055, 1.79, 1.0 + b * .055), (x + a * .055, 1.99, 1.0 + b * .055), .007, lados=5)
            o.bola('Chama', (.035, .06, .035), (x, 1.88, 1.0), 8)
            o.giro('Bronze', [(.08, 2.0), (.03, 2.07), (.012, 2.10)], (x, 0, 1.0), lados=8)
        for x in (-.70, .70):
            o.caixa('Ferro', (.22, .025, .36), (x * 1.12, .52, -.23))      # estribo
            o.pau('Ferro', (x, .84, -.23), (x * 1.15, .53, -.23), .013)
    if parte in ('Door_L', 'Door_R'):   # origem na dobradiça (frente do vão)
        o.caixa('Tinta', (.035, .60, .76), (0, 0, -.40))
        o.caixa('Bronze', (.045, .05, .05), (0, .08, -.70))
        for y in (-.2, .2):
            o.caixa('Ferro', (.042, .035, .3), (0, y, -.16))
    if parte in ('Part_1', 'Part_2'):   # baús atrás e em cima
        if parte == 'Part_1':
            o.caixa('Madeira', (1.0, .42, .40), (0, 1.12, -1.68))
            for x in (-.35, .35):
                o.caixa('Couro', (.05, .44, .42), (x, 1.12, -1.68))
        else:
            o.caixa('Palha', (.8, .26, .5), (0, 2.62, -.9), chanfro=.04)
            o.caixa('Couro', (.05, .28, .52), (-.2, 2.62, -.9))
            o.caixa('Couro', (.05, .28, .52), (.2, 2.62, -.9))
    if parte == 'Axle_Front':
        o.caixa('MadeiraEscura', (1.36, .10, .12), (0, 0, 0))
        o.aro('Ferro', .30, .27, .025, (0, .10, 0), rot=(0, 0, 90))
        o.tubo('MadeiraEscura', [(0, .02, 0), (0, .10, .8), (0, .56, 1.7), (0, .68, 2.32)], .040)
        o.tubo('MadeiraEscura', [(-.70, .84, 2.18), (-.45, .98, 2.18), (-.16, .84, 2.18), (.16, .84, 2.18), (.45, .98, 2.18), (.70, .84, 2.18)], .032)
    if parte == 'Wheel':
        o.roda(.50, .07, 8)
    if parte == 'WheelR':
        o.roda(.64, .07, 10)


VEICULOS = {
    # massa kg · animais · potência útil W · tração máxima N · rodas [nome, x, y, z, raio] · assentos [x, y, z] · altura do centro de massa
    'biga': dict(faz=biga, nome='Biga', especie='cavalo', hitch=[[.42, 0, 1.70], [-.42, 0, 1.70]], massa=95, potencia=4600, tracao=2600, vmax=13.5, cm=.75, em_pe=True, rodas=[['Wheel_L', .62, .42, 0, .42], ['Wheel_R', -.62, .42, 0, .42]],
                 partes=['Body'], motorista=[0, .515, -.05], passageiros=[], redeas=[0, 1.18, .42], preco=90),
    'carroca': dict(faz=carroca, nome='Carroça', especie='jumento', hitch=[[0, 0, 1.92]], massa=260, potencia=1900, tracao=1500, vmax=6.4, cm=.95, rodas=[['Wheel_L', .74, .60, 0, .60], ['Wheel_R', -.74, .60, 0, .60]],
                    partes=['Body', 'Part_1', 'Part_2', 'Part_3'], motorista=[.27, 1.17, .62], passageiros=[[-.30, 1.17, .62]], redeas=[.27, 1.40, 1.05], preco=35),
    'carro_boi': dict(faz=carro_boi, nome='Carro de bois', especie='boi', hitch=[[.52, 0, 3.02], [-.52, 0, 3.02]], massa=780, potencia=3000, tracao=4800, vmax=2.9, cm=1.1, eixo=[0, .50, 1.05],
                      rodas=[['Wheel_FL', .80, .50, 1.05, .50], ['Wheel_FR', -.80, .50, 1.05, .50], ['Wheel_RL', .80, .56, -1.05, .56], ['Wheel_RR', -.80, .56, -1.05, .56]], partes=['Body', 'Part_1', 'Part_2', 'Part_3'], motorista=[.28, 1.25, 1.62], passageiros=[[-.30, 1.25, 1.62]], redeas=[.28, 1.5, 2.05], preco=45),
    'raeda': dict(faz=raeda, nome='Raeda', especie='cavalo', hitch=[[.45, 0, 2.72], [-.45, 0, 2.72]], massa=620, potencia=5200, tracao=3900, vmax=9.0, cm=1.25, eixo=[0, .50, .98],
                  rodas=[['Wheel_FL', .74, .50, .98, .50], ['Wheel_FR', -.74, .50, .98, .50], ['Wheel_RL', .76, .64, -.95, .64], ['Wheel_RR', -.76, .64, -.95, .64]], partes=['Body', 'Part_1', 'Part_2'], portas=[['Door_L', .70, 1.22, .15], ['Door_R', -.70, 1.22, .15]],
                  motorista=[.28, 1.39, 1.14], passageiros=[[-.30, 1.39, 1.14], [.3, 1.24, -1.1], [-.3, 1.24, -1.1]], redeas=[.28, 1.62, 1.55], lanternas=[[.80, 1.88, 1.0], [-.80, 1.88, 1.0]], preco=140),
}


def gera(nome, blend=False):
    q = VEICULOS[nome]
    C.limpa()
    mats = materiais()
    raiz = C.vazio('VehicleRoot')
    raiz['veiculo'] = nome
    feitos = []

    def malha(parte, no, pai=raiz, pos=(0, 0, 0)):
        for lod in (0, 1):
            o = Obra(lod, semente=len(no) * 7 + 3)
            q['faz'](o, parte)
            if not o.v:
                raise RuntimeError(f'{nome}: peça vazia {parte}')
            ob = objeto(o, no + ('_LOD1' if lod else ''), mats, pai, pos)
            C.corrige_normais(ob) if parte.startswith('Wheel') or parte in ('Body', 'Axle_Front') else None
            feitos.append(ob)
    for p in q['partes']:
        malha(p, p)
    for n, *pos in q.get('portas', []):
        malha(n, n, raiz, tuple(pos))
    eixo = None
    if 'eixo' in q:
        eixo = C.vazio('Axle_Front', q['eixo'], raiz)
        malha('Axle_Front', 'Drawbar', eixo)
    for n, x, y, z, r in q['rodas']:
        frente = eixo is not None and '_F' in n
        e = q['eixo'] if frente else (0, 0, 0)
        malha('WheelR' if '_R' in n and eixo and n[6] == 'R' else 'Wheel', n, eixo if frente else raiz, (x - e[0], y - e[1], z - e[2]))
    C.vazio('DriverSeat', q['motorista'], raiz)
    for i, p in enumerate(q['passageiros'], 1):
        C.vazio(f'PassengerSeat_{i}', p, raiz)
    for i, p in enumerate(q['hitch'], 1):
        C.vazio(f'Hitch_{i}', p, raiz)
    for i, p in enumerate(q.get('lanternas', []), 1):
        C.vazio(f'Lantern_{i}', p, raiz)
    corpo = [o for o in feitos if not o.name.startswith(('Drawbar', 'Axle'))]
    _, a, b = generate_colliders.caixa(nome, [o for o in corpo if o.name.startswith(('Wheel', 'Part', 'Body'))], raiz)
    if blend:
        C.salva_blend(os.path.join(C.BLEND, 'vehicles', nome + '.blend'))
    C.exporta(os.path.join(C.ASSETS, 'vehicles', nome + '.glb'), [raiz], imagem_fmt='NONE', extras=True)
    print(f"{nome}: {sum(C.tris(o) for o in feitos if '_LOD1' not in o.name)} tri (perto), {sum(C.tris(o) for o in feitos if '_LOD1' in o.name)} (longe)")


def principal():
    a = C.args()
    nomes = [n for n in a if not n.startswith('--')] or list(VEICULOS)
    ruim = [n for n in nomes if n not in VEICULOS]
    if ruim:
        raise SystemExit(f'veículo desconhecido: {ruim} (há {list(VEICULOS)})')
    for n in nomes:
        gera(n, '--blend' in a)
    os.makedirs(os.path.join(C.ASSETS, 'vehicles'), exist_ok=True)
    with open(os.path.join(C.ASSETS, 'vehicles', 'lista.json'), 'w') as f:
        json.dump({k: {a: b for a, b in v.items() if a not in ('faz', 'partes')} for k, v in VEICULOS.items()}, f, indent=1, ensure_ascii=False)


if __name__ == '__main__':
    C.executa(principal)
