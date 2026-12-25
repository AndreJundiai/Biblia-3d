// Animais quadrúpedes (jumento, cavalo, camelo, boi, ovelha) com pernas, pescoço e cauda
// animados no vertex shader — montarias e rebanhos do mundo aberto.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { humanTime } from './Humanoid.js';
import { Fila, olho, naCena } from '../core/Fila.js';

// back: altura do dorso · len: comprimento · r: raio do tronco · neck: [comprimento, ângulo] · head
export const SPECIES = {
  jumento: { name: 'Jumento', back: 1.05, len: 1.05, r: 0.27, neck: [0.5, 0.75], head: 0.36, ears: 0.24, leg: 0.055, mane: 1, coat: 0x8a7a6a, dark: 0x3a3029, max: 6.5, trot: 3.6, price: 25, seat: 0.98, muzzle: 0xd8cdbb },
  cavalo: { name: 'Cavalo', back: 1.42, len: 1.35, r: 0.33, neck: [0.8, 0.95], head: 0.46, ears: 0.12, leg: 0.065, mane: 1, coat: 0x6a3d20, dark: 0x140d09, max: 14, trot: 5.5, price: 70, seat: 1.32 },
  camelo: { name: 'Camelo', back: 1.75, len: 1.5, r: 0.38, neck: [1.05, 0.7], head: 0.42, ears: 0.07, leg: 0.075, hump: 1, coat: 0xb98f5c, dark: 0x6e4f2e, max: 10, trot: 4.6, price: 50, seat: 1.98 },
  boi: { name: 'Boi', back: 1.3, len: 1.5, r: 0.42, neck: [0.4, 0.25], head: 0.42, ears: 0.12, horns: 1, leg: 0.085, coat: 0x7a4c2c, dark: 0x2a1a10, max: 3, trot: 1.5 },
  ovelha: { name: 'Ovelha', back: 0.66, len: 0.62, r: 0.24, neck: [0.2, 0.5], head: 0.22, ears: 0.1, wool: 1, leg: 0.03, coat: 0xe6dcc6, dark: 0x2c231c, max: 5, trot: 2 },
};

const geoCache = {};
let mat = null, depth = null;

