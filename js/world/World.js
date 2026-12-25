// NT_WorldStreaming — contêiner de uma região carregada: malhas, colisores 2.5D
// (caixas giradas, círculos, plataformas e rampas), função de altura e interativos.
// Ao trocar de região, tudo é descartado e a GPU é liberada (streaming manual por célula).
import * as THREE from 'three';
import { materials } from './Materials.js';
import { escalaUV } from './Cenario.js';
import { placaVelha } from './Amostra.js';
import { bake } from './Batch.js';

const HASH = 12;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'region-root';
    scene.add(this.root);
    this.clear();
  }

  clear() {
    this.root.traverse(o => {
      if (o.isMesh || o.isPoints || o.isLine || o.isInstancedMesh) {
        const keep = o.geometry?.userData.keep;
        if (keep) { o.geometry.index = null; for (const k of keep) o.geometry.deleteAttribute(k); }
        o.geometry?.dispose?.();
        if (o.isInstancedMesh) o.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => { if (m && !m.userData.shared) m.dispose?.(); });
      }
    });
    this.root.clear();
    this.still = []; this.pes = []; this.casaN = 0;
    this.colliders = new Map(); // hash espacial: célula -> colisores que a tocam
    this.platforms = [];
    this.ramps = [];
    this.updaters = [];
    this.interactables = [];
    this.terrainHeight = () => 0;
    this.water = null;
    this.bounds = 190;
    this.crowds = [];
    this.canteiros = [];                        // árvores, capim e vasos (core/Fila.js)
    this.movers = [];   // círculos que andam (carros, animais atrelados): {x, z, r, owner, v, h}
    this._grassHook = false;
  }

  // Caixas de alvenaria montadas à mão ganham textura em escala real
  medir(obj) { const M = materials(); obj.traverse(o => { const m = o.material; if (o.isMesh && !o.isInstancedMesh && (m === M.limestone || m === M.limestoneWarm || m === M.marble || m === M.plaster || m === M.basalt || m === M.mud)) escalaUV(o.geometry, 4); }); }
  add(obj) { this.medir(obj); this.root.add(obj); return obj; }
  // Peça que nunca se move: vira parte de um lote em bake(), no fim da montagem da região
  fixed(obj) { this.medir(obj); this.root.add(obj); this.still.push(obj); return obj; }
  // Rua: a placa vale para o visual antigo; no novo ela vira calçamento no terreno
  rua(m, x, z, w, d, rot = 0) { this.pes.push({ x, z, w, d, rot, rua: true }); return this.add(placaVelha(m)); }
  bake() { bake(this.still, o => this.add(o)); this.still = []; }
  onUpdate(fn) { this.updaters.push(fn); return fn; }
  removeUpdate(fn) { this.updaters = this.updaters.filter(f => f !== fn); }

  setTerrain(fn) { this.terrainHeight = fn; }

  heightAt(x, z) {
    let h = this.terrainHeight(x, z);
    for (const p of this.platforms) {
      if (Math.abs(x - p.x) <= p.hw && Math.abs(z - p.z) <= p.hd) h = Math.max(h, p.top);
    }
    for (const r of this.ramps) {
      const lx = x - r.x, lz = z - r.z;
      if (Math.abs(lx) <= r.hw && Math.abs(lz) <= r.hd) {
        let t;
        switch (r.dir) {
          case 'z-': t = (r.hd - lz) / (2 * r.hd); break;   // sobe em direção a -z
          case 'z+': t = (lz + r.hd) / (2 * r.hd); break;
          case 'x-': t = (r.hw - lx) / (2 * r.hw); break;
          default: t = (lx + r.hw) / (2 * r.hw);
        }
        h = Math.max(h, r.y0 + (r.y1 - r.y0) * t);
      }
    }
    return h;
  }

  groundAt(x, z) {
    // Considera água: retorna altura do solo e se é água profunda.
    const h = this.heightAt(x, z);
    if (this.water && h < this.water.level - 0.9) return { h, deep: true };
    return { h, deep: false };
  }

  // h: altura do obstáculo acima do solo (usada para a câmera não atravessar paredes)
  addBoxCollider(x, z, w, d, rot = 0, h = 4) {
    return this.hash({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(rot), s: Math.sin(rot), h, box: true }, Math.hypot(w, d) / 2);
  }
  addCircleCollider(x, z, r) { return this.hash({ x, z, r }, r); }
  hash(c, R) {
    R += 1.2; // folga para o raio de quem colide
    for (let i = Math.floor((c.x - R) / HASH); i <= Math.floor((c.x + R) / HASH); i++) for (let j = Math.floor((c.z - R) / HASH); j <= Math.floor((c.z + R) / HASH); j++) {
      const k = i * 100003 + j;
      const cell = this.colliders.get(k);
      if (cell) cell.push(c); else this.colliders.set(k, [c]);
    }
    return c;
  }
  cellAt(x, z) { return this.colliders.get(Math.floor(x / HASH) * 100003 + Math.floor(z / HASH)); }

  // Distância livre de (x,y,z) na direção (dx,dy,dz), até max — impede a câmera de entrar em casas.
  clearance(x, y, z, dx, dy, dz, max) {
    const step = 0.35;
    for (let t = 0.6; t < max; t += step) {
      const px = x + dx * t, py = y + dy * t, pz = z + dz * t;
      const cell = this.cellAt(px, pz);
      if (!cell) continue;
      for (const c of cell) {
        if (!c.box || c.off) continue;
        const ex = px - c.x, ez = pz - c.z;
        if (Math.abs(ex * c.c - ez * c.s) < c.hw + 0.25 && Math.abs(ex * c.s + ez * c.c) < c.hd + 0.25) {
          c.base ??= this.heightAt(c.x, c.z);
          if (py < c.base + c.h) return Math.max(0.5, t - step);
        }
      }
    }
    return max;
  }
  addPlatform(x, z, w, d, top) { this.platforms.push({ x, z, hw: w / 2, hd: d / 2, top }); }
  addRamp(x, z, w, d, y0, y1, dir) { this.ramps.push({ x, z, hw: w / 2, hd: d / 2, y0, y1, dir }); }

  // Empurra um círculo (x,z,r) para fora dos colisores. Retorna a posição corrigida.
  resolve(x, z, r, me = null) {
    if (me !== 'nav') for (const b of this.movers) {
      if (b.owner === me) continue; const dx = x - b.x, dz = z - b.z, min = r + b.r; if (dx > min || dx < -min || dz > min || dz < -min) continue;
      const d = Math.hypot(dx, dz); if (d < min && d > 1e-4) { x = b.x + dx / d * min; z = b.z + dz / d * min; }
    }
    const cell = this.cellAt(x, z);
    if (cell) for (const b of cell) {
      if (b.off) continue;
      const dx = x - b.x, dz = z - b.z;
      if (!b.box) {
        const min = r + b.r, d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2); x = b.x + dx / d * min; z = b.z + dz / d * min; }
        continue;
      }
      // Para o espaço local da caixa (rotação em Y: rotation.y = rot)
      const lx = dx * b.c - dz * b.s;
      const lz = dx * b.s + dz * b.c;
      const ex = b.hw + r, ez = b.hd + r;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
        let nlx = lx, nlz = lz;
        if (px < pz) nlx = Math.sign(lx || 1) * ex; else nlz = Math.sign(lz || 1) * ez;
        x = b.x + nlx * b.c + nlz * b.s;
        z = b.z - nlx * b.s + nlz * b.c;
      }
    }
    const B = this.bounds;
    x = Math.max(-B, Math.min(B, x));
    z = Math.max(-B, Math.min(B, z));
    return [x, z];
  }

  // ---------------- Interativos
  interact(def) {
    const it = Object.assign({ radius: 3, label: 'Interagir', enabled: () => true, marker: true }, def);
    if (!(it.pos instanceof THREE.Vector3)) it.pos = new THREE.Vector3(it.pos[0], it.pos[1] ?? this.heightAt(it.pos[0], it.pos[2]), it.pos[2]);
    if (it.marker) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, fog: false }));
      m.position.copy(it.pos).add(new THREE.Vector3(0, it.markerHeight ?? 2.6, 0));
      m.scale.setScalar(it.markerScale ?? 1);
      it.mesh = m;
      this.add(m);
    }
    this.interactables.push(it);
    return it;
  }

  nearestInteractable(pos) {
    let best = null, bestD = Infinity;
    for (const it of this.interactables) {
      if (!it.enabled()) continue;
      const d = Math.hypot(pos.x - it.pos.x, pos.z - it.pos.z);
      if (d < it.radius && d < bestD && Math.abs(pos.y - it.pos.y) < 4) { best = it; bestD = d; }
    }
    return best;
  }

  // O que a câmera vê neste quadro: quem está fora nem é enviado à placa de vídeo
  look(camera) {
    const v = this.view ||= { frustum: new THREE.Frustum(), pos: new THREE.Vector3(), m: new THREE.Matrix4() };
    camera.updateMatrixWorld(); v.pos.copy(camera.position); v.frustum.setFromProjectionMatrix(v.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }

  update(dt, t) {
    if (this.camera) this.look(this.camera);
    for (const it of this.interactables) {
      if (!it.mesh) continue;
      const on = it.enabled();
      it.mesh.visible = on;
      if (on) { it.mesh.rotation.y += dt * 2; it.mesh.position.y = it.pos.y + (it.markerHeight ?? 2.6) + Math.sin(t * 2.5) * 0.12; }
    }
    if (this.water) this.water.update(dt, this.focus);
    for (const c of this.crowds) c.update(dt, t);
    for (const fn of this.updaters) fn(dt, t);
  }
}
