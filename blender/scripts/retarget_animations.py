"""Passa uma animação de outro esqueleto humanoide para o do jogo.

    python blender/scripts/retarget_animations.py arquivo.fbx [--clipe walk] [--ossos mapa.json] [--saida pasta]

Funciona com FBX do Mixamo sem mapa. Para outro esqueleto, dê um JSON {"NomeDeLa": "LeftArm", ...}. Aceita FBX, BVH e GLB.
Como: a rotação de cada osso no mundo, em relação ao repouso de lá, é aplicada ao repouso daqui; a diferença entre a pose T
de lá e os braços a 45 graus daqui é compensada osso a osso. O deslocamento do quadril é dividido pela altura do quadril.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import corpo as H  # noqa: E402
from corpo import M, O, OSSOS, PAI  # noqa: E402

bpy = C.bpy
FILHO = {'Shoulder': 'Arm', 'Arm': 'ForeArm', 'ForeArm': 'Hand', 'UpLeg': 'Leg', 'Leg': 'Foot'}
TI = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender -> jogo


def importa(caminho):
    """Abre o arquivo e devolve a armature com movimento."""
    antes = set(bpy.data.objects)
    ext = os.path.splitext(caminho)[1].lower()
    if ext == '.fbx':
        try:
            bpy.ops.import_scene.fbx(filepath=caminho, ignore_leaf_bones=False)
        except (AttributeError, RuntimeError):
            bpy.ops.wm.fbx_import(filepath=caminho, ignore_leaf_bones=False)
    elif ext == '.bvh':
        bpy.ops.import_anim.bvh(filepath=caminho)
    elif ext in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=caminho)
    else:
        raise ValueError(f'formato não aceito: {ext}')
    arms = [o for o in set(bpy.data.objects) - antes if o.type == 'ARMATURE']
    if not arms:
        raise ValueError(f'{os.path.basename(caminho)}: nenhum esqueleto dentro do arquivo')
    a = next((o for o in arms if o.animation_data and o.animation_data.action), None)
    if not a:
        raise ValueError(f'{os.path.basename(caminho)}: o arquivo não tem animação')
    return a


def base(nome):
    return nome.split(':')[-1].split('|')[-1].replace('mixamorig', '').lstrip('0123456789_')


def retarget(caminho, no_lugar=True, mapa=None):
    """Lista de (rotações locais, quadril) por quadro a 30 por segundo, e a velocidade de avanço (m/s, quadril a 1 m)."""
    fonte = importa(caminho)
    mapa = mapa or {}
    ossos = {}
    for b in fonte.data.bones:
        n = mapa.get(b.name, base(b.name))
        if n in O:
            ossos.setdefault(n, b.name)
    falta = [n for n in O if n not in ossos and n not in ('LeftToeBase', 'RightToeBase', 'Spine2', 'Neck', 'LeftShoulder', 'RightShoulder')]
    if falta:
        raise ValueError(f'{os.path.basename(caminho)}: faltam ossos {falta}')
    J, _ = H.esqueleto(False)
    J = J / J[0][1]
    MW = fonte.matrix_world
    rep = {n: MW @ fonte.data.bones[b].matrix_local for n, b in ossos.items()}
    rq = {n: m.to_3x3().normalized() for n, m in rep.items()}
    chao = min((MW @ b.head_local).z for b in fonte.data.bones)
    alt = rep['Hips'].translation.z - chao
    if alt <= 0:
        raise ValueError('altura do quadril inválida')
    ajuste = {}
    for n in ossos:
        curto = n.replace('Left', '').replace('Right', '')
        lado = n[:len(n) - len(curto)]
        f = lado + FILHO.get(curto, '')
        if curto in FILHO and f in ossos and curto != 'Shoulder':
            la = TI @ (rep[f].translation - rep[n].translation)
            aqui = Vector(J[O[f]] - J[O[n]])
            ajuste[n] = aqui.rotation_difference(la).to_matrix()
    for l in ('Left', 'Right'):  # mãos e pés seguem o osso de cima
        if l + 'ForeArm' in ajuste:
            ajuste[l + 'Hand'] = ajuste[l + 'ForeArm']
    ac = fonte.animation_data.action
    f0, f1 = ac.frame_range
    cena = bpy.context.scene
    fps = cena.render.fps / cena.render.fps_base
    n = max(2, round((f1 - f0) / fps * 30))
    quadros, pos = [], []
    for i in range(n + 1):
        f = f0 + (f1 - f0) * i / n
        cena.frame_set(int(f), subframe=f - int(f))
        G = {}
        for nome, b in ossos.items():
            m = (MW @ fonte.pose.bones[b].matrix)
            D = m.to_3x3().normalized() @ rq[nome].inverted()
            G[nome] = TI @ D @ TI.transposed() @ ajuste.get(nome, Matrix.Identity(3))
            if nome == 'Hips':
                pos.append(TI @ (m.translation - rep['Hips'].translation) / alt)
        r = []
        glob = []
        for k, o in enumerate(OSSOS):
            nome = o[len(M):]
            pai = glob[PAI[k]] if PAI[k] >= 0 else Matrix.Identity(3)
            g = G.get(nome, pai)
            glob.append(g)
            r.append(pai.inverted() @ g)
        quadros.append(r)
    pos = np.array([list(p) for p in pos])
    dur = n / 30
    v = float(np.hypot(*(pos[-1] - pos[0])[[0, 2]]) / dur)
    if no_lugar and v > 0.15:  # tira o avanço, guarda a velocidade
        pos -= np.outer(np.linspace(0, 1, n + 1), (pos[-1] - pos[0]) * [1, 0, 1])
    pos[:, [0, 2]] -= pos[0, [0, 2]]
    if v <= 0.15:  # clipe baixado "In Place": mede pelo recuo do pé de apoio
        v = pe_apoio(quadros, J, dur)
    return [(r, Vector(p)) for r, p in zip(quadros, pos)], dict(dur=round(dur, 3), v=round(v, 3))


def pe_apoio(quadros, J, dur):
    from generate_animations import Pose
    zs = []
    for r in quadros:
        p = Pose(J)
        p.r = r
        zs.append([p.mundo(O[l + 'Foot'])[1] for l in ('Left', 'Right')])
    dt = dur / (len(quadros) - 1)
    vs = []
    for a, b in zip(zs, zs[1:]):
        k = 0 if a[0].y < a[1].y else 1
        vs.append(-(b[k].z - a[k].z) / dt)
    v = float(np.median(vs))
    return v if v > 0.25 else 0.0


def principal():
    a = C.args()
    if not a or a[0].startswith('--'):
        raise SystemExit(__doc__)
    op = dict(zip(a[1::2], a[2::2]))
    nome = op.get('--clipe', os.path.splitext(os.path.basename(a[0]))[0].lower().replace(' ', '_'))
    mapa = json.load(open(op['--ossos'])) if '--ossos' in op else None
    C.limpa()
    q, meta = retarget(a[0], mapa=mapa)
    from generate_animations import Clipes, grava
    cl = Clipes()
    cl.lista, cl.meta = [(nome, q)], {nome: dict(meta, ciclo=True)}
    saida = os.path.join(op.get('--saida', os.path.join(C.ASSETS, 'animations')), nome + '.glb')
    grava(cl, saida=saida)
    print(nome, meta)


if __name__ == '__main__':
    C.executa(principal)
