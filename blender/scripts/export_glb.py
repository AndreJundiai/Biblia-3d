"""Exporta um .blend editado à mão para GLB, no mesmo padrão dos geradores (metros, Y para cima, modificadores aplicados).

    blender --background --python blender/scripts/export_glb.py -- blender/vehicles/biga.blend assets/vehicles/biga.glb

Depois: `python blender/scripts/validate_assets.py`. O GLB passa por blender/_bruto/ e pelo gltfpack antes de chegar em assets/.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
import optimize_models as O  # noqa: E402


def principal():
    a = C.args()
    if len(a) != 2 or not os.path.isfile(a[0]):
        raise SystemExit(__doc__)
    saida = os.path.abspath(a[1])
    if not saida.startswith(C.ASSETS + os.sep) or not saida.endswith('.glb'):
        raise SystemExit(f'a saída tem de ser um .glb dentro de {C.ASSETS}')
    C.bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a[0]))
    pele = any(o.type == 'ARMATURE' for o in C.bpy.data.objects)
    op = dict(export_skins=True, export_def_bones=False, export_influence_nb=4) if pele else dict(imagem_fmt='NONE')
    raizes = [o for o in C.bpy.context.scene.objects if o.parent is None and o.type in ('EMPTY', 'ARMATURE', 'MESH')]
    C.exporta(saida, raizes, extras=True, **op)
    O.otimiza(os.path.relpath(saida, C.ASSETS), O.programa())


if __name__ == '__main__':
    C.executa(principal)
