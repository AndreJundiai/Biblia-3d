// NT_CrowdAI — multidões em estrutura de arrays, instanciadas na GPU, com hash espacial para
// separação e uma máquina de estados por agente (passear, conversar, reunir-se, fugir, patrulhar,
// perseguir, golpear, cair e levantar).
import * as THREE from 'three';
import { materials, PIGMENTS, SKIN_TONES } from '../world/Materials.js';
import { aparencia, perto, CARA, POSE, HAND, COVER } from '../characters/Humanoid.js';
import { rng } from '../core/Noise.js';
import { cast } from '../characters/People.js';

export const STATE = { WANDER: 0, GATHER: 1, FLEE: 2, IDLE: 3, FOLLOW: 4, PATROL: 5, CHASE: 6, KNEEL: 7, DOWN: 8, GONE: 9, HOME: 10 };   // GONE e HOME: fora de cena
export const KIND = { CIVIL: 0, GUARD: 1, RIOTER: 2, BANDIT: 3 };

const CELL = 2.5;
const STRIKE_TIME = 0.75;

export class Crowd {
  constructor(world, { count = 120, area = { x: 0, z: 0, w: 60, d: 60 }, seed = 7, palette = PIGMENTS, guards = 0, hostile = 0, bandits = 0, speed = 1.2, palms = false, sleepR = Infinity } = {}) {
    Object.assign(this, { world, count, area, palette, sleepR });
    this.r = rng(seed);
    this.baseSpeed = speed;
    const F = () => new Float32Array(count);
    this.px = F(); this.pz = F(); this.py = F(); this.vx = F(); this.vz = F(); this.tx = F(); this.tz = F();
    this.timer = F(); this.speed = F(); this.phase = F(); this.heading = F(); this.size = F();
    this.pause = F(); this.fall = F(); this.strike = F(); this.cool = F(); this.push = F(); this.pushA = F();
    this.state = new Uint8Array(count); this.kind = new Uint8Array(count); this.hp = new Uint8Array(count);
    this.act = new Uint8Array(count); this.scroll = new Uint8Array(count); this.face = F().fill(NaN); this.glide = F(); // rotina: pose, rolo na mão, para onde virar
    this.brain = null; this.navAt = null;
    this.focus = new THREE.Vector3(); this.vista = new THREE.Vector3(); this.olha = new Float32Array(count); this.busca = new Float32Array(count);
    this.onStrike = null;       // (i) → golpe do agente i acertou o alvo da perseguição
    this.alive = true;

    this.on = new Uint8Array(count); this.cara = new Float32Array(count * CARA); this.anim = new Float32Array(count * 4);   // quem aparece e como: o Povo (Humanoid.js) desenha
    this.looks = [];
    for (let i = 0; i < count; i++) {
      this.place(i);
      this.phase[i] = this.r() * 10;
      this.heading[i] = this.r() * Math.PI * 2;
      this.size[i] = 0.93 + this.r() * 0.13;
      this.setKind(i, i < guards ? 1 : i < guards + hostile ? 2 : i < guards + hostile + bandits ? 3 : 0);
    }
    if (palms) {
      // Ramos de palmeira erguidos (Jo 12:13)
      const pg = new THREE.PlaneGeometry(0.28, 1.1).translate(-0.27, 2.35, 0.3);
      this.palms = new THREE.InstancedMesh(pg, materials().palm, count);
      this.palms.frustumCulled = false;
      world.add(this.palms);
    }
    this.dummy = new THREE.Object3D();
    this.dummy.rotation.order = 'YXZ';
    // vizinhança: primeira pessoa de cada célula e a próxima da mesma célula (listas em vetores fixos, sem criar nada por quadro)
    this.cab = new Int16Array(512); this.prox = new Int16Array(count); this.gx = new Int32Array(count); this.gz = new Int32Array(count);
    world.crowds.push(this);
  }

  place(i) {
    const a = this.area;
    let x, z, tries = 0;
    do {
      x = a.x + (this.r() - 0.5) * a.w; z = a.z + (this.r() - 0.5) * a.d;
      tries++;
    } while (tries < 20 && (this.world.groundAt(x, z).deep || this.blocked(x, z)));
    this.px[i] = x; this.pz[i] = z; this.py[i] = this.world.heightAt(x, z);
    this.pickWanderTarget(i);
  }

