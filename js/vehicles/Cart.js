// Carros no jogo: liga a física (physics.js) ao modelo do Blender, aos animais atrelados, às rédeas e ao condutor.
import * as THREE from 'three';
import { CartBody } from './physics.js';
import { models } from '../world/Models.js';
import { modelMaterial } from '../world/Materials.js';
import { Animal } from '../characters/Animals.js';
import { arvore, casco, pecaSolta } from './Casco.js';
import { POSE } from '../characters/Humanoid.js';

const KG = { cavalo: 420, jumento: 180, boi: 550 };
const YOKE = { cavalo: [1.62, 1.0], jumento: [1.12, 0.78], boi: [1.18, 1.0] };        // boca do animal: altura e distância à frente do meio do corpo
const PAINT = [0x8c2a1c, 0x24406a, 0x3a5a38, 0x8a6a2a];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _v = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion();
let glow = null;                                                                     // chama das lanternas
export const setLanterns = night => { if (glow) glow.emissiveIntensity = 0.15 + night * 3.4; };

export class Cart {
  constructor(world, kind, x, z, heading = 0, { paint = Math.floor(Math.random() * PAINT.length), owner = null, load = 0 } = {}) {
    Object.assign(this, { world, kind, owner, paint });
    this.d = models.info[kind]; this.name = this.d.nome;
    this.body = new CartBody(this.d, { animalMass: KG[this.d.especie], load });
    this.ground = (a, b) => world.heightAt(a, b);
    this.group = new THREE.Group(); this.group.name = 'carro-' + kind; world.add(this.group);
    this.root = arvore(kind); this.group.add(this.root);
    this.nodes = {}; this.wheels = []; this.parts = []; this.debris = [];
    glow ||= Object.assign(modelMaterial('Chama').clone(), {}); glow.userData.shared = true;
    this.root.traverse(o => { if (o.name) this.nodes[o.name] = o; });
    this.mats = m => m === 'Chama' ? glow : modelMaterial(m, m === 'Tinta' ? PAINT[paint] : '');
    const h = casco(kind, this.nodes, this.group, PAINT[paint]); this.esq = h.esq; this.lods = [h.perto, h.longe];
    for (const w of this.d.rodas) this.wheels.push([this.nodes[w[0]], w]);
    for (let i = 1; this.nodes['Part_' + i]; i++) this.parts.push(this.nodes['Part_' + i]);
    this.axle = this.nodes.Axle_Front ?? null; this.base = new THREE.Object3D(); // referência do chão, sem o balanço da caixa
    this.animals = this.d.hitch.map(() => { const a = new Animal(world, this.d.especie, x, z, { coat: this.d.especie === 'cavalo' ? [0x6a3d20, 0x3a2418, 0xb9a890, 0x8a5a30][Math.floor(Math.random() * 4)] : undefined, cloth: 0x5a3420 }); a.hitched = this; return a; });
    this.driver = null; this.passengers = []; this.doorT = 0; this.doorOpen = 0; this.lod = -1; this.reinPos = [new THREE.Vector3(), new THREE.Vector3()];
    this.circles = [[0, 0.72, 0.85], [this.d.rodas.length > 2 ? this.d.eixo[2] : 0.35, 0.72, 0.85], [this.d.hitch[0][2], this.d.hitch.length > 1 ? 0.9 : 0.55, 0.9]].map(([dz, r]) => ({ dz, r, x: 0, z: 0, owner: this }));
    if (this.d.rodas.length > 2) this.circles[0].dz = this.d.rodas[2][3];
    this.makeReins(); this.setLod(0); this.place(x, z, heading);
  }
  get pos() { return this.group.position; }
  get speed() { return this.body.v; }
  get heading() { return this.body.heading; }
  get broken() { return this.body.damage >= 1; }