// q: detalhe da malha; de longe bastam menos lados
function build(sp, q = 1) {
  const s = SPECIES[sp], P = [], S = (n, min = 3) => Math.max(min, Math.round(n * q));
  const put = (g, part, slot) => { g.computeVertexNormals(); const n = g.attributes.position.count, m = new Float32Array(n * 2); for (let i = 0; i < n; i++) { m[i * 2] = part; m[i * 2 + 1] = slot; } g.setAttribute('aMeta', new THREE.BufferAttribute(m, 2)); P.push(g); };
  const ball = (rx, ry, rz, x, y, z, a = 14, b = 10) => new THREE.SphereGeometry(1, S(a, 5), S(b, 4)).scale(rx, ry, rz).translate(x, y, z);
  const cy = s.back - s.r, hl = s.len / 2;
  const body = new THREE.CapsuleGeometry(s.r, s.len - s.r * 0.9, S(8, 2), S(18, 6)).rotateX(Math.PI / 2).scale(0.86, 1, 1).translate(0, cy, 0);
  if (s.wool) { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + 0.06 * Math.sin(p.getX(i) * 40) * Math.sin(p.getZ(i) * 34) * Math.cos(p.getY(i) * 37); p.setXYZ(i, p.getX(i) * f, cy + (p.getY(i) - cy) * f, p.getZ(i) * f); } }
  put(body, 0, 0);
  put(ball(s.r * 0.9, s.r * 1.05, s.r * 1.05, 0, cy + 0.03, -hl * 0.72), 0, 0);  // garupa
  put(ball(s.r * 0.84, s.r * 1.02, s.r * 0.95, 0, cy + 0.01, hl * 0.72), 0, 0);   // peito
  if (s.hump) put(ball(0.25, 0.33, 0.38, 0, s.back + 0.03, -0.05), 0, 0);
  const lh = cy;
  [[1, 1], [2, 1], [3, -1], [4, -1]].forEach(([part, zs]) => {
    const x = (part % 2 ? 1 : -1) * s.r * 0.52, z = zs * hl * 0.82;
    put(new THREE.CylinderGeometry(s.leg * 1.9, s.leg * 0.95, lh * 0.55, S(9), S(3, 1)).translate(x, lh * 0.76, z), part, 0);
    put(new THREE.CylinderGeometry(s.leg * 0.95, s.leg * 0.72, lh * 0.46, S(8), S(3, 2)).translate(x, lh * 0.29, z), part, s.wool ? 1 : 0);
    put(new THREE.CylinderGeometry(s.leg * 0.85, s.leg * 1.15, lh * 0.09, S(8), 1).translate(x, lh * 0.045, z), part, 1);
  });
  // Pescoço e cabeça (parte 5), pivô na base do pescoço
  const [nl, na] = s.neck, by = cy + s.r * 0.35, bz = hl * 0.95;
  const dir = [Math.sin(na), Math.cos(na)], hx = by + nl * dir[0], hz = bz + nl * dir[1];
  const nk = new THREE.CylinderGeometry(s.r * 0.36, s.r * 0.66, nl * 1.2, S(11, 4), S(4, 1)).scale(0.7, 1, 1.1).rotateX(Math.PI / 2 - na).translate(0, by + nl * 0.5 * dir[0], bz + nl * 0.5 * dir[1] - 0.02);
  put(nk, 5, 0);
  const H = s.head;
  put(ball(H * 0.27, H * 0.34, H * 0.42, 0, hx, hz + H * 0.08), 5, s.wool ? 1 : 0);
  put(new THREE.CylinderGeometry(H * 0.16, H * 0.27, H * 0.8, S(10, 4), S(2, 1)).rotateX(Math.PI / 2 + 0.55).translate(0, hx - H * 0.2, hz + H * 0.48), 5, s.wool ? 1 : 0);
  put(ball(H * 0.17, H * 0.16, H * 0.18, 0, hx - H * 0.4, hz + H * 0.8), 5, s.muzzle ? 5 : 1);
  for (const e of [1, -1]) {
    put(new THREE.ConeGeometry(H * 0.09, s.ears, S(6)).rotateZ(e * (s.wool || s.horns ? -1.5 : -0.22)).translate(e * H * (s.wool || s.horns ? 0.36 : 0.16), hx + H * 0.28 + s.ears * (s.wool || s.horns ? 0 : 0.35), hz - H * 0.02), 5, s.wool ? 1 : 0);
    if (S(10) > 3) put(ball(H * 0.05, H * 0.055, H * 0.055, e * H * 0.235, hx + H * 0.02, hz + H * 0.3, 7, 6), 5, 4);
    if (s.horns) put(new THREE.TorusGeometry(0.17, 0.028, S(6), S(10, 4), 1.5).rotateZ(e > 0 ? -0.3 : Math.PI - 1.2).translate(e * 0.1, hx + 0.16, hz), 5, 5);
  }
  if (s.mane) {
    put(new THREE.BoxGeometry(0.045, nl * 1.1, s.r * 0.4, 1, S(6, 1), 1).rotateX(Math.PI / 2 - na).translate(0, by + nl * 0.62 * dir[0] + s.r * 0.36 * dir[1], bz + nl * 0.62 * dir[1] - s.r * 0.48 * dir[0]), 5, 1);
    put(new THREE.BoxGeometry(0.05, 0.12, 0.1).translate(0, hx + H * 0.3, hz + H * 0.16), 5, 1);
  }
  // Cauda
  const tl = s.wool ? 0.16 : s.back * 0.5;
  put(new THREE.CylinderGeometry(s.wool ? 0.05 : 0.03, s.mane && sp === 'cavalo' ? 0.08 : 0.04, tl, S(7), S(4, 2)).translate(0, s.back - 0.12 - tl / 2, -hl - s.r * 0.42), 6, s.wool ? 0 : 1);
  // Manta, cincha e rédea para montarias
  if (s.seat) {
    const sy = s.hump ? s.back + 0.3 : s.back;
    put(new THREE.CylinderGeometry(s.r * 1.06, s.r * 1.06, 0.62, S(14, 5), 1, true, Math.PI / 2 - 1.25 + Math.PI / 2, 2.5).rotateX(Math.PI / 2).scale(0.88, 1, 1).translate(0, cy + 0.01, -0.02), 0, 2);
    put(new THREE.TorusGeometry(s.r * 1.03, 0.022, S(5), S(20, 8)).scale(0.88, 1, 1).translate(0, cy, 0.2), 0, 3);
    put(ball(0.19, 0.07, 0.27, 0, sy + 0.01, -0.03), 0, 3);
    if (q > 0.4) put(new THREE.TorusGeometry(H * 0.21, 0.013, S(5), S(14, 6)).rotateX(0.5).translate(0, hx - H * 0.24, hz + H * 0.52), 5, 3);
  }
  const g = mergeGeometries(P);
  g.userData.pv = new THREE.Vector4(lh, hl * 0.82, by, bz);
  g.userData.tail = [s.back - 0.12, -hl - s.r * 0.42];
  return g;
}