  setKind(i, k) {
    this.kind[i] = k;
    const pick = a => a[Math.floor(this.r() * a.length)];
    const q = this.r(), skin = pick(SKIN_TONES);
    this.speed[i] = this.baseSpeed * (0.75 + this.r() * 0.5);
    this.hp[i] = k === 1 ? 4 : k === 3 ? 3 : 1;
    this.state[i] = k ? STATE.PATROL : STATE.WANDER;
    let look;
    if (k === 1) look = { robe: 0x8a2418, skin, face: 'roman', armor: true };
    else if (k === 3) look = { robe: pick([0x3a2e26, 0x4a3a2a, 0x2e2a2c]), skin, face: 'man', hood: pick([0x5a2a20, 0x2a2420]), cover: COVER.TURBAN, hand: HAND.STAFF, mantle: 1 };
    else {
      const face = q < 0.42 ? 'woman' : q < 0.58 ? 'youth' : q < 0.7 ? 'elder' : 'man';
      const covered = face === 'woman' || this.r() < 0.55;
      look = { tone: 0.86 + this.r() * 0.22, robe: pick(this.palette), skin, face, hood: k === 2 ? 0xa82a1c : pick(this.palette), cover: covered || k === 2 ? undefined : COVER.NONE, long: face !== 'youth' && this.r() < 0.85, mantle: this.r() < 0.45, hand: face === 'elder' ? HAND.STAFF : HAND.NONE };
    }
    this.looks[i] = look;
    aparencia(look, this.cara, i);
  }

  blocked(x, z) {
    const [rx, rz] = this.world.resolve(x, z, 0.4);
    return Math.abs(rx - x) > 0.01 || Math.abs(rz - z) > 0.01;
  }