  place(x, z, heading = this.body.heading) { this.body.place(x, z, heading, this.ground); this.show(0); this.snap = true; }
  // Preso entre paredes: procura em volta o lugar livre mais perto, de preferência no mesmo rumo
  solta() {
    const { x, z } = this.pos, h0 = this.heading;
    for (let r = 2; r <= 24; r += 1.5) for (let a = 0; a < 12; a++) for (const g of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
      const px = x + Math.sin(a * Math.PI / 6) * r, pz = z + Math.cos(a * Math.PI / 6) * r, h = h0 + g;
      if (Math.abs(this.ground(px, pz) - this.pos.y) > 2 || this.collide(px, pz, h) || this.collide(px + Math.sin(h) * 2.5, pz + Math.cos(h) * 2.5, h)) continue;
      this.place(px, pz, h); return true;
    }
    return false;
  }
  setLod(k) { if (k === this.lod) return; this.lod = k; this.lods.forEach((l, i) => l.forEach(m => { m.visible = i === k; })); this.reins.visible = k === 0; }
  setVisible(on) { this.group.visible = on; this.reins.visible = on && this.lod === 0; for (const a of this.animals) a.group.visible = on; if (this.driver) this.driver.visible = on; for (const p of this.passengers) p.visible = on; }
  dispose() { const r = this.world.root; r.remove(this.group, this.reins); for (const a of this.animals) r.remove(a.group); if (this.driver?.userData?.human) r.remove(this.driver); for (const p of this.passengers) r.remove(p); for (const q of this.debris) r.remove(q.o); }

  // Onde o carro não pode entrar: muros, outros carros, água funda e degraus altos
  collide = (x, z, h) => {
    const s = Math.sin(h), c = Math.cos(h), w = this.world, b = this.body; let px = 0, pz = 0;
    for (const q of this.circles) {
      const cx = x + s * q.dz, cz = z + c * q.dz, [rx, rz] = w.resolve(cx, cz, q.r, this); let ax = rx - cx, az = rz - cz;
      if (!ax && !az) { const g = w.groundAt(cx, cz), dir = Math.sign(b.v) || 1; if (g.deep || g.h - w.heightAt(cx - s * dir * 0.7, cz - c * dir * 0.7) > 0.55) { ax = b.x - x - s * dir * 0.002; az = b.z - z - c * dir * 0.002; } }
      if (Math.abs(ax) > Math.abs(px)) px = ax; if (Math.abs(az) > Math.abs(pz)) pz = az;
    }
    if (px || pz) this.toca = true;
    return px || pz ? [x + px, z + pz] : null;
  };

  // control: {throttle -1..1, turn -1..1 (esquerda +), brake 0..1, whip 0..1}
  update(dt, control = null, near = true) {
    const b = this.body;
    if (control) { b.parked = false; b.throttle = control.throttle; b.turn = control.turn; b.brake = control.brake ?? 0; b.whip = control.whip ?? 0; } else { b.parked = true; b.throttle = b.whip = 0; b.brake = 1; }
    const before = b.damage; b.surface = 1;
    if (this.rough) { const r = this.rough(b.x, b.z); b.surface = 1 + r * 1.3; b.mu = 0.62 - (this.wet?.() ?? 0) * 0.16; }
    if (control || Math.abs(b.v) + Math.abs(b.side) > 0.01 || this.dirty) b.update(dt, this.ground, this.collide);
    if (b.damage !== before) this.wear();
    this.show(dt, near);
    for (const q of this.circles) { q.x = b.x + Math.sin(b.heading) * q.dz; q.z = b.z + Math.cos(b.heading) * q.dz; q.v = b.v; q.h = b.heading; }
    this.fall(dt);
  }

