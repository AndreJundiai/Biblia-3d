"""Colisores simplificados: caixa orientada com a origem no chão, como objeto COL_<nome>.

Usado pelos outros geradores; avulso, põe um colisor num GLB:
    python blender/scripts/generate_colliders.py entrada.glb saida.glb
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import numpy as np  # noqa: E402

bpy = C.bpy


def limites(objetos):
    P = []
    bpy.context.view_layer.update()
    for o in objetos:
        if o.type == 'MESH' and not o.name.startswith('COL_') and '_LOD1' not in o.name:
            v = np.empty(len(o.data.vertices) * 3, 'f4')
            o.data.vertices.foreach_get('co', v)
            m = np.array(o.matrix_world)
            P.append(v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])
    if not P:
        raise RuntimeError('nenhuma malha para medir')
    P = np.concatenate(P)
    return P.min(0), P.max(0)


def caixa(nome, objetos, pai=None):
    a, b = limites(objetos)
    V = [(x, y, z) for x in (a[0], b[0]) for y in (a[1], b[1]) for z in (a[2], b[2])]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new('COL_' + nome)
    me.from_pydata([tuple(map(float, v)) for v in V], [], F)
    ob = C.liga(bpy.data.objects.new('COL_' + nome, me), pai)
    ob.display_type = 'WIRE'
    return ob, a, b


def principal():
    a = C.args()
    if len(a) != 2 or not os.path.isfile(a[0]):
        raise SystemExit(__doc__)
    C.limpa()
    bpy.ops.import_scene.gltf(filepath=a[0])
    caixa(os.path.splitext(os.path.basename(a[1]))[0], list(bpy.data.objects))
    C.exporta(a[1])


if __name__ == '__main__':
    C.executa(principal)