  pickWanderTarget(i) {
    const a = this.area;
    for (let k = 0; k < 6; k++) {
      const x = a.x + (this.r() - 0.5) * a.w, z = a.z + (this.r() - 0.5) * a.d;
      if (!this.world.groundAt(x, z).deep && !this.blocked(x, z)) { this.tx[i] = x; this.tz[i] = z; break; }
    }
    this.timer[i] = 8 + this.r() * 14;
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
  flee(point, radius = Infinity) {
    this.focus.copy(point);
    for (let i = 0; i < this.count; i++) if (this.kind[i] === 0 && this.state[i] !== STATE.DOWN && Math.hypot(this.px[i] - point.x, this.pz[i] - point.z) < radius) this.fleeOne(i);
  }
  // Quem está longe do perigo para e olha, em vez de seguir como se nada fosse
  curiosos(point, perto, longe) {
    this.vista.copy(point);
    for (let i = 0; i < this.count; i++) if (this.kind[i] === 0 && this.state[i] === STATE.WANDER) { const d = Math.hypot(this.px[i] - point.x, this.pz[i] - point.z); if (d >= perto && d < longe && this.r() < 0.6) this.olha[i] = 2 + this.r() * 3; }
  }
  // Guarda sem ninguém à vista: anda depressa até um ponto da área de busca
  procura(i, x, z, raio) { const a = this.r() * 6.283, d = Math.sqrt(this.r()) * raio; this.state[i] = STATE.PATROL; this.tx[i] = x + Math.sin(a) * d; this.tz[i] = z + Math.cos(a) * d; this.timer[i] = 7; this.pause[i] = 0; this.busca[i] = 7; }
  fleeOne(i) { this.state[i] = STATE.FLEE; this.timer[i] = 5 + this.r() * 4; this.pause[i] = 0; this.act[i] = 0; if (this.brain && this.kind[i] === 0) { this.brain.release(i); if (this.r() < 0.6 && this.brain.hide(i, this.focus.x, this.focus.z)) this.timer[i] = 25; } }

  // Detecção furtiva: retorna o índice do hostil/guarda que viu o jogador (ou -1).
  detect(pos, crouching, hidden = false, range0 = 8.5) {
    for (let i = 0; i < this.count; i++) {
      const k = this.kind[i];
      if ((k < 2 && !(k === 1 && this.guardsHostile)) || this.state[i] >= STATE.DOWN) continue;
      const dx = pos.x - this.px[i], dz = pos.z - this.pz[i];
      const d = Math.hypot(dx, dz);
      const range = hidden ? 2 : crouching ? range0 * 0.45 : range0;
      if (d > range) continue;
      // Cone de visão de 110°
      const dot = (dx * Math.sin(this.heading[i]) + dz * Math.cos(this.heading[i])) / (d || 1);
      if (d < 1.8 || dot > Math.cos(55 * Math.PI / 180)) return i;
    }
    return -1;
  }

  chase(i, target, time = 6) { if (this.state[i] < STATE.DOWN) { this.state[i] = STATE.CHASE; this.chaseTarget = target; this.timer[i] = time; this.pause[i] = 0; } }

  // Derruba um agente (não letal: ele se levanta). dir = ângulo do empurrão.
  knock(i, dir, force = 4, dmg = 1) {
    if (this.state[i] >= STATE.DOWN) return false;
    this.hp[i] = Math.max(0, this.hp[i] - dmg);
    this.push[i] = force; this.pushA[i] = dir; this.strike[i] = 0; this.cool[i] = 1;
    if (this.kind[i] === 0 || this.hp[i] === 0 || force > 6) { this.brain?.release(i); this.state[i] = STATE.DOWN; this.timer[i] = this.hp[i] === 0 && this.kind[i] ? 9 : 3.2; this.heading[i] = dir + Math.PI; }
    return true;
  }

  // Índice do agente mais próximo dentro do raio/cone (para golpes e conversas)
  nearest(pos, radius, heading = null, cone = 0.2) {
    let best = -1, bd = radius;
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] >= STATE.DOWN) continue;
      const dx = this.px[i] - pos.x, dz = this.pz[i] - pos.z, d = Math.hypot(dx, dz);
      if (d >= bd || Math.abs(this.py[i] - pos.y) > 2.5) continue;
      if (heading !== null && d > 0.7 && (dx * Math.sin(heading) + dz * Math.cos(heading)) / d < cone) continue;
      best = i; bd = d;
    }
    return best;
  }

  update(dt, t) {
    const n = this.count, W = this.world, cab = this.cab, prox = this.prox, gx = this.gx, gz = this.gz;
    // Longe do jogador a multidão dorme (streaming)
    if (this.sleepR < Infinity) {
      const f = W.focus, a = this.area;
      const far = !this.alive || (f && Math.hypot(Math.max(0, Math.abs(f.x - a.x) - a.w / 2), Math.max(0, Math.abs(f.z - a.z) - a.d / 2)) > this.sleepR);
      this.asleep = far;
      if (far) return;
    }
    cab.fill(-1);
    for (let i = 0; i < n; i++) { const a = gx[i] = Math.floor(this.px[i] / CELL), b = gz[i] = Math.floor(this.pz[i] / CELL), k = (a * 73 + b * 179) & 511; prox[i] = cab[k]; cab[k] = i; }
    const d = this.dummy;
    for (let i = 0; i < n; i++) {
      const st = this.state[i];
      if (st === STATE.HOME) { this.timer[i] -= dt; this.brain.inside(i); }
      if (st === STATE.GONE || st === STATE.HOME) { this.on[i] = 0; continue; }
      let tx = this.tx[i], tz = this.tz[i], spd = this.speed[i], still = false;
      this.timer[i] -= dt; this.cool[i] -= dt;
      this.face[i] = NaN; this.glide[i] = 0; if (this.busca[i] > 0) { this.busca[i] -= dt; if (st === STATE.PATROL) spd = 3.6; }
      if (st === STATE.WANDER && this.olha[i] > 0) { this.olha[i] -= dt; still = true; this.act[i] = 0; this.face[i] = Math.atan2(this.vista.x - this.px[i], this.vista.z - this.pz[i]); }
      else if (st === STATE.WANDER && this.brain && this.kind[i] === 0) { still = this.brain.step(i, dt); tx = this.tx[i]; tz = this.tz[i]; if (this.state[i] === STATE.HOME) continue; }
      else if (st === STATE.WANDER || st === STATE.PATROL) {
        if (this.pause[i] > 0) { this.pause[i] -= dt; still = true; }
        else if (this.timer[i] < 0 || Math.hypot(tx - this.px[i], tz - this.pz[i]) < 1) {
          this.pickWanderTarget(i); tx = this.tx[i]; tz = this.tz[i];
          if (this.r() < 0.6) this.pause[i] = 2 + this.r() * 9;
        }
      } else if (st === STATE.FLEE) {
        const dx = this.px[i] - this.focus.x, dz = this.pz[i] - this.focus.z, len = Math.hypot(dx, dz) || 1;
        tx = this.px[i] + dx / len * 10; tz = this.pz[i] + dz / len * 10;
        spd = 4.4; const hide = this.brain?.task[i];
        if (hide?.kind === 'fugir') { still = this.brain.step(i, dt); if (this.state[i] === STATE.HOME) continue; if (!still) { tx = this.tx[i]; tz = this.tz[i]; } else if (hide.phase === 'go') still = false; }
        if (this.timer[i] < 0) {
          if (this.kind[i] === 3 && this.hp[i] === 0) { this.state[i] = STATE.GONE; continue; }
          this.state[i] = this.kind[i] ? STATE.PATROL : STATE.WANDER; this.brain?.release(i); this.pickWanderTarget(i);
        }
      } else if (st === STATE.CHASE && this.chaseTarget) {
        tx = this.chaseTarget.x; tz = this.chaseTarget.z; spd = this.kind[i] === 1 ? 5.8 : 4.9;
        const dd = Math.hypot(tx - this.px[i], tz - this.pz[i]);
        if (dd > 4) { const q = this.detour(i, tx, tz, dt); if (q) { tx = q[0]; tz = q[1]; } }        // contorna casas em vez de empurrar a parede
        if (dd < 1.7) {
          still = true;
          if (this.onStrike && this.cool[i] <= 0 && this.strike[i] <= 0) { this.strike[i] = STRIKE_TIME; this.cool[i] = 1.7 + this.r(); this.landed = 0; }
        }
        if (this.timer[i] < 0) { this.state[i] = STATE.PATROL; this.pickWanderTarget(i); }
      } else if (st === STATE.DOWN) {
        still = true;
        if (this.timer[i] < 0) {
          if (this.kind[i] === 0 || this.hp[i] === 0) { if (this.kind[i] === 1) { this.hp[i] = 4; this.state[i] = STATE.PATROL; } else this.fleeOne(i); } else this.state[i] = STATE.CHASE, this.timer[i] = 8;
        }
      }
      let ax = 0, az = 0;
      const dx = tx - this.px[i], dz = tz - this.pz[i];
      const dist = Math.sqrt(dx * dx + dz * dz);
      const arrive = (st === STATE.GATHER || st === STATE.KNEEL) ? Math.min(1, dist / 2) : 1;
      if (!still && dist > 0.3 && st !== STATE.IDLE && st !== STATE.KNEEL) { ax = dx / dist * spd * arrive; az = dz / dist * spd * arrive; }
      // Separação via hash espacial
      if (st !== STATE.DOWN) {
        const cx = gx[i], cz = gz[i];
        for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
          for (let j = cab[((cx + ox) * 73 + (cz + oz) * 179) & 511]; j >= 0; j = prox[j]) {
            if (j === i || gx[j] !== cx + ox || gz[j] !== cz + oz) continue;
            const sx = this.px[i] - this.px[j], sz = this.pz[i] - this.pz[j], s2 = sx * sx + sz * sz;
            if (this.state[j] === STATE.FLEE && st === STATE.WANDER && this.kind[i] === 0 && s2 < 6 && this.r() < dt * 0.8) { this.fleeOne(i); break; }      // o medo passa de um para outro
            if (s2 < 0.81 && s2 > 1e-5) { const s = Math.sqrt(s2); ax += sx / s * (0.9 - s) * 3; az += sz / s * (0.9 - s) * 3; }
          }
        }
      }
      // carros e montarias: sai da frente, espera para atravessar
      if (st < STATE.DOWN && st !== STATE.CHASE) for (const m of W.movers) {
        const v = m.v, rx = this.px[i] - m.x, rz = this.pz[i] - m.z; if (v < 0.8 || rx * rx + rz * rz > 220) continue;
        const s = Math.sin(m.h), k = Math.cos(m.h), f = rx * s + rz * k, l = rx * k - rz * s, w = m.r + 0.75, reach = 2.5 + v * 1.7; if (f < -0.5 || f > reach) continue;
        const al = Math.abs(l), q = l >= 0 ? 1 : -1;
        if (al < w) { const g = 2.2 + v * 0.35; ax = k * q * g; az = -s * q * g; this.act[i] = 0; if (this.brain?.task[i] && this.kind[i] === 0 && this.brain.task[i].phase !== 'go') this.brain.release(i); }
        else if (al < w + 1.7 && (ax * k - az * s) * q < 0) { ax = az = 0; }
      }
      const wn = W.warn; if (wn && st < STATE.DOWN && this.kind[i] === 0) { const rx = this.px[i] - wn.x, rz = this.pz[i] - wn.z, s = Math.sin(wn.h), k = Math.cos(wn.h), f = rx * s + rz * k, l = rx * k - rz * s; if (f > 0 && f < 15 && Math.abs(l) < 2.6) { const q = l >= 0 ? 1 : -1; ax = k * q * 3.4; az = -s * q * 3.4; } }
      const pin = still && !ax && !az || this.brain?.task[i]?.pin && this.act[i];
      const e = Math.min(1, dt * 5);
      if (pin && this.brain) { ax = az = 0; }
      this.vx[i] += (ax - this.vx[i]) * e; this.vz[i] += (az - this.vz[i]) * e;
      let mx = this.vx[i], mz = this.vz[i];
      if (this.push[i] > 0.1) { mx += Math.sin(this.pushA[i]) * this.push[i]; mz += Math.cos(this.pushA[i]) * this.push[i]; this.push[i] *= Math.exp(-dt * 5); }
      const v = Math.sqrt(this.vx[i] * this.vx[i] + this.vz[i] * this.vz[i]);
      let y = this.py[i];
      if (Math.abs(mx) + Math.abs(mz) > 0.02) {
        let nx = this.px[i] + mx * dt, nz = this.pz[i] + mz * dt;
        [nx, nz] = W.resolve(nx, nz, 0.35);
        // Preso contra uma parede: escolhe outro destino
        if (!still && v > 0.5 && Math.hypot(nx - this.px[i], nz - this.pz[i]) < v * dt * 0.3) this.timer[i] = st === STATE.WANDER || st === STATE.PATROL ? -1 : this.timer[i];
        const g = W.groundAt(nx, nz);
        if (g.deep || g.h - y > 1.3) { nx = this.px[i]; nz = this.pz[i]; if (st !== STATE.CHASE) this.pickWanderTarget(i); }
        this.px[i] = nx; this.pz[i] = nz;
        y = this.py[i] += (W.heightAt(nx, nz) - y) * Math.min(1, dt * 14);
      }
      // Direção do olhar
      let want = null; const fc = this.face[i];
      if (st === STATE.CHASE && this.chaseTarget) want = Math.atan2(dx, dz);
      else if (v < 0.35 && fc === fc) want = fc;
      else if (v > 0.25) want = Math.atan2(this.vx[i], this.vz[i]);
      else if (st === STATE.GATHER || st === STATE.KNEEL) want = Math.atan2(this.focus.x - this.px[i], this.focus.z - this.pz[i]);
      if (want !== null && st !== STATE.DOWN) { let q = want - this.heading[i]; q = Math.atan2(Math.sin(q), Math.cos(q)); this.heading[i] += q * Math.min(1, dt * 7); }
      // Queda, golpe e passo
      this.fall[i] += ((st === STATE.DOWN ? 1 : 0) - this.fall[i]) * Math.min(1, dt * (st === STATE.DOWN ? 9 : 4));
      const amp = Math.min(1.15, v / 2.6);
      this.phase[i] += dt * (3.2 + v * 1.5) * Math.min(1, v);
      let pose = st === STATE.KNEEL ? POSE.KNEEL : this.palms ? POSE.PRAISE : this.pause[i] > 0 && i % 3 === 0 ? POSE.TALK : POSE.NORMAL, k = 0;
      if (this.strike[i] > 0) {
        const before = this.strike[i];
        this.strike[i] -= dt;
        pose = POSE.STRIKE; k = 1 - Math.max(0, this.strike[i]) / STRIKE_TIME;
        if (before > STRIKE_TIME * 0.5 && this.strike[i] <= STRIKE_TIME * 0.5 && dist < 2.3) this.onStrike?.(i);
      }
      if (this.act[i] && v < 0.4) pose = this.act[i]; if (this.brain && pose === POSE.TALK && !this.act[i] && this.pause[i] <= 0) pose = POSE.NORMAL;
      const act = this.actors?.[i];
      if (act) { this.dress(i, act, dt, Math.max(v, this.glide[i]), pose, st, y); this.on[i] = 0; if (this.palms) { d.position.set(this.px[i], y, this.pz[i]); d.rotation.set(0, this.heading[i], Math.sin(t * 3.5 + this.phase[i]) * 0.1); d.scale.setScalar(1); d.updateMatrix(); this.palms.setMatrixAt(i, d.matrix); } continue; }
      const A = this.anim, j = i * 4; this.on[i] = 1; A[j] = this.phase[i]; A[j + 1] = amp; A[j + 2] = perto(pose); A[j + 3] = k;
      if (this.palms) { const f = this.fall[i]; d.position.set(this.px[i], y + f * 0.18, this.pz[i]); d.rotation.set(-f * 1.5, this.heading[i], Math.sin(t * 3.5 + this.phase[i]) * 0.1); d.scale.setScalar(this.size[i]); d.updateMatrix(); this.palms.setMatrixAt(i, d.matrix); }
    }
    if (this.palms) this.palms.instanceMatrix.needsUpdate = true;
  }

  // Caminho de perseguição, refeito a cada segundo
  detour(i, tx, tz, dt) {
    const nav = this.navAt?.(this.px[i], this.pz[i]); if (!nav || !nav.has(tx, tz)) return null; const c = (this.hunt ||= [])[i] ||= { t: 0, path: null, k: 0 }; c.t -= dt;
    if (c.t < 0) { c.t = 0.8 + this.r() * 0.5; if (nav.clear(this.px[i], this.pz[i], tx, tz)) c.path = null; else nav.ask(this.px[i], this.pz[i], tx, tz, p => { c.path = p; c.k = 0; }); }
    if (!c.path) return null; let p = c.path[c.k]; while (p && Math.hypot(p[0] - this.px[i], p[1] - this.pz[i]) < 0.8) p = c.path[++c.k]; return p ?? null;
  }

  // Passa o estado do agente para o modelo completo que está no lugar dele
  dress(i, a, dt, v, pose, st, y) {
    const r = a.root, near = a.dist < 11;
    r.position.set(this.px[i], y, this.pz[i]); r.rotation.y = this.heading[i]; r.scale.setScalar(this.size[i]);
    a.skip = (a.skip ?? 0) + dt;
    if (a.dist > 24 && (cast.frame + i) % 2) return;                 // longe: metade das atualizações
    dt = a.skip; a.skip = 0;
    if (this.strike[i] > 0 && !a.hitting) { a.hitting = true; a.play(v > 0.6 ? 'strike_alto' : 'strike', { speed: 0.55 / STRIKE_TIME, upper: v > 0.6 }); } else if (this.strike[i] <= 0) a.hitting = false;
    const turn = (this.heading[i] - (a.h0 ?? this.heading[i])); a.h0 = this.heading[i];
    const s = AS; s.v = v; s.pose = this.strike[i] > 0 ? POSE.NORMAL : pose; s.down = st === STATE.DOWN; s.flee = st === STATE.FLEE && i % 2 === 0; s.turn = Math.atan2(Math.sin(turn), Math.cos(turn)) / Math.max(dt, 1e-3); s.size = this.size[i]; s.idle = this.idle?.[i] || undefined; s.carry = !!this.looks[i].jar; a.setScroll(!!this.scroll[i] && near);
    const f = this.world.focus; a.lookAt = near && f && pose !== POSE.KNEEL && Math.hypot(f.x - this.px[i], f.z - this.pz[i]) < 4.5 ? (a.eye ||= new THREE.Vector3()).set(f.x, f.y + 1.6, f.z) : null;
    a.update(dt, s); a.late(dt, { near, ground: near && !s.down ? cast.groundFn(this.world) : null, swing: this.strike[i] > 0 });
  }
}
const AS = { dir: 1 };
