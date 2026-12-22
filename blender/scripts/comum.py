"""Peças comuns dos scripts do Blender: caminhos, argumentos, malha, esqueleto, materiais PBR e exportação GLB.

Roda dos dois jeitos:
    blender --background --python blender/scripts/<script>.py -- [argumentos]
    python blender/scripts/<script>.py [argumentos]          (com `pip install bpy`)
"""
import os
import sys
import traceback

import bpy  # noqa: I001  (precisa vir antes de bmesh/mathutils)
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from caminhos import ASSETS, BLEND, BRUTO, RAIZ, SCRIPTS  # noqa: E402,F401


def args():
    """Argumentos do script, depois de `--` quando roda dentro do Blender."""
    a = sys.argv
    return a[a.index('--') + 1:] if '--' in a else ([] if 'blender' in os.path.basename(a[0]).lower() else a[1:])


def executa(principal):
    """Roda e devolve código de erro de verdade (o Blender, sozinho, sai com 0 mesmo quando o script falha)."""
    try:
        r = principal() or 0
    except SystemExit as e:
        r = e.code or 0
        if isinstance(r, str):
            print('ERRO:', r, file=sys.stderr)
            r = 1
    except Exception:
        traceback.print_exc()
        r = 1
    sys.stdout.flush()
    sys.stderr.flush()
    if r:
        os._exit(int(r) if isinstance(r, int) else 1)


def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.render.fps = 30


def B(p):
    """Jogo (Y para cima, frente +Z) -> Blender (Z para cima, frente -Y)."""
    p = np.asarray(p, float)
    return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)


def liga(ob, pai=None):
    bpy.context.scene.collection.objects.link(ob)
    if pai:
        ob.parent = pai
    return ob


def vazio(nome, pos=(0, 0, 0), pai=None):
    ob = liga(bpy.data.objects.new(nome, None), pai)
    ob.empty_display_size = 0.15
    ob.location = B(pos)
    return ob


class Malha:
    """Acumulador de geometria no espaço do jogo. Cada face guarda material, cor, espaço de tinta e UV por canto."""

    def __init__(self):
        self.v, self.w, self.f, self.uv, self.mat, self.cor, self.slot, self.liso = [], [], [], [], [], [], [], []

    def junta(self, V, F, mat=0, cor=(1, 1, 1), slot=0, uv=None, peso=None, liso=True, escala=1.0):
        """V (n,3); F lista de faces; uv: (n,2), lista por canto, ou None (projeção em caixa, `escala` repetições por metro)."""
        b, V = len(self.v), np.asarray(V, float)
        self.v.extend(V)
        if peso is not None:
            peso = np.asarray(peso, float)
            self.w.extend(peso if peso.ndim == 2 else np.repeat(peso[None], len(V), 0))
        else:
            self.w.extend([None] * len(V))
        cor = np.asarray(cor, float)
        for k, f in enumerate(F):
            f = [int(i) for i in f]
            self.f.append([b + i for i in f])
            if uv is None:
                p = V[f]
                n = np.abs(np.cross(p[1] - p[0], p[2] - p[0]))
                e = int(np.argmax(n))
                self.uv.append([(q[(e + 1) % 3 if e != 1 else 0] * escala, q[1 if e != 1 else 2] * escala) for q in p])
            elif isinstance(uv, list):
                self.uv.append(uv[k])
            else:
                self.uv.append([tuple(uv[i]) for i in f])
            self.mat.append(mat)
            self.cor.append(cor[f].mean(0) if cor.ndim == 2 else cor)
            self.slot.append(slot)
            self.liso.append(liso)
        return b

    def objeto(self, nome, mats, pai=None, cor_vertice=None, tinta=True):
        me = bpy.data.meshes.new(nome)
        me.from_pydata([tuple(p) for p in B(np.array(self.v))], [], self.f)
        for m in mats:
            me.materials.append(m)
        uv = me.uv_layers.new(name='UVMap')
        s = me.uv_layers.new(name='Tinta') if tinta else None
        co = me.color_attributes.new('Cor', 'BYTE_COLOR', 'CORNER')
        k = 0
        for p, us, sl, c in zip(me.polygons, self.uv, self.slot, self.cor):
            for u in us:
                uv.data[k].uv = u
                if s:
                    s.data[k].uv = (sl, 0)
                co.data[k].color = (*c, 1)
                k += 1
        me.polygons.foreach_set('material_index', self.mat)
        me.polygons.foreach_set('use_smooth', self.liso)
        me.update()
        ob = liga(bpy.data.objects.new(nome, me), pai)
        return ob


def solda(ob, dist=1e-5):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bm.to_mesh(ob.data)
    bm.free()


