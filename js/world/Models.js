// Modelos do Blender para o cenário: casas, objetos e veículos (assets/environment, assets/vehicles).
//
// Casas e objetos fixos do mundo inteiro são desenhados em lotes (Lotes.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { modelMaterial } from './Materials.js';

const BASE = new URL('../../assets/', import.meta.url).href;

// Atributos em ponto flutuante e cor sempre presente: os lotes exigem o mesmo formato em todas as peças
function plain(g) {
  const out = new THREE.BufferGeometry(), n = g.attributes.position.count;
  for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const a = g.attributes[k], v = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) v[i * size + c] = a ? a.getComponent(i, c) : k === 'color' ? 1 : 0;
    out.setAttribute(k, new THREE.BufferAttribute(v, size));
  }
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1));
  return out;
}
const bake = (root, o) => { const m = new THREE.Matrix4(); for (let q = o; q && q !== root; q = q.parent) { q.updateMatrix(); m.premultiply(q.matrix); } return m; };

class Models {
  constructor() { this.ready = false; this.parts = {}; this.size = {}; this.vehicles = {}; this.info = {}; }
  load() { return this.job ||= this._load().catch(e => { this.job = null; throw e; }); }
  async _load() {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), get = async f => { const r = await fetch(BASE + f); if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); };
    const V = await get('vehicles/lista.json');
    const [objs, casas, so, sc, ...vs] = await Promise.all([L.loadAsync(BASE + 'environment/objetos.glb'), L.loadAsync(BASE + 'environment/casas.glb'), get('environment/objetos.json'), get('environment/casas.json'), ...Object.keys(V).map(k => L.loadAsync(`${BASE}vehicles/${k}.glb`))]);
    this.size = { ...so, ...sc };
    for (const root of [objs.scene, casas.scene]) for (const node of root.children) {
      const lods = [[], []];
      node.traverse(o => { if (!o.isMesh) return; let q = o, k = null; while (q && q !== root && !(k = /_LOD(\d)/.exec(q.name))) q = q.parent; const g = plain(o.geometry).applyMatrix4(bake(node, o)); lods[+(k?.[1] ?? 0)].push([o.material.name, g]); });
      this.parts[node.name] = lods;
    }
    Object.keys(V).forEach((k, i) => { this.vehicles[k] = vs[i].scene; vs[i].scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.geometry.userData.shared = true; } }); });
    this.info = V; this.ready = true; return this;
  }
  // Cópia de um objeto solto (não em lote), com os materiais do jogo
  clone(name, { lod = 0, mats = {} } = {}) {
    const g = new THREE.Group();
    for (const [m, geo] of this.parts[name]?.[lod] ?? []) { const o = new THREE.Mesh(geo, modelMaterial(m, mats[m] ?? '', true)); o.castShadow = o.receiveShadow = true; g.add(o); }
    return g;
  }
}
export const models = new Models();
