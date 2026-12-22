"""Níveis de detalhe por simplificação, para um GLB qualquer (os modelos deste projeto já saem com os seus).

    python blender/scripts/generate_lods.py entrada.glb saida.glb [0.4 0.15]      razões de triângulos de LOD1, LOD2…
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402

bpy = C.bpy


def lods(ob, razoes=(.4, .15)):
    r = [ob]
    for i, k in enumerate(razoes, 1):
        c = C.reduz(ob, f'{ob.name}_LOD{i}', razao=k)
        c.parent, c.matrix_world = ob.parent, ob.matrix_world
        c.data.validate()
        r.append(c)
    return r


def principal():
    a = C.args()
    if len(a) < 2 or not os.path.isfile(a[0]):
        raise SystemExit(__doc__)
    C.limpa()
    bpy.ops.import_scene.gltf(filepath=a[0])
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and '_LOD' not in o.name and not o.name.startswith('COL_')]:
        print(o.name, [C.tris(x) for x in lods(o, tuple(map(float, a[2:])) or (.4, .15))])
    C.exporta(a[1])


if __name__ == '__main__':
    C.executa(principal)
