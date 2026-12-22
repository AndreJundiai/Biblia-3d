"""Confere tudo o que o jogo carrega de assets/: existência, formato, hierarquia, LODs, ossos, tamanhos e orçamento de triângulos.

    python blender/scripts/validate_assets.py          (não precisa do Blender; sai com código 1 se houver erro)
"""
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from caminhos import ASSETS  # noqa: E402

MATERIAIS = {'Madeira', 'MadeiraEscura', 'Ferro', 'Bronze', 'Couro', 'Pano', 'Tinta', 'Palha', 'Barro', 'Terra', 'Parede', 'Telha', 'Pedra', 'Rocha', 'Escuro', 'Janela', 'Chama', 'Fruta', 'Corda', 'Grao'}
OSSOS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [s + b for s in ('Left', 'Right') for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
LIMITE = {'vehicles': 10000, 'environment': 5000, 'characters': 16000}    # triângulos do modelo de perto
TEXTURAS = ['barro', 'basalto', 'calcada', 'calcario', 'chao', 'madeira', 'marmore', 'palha', 'reboco', 'telha']
erros, avisos = [], []


def confere(ok, texto, so_aviso=False):
    if not ok:
        (avisos if so_aviso else erros).append(texto)
    return ok


def caminho(rel):
    p = os.path.join(ASSETS, rel)
    return p if confere(os.path.isfile(p) and os.path.getsize(p) > 0, f'falta {rel}') else None


def glb(rel):
    p = caminho(rel)
    if not p:
        return None
    with open(p, 'rb') as f:
        d = f.read()
    if not confere(d[:4] == b'glTF' and struct.unpack('<I', d[8:12])[0] == len(d), f'{rel}: GLB inválido ou cortado'):
        return None
    n = struct.unpack('<I', d[12:16])[0]
    g = json.loads(d[20:20 + n])
    confere(set(g.get('extensionsRequired', [])) <= {'EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp'}, f'{rel}: extensão que o jogo não lê: {g.get("extensionsRequired")}')
    return g


def tris(g, no):
    return sum(g['accessors'][p['indices']]['count'] // 3 for p in g['meshes'][no['mesh']]['primitives'] if 'indices' in p) if 'mesh' in no else 0


def lista(rel):
    p = caminho(rel)
    try:
        return json.load(open(p)) if p else {}
    except ValueError as e:
        erros.append(f'{rel}: {e}')
        return {}


def veiculos():
    for nome, q in lista('vehicles/lista.json').items():
        rel = f'vehicles/{nome}.glb'
        g = glb(rel)
        if not g:
            continue
        nos = {n.get('name', ''): n for n in g['nodes']}
        rodas = ('Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR') if len(q['rodas']) == 4 else ('Wheel_L', 'Wheel_R')
        for n in ('VehicleRoot', 'Body', 'DriverSeat', 'COL_' + nome) + rodas + tuple(f'Hitch_{i + 1}' for i in range(len(q['hitch']))):
            confere(n in nos, f'{rel}: falta o nó {n}')
        for n in ('Body',) + rodas:
            confere(n + '_LOD1' in nos, f'{rel}: {n} sem LOD1')
        t = [sum(tris(g, n) for k, n in nos.items() if not k.startswith('COL_') and ('_LOD1' in k) == longe) for longe in (0, 1)]
        confere(t[0] <= LIMITE['vehicles'], f'{rel}: {t[0]} triângulos (limite {LIMITE["vehicles"]})')
        confere(t[1] < t[0] * .6, f'{rel}: LOD1 pesado demais ({t[1]} de {t[0]})')
        confere({m['name'] for m in g.get('materials', [])} <= MATERIAIS | {'COL'}, f'{rel}: material desconhecido')
        print(f'  {rel}: {t[0]} / {t[1]} tri')


def cenario():
    for arq in ('casas', 'objetos'):
        rel = f'environment/{arq}.glb'
        g, info = glb(rel), lista(f'environment/{arq}.json')
        if not g:
            continue
        nos = {n.get('name', ''): n for n in g['nodes']}
        for n in info:
            a, b = (nos.get(f'{n}_LOD{i}') for i in (0, 1))
            if confere(a and b, f'{rel}: {n} sem LOD0/LOD1'):
                ta, tb = tris(g, a), tris(g, b)
                confere(0 < tb <= ta <= LIMITE['environment'], f'{rel}: {n} com {ta}/{tb} triângulos')
        confere({m['name'] for m in g.get('materials', [])} <= MATERIAIS, f'{rel}: material desconhecido')
        print(f'  {rel}: {len(info)} modelos')


def pessoas():
    for nome in lista('characters/lista.json'):
        rel = f'characters/{nome}.glb'
        g = glb(rel)
        if not g:
            continue
        juntas = {g['nodes'][j].get('name', '').replace('mixamorig:', '').replace('mixamorig', '') for s in g.get('skins', []) for j in s['joints']}
        falta = [o for o in OSSOS if o not in juntas]
        confere(not falta, f'{rel}: ossos que faltam: {falta}')
        t = sorted((tris(g, n) for n in g['nodes'] if 'mesh' in n), reverse=True)
        if confere(len(t) >= 2, f'{rel}: sem LOD de longe'):
            confere(t[0] <= LIMITE['characters'], f'{rel}: {t[0]} triângulos')
            print(f'  {rel}: {t[0]} / {t[1]} tri')


def animacoes():
    nomes = ['pessoas'] + (['mixamo'] if lista('animations/indice.json').get('mixamo') else [])
    for a in nomes:
        g, meta = glb(f'animations/{a}.glb'), lista(f'animations/{a}.json')
        if g:
            tem = {x.get('name') for x in g.get('animations', [])}
            falta = [k for k in meta.get('clipes', meta) if k not in tem and isinstance(meta.get('clipes', meta)[k], dict)]
            confere(tem and not falta, f'animations/{a}.glb: clipes que faltam: {falta}')
            print(f'  animations/{a}.glb: {len(tem)} clipes')


def texturas():
    for t in TEXTURAS:
        for k in ('cor', 'nrm', 'orm'):
            p = caminho(f'textures/{t}_{k}.webp')
            if p:
                with open(p, 'rb') as f:
                    d = f.read(12)
                confere(d[:4] == b'RIFF' and d[8:12] == b'WEBP', f'textures/{t}_{k}.webp: não é WebP')


def principal():
    for f in (veiculos, cenario, pessoas, animacoes, texturas):
        f()
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(ASSETS) for f in fs)
    print(f'  assets/: {total / 1e6:.1f} MB')
    confere(total < 15e6, 'assets/ passa de 15 MB', True)
    for a in avisos:
        print('AVISO:', a)
    for e in erros:
        print('ERRO:', e)
    print('assets conferidos: tudo certo' if not erros else f'{len(erros)} erro(s)')
    return 1 if erros else 0


if __name__ == '__main__':
    sys.exit(principal())
