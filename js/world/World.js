// NT_WorldStreaming — contêiner de uma região carregada: malhas, colisores 2.5D
// (caixas giradas, círculos, plataformas e rampas), função de altura e interativos.
// Ao trocar de região, tudo é descartado e a GPU é liberada (streaming manual por célula).
import * as THREE from 'three';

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
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => { if (m && !m.userData.shared) m.dispose?.(); });
      }
    });
    this.root.clear();
    this.boxes = [];
    this.circles = [];
    this.platforms = [];
    this.ramps = [];
    this.updaters = [];
    this.interactables = [];
    this.terrainHeight = () => 0;
    this.water = null;
    this.bounds = 190;
    this.crowds = [];
    this._grassHook = false;
  }

  add(obj) { this.root.add(obj); return obj; }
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

  addBoxCollider(x, z, w, d, rot = 0) {
    this.boxes.push({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(rot), s: Math.sin(rot) });
  }
  addCircleCollider(x, z, r) { this.circles.push({ x, z, r }); }
  addPlatform(x, z, w, d, top) { this.platforms.push({ x, z, hw: w / 2, hd: d / 2, top }); }
  addRamp(x, z, w, d, y0, y1, dir) { this.ramps.push({ x, z, hw: w / 2, hd: d / 2, y0, y1, dir }); }

  // Empurra um círculo (x,z,r) para fora dos colisores. Retorna a posição corrigida.
  resolve(x, z, r) {
    for (const c of this.circles) {
      const dx = x - c.x, dz = z - c.z;
      const min = r + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        x = c.x + dx / d * min; z = c.z + dz / d * min;
      }
    }
    for (const b of this.boxes) {
      // Para o espaço local da caixa (rotação em Y: rotation.y = rot)
      const dx = x - b.x, dz = z - b.z;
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

  update(dt, t) {
    for (const it of this.interactables) {
      if (!it.mesh) continue;
      const on = it.enabled();
      it.mesh.visible = on;
      if (on) { it.mesh.rotation.y += dt * 2; it.mesh.position.y = it.pos.y + (it.markerHeight ?? 2.6) + Math.sin(t * 2.5) * 0.12; }
    }
    if (this.water) this.water.update(dt);
    for (const c of this.crowds) c.update(dt, t);
    for (const fn of this.updaters) fn(dt, t);
  }
}