const DEF = `
  attribute vec2 aMeta; attribute vec4 aAnim; attribute vec4 aPv; attribute vec3 aCoat; attribute vec3 aDark; attribute vec3 aCloth; uniform float uHTime;
  void aRot(inout vec3 p, inout vec3 n, float a, vec2 o){ float c=cos(a), s=sin(a); p.yz-=o; p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c)+o; n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); }
  void aDeform(inout vec3 p, inout vec3 n){
    float part=aMeta.x, ph=aAnim.x, amp=aAnim.y, gal=aAnim.z, graze=aAnim.w;
    if(part>.5&&part<4.5){
      bool fr=part<2.5; float sd=mod(part,2.)>.5?0.:3.1416;
      float o=mix(sd+(fr?0.:3.1416), (fr?0.:2.6)+sd*.18, gal);
      float sw=sin(ph+o)*(.42+.28*gal)*amp, kn=max(0.,cos(ph+o))*(.7+.5*gal)*amp;
      float z=fr?aPv.y:-aPv.y, ky=aPv.x*.52;
      if(p.y<ky) aRot(p,n,kn,vec2(ky,z));
      aRot(p,n,-sw,vec2(aPv.x,z));
    } else if(part>4.5&&part<5.5){
      float a=sin(ph*(gal>.5?1.:2.))*.07*amp+sin(uHTime*.7+aPv.z*9.)*.04-gal*.12;
      a+=graze*(.95+.06*sin(uHTime*5.)); aRot(p,n,a,aPv.zw);
    } else if(part>5.5){ float k=max(0.,aPv.x+.15-p.y); p.x+=sin(uHTime*2.2+aPv.w*7.)*.22*k; p.z-=k*(.15+.5*amp); }
    p.y+=abs(sin(ph))*.05*amp*(1.+gal);
    if(part<.5||part>4.5) { float r=sin(ph)*.045*gal*amp; aRot(p,n,r,vec2(aPv.x,0.)); }
  }`;
function material() {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uHTime = humanTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${DEF}\nvarying vec3 vTint; varying vec3 vB;`)
      .replace('#include <beginnormal_vertex>', 'vec3 aP = position, aN = normal; aDeform(aP, aN); vec3 objectNormal = aN;')
      .replace('#include <begin_vertex>', `vec3 transformed = aP; vB = position; float sl = aMeta.y;
        vTint = sl < .5 ? aCoat : (sl < 1.5 ? aDark : (sl < 2.5 ? aCloth : (sl < 3.5 ? vec3(.12,.05,.02) : (sl < 4.5 ? vec3(.004) : vec3(.6,.55,.46)))));
        if (sl < .5) vTint *= .72 + .28 * smoothstep(aPv.x * .3, aPv.x * 1.1, position.y);
        if (sl > 1.5 && sl < 2.5) vTint = mix(vTint, vec3(.7,.55,.25), step(.8, fract(position.z * 9.)));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying vec3 vB;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint * (.95 + .05 * sin(vB.y * 160. + sin(vB.z * 90.)));');
  };
  mat.userData.shared = true;
  depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = sh => {
    sh.uniforms.uHTime = humanTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${DEF}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 an_ = vec3(0.); aDeform(transformed, an_);');
  };
  depth.userData.shared = true;
  return mat;
}

// ---------------------------------------------------------------- Rebanho
// Todos os animais da cena: um desenho por espécie e por distância. 0 perto · 1 meia distância · 2 longe demais para a sombra
const animais = new Set(), LADOS = [1, 0.5, 0.34], CAMPOS = [['instanceMatrix', 16], ['aAnim', 4], ['aPv', 4], ['aCoat', 3], ['aDark', 3], ['aCloth', 3]];
export class Rebanho {
  constructor(scene) { this.grupo = new THREE.Group(); this.grupo.name = 'rebanho'; scene.add(this.grupo); this.filas = {}; }
  especie(sp) { return this.filas[sp] ||= LADOS.map((q, i) => { const f = new Fila(molde(sp, q), CAMPOS, material(), { sombra: depth, faz: i < 2, max: 8 }); this.grupo.add(f.mesh); return f; }); }
  monta(world) {
    const a = 18 * (world.detail ?? 1); for (const sp in this.filas) for (const f of this.filas[sp]) f.zera();
    for (const b of animais) {
      const g = b.group; if (!g.parent) { animais.delete(b); continue; } if (!naCena(g)) continue;
      const M = g.matrixWorld.elements, s = b.spec, r = s.len + s.back, d = olho.longe(M[12], M[13] + s.back * 0.75, M[14], r, r + 2); if (d < 0) continue;
      const f = this.especie(b.species)[d < a ? 0 : d < 60 ? 1 : 2], o = f.vaga(), D = f.dados, c = b.cara; for (let j = 0; j < 16; j++) D[o + j] = M[j]; let w = o + 16; D[w++] = b.passo[0]; D[w++] = b.passo[1]; D[w++] = b.passo[2]; D[w++] = b.passo[3]; for (let j = 0; j < 13; j++) D[w++] = c[j];
    }
    for (const sp in this.filas) for (const f of this.filas[sp]) f.fecha();
  }
}
const molde = (sp, q) => geoCache[sp + q] ||= build(sp, q);

