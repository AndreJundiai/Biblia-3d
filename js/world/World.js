// NT_WorldStreaming — contêiner de uma região carregada: malhas, colisores 2.5D
// (caixas giradas, círculos, plataformas e rampas), função de altura e interativos.
// Ao trocar de região, tudo é descartado e a GPU é liberada (streaming manual por célula).
import * as THREE from 'three';
import { materials } from './Materials.js';
import { escalaUV } from './Cenario.js';
import { placaVelha } from './Amostra.js';
import { bake } from './Batch.js';
import { Fila } from '../core/Fila.js';

const HASH = 12, _xz = [0, 0], _solo = Array.from({ length: 4 }, () => ({ h: 0, deep: false })); let _is = 0;   // respostas reaproveitadas: quem chama lê na hora
const LOSANGO = new THREE.OctahedronGeometry(0.22), BRILHO = Object.assign(new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, fog: false }), { userData: { shared: true } });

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
        if (o.isInstancedMesh || o.isBatchedMesh) o.dispose();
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
    this.marcas = null;
    this.somem = []; this.someT = 0;            // coisas que deixam de ser desenhadas de longe
  }

  // Caixas de alvenaria montadas à mão ganham textura em escala real
  medir(obj) { const M = materials(); obj.traverse(o => { const m = o.material; if (o.isMesh && !o.isInstancedMesh && (m === M.limestone || m === M.limestoneWarm || m === M.marble || m === M.plaster || m === M.basalt || m === M.mud)) escalaUV(o.geometry, 4); }); }
  add(obj) { this.medir(obj); this.root.add(obj); return obj; }
  // Peça que nunca se move: vira parte de um lote em bake(), no fim da montagem da região
  fixed(obj) { this.medir(obj); this.root.add(obj); this.still.push(obj); return obj; }
  // Rua: a placa vale para o visual antigo; no novo ela vira calçamento no terreno
  rua(m, x, z, w, d, rot = 0) { this.pes.push({ x, z, w, d, rot, rua: true }); return this.add(placaVelha(m)); }
  // De longe (alcance em metros) a coisa deixa de ser desenhada
  some(o, x, z, alcance) { this.somem.push({ o, x, z, a: alcance }); return o; }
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
    // Considera água: retorna altura do solo e se é água profunda. O objeto vale até a quarta consulta seguinte.
    const h = this.heightAt(x, z);
    const s = _solo[_is = (_is + 1) & 3]; s.h = h; s.deep = !!this.water && h < this.water.level - 0.9; return s;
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

  // Altura do que ocupa este ponto: 0 livre, Infinity para o que não dá para transpor
  barreira(x, z, r) {
    for (const m of this.movers) if ((x - m.x) ** 2 + (z - m.z) ** 2 < (r + m.r) ** 2) return Infinity;
    let h = 0; const cell = this.cellAt(x, z);
    if (cell) for (const b of cell) {
      if (b.off) continue; const dx = x - b.x, dz = z - b.z;
      if (!b.box) { if (dx * dx + dz * dz < (r + b.r) ** 2) return Infinity; } else if (Math.abs(dx * b.c - dz * b.s) < b.hw + r && Math.abs(dx * b.s + dz * b.c) < b.hd + r) h = Math.max(h, b.h);
    }
    return h;
  }

  // Empurra um círculo (x,z,r) para fora dos colisores. Retorna a posição corrigida.
  resolve(x, z, r, me = null) {
    if (me !== 'nav') for (const b of this.movers) {
      if (b.owner === me) continue; const dx = x - b.x, dz = z - b.z, min = r + b.r; if (dx > min || dx < -min || dz > min || dz < -min) continue;
      const d = Math.sqrt(dx * dx + dz * dz); if (d < min && d > 1e-4) { x = b.x + dx / d * min; z = b.z + dz / d * min; }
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
    _xz[0] = x; _xz[1] = z; return _xz;
  }

  // ---------------- Interativos
  interact(def) {
    const it = Object.assign({ radius: 3, label: 'Interagir', enabled: () => true, marker: true }, def);
    if (!(it.pos instanceof THREE.Vector3)) it.pos = new THREE.Vector3(it.pos[0], it.pos[1] ?? this.heightAt(it.pos[0], it.pos[2]), it.pos[2]);
    this.interactables.push(it);
    return it;
  }
  // Losangos sobre o que dá para usar: um desenho só, e só dos que estão perto
  marcadores(t) {
    if (!this.marcas) { this.marcas = new Fila(LOSANGO, [['instanceMatrix', 16]], BRILHO, { faz: false }); this.marcas.mesh.receiveShadow = false; this.root.add(this.marcas.mesh); }
    const F = this.marcas, f = this.focus, sobe = Math.sin(t * 2.5) * 0.12, c = Math.cos(t * 2), s = Math.sin(t * 2); F.zera();
    for (const it of this.interactables) {
      if (!it.marker) continue; const p = it.pos; if (f && Math.abs(p.x - f.x) + Math.abs(p.z - f.z) > 170 || !it.enabled()) continue;
      const k = it.markerScale ?? 1, o = F.vaga(), d = F.dados; d[o] = d[o + 10] = c * k; d[o + 2] = -s * k; d[o + 8] = s * k; d[o + 5] = k; d[o + 1] = d[o + 3] = d[o + 4] = d[o + 6] = d[o + 7] = d[o + 9] = d[o + 11] = 0;
      d[o + 12] = p.x; d[o + 13] = p.y + (it.markerHeight ?? 2.6) + sobe; d[o + 14] = p.z; d[o + 15] = 1;
    }
    F.fecha();
  }

  nearestInteractable(pos) {
    let best = null, bestD = Infinity;
    for (const it of this.interactables) {
      const x = pos.x - it.pos.x, z = pos.z - it.pos.z, r = it.radius; if (x > r || x < -r || z > r || z < -r) continue;
      const d = Math.sqrt(x * x + z * z); if (d < r && d < bestD && Math.abs(pos.y - it.pos.y) < 4 && it.enabled()) { best = it; bestD = d; }
    }
    return best;
  }

  update(dt, t) {
    this.marcadores(t);
    if ((this.someT -= dt) < 0 && this.focus) { this.someT = 0.4; const f = this.focus; for (const s of this.somem) { const x = s.x - f.x, z = s.z - f.z; s.o.visible = x * x + z * z < s.a * s.a; } }
    if (this.water) this.water.update(dt, this.focus);
    for (const c of this.crowds) c.update(dt, t);
    for (const fn of this.updaters) fn(dt, t);
  }
}
