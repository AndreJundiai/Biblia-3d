// NT_CrowdAI — multidões em estilo ECS (estrutura de arrays, como o Mass Entity da UE5):
// instanciamento na GPU, hash espacial para separação, e uma máquina de estados por agente
// (vagar, reunir-se ao redor de um orador, fugir, seguir, patrulhar/perseguir).
import * as THREE from 'three';
import { FIGURE_GEO, skinMaterial } from '../world/Builders.js';
import { materials, PIGMENTS, SKIN_TONES } from '../world/Materials.js';
import { rng } from '../core/Noise.js';

export const STATE = { WANDER: 0, GATHER: 1, FLEE: 2, IDLE: 3, FOLLOW: 4, PATROL: 5, CHASE: 6, KNEEL: 7 };

const CELL = 2.5;

export class Crowd {
  constructor(world, { count = 120, area = { x: 0, z: 0, w: 60, d: 60 }, seed = 7, palette = PIGMENTS, guards = 0, hostile = 0, speed = 1.2, palms = false } = {}) {
    this.world = world;
    this.count = count;
    this.area = area;
    this.r = rng(seed);
    this.baseSpeed = speed;
    this.px = new Float32Array(count); this.pz = new Float32Array(count); this.py = new Float32Array(count);
    this.vx = new Float32Array(count); this.vz = new Float32Array(count);
    this.tx = new Float32Array(count); this.tz = new Float32Array(count);
    this.state = new Uint8Array(count);
    this.timer = new Float32Array(count);
    this.speed = new Float32Array(count);
    this.phase = new Float32Array(count);
    this.heading = new Float32Array(count);
    this.kind = new Uint8Array(count); // 0 civil, 1 legionário, 2 hostil (tumulto)
    this.focus = new THREE.Vector3();
    this.alert = 0;

    const robeMat = materials().cloth(0xffffff);
    const hoodMat = materials().cloth(0xffffff);
    hoodMat.side = THREE.DoubleSide;
    this.robes = new THREE.InstancedMesh(FIGURE_GEO.robe, robeMat, count);
    // Rostos: um InstancedMesh por tipo de rosto (homem barbado, mulher, romano barbeado)
    this.faceKinds = ['man', 'woman', 'roman', 'youth'];
    this.headSets = this.faceKinds.map(k => new THREE.InstancedMesh(FIGURE_GEO.head, skinMaterial(0xffffff, k), count));
    this.face = new Uint8Array(count);
    this.hoods = new THREE.InstancedMesh(FIGURE_GEO.hood, hoodMat, count);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x, z, tries = 0;
      do {
        x = area.x + (this.r() - 0.5) * area.w;
        z = area.z + (this.r() - 0.5) * area.d;
        tries++;
      } while (tries < 20 && (world.groundAt(x, z).deep || this.blocked(x, z)));
      this.px[i] = x; this.pz[i] = z;
      this.speed[i] = speed * (0.7 + this.r() * 0.6);
      this.phase[i] = this.r() * 10;
      this.heading[i] = this.r() * Math.PI * 2;
      this.state[i] = STATE.WANDER;
      this.pickWanderTarget(i);
      if (i < guards) this.kind[i] = 1;
      else if (i < guards + hostile) this.kind[i] = 2;
      const k = this.kind[i];
      c.set(k === 1 ? 0x8a2418 : palette[Math.floor(this.r() * palette.length)]);
      this.robes.setColorAt(i, c);
      c.set(SKIN_TONES[Math.floor(this.r() * SKIN_TONES.length)]);
      this.face[i] = this.kind[i] === 1 ? 2 : (() => { const q = this.r(); return q < 0.42 ? 1 : q < 0.6 ? 3 : 0; })();
      for (const hs of this.headSets) hs.setColorAt(i, c);
      c.set(k === 1 ? 0x777b80 : k === 2 ? 0xa82a1c : palette[Math.floor(this.r() * palette.length)]);
      this.hoods.setColorAt(i, c);
      if (k === 1) { this.state[i] = STATE.PATROL; this.speed[i] = speed * 0.9; }
      if (k === 2) { this.state[i] = STATE.PATROL; this.speed[i] = speed * 1.1; }
    }
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) this.headSets.forEach((hs, k) => { if (k !== this.face[i]) hs.setMatrixAt(i, zero); });
    for (const m of [this.robes, ...this.headSets, this.hoods]) {
      m.castShadow = true; m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      world.add(m);
    }
    if (palms) {
      // Ramos de palmeira (Jo 12:13)
      const pg = new THREE.PlaneGeometry(0.25, 1.2).translate(0.35, 2.0, 0.1);
      const pm = materials().palm;
      this.palms = new THREE.InstancedMesh(pg, pm, count);
      this.palms.frustumCulled = false;
      world.add(this.palms);
    }
    this.dummy = new THREE.Object3D();
    this.grid = new Map();
    world.crowds.push(this);
  }

  blocked(x, z) {
    const [rx, rz] = this.world.resolve(x, z, 0.4);
    return Math.abs(rx - x) > 0.01 || Math.abs(rz - z) > 0.01;
  }

  pickWanderTarget(i) {
    const a = this.area;
    for (let k = 0; k < 6; k++) {
      const x = a.x + (this.r() - 0.5) * a.w, z = a.z + (this.r() - 0.5) * a.d;
      if (!this.world.groundAt(x, z).deep) { this.tx[i] = x; this.tz[i] = z; break; }
    }
    this.timer[i] = 4 + this.r() * 8;
  }

  // Reúne a multidão em anéis ao redor de um ponto (ex.: Sermão do Monte, Mt 5:1).
  gather(point, { minR = 4, maxR = 22, fraction = 1, arc = Math.PI * 2, facing = 0 } = {}) {
    this.focus.copy(point);
    for (let i = 0; i < this.count; i++) {
      if (this.kind[i] !== 0 || this.r() > fraction) continue;
      const ang = facing - arc / 2 + this.r() * arc;
      const rad = minR + Math.sqrt(this.r()) * (maxR - minR);
      this.tx[i] = point.x + Math.sin(ang) * rad;
      this.tz[i] = point.z + Math.cos(ang) * rad;
      this.state[i] = STATE.GATHER;
    }
  }

  wander() { for (let i = 0; i < this.count; i++) if (this.kind[i] === 0) { this.state[i] = STATE.WANDER; this.pickWanderTarget(i); } }
  kneel() { for (let i = 0; i < this.count; i++) if (this.kind[i] === 0 && this.state[i] === STATE.GATHER) this.state[i] = STATE.KNEEL; }
  flee(point) { this.focus.copy(point); for (let i = 0; i < this.count; i++) if (this.kind[i] === 0) { this.state[i] = STATE.FLEE; this.timer[i] = 5 + this.r() * 3; } }

  // Detecção furtiva: retorna o índice do hostil/guarda que viu o jogador (ou -1).
  detect(pos, crouching, hidden = false) {
    for (let i = 0; i < this.count; i++) {
      const k = this.kind[i];
      if (k !== 2 && !(k === 1 && this.guardsHostile)) continue;
      const dx = pos.x - this.px[i], dz = pos.z - this.pz[i];
      const d = Math.hypot(dx, dz);
      const range = hidden ? 2 : crouching ? 4 : 8.5;
      if (d > range) continue;
      // Cone de visão de 110°
      const fx = Math.sin(this.heading[i]), fz = Math.cos(this.heading[i]);
      const dot = (dx * fx + dz * fz) / (d || 1);
      if (d < 1.8 || dot > Math.cos(55 * Math.PI / 180)) return i;
    }
    return -1;
  }

  chase(i, target) { this.state[i] = STATE.CHASE; this.chaseTarget = target; this.timer[i] = 6; }

  update(dt, t) {
    const n = this.count, grid = this.grid;
    grid.clear();
    for (let i = 0; i < n; i++) {
      const key = ((this.px[i] / CELL) | 0) * 7919 + ((this.pz[i] / CELL) | 0);
      let cell = grid.get(key);
      if (!cell) grid.set(key, cell = []);
      cell.push(i);
    }
    const d = this.dummy;
    for (let i = 0; i < n; i++) {
      let st = this.state[i];
      let tx = this.tx[i], tz = this.tz[i];
      let spd = this.speed[i];
      this.timer[i] -= dt;
      if (st === STATE.WANDER || st === STATE.PATROL) {
        if (this.timer[i] < 0 || Math.hypot(tx - this.px[i], tz - this.pz[i]) < 1) { this.pickWanderTarget(i); tx = this.tx[i]; tz = this.tz[i]; }
        if (st === STATE.WANDER) spd *= 0.6;
      } else if (st === STATE.FLEE) {
        const dx = this.px[i] - this.focus.x, dz = this.pz[i] - this.focus.z;
        const len = Math.hypot(dx, dz) || 1;
        tx = this.px[i] + dx / len * 10; tz = this.pz[i] + dz / len * 10;
        spd *= 2.5;
        if (this.timer[i] < 0) { this.state[i] = STATE.WANDER; this.pickWanderTarget(i); }
      } else if (st === STATE.CHASE && this.chaseTarget) {
        tx = this.chaseTarget.x; tz = this.chaseTarget.z; spd *= 2.4;
        if (this.timer[i] < 0) { this.state[i] = STATE.PATROL; this.pickWanderTarget(i); }
      }
      let ax = 0, az = 0;
      const dx = tx - this.px[i], dz = tz - this.pz[i];
      const dist = Math.hypot(dx, dz);
      const arrive = (st === STATE.GATHER || st === STATE.KNEEL) ? Math.min(1, dist / 2) : 1;
      if (dist > 0.3 && st !== STATE.IDLE && st !== STATE.KNEEL) { ax = dx / dist * spd * arrive; az = dz / dist * spd * arrive; }
      // Separação via hash espacial
      const cx = (this.px[i] / CELL) | 0, cz = (this.pz[i] / CELL) | 0;
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const cell = grid.get((cx + ox) * 7919 + (cz + oz));
        if (!cell) continue;
        for (const j of cell) {
          if (j === i) continue;
          const sx = this.px[i] - this.px[j], sz = this.pz[i] - this.pz[j];
          const s2 = sx * sx + sz * sz;
          if (s2 < 0.81 && s2 > 1e-5) { const s = Math.sqrt(s2); ax += sx / s * (0.9 - s) * 3; az += sz / s * (0.9 - s) * 3; }
        }
      }
      this.vx[i] += (ax - this.vx[i]) * Math.min(1, dt * 4);
      this.vz[i] += (az - this.vz[i]) * Math.min(1, dt * 4);
      let nx = this.px[i] + this.vx[i] * dt, nz = this.pz[i] + this.vz[i] * dt;
      if (this.world.groundAt(nx, nz).deep) { nx = this.px[i]; nz = this.pz[i]; this.pickWanderTarget(i); }
      [nx, nz] = this.world.resolve(nx, nz, 0.35);
      this.px[i] = nx; this.pz[i] = nz;
      this.py[i] = this.world.heightAt(nx, nz);
      const v = Math.hypot(this.vx[i], this.vz[i]);
      if (v > 0.15) this.heading[i] = Math.atan2(this.vx[i], this.vz[i]);
      else if (st === STATE.GATHER || st === STATE.KNEEL) this.heading[i] = Math.atan2(this.focus.x - nx, this.focus.z - nz);
      // Animação procedural: balanço ao andar, ajoelhar
      const walk = Math.min(1, v / 1.2);
      const bob = Math.abs(Math.sin(t * 7 * (0.6 + walk) + this.phase[i])) * 0.05 * walk;
      const kneel = st === STATE.KNEEL ? 0.62 : 1;
      d.position.set(nx, this.py[i] + bob, nz);
      d.rotation.set(Math.sin(t * 7 + this.phase[i]) * 0.04 * walk, this.heading[i], 0);
      d.scale.set(1, kneel, 1);
      d.updateMatrix();
      this.robes.setMatrixAt(i, d.matrix);
      this.headSets[this.face[i]].setMatrixAt(i, d.matrix);
      this.hoods.setMatrixAt(i, d.matrix);
      if (this.palms) {
        d.rotation.z = Math.sin(t * 4 + this.phase[i]) * 0.35;
        d.updateMatrix();
        this.palms.setMatrixAt(i, d.matrix);
      }
    }
    this.robes.instanceMatrix.needsUpdate = true;
    for (const hs of this.headSets) hs.instanceMatrix.needsUpdate = true;
    this.hoods.instanceMatrix.needsUpdate = true;
    if (this.palms) this.palms.instanceMatrix.needsUpdate = true;
  }
}