const c = new THREE.Color();
export class Animal {
  constructor(world, species, x, z, { coat, cloth = 0x7a2a1c, heading = Math.random() * 6 } = {}) {
    this.world = world; this.species = species; this.spec = SPECIES[species];
    const rgb = v => { c.set(v); return [c.r, c.g, c.b]; };
    this.passo = [Math.random() * 6, 0, 0, 0]; this.cara = [...molde(species, 1).userData.pv.toArray(), ...rgb(coat ?? this.spec.coat), ...rgb(this.spec.dark), ...rgb(cloth)];
    this.group = new THREE.Group(); animais.add(this);           // quem desenha é o Rebanho
    this.pos = this.group.position; this.pos.set(x, world.heightAt(x, z), z);
    this.heading = heading; this.speed = 0; this.phase = Math.random() * 6; this.grazeT = Math.random() * 10; this.graze = 0;
    this.home = { x, z }; this.wander = null; this.owned = false;
    world.add(this.group);
    this.place(0);
  }
  // Atualiza postura (inclinação do terreno) e o ciclo de passo/galope
  place(dt) {
    const w = this.world, h = this.heading, L = this.spec.len * 0.45, fx = Math.sin(h), fz = Math.cos(h);
    const slope = Math.atan2(w.heightAt(this.pos.x + fx * L, this.pos.z + fz * L) - w.heightAt(this.pos.x - fx * L, this.pos.z - fz * L), 2 * L);
    this.tilt = (this.tilt ?? 0) + (THREE.MathUtils.clamp(slope, -0.6, 0.6) - (this.tilt ?? 0)) * Math.min(1, dt * 8 || 1);
    this.group.rotation.set(-this.tilt, h, 0, 'YXZ');
    const v = Math.abs(this.speed), gal = THREE.MathUtils.smoothstep(v, this.spec.trot, this.spec.trot * 1.5);
    this.phase += dt * (v > 0.1 ? 3 + v * (1.6 - gal * 0.55) / Math.sqrt(this.spec.back) : 0);
    const p = this.passo; p[0] = this.phase; p[1] = Math.min(1, v / 1.6); p[2] = gal; p[3] = this.graze;
  }
  // Comportamento livre: pastar e passear perto de casa, ou seguir um alvo
  idle(dt, follow = null) {
    const w = this.world;
    let tx, tz, sp = 0;
    if (follow) { tx = follow.x; tz = follow.z; const d = Math.hypot(tx - this.pos.x, tz - this.pos.z); sp = d > 2.6 ? Math.min(this.spec.max, 1 + d * 0.6) : 0; }
    else {
      this.grazeT -= dt;
      if (this.grazeT < 0) { this.grazeT = 5 + Math.random() * 9; const r = this.range ?? 0; this.wander = Math.random() < 0.55 && r ? { x: this.home.x + (Math.random() - 0.5) * r, z: this.home.z + (Math.random() - 0.5) * r } : null; }
      if (this.wander) { tx = this.wander.x; tz = this.wander.z; if (Math.hypot(tx - this.pos.x, tz - this.pos.z) > 0.8) sp = 0.9; else this.wander = null; }
    }
    this.speed += (sp - this.speed) * Math.min(1, dt * 3);
    if (sp > 0) { const a = Math.atan2(tx - this.pos.x, tz - this.pos.z); let q = a - this.heading; q = Math.atan2(Math.sin(q), Math.cos(q)); this.heading += q * Math.min(1, dt * 3); }
    this.graze += ((!follow && !this.wander && this.grazeT > 2 ? 1 : 0) - this.graze) * Math.min(1, dt * 1.5);
    if (this.speed > 0.05) {
      let nx = this.pos.x + Math.sin(this.heading) * this.speed * dt, nz = this.pos.z + Math.cos(this.heading) * this.speed * dt;
      [nx, nz] = w.resolve(nx, nz, 0.45);
      const g = w.groundAt(nx, nz);
      if (!g.deep && g.h - this.pos.y < 1.2) { this.pos.x = nx; this.pos.z = nz; }
    }
    this.pos.y += (w.heightAt(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 12);
    this.place(dt);
  }
}