  show(dt, near = true) {
    const b = this.body, g = this.group, dmg = b.damage, sp = Math.abs(b.v);
    g.position.set(b.x, b.y, b.z);
    const lean = this.lost ? (this.lost[1][1] > 0 ? 1 : -1) * -0.16 : 0;
    // o quadro (rodas) segue o chão; a caixa balança por cima dele
    g.rotation.set(-b.gp, b.heading, b.gr + lean, 'YXZ');
    const bx = -(b.pitch - b.gp), bz = b.roll - b.gr;
    for (const [n, o] of this.sway ||= Object.entries(this.nodes).filter(([n, o]) => /^(Body|Part_|Door_|DriverSeat|PassengerSeat|Lantern)/.test(n) && o.parent === this.nodes.VehicleRoot).map(([n, o]) => [n, o, o.position.clone()])) { if (o.userData.gone) continue; const p0 = this.sway.p0 ||= new Map(); if (!p0.has(o)) p0.set(o, o.position.clone()); o.position.copy(p0.get(o)).applyEuler(_e.set(bx, 0, bz)); o.position.y += b.heave; o.rotation.set(bx, /^Door/.test(n) ? (n.includes('_L') ? 1 : -1) * this.doorOpen * 1.25 : 0, bz); }
    this.esq.mudou = true;
    this.wheels.forEach(([w], i) => {
      const q = b.wheels[i], wob = (i % 2 ? 0.05 : 0.11) * dmg * Math.sin(q.spin) * (dmg > 0.3 ? 1 : 0);
      if (!w.userData.gone) { w.rotation.set(q.spin % (Math.PI * 2), 0, 0); if (wob) w.rotation.z = wob; }
    });
    if (this.axle) this.axle.rotation.y = b.steer;
    g.updateMatrixWorld(true);
    // animais: puxam a lança, viram um pouco antes do carro
    const s = Math.sin(b.heading), c = Math.cos(b.heading), pz = this.axle ? this.d.eixo[2] : 0;
    this.animals.forEach((a, i) => {
      const [hx, , hz] = this.d.hitch[i], st = this.axle ? b.steer : b.steer * 0.25, lx = hx * Math.cos(st) + (hz - pz) * Math.sin(st), lz = pz + (hz - pz) * Math.cos(st) - hx * Math.sin(st);
      const x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c, y = this.world.heightAt(x, z);
      a.pos.set(x, this.snap || !dt ? y : a.pos.y + (y - a.pos.y) * Math.min(1, dt * 14), z);
      a.heading = b.heading + st * (this.axle ? 1 : 1.6); a.speed = b.v; a.graze += ((sp < 0.1 && b.parked && (i + Math.floor(b.x)) % 2 ? 0.8 : 0) - a.graze) * Math.min(1, dt * 1.2);
      if (near || !dt) a.place(dt);
    });
    this.snap = false;
    if (near && this.lod === 0) this.drawReins(dt);
  }
  seat(out = _v, who = 0) { const n = who ? this.nodes['PassengerSeat_' + who] : this.nodes.DriverSeat; return n.getWorldPosition(out); }
  get standing() { return !!this.d.em_pe; }
  pose() { return this.standing ? POSE.DRIVE_STAND : POSE.DRIVE; }
  // Põe uma pessoa (figura ou modelo do jogador) no assento, acompanhando a inclinação do carro
  sit(o, hip = 0.93, who = 0) {
    const b = this.body; this.seat(o.position, who); if (!this.standing) o.position.y -= 0.45 * hip;
    o.rotation.set(-b.pitch * 0.8, b.heading, b.roll * 0.8, 'YXZ');
  }
  // Mãos nas rédeas: puxam para trás ao frear e para o lado ao virar
  hands() {
    const b = this.body, pull = b.brake > 0.3 || (b.throttle < 0 && b.v > 0.3) ? 0.14 : 0, r = this.d.redeas;
    [1, -1].forEach((q, i) => { const turn = b.steer * 0.12 * q; this.reinPos[i].set(r[0] + q * 0.13, r[1] + 0.02 * Math.sin((b.wheels[0].spin || 0) * 2) * Math.min(1, Math.abs(b.v) / 3), r[2] - pull - Math.max(0, turn) * 1.2 - 0.12).applyMatrix4(this.group.matrixWorld); });
    return this.reinPos;
  }
  makeReins() {
    const n = 7, k = this.animals.length * 2, g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k * n * 2 * 3), 3));
    for (let r = 0; r < k; r++) for (let i = 0; i < n - 1; i++) { const a = r * n * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); this.rn = n;
    this.reins = new THREE.Mesh(g, Cart.leather ||= Object.assign(new THREE.MeshBasicMaterial({ color: 0x2a170c, side: THREE.DoubleSide }), { userData: { shared: true } })); this.reins.frustumCulled = false; this.world.add(this.reins);
  }
  drawReins() {
    const p = this.reins.geometry.attributes.position, n = this.rn, [my, mz] = YOKE[this.d.especie], held = !!this.driver || !!this.held, hs = held ? this.hands() : null; let k = 0;
    this.animals.forEach((a, i) => {
      const s = Math.sin(a.heading), c = Math.cos(a.heading), gr = 1 - a.graze * 0.7;
      for (const q of [1, -1]) {
        const bx = a.pos.x + q * 0.09 * c + mz * s, by = a.pos.y + my * gr + Math.sin(a.tilt ?? 0) * mz, bz = a.pos.z - q * 0.09 * s + mz * c;
        const h = held ? hs[q > 0 ? 0 : 1] : _v.set(this.d.redeas[0], this.d.redeas[1] - 0.45, this.d.redeas[2] + 0.12).applyMatrix4(this.group.matrixWorld), sag = held ? 0.16 : 0.35;
        for (let j = 0; j < n; j++) { const t = j / (n - 1), y = h.y + (by - h.y) * t - sag * 4 * t * (1 - t) * 0.5, x = h.x + (bx - h.x) * t, z = h.z + (bz - h.z) * t; p.setXYZ(k++, x, y - 0.011, z); p.setXYZ(k++, x, y + 0.011, z); }
      }
    });
    p.needsUpdate = true;
  }

  // ---- Dano: peças caem aos 35, 60 e 85%; aos 100% uma roda se solta
  wear() {
    const dmg = this.body.damage, want = Math.min(this.parts.length, Math.floor((dmg - 0.10) / 0.25));
    for (let i = 0; i < want; i++) if (!this.parts[i].userData.gone) this.drop(this.parts[i]);
    if (dmg >= 1 && !this.lost) { this.lost = this.wheels[0]; this.drop(this.lost[0], true); this.onBreak?.(); }
  }
  drop(a, roll = false) {
    a.updateMatrixWorld(true); const o = new THREE.Group(), copy = pecaSolta(this.kind, a.name, this.mats); a.matrixWorld.decompose(o.position, o.quaternion, o.scale); copy.position.set(0, 0, 0); copy.rotation.set(0, 0, 0);
    const box = new THREE.Box3().setFromObject(copy), c = box.getCenter(new THREE.Vector3()); copy.position.sub(c); o.position.add(c.clone().applyQuaternion(o.quaternion)); o.add(copy); this.world.add(o);
    const s = this.body, q = Math.sign(c.x) || 1, h = s.heading; this.debris.push({ o, t: 14, r: roll ? 0.45 : Math.max(0.08, (box.max.y - box.min.y) * 0.3), v: new THREE.Vector3(Math.cos(h) * q * 1.6 + Math.sin(h) * s.v * 0.6, 2.2, -Math.sin(h) * q * 1.6 + Math.cos(h) * s.v * 0.6), w: new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 3, q * -3) });
    a.userData.gone = true; a.userData.pos = a.position.clone(); a.position.y = -900; a.scale.setScalar(0.001); this.esq.mudou = true;
  }
  fall(dt) {
    if (!this.debris.length) return;
    this.debris = this.debris.filter(d => {
      d.t -= dt; const o = d.o, g = this.world.heightAt(o.position.x, o.position.z) + d.r;
      d.v.y -= 9.8 * dt; o.position.addScaledVector(d.v, dt); o.quaternion.premultiply(_q.setFromEuler(_e.set(d.w.x * dt, d.w.y * dt, d.w.z * dt)));
      if (o.position.y < g) { o.position.y = g; d.v.y *= -0.3; if (Math.abs(d.v.y) < 0.5) d.v.y = 0; const f = Math.exp(-dt * 5); d.v.x *= f; d.v.z *= f; d.w.multiplyScalar(f); }
      if (d.t < 1) o.scale.setScalar(Math.max(0.01, d.t)); if (d.t <= 0) { this.world.root.remove(o); return false; } return true;
    });
  }
  repair() {
    this.body.damage = 0; this.lost = null;
    for (const m of [...this.parts, ...this.wheels.map(w => w[0])]) if (m.userData.gone) { m.userData.gone = false; m.position.copy(m.userData.pos); m.scale.setScalar(1); }
    this.dirty = true;
  }
}
