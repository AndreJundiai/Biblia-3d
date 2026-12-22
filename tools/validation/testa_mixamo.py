"""Teste do importador sem conta Adobe: cria um FBX no formato do Mixamo (nomes mixamorig:, pose T, centímetros, ossos com
outra orientação) com um movimento conhecido, importa e compara a posição das juntas."""
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'blender', 'scripts'))
import comum as C  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import corpo as H  # noqa: E402
from corpo import O, OSSOS, PAI  # noqa: E402
from generate_animations import Pose, cria  # noqa: E402
from retarget_animations import retarget  # noqa: E402

bpy = C.bpy


def principal():
    cl = cria()
    piores = {}
    for nome in ('walk', 'strike', 'sit'):
        quadros = dict(cl.lista)[nome]
        C.limpa()
        # repouso em T: braços na horizontal
        J = cl.J.copy()
        for l, s in (('Left', 1), ('Right', -1)):
            a, b, c = O[l + 'Arm'], O[l + 'ForeArm'], O[l + 'Hand']
            J[b] = J[a] + [s * np.linalg.norm(cl.J[b] - cl.J[a]), 0, 0]
            J[c] = J[b] + [s * np.linalg.norm(cl.J[c] - cl.J[b]), 0, 0]
        J = J * 1.07
        arm = C.esqueleto_blender(OSSOS, PAI, J)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode='EDIT')
        for b in arm.data.edit_bones:  # ossos apontando para o filho, como no Mixamo
            f = [c for c in b.children]
            b.tail = f[0].head if f and (f[0].head - b.head).length > .01 else b.head + Vector((0, 0, .1))
            b.roll = 0.4
        bpy.ops.object.mode_set(mode='OBJECT')
        T = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
        rep = {b.name: b.matrix_local.to_3x3() for b in arm.data.bones}
        for i, (r, q) in enumerate(quadros):
            p = Pose(cl.J)
            p.r, p.quadril = r, q
            bpy.context.scene.frame_set(i)
            for k, o in enumerate(OSSOS):
                g = p.mundo(k)[0]
                n = o.split(':')[1]
                c = n.replace('Left', '').replace('Right', '')
                if c in ('Arm', 'ForeArm', 'Hand'):  # da pose T para a de 45 graus
                    s = 1 if 'Left' in n else -1
                    g = g @ Vector((s, 0, 0)).rotation_difference(Vector((s * .7071, -.7071, 0))).to_matrix()
                m = (T @ g @ T.transposed() @ rep[o]).to_4x4()
                b = arm.pose.bones[o]
                m.translation = b.head if PAI[k] >= 0 else Vector(C.B(J[0])) + T @ q * 1.07
                b.matrix = m
                b.keyframe_insert('rotation_quaternion', frame=i)  # antes do update, que relê a animação
                if k == 0:
                    b.keyframe_insert('location', frame=i)
                bpy.context.view_layer.update()
        # malha mínima com pesos ("With Skin"): é ela que guarda a pose de repouso no FBX
        me = bpy.data.meshes.new('pele')
        vs = [C.B(j) + d for j in J for d in np.eye(3) * .05]
        me.from_pydata([tuple(v) for v in vs], [], [(i, i + 1, i + 2) for i in range(0, len(vs), 3)])
        ob = C.liga(bpy.data.objects.new('pele', me))
        for k, o in enumerate(OSSOS):
            ob.vertex_groups.new(name=o).add([3 * k, 3 * k + 1, 3 * k + 2], 1, 'REPLACE')
        ob.modifiers.new('e', 'ARMATURE').object = arm
        ob.parent = arm
        cam = os.path.join(tempfile.mkdtemp(), nome + '.fbx')
        bpy.context.scene.frame_start, bpy.context.scene.frame_end = 0, len(quadros) - 1
        bpy.ops.export_scene.fbx(filepath=cam, object_types={'ARMATURE', 'MESH'}, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False, add_leaf_bones=False, bake_anim_simplify_factor=0, global_scale=.01)
        C.limpa()
        volta, meta = retarget(cam, no_lugar=False)
        pior = 0
        for (r, q), (r2, q2) in zip(quadros, volta):
            a, b = Pose(cl.J), Pose(cl.J)
            a.r, b.r = r, r2
            pior = max(pior, max((a.mundo(k)[1] - b.mundo(k)[1]).length for k in range(22)))
        piores[nome] = pior
        print(f"{nome}: {len(quadros)} quadros -> {len(volta)}, erro máximo das juntas {pior * 100:.2f} cm, velocidade {meta['v']} (era {cl.meta[nome].get('v', 0)})")
    return 0 if max(piores.values()) < .005 else 1


if __name__ == '__main__':
    C.executa(principal)
