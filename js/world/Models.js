// Modelos do Blender para o cenário: casas, objetos e veículos (assets/environment, assets/vehicles).
//
// Casas e objetos fixos vão para lotes (BatchedMesh): um por material para o mundo inteiro, com corte pela câmera e nível
// de detalhe por objeto. Assim uma vila de sessenta casas custa os mesmos poucos desenhos que uma só.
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

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
export class Scatter {
  constructor(world) { this.world = world; this.items = []; }
  // tint multiplica a cor das partes de pano; mats troca um material (Parede -> pedra da vila)
  put(name, x, y, z, rot = 0, { s = 1, mats = null, tint = null, near = 26, far = 260 } = {}) {
    if (!models.parts[name]) return null;
    const it = { name, x, y, z, rot, s: Array.isArray(s) ? s : [s, s, s], mats, tint, near, far, ids: [[], []], lod: -1 };
    this.items.push(it); return it;
  }
  build(glow) {
    const lots = {};
    for (const it of this.items) [0, 1].forEach(l => models.parts[it.name][l].forEach(([m, g]) => { const v = it.mats?.[m] ?? '', L = lots[m + '|' + v] ||= { m, v, geos: new Map(), uses: [], nv: 0, ni: 0 }; if (!L.geos.has(g)) { L.geos.set(g, 0); L.nv += g.attributes.position.count; L.ni += g.index.count; } L.uses.push([it, l, g]); }));
    this.lots = [];
    for (const k in lots) {
      const L = lots[k], mat = L.m === 'Janela' || L.m === 'Chama' ? glow(L.m) : modelMaterial(L.m, L.v, true), b = new THREE.BatchedMesh(L.uses.length, L.nv, L.ni, mat);
      b.sortObjects = false; b.castShadow = b.receiveShadow = L.m !== 'Janela' && L.m !== 'Chama';
      for (const g of L.geos.keys()) L.geos.set(g, b.addGeometry(g));
      const tinted = L.m === 'Pano';
      for (const [it, l, g] of L.uses) {
        const id = b.addInstance(L.geos.get(g)); _m.compose(_p.set(it.x, it.y, it.z), _q.setFromAxisAngle(Y, it.rot), _s.set(...it.s)); b.setMatrixAt(id, _m);
        if (tinted) b.setColorAt(id, _c.set(it.tint ?? 0xffffff)); b.setVisibleAt(id, false); it.ids[l].push([b, id]);
      }
      b.computeBoundingSphere(); this.world.add(b); this.lots.push(b);
    }
    this.k = 0; this.refresh(true);
  }
  setVisible(it, on) { it.hidden = !on; this.apply(it, on ? it.want ?? 1 : -1); }
  apply(it, lod) { if (it.lod === lod) return; it.lod = lod; it.ids.forEach((a, l) => a.forEach(([b, id]) => b.setVisibleAt(id, l === lod))); }
  refresh(all = false) {
    const f = this.world.focus; if (!f || !this.items.length) return;
    if (this.last && Math.hypot(f.x - this.last[0], f.z - this.last[1]) > 25) all = true; this.last = [f.x, f.z];   // mudança brusca de lugar
    const n = all ? this.items.length : Math.ceil(this.items.length / 20), K = this.scale ?? 1;                 // um vigésimo por quadro
    for (let i = 0; i < n; i++) {
      const it = this.items[this.k = (this.k + 1) % this.items.length], d = Math.hypot(it.x - f.x, it.z - f.z), h = it.lod >= 0 ? 2 : 0;
      it.want = d > it.far * K + h ? -1 : d < it.near * K + (it.lod === 0 ? 3 : 0) ? 0 : 1; if (!it.hidden) this.apply(it, it.want);
    }
  }
}