def corrige_normais(ob):
    """Faces apontando para fora em cada pedaço solto (corrige pedaços virados do avesso)."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def reduz(ob, nome, razao=None, tris=None):
    """Cópia simplificada (LOD) que guarda UV, cor e pesos."""
    c = ob.copy()
    c.data = ob.data.copy()
    c.name = c.data.name = nome
    liga(c)
    total = sum(len(p.vertices) - 2 for p in c.data.polygons)
    if tris:
        razao = min(1.0, tris / max(total, 1))
    if razao < 1:
        m = c.modifiers.new('LOD', 'DECIMATE')
        m.ratio = razao
        m.use_collapse_triangulate = True
        aplica(c, m)
    return c


def aplica(ob, mod):
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def imagem(nome, a, dados=False):
    """Imagem do Blender a partir de (h, w, 3|4) float 0..1 ou uint8, embutida no arquivo."""
    a = np.asarray(a)
    a = a.astype('f4') / 255 if a.dtype == np.uint8 else a.astype('f4')
    h, w = a.shape[:2]
    if a.shape[2] == 3:
        a = np.concatenate([a, np.ones((h, w, 1), 'f4')], 2)
    im = bpy.data.images.new(nome, w, h, alpha=True, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color' if dados else 'sRGB'
    im.pixels.foreach_set(a[::-1].ravel())
    im.update()
    im.pack()
    return im


def normal_de_altura(h, forca=1.0):
    """Mapa de normais (padrão OpenGL, o do glTF) a partir de um relevo que se repete nas bordas."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * forca
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * forca
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5


def material(nome, cor=None, normal=None, orm=None, base=(1, 1, 1), rug=0.8, metal=0.0, forca=1.0, usa_cor=True, emissivo=None):
    """Principled BSDF completo: cor base, normal, oclusão (R), rugosidade (G) e metal (B)."""
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*base, 1)
    p.inputs['Roughness'].default_value = rug
    p.inputs['Metallic'].default_value = metal

    def tex(im):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = im
        return t
    if cor is not None:
        nt.links.new(tex(cor).outputs['Color'], p.inputs['Base Color'])
    if normal is not None:
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = forca
        nt.links.new(tex(normal).outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    if orm is not None:
        s = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(tex(orm).outputs['Color'], s.inputs['Color'])
        nt.links.new(s.outputs['Green'], p.inputs['Roughness'])
        nt.links.new(s.outputs['Blue'], p.inputs['Metallic'])
        g = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        if hasattr(g, 'interface') and not g.interface.items_tree:
            g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        ng = nt.nodes.new('ShaderNodeGroup')
        ng.node_tree = g
        nt.links.new(s.outputs['Red'], ng.inputs['Occlusion'])
    if emissivo:
        p.inputs['Emission Color'].default_value = (*emissivo, 1)
        p.inputs['Emission Strength'].default_value = 1
    return m


def exporta(caminho, objetos=None, animacoes=False, imagem_fmt='WEBP', qualidade=82, extras=False, **k):
    """Exporta GLB (Y para cima). `objetos`: só estes, com os filhos. O que iria para assets/ sai antes em
    blender/_bruto/, e optimize_models.py compacta."""
    if os.path.abspath(caminho).startswith(ASSETS + os.sep):
        caminho = os.path.join(BRUTO, os.path.relpath(caminho, ASSETS))
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    if objetos:
        bpy.context.view_layer.update()
        for o in [x for x in bpy.context.view_layer.objects if x]:
            o.select_set(False)
        pilha = list(objetos)
        while pilha:
            o = pilha.pop()
            o.select_set(True)
            pilha.extend(o.children)
    op = dict(filepath=caminho, export_format='GLB', use_selection=bool(objetos), export_yup=True, export_apply=False,
              export_animations=animacoes, export_image_format=imagem_fmt, export_image_quality=qualidade, export_extras=extras,
              export_vertex_color='NAME', export_vertex_color_name='Cor', export_all_vertex_colors=False, export_tangents=False)
    op.update(k)
    aceitos = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{a: b for a, b in op.items() if a in aceitos})
    if not os.path.isfile(caminho) or os.path.getsize(caminho) < 200:
        raise RuntimeError(f'exportação falhou: {caminho}')
    print(f'  {os.path.relpath(caminho, RAIZ)}  {os.path.getsize(caminho) / 1024:.0f} KB')


def salva_blend(caminho):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=caminho, compress=True)
    if os.path.exists(caminho + '1'):
        os.remove(caminho + '1')


def esqueleto_blender(nomes, pais, J, nome='Esqueleto'):
    """Armature com os nomes do Mixamo. Todos os ossos têm rotação de repouso igual à do mundo: a rotação local de um
    osso é a diferença em relação ao pai, e um clipe serve para corpos de proporções diferentes."""
    ar = bpy.data.armatures.new(nome)
    ob = liga(bpy.data.objects.new(nome, ar))
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    P = B(J)
    bs = []
    for i, n in enumerate(nomes):
        b = ar.edit_bones.new(n)
        b.head, b.tail, b.roll = P[i], P[i] + np.array([0, 0.06, 0]), 0
        if pais[i] >= 0:
            b.parent = bs[pais[i]]
        bs.append(b)
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in ob.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return ob


def pesos(ob, W, nomes, arm):
    """Grupos de vértices + modificador de esqueleto; no máximo 4 ossos por vértice."""
    W = np.array(W)
    corte = np.sort(W, 1)[:, -4][:, None]
    W = np.where((W >= corte) & (W > 0.01), W, 0)
    W /= W.sum(1, keepdims=True)
    for i, n in enumerate(nomes):
        g = ob.vertex_groups.new(name=n)
        for v in np.nonzero(W[:, i])[0]:
            g.add([int(v)], float(W[v, i]), 'REPLACE')
    ob.parent = arm
    m = ob.modifiers.new('Esqueleto', 'ARMATURE')
    m.object = arm
