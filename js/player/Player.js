// Controlador do jogador (a "Testemunha"): terceira pessoa com corrida, pulo, golpe de cajado,
// montarias (jumento, cavalo, camelo), barco, furtividade e câmera que desvia de paredes.
import { valor } from '../core/Opcoes.js';
import * as THREE from 'three';
import { makeFigure, POSE, HAND, COVER } from '../characters/Humanoid.js';
import { cast } from '../characters/People.js';
import { clamp } from '../core/Noise.js';
import { ANDAR } from './ajustes.js';

const RADIUS = 0.4;
const STRIKE = 0.55;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Player {
  constructor(scene, camera, input) {
    this.scene = scene;
    this.camera = camera;
    this.input = input;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.yaw = Math.PI;
    this.pitch = 0.3;
    this.dist = 6;
    this.vy = 0;
    this.air = false;
    this.boat = null;
    this.boatSpeed = 0;
    this.mount = null;
    this.cart = null;         // carro que o jogador conduz
    this.inside = false;      // câmera nos olhos do condutor (V)
    this.frozen = false;
    this.phase = 0;
    this.amp = 0;
    this.strikeT = 0;
    this.stun = 0;
    this.fall = 0;
    this.knock = new THREE.Vector3();
    this.shake = 0;
    this.speedMul = 1;
    this.onStrike = null;     // chamado no instante em que o cajado acerta
    this.onStep = null;
    this.lookIdle = 0;

    // A Testemunha: rosto jovem, sem barba, pele morena clara, túnica curta e cajado de viajante
    this.model = makeFigure({ robe: 0x8a6a48, skin: 0xc4906a, hood: 0x5d6b8a, face: 'youth', cover: COVER.NONE, mantle: 1, hand: HAND.STAFF });
    this.anim = this.model.userData.human;
    this.anim.auto = false; this.anim.solo = true;
    this.actor = null;        // modelo completo, quando os arquivos terminam de carregar
    this.boardT = 0;          // subindo ou descendo de montaria/carro
    this.model.rotation.order = 'YXZ';
    scene.add(this.model);
    this.camTarget = new THREE.Vector3();
    this.camPos = new THREE.Vector3();
    this._d = new THREE.Vector3(); this._t = new THREE.Vector3();
  }

  spawn(world, x, z, heading = 0) {
    this.world = world;
    this.boat = null; this.salto = null; this.presoT = 0;
    this.mount = null; this.leaveCart(false);
    this.stun = 0; this.fall = 0; this.vy = 0; this.air = false; this.strikeT = 0;
    this.vel.set(0, 0, 0); this.knock.set(0, 0, 0);
    this.pos.set(x, world.heightAt(x, z), z);
    this.heading = heading;
    this.yaw = heading + Math.PI;
    this.dist = 6;
    this.model.visible = !this.firstPerson; if (this.firstPerson) this.pitch = 0.05;
    this.animate(0);
    this.updateCamera(1, true);
  }

  snapCamera() { this.updateCamera(1, true); }

  enterBoat(boatObj) {
    if (this.cart) this.leaveCart(false); else this.dismount();
    this.boat = boatObj;
    this.boatSpeed = 0;
    this.pos.copy(boatObj.position);
    this.heading = boatObj.rotation.y + Math.PI / 2;
    this.dist = 13;
  }

  exitBoat(x, z) {
    this.boat = null;
    this.pos.set(x, this.world.heightAt(x, z), z);
    this.dist = 6;
  }

  // Transição animada entre o chão e o assento: o corpo vai de onde estava até o lugar novo
  board(clip, time) {
    if (!this.actor) return;
    this.boardFrom = this.model.position.clone(); this.boardH = this.model.rotation.y;
    this.boardLen = this.boardT = time;
    this.actor.play(clip, { speed: (this.actor.action(clip)?.getClip().duration ?? time) / time });
  }
  settle(dt) {
    if (this.boardT <= 0) return;
    this.boardT = Math.max(0, this.boardT - dt);
    const m = this.model, k = 1 - this.boardT / this.boardLen, e = k * k * (3 - 2 * k), up = Math.sin(k * Math.PI) * 0.22;
    m.position.set(this.boardFrom.x + (m.position.x - this.boardFrom.x) * e, this.boardFrom.y + (m.position.y - this.boardFrom.y) * e + up, this.boardFrom.z + (m.position.z - this.boardFrom.z) * e);
    m.rotation.y = this.boardH + wrap(m.rotation.y - this.boardH) * Math.min(1, e * 1.6);
  }

  ride(animal) {
    this.board('mount', 0.75);
    this.mount = animal;
    animal.graze = 0;
    this.pos.copy(animal.pos);
    this.heading = animal.heading;
    this.dist = Math.max(this.dist, 7.5);
    this.vel.set(0, 0, 0); this.air = false; this.vy = 0;
  }

  drive(cart) { document.body.classList.add('driving');
    this.board('mount', 0.85); this.cart = cart; cart.held = true;
    this.heading = cart.heading; this.dist = Math.max(this.dist, 9); this.vel.set(0, 0, 0); this.air = false; this.vy = 0; this.strikeT = 0;
  }
  leaveCart(anim = true) { document.body.classList.remove('driving');
    const c = this.cart; if (!c) return;
    const fast = Math.abs(c.speed) > 4, s = Math.sin(c.heading), k = Math.cos(c.heading); if (anim && !fast) this.board('dismount', 0.7);
    this.cart = null; c.held = false; c.body.throttle = 0; this.headScale(1); this.dist = 6; if (!this.world) return;
    const seat = c.seat().clone(); this.pos.set(seat.x, this.world.heightAt(seat.x, seat.z), seat.z);
    for (const q of [1, -1]) for (const e of [1.75, 2.3]) {   // desce pelo lado livre
      const x = seat.x + k * q * e, z = seat.z - s * q * e, [rx, rz] = this.world.resolve(x, z, RADIUS);
      if (Math.hypot(rx - x, rz - z) < 0.15 && !this.world.groundAt(x, z).deep && Math.abs(this.world.heightAt(x, z) - c.pos.y) < 1.6) { this.pos.set(x, this.world.heightAt(x, z), z); return; }
    }
  }
  headScale(k) { this.actor?.bones.Head.scale.setScalar(k); }

  // Carro: W anda, S freia e recua, A/D viram, Espaço trava as rodas, Shift apressa os animais
  updateCart(dt) {
    const inp = this.input, c = this.cart, b = c.body, mv = this.frozen || this.boardT > 0.2 ? { x: 0, y: 0 } : inp.moveVector(), k = this.ctl ||= {};
    k.turn = -mv.x; k.throttle = mv.y > 0.08 ? mv.y : 0; k.brake = 0; k.whip = inp.running() ? 1 : 0;
    if (mv.y < -0.08) { if (b.v > 0.4) k.brake = Math.min(1, -mv.y * 0.75); else k.throttle = mv.y; }
    if (!this.frozen && inp.down(' ')) { k.brake = 1; k.throttle = Math.max(0, k.throttle) * 0.2; } if (this.frozen) k.brake = 1;
    c.update(dt, k, true);
    this.presoT = !this.frozen && !c.broken && Math.abs(k.throttle) > 0.3 && Math.abs(b.v) < 0.25 && c.toca ? this.presoT + dt : Math.max(0, this.presoT - dt * 2); c.toca = false;
    if (this.presoT > ANDAR.presoCarro) { this.presoT = 0; if (c.solta()) this.onSolto?.(c); }
    if (b.hit > 1.2) { this.shake = Math.max(this.shake, Math.min(0.5, b.hit * 0.06)); this.onCrash?.(b.hit, c); }
    this.pos.copy(c.pos); this.heading = b.heading; this.vel.set(Math.sin(b.heading) * b.v, 0, Math.cos(b.heading) * b.v);
    this.moving = Math.abs(b.v) > 0.3; this.speedNow = Math.abs(b.v); this.crouching = false;
    const a = c.animals[0], n = Math.floor(a.phase / Math.PI); if (n !== this.hoofN && this.moving) { this.hoofN = n; this.onHoof?.(b.v > 6); this.onWheel?.(Math.abs(b.v), b.slip); }
    if (inp.hit('v')) { this.inside = !this.inside; if (this.inside) { this.yaw = b.heading + Math.PI; this.pitch = 0.08; } }
    // câmera acompanha o carro; olhar em volta com o mouse suspende por um instante
    const dh = wrap(b.heading - (this.cartH ?? b.heading)); this.cartH = b.heading;
    if (this.inside) this.yaw += dh; else if (this.lookIdle > 0.9 && b.v > 0.8) this.yaw += wrap(b.heading + Math.PI - this.yaw) * Math.min(1, dt * (1.3 + Math.min(1.6, b.v * 0.18)));
  }

  dismount() {
    if (this.cart) return this.leaveCart();
    const a = this.mount;
    if (!a) return;
    const fast = a.speed > 5;
    if (!fast) this.board('dismount', 0.6);
    this.mount = null;
    a.speed = 0;
    // Desce pelo lado livre
    for (const s of [1, -1, 0]) {
      const x = a.pos.x + Math.cos(a.heading) * 1.2 * s, z = a.pos.z - Math.sin(a.heading) * 1.2 * s;
      const [rx, rz] = this.world.resolve(x, z, RADIUS);
      if (Math.hypot(rx - x, rz - z) < 0.1 && !this.world.groundAt(x, z).deep) { this.pos.set(x, this.world.heightAt(x, z), z); break; }
    }
    this.dist = 6;
  }

  attack() {
    if (this.strikeT > 0 || this.stun > 0 || this.boat || this.mount || this.cart || this.frozen) return false;
    this.strikeT = STRIKE; this.struck = false;
    this.actor?.play(this.speedNow > 1.2 ? 'strike_alto' : 'strike', { upper: this.speedNow > 1.2 });
    return true;
  }

  // Leva um empurrão; com force alta, cai no chão
  hurt(dir, force = 3) {
    this.knock.set(Math.sin(dir) * force, 0, Math.cos(dir) * force);
    this.shake = Math.max(this.shake, 0.35);
    if (force > 5) { this.dismount(); this.stun = 1.6; } else if (!this.mount && !this.cart && this.strikeT <= 0) this.actor?.play('hit', { upper: this.speedNow > 1.2 });
  }

  update(dt, t) {
    const inp = this.input;
    const moved = Math.abs(inp.mouseDX) + Math.abs(inp.mouseDY) > 0;
    const sens = this.world?.lookSensitivity ?? 1;
    this.yaw -= inp.mouseDX * 0.0032 * sens * valor.olhar();
    this.pitch = clamp(this.pitch + inp.mouseDY * 0.0026 * sens * valor.olhar() * valor.vertical(), -0.35, 1.2);
    this.dist = clamp(this.dist + inp.wheel * 0.8, 3, this.boat ? 24 : 16);
    this.lookIdle = moved ? 0 : this.lookIdle + dt;
    this.stun = Math.max(0, this.stun - dt);

    if (this.boat) this.updateBoat(dt, t);
    else if (this.cart) this.updateCart(dt);
    else if (this.mount) this.updateRide(dt);
    else if (!this.frozen) this.updateWalk(dt);
    else { this.vel.set(0, 0, 0); this.moving = false; }

    if (this.strikeT > 0) {
      this.strikeT -= dt;
      if (!this.struck && this.strikeT < STRIKE * 0.5) { this.struck = true; this.onStrike?.(); }
    }
    if (!this.boat) this.animate(dt);
    this.updateCamera(dt, false, t);
  }

  // Move com colisão e bloqueio de degraus/água; devolve o solo
  slide(nx, nz, radius) {
    const w = this.world, y = this.pos.y, lim = this.air ? 0.45 : ANDAR.degrau;
    [nx, nz] = w.resolve(nx, nz, radius);
    let g = w.groundAt(nx, nz);
    const bad = q => q.h - y > lim || q.deep;
    if (bad(g)) {
      const gx = w.groundAt(nx, this.pos.z), gz = w.groundAt(this.pos.x, nz);
      if (!bad(gx)) { nz = this.pos.z; g = gx; }
      else if (!bad(gz)) { nx = this.pos.x; g = gz; }
      else { nx = this.pos.x; nz = this.pos.z; g = w.groundAt(nx, nz); this.blockedNow = true; }
    }
    this.pos.x = nx; this.pos.z = nz;
    return g;
  }

  gravity(g, dt, jump) {
    if (jump && (!this.air || this.beira > 0)) { this.vy = jump; this.air = true; this.pulo = this.beira = 0; }
    if (this.air || g.h < this.pos.y - 0.35) {
      this.air = true;
      this.vy -= ANDAR.gravidade * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= g.h) { this.pos.y = g.h; const alto = this.vy * this.vy / (2 * ANDAR.gravidade); if (this.vy < -9) this.shake = Math.max(this.shake, 0.15); this.vy = 0; this.air = false; if (alto > ANDAR.quedaLivre) { this.stun = Math.max(this.stun, 0.9); this.shake = 0.4; this.onQueda?.(alto); } }
    } else { this.vy = 0; this.pos.y += (g.h - this.pos.y) * Math.min(1, dt * 18); }
  }

  // Mureta, banca ou cerca baixa no caminho da corrida: devolve onde o pé cai do outro lado
  mureta(dx, dz) {
    const w = this.world, p = this.pos; let baixa = 0;
    for (let d = 0.3; d <= ANDAR.larguraMureta; d += 0.3) {
      const x = p.x + dx * d, z = p.z + dz * d, h = w.barreira(x, z, RADIUS); if (h > ANDAR.mureta) return null;
      if (h > 0) { baixa = Math.max(baixa, h); continue; }
      if (!baixa) { if (d > 0.9) return null; continue; }
      const [rx, rz] = w.resolve(x, z, RADIUS); if (Math.abs(rx - x) + Math.abs(rz - z) > 0.01) return null;
      const g = w.groundAt(x, z); return g.deep || Math.abs(g.h - p.y) > 1 ? null : { x0: p.x, y0: p.y, z0: p.z, x, y: g.h, z, alto: baixa + 0.25, t: 0, T: ANDAR.tempoMureta + d * 0.05 };
    }
    return null;
  }
  passaMureta(dt) {
    const s = this.salto, k = Math.min(1, (s.t += dt) / s.T); this.air = k < 1; this.vy = 0;
    this.pos.set(s.x0 + (s.x - s.x0) * k, s.y0 + (s.y - s.y0) * k + s.alto * 4 * k * (1 - k), s.z0 + (s.z - s.z0) * k);
    this.moving = true; this.crouching = false; if (k >= 1) this.salto = null;
  }

  updateWalk(dt) {
    if (this.salto) return this.passaMureta(dt);
    const inp = this.input;
    const mv = this.stun > 0 || this.boardT > 0.15 ? { x: 0, y: 0 } : inp.moveVector();
    const crouch = inp.crouching();
    const run = inp.running() && !crouch;
    const slow = this.strikeT > 0 ? 0.45 : 1;
    const speed = (crouch ? ANDAR.agachado : run ? ANDAR.corrida : ANDAR.passo) * this.speedMul * slow;
    // Direção relativa à câmera
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx;
    const dx = (fx * mv.y + rx * mv.x) * speed, dz = (fz * mv.y + rz * mv.x) * speed;
    const gain = Math.hypot(dx, dz) > Math.hypot(this.vel.x, this.vel.z), rate = (this.air ? ANDAR.noAr : gain ? (run ? ANDAR.arranqueCorrendo : ANDAR.arranque) : ANDAR.freio) * dt;
    const ex = dx - this.vel.x, ez = dz - this.vel.z, el = Math.hypot(ex, ez), q = el > 1e-4 ? Math.min(1, Math.max(rate / el, this.air ? 0 : dt * 6)) : 0;
    this.vel.x += ex * q; this.vel.z += ez * q;
    this.knock.multiplyScalar(Math.exp(-dt * 5));
    // Pulo apertado um pouco antes de tocar o chão, ou logo depois de sair da beirada, ainda vale
    this.pulo = inp.hit(' ') ? ANDAR.memoriaPulo : (this.pulo ?? 0) - dt; this.beira = this.air ? (this.beira ?? 0) - dt : ANDAR.tolerancia;
    const ax = this.pos.x, az = this.pos.z, ay = this.pos.y; this.blockedNow = false;
    const g = this.slide(this.pos.x + (this.vel.x + this.knock.x) * dt, this.pos.z + (this.vel.z + this.knock.z) * dt, RADIUS);
    this.gravity(g, dt, this.pulo > 0 && this.stun <= 0 && !crouch ? ANDAR.pulo : 0);
    // Correndo e barrado: passa por cima do que é baixo, ou salta o degrau alto
    const pede = Math.hypot(dx, dz);
    if (run && pede > 4 && !this.air && this.stun <= 0 && this.strikeT <= 0 && this.knock.lengthSq() < 0.5) {
      const ux = dx / pede, uz = dz / pede, andou = (this.pos.x - ax) * ux + (this.pos.z - az) * uz;
      this.barrado = andou < pede * dt * 0.4 ? (this.barrado ?? 0) + dt : 0;
      if (this.barrado > 0.08) {
        this.barrado = 0; this.salto = this.mureta(ux, uz);
        if (this.salto) { this.heading = Math.atan2(ux, uz); this.speedNow = pede; return; }
        const d = this.world.groundAt(ax + ux * 0.6, az + uz * 0.6); if (!d.deep && d.h - ay > ANDAR.degrau && d.h - ay <= ANDAR.mureta) { this.vy = Math.sqrt(2 * ANDAR.gravidade * (d.h - ay + 0.3)); this.air = true; }
      }
    } else this.barrado = 0;

    const hv = Math.hypot(this.vel.x, this.vel.z);
    if (this.strikeT > 0 && mv.x === 0 && mv.y === 0) this.heading += wrap(this.yaw + Math.PI - this.heading) * Math.min(1, dt * 14);
    else if (hv > 0.2) { const w = wrap(Math.atan2(this.vel.x, this.vel.z) - this.heading), r = (hv > 4 ? 7 : 10) * dt; this.heading += Math.max(-r, Math.min(r, w * Math.min(1, dt * 14))); }
    this.crouching = crouch;
    this.moving = hv > 0.3;
    this.speedNow = hv;
  }

  // Montaria: acelera, freia e vira com peso; o rumo segue a câmera/joystick
  updateRide(dt) {
    const inp = this.input, a = this.mount, sp = a.spec;
    const mv = this.frozen ? { x: 0, y: 0 } : inp.moveVector();
    const top = inp.running() ? sp.max : sp.trot * 1.25;
    const len = Math.hypot(mv.x, mv.y);
    let target = 0, turn = 0;
    if (len > 0.1) {
      const want = this.yaw + Math.PI - Math.atan2(mv.x, mv.y);
      const diff = wrap(want - this.heading);
      if (mv.y < -0.5 && a.speed < 1 && Math.abs(mv.x) < 0.3) target = -1.6;                // recua
      else if (mv.y < -0.5 && Math.abs(mv.x) < 0.3) target = 0;
      else { turn = diff; target = top * len * (Math.abs(diff) > 1.6 ? 0.35 : 1 - 0.35 * Math.abs(diff) / 1.6); }
    }
    const rate = (2.6 - 1.2 * Math.min(1, a.speed / sp.max)) * (a.speed < 0.5 ? 0.9 : 1);
    this.heading += clamp(turn, -rate * dt, rate * dt);
    a.speed += clamp(target - a.speed, -(target < a.speed ? 9 : 0) * dt, sp.max * 0.55 * dt);
    this.pos.y = a.pos.y; this.blockedNow = false;
    const px = this.pos.x, pz = this.pos.z;
    const g = this.slide(px + Math.sin(this.heading) * a.speed * dt, pz + Math.cos(this.heading) * a.speed * dt, 0.6);
    const real = Math.hypot(this.pos.x - px, this.pos.z - pz) / Math.max(dt, 1e-4);
    if (a.speed > 3 && real < a.speed * 0.35) { if (a.speed > 7) this.shake = 0.25; a.speed *= 0.4; }
    this.gravity(g, dt, inp.hit(' ') && a.speed > 2 && a.species !== 'camelo' ? 6 : 0);
    a.pos.copy(this.pos); a.heading = this.heading;
    const beat = Math.sin(a.phase * 2); a.place(dt);
    if (a.speed > 0.8 && !this.air && beat * Math.sin(a.phase * 2) < 0) this.onHoof?.(a.speed > 6);
    // A câmera se alinha sozinha atrás da montaria quando o jogador não mexe no olhar
    if (this.lookIdle > 1.2 && a.speed > 2 && mv.y > 0.3) this.yaw += wrap(this.heading + Math.PI - this.yaw) * Math.min(1, dt * 1.1) * (Math.abs(mv.x) > 0.3 ? 0.4 : 1);
    this.vel.set(Math.sin(this.heading) * a.speed, 0, Math.cos(this.heading) * a.speed);
    this.moving = a.speed > 0.3; this.speedNow = Math.abs(a.speed); this.crouching = false;
  }

  // Veste o modelo completo assim que ele carrega
  dress() {
    if (this.actor || !cast.ready) return;
    this.actor = cast.make('jovem', { robe: 0xc9b48a, hood: 0x48587a, hand: HAND.STAFF, tone: 1 });
    this.actor.fresh = true; this.model.add(this.actor.root); this.anim.vestida = true;
  }
  pose3d(dt) {
    const a = this.actor, m = this.model, s = this.st ||= { size: 1 };
    const cart = this.cart, seated = !!this.mount || !!cart;
    s.v = seated || this.boat || this.frozen ? 0 : this.moving ? this.speedNow : 0;
    s.dir = 1; s.pose = this.boat ? (this.pose ?? POSE.NORMAL) : cart ? cart.pose() : seated ? POSE.RIDE : this.strikeT > 0 ? POSE.NORMAL : this.pose ?? POSE.NORMAL;
    s.air = this.air && !seated && !this.boat && this.boardT <= 0 && this.pos.y - this.world.heightAt(this.pos.x, this.pos.z) > 0.12; s.vy = this.vy; s.crouch = !!this.crouching && !seated; s.down = this.stun > 0.4 && !seated;
    s.gallop = this.mount ? clamp((this.mount.speed - this.mount.spec.trot) / (this.mount.spec.trot * 0.5), 0, 1) : 0; s.beat = this.mount ? this.mount.phase : null;
    const dh = wrap(this.heading - (this.h0 ?? this.heading)); this.h0 = this.heading; s.turn = dt > 0 ? dh / dt : 0;
    a.lookAt = this.lookTarget ?? null; a.setLod(0);
    m.updateMatrixWorld(true);
    a.update(dt, s);
    const flat = !seated && !this.boat && !s.air && !s.down && this.boardT <= 0;
    a.late(dt, { near: true, ground: flat ? this.ground ||= (x, z) => this.world.heightAt(x, z) : null, swing: this.strikeT > 0, reins: cart && this.boardT <= 0 ? cart.hands() : null });
    if (this.actor.staff) this.actor.staff.visible = !cart;
    this.headScale(cart && this.inside ? 0.001 : 1);
  }

  animate(dt) {
    this.dress();
    const m = this.model, h = this.anim, a = this.mount;
    if (this.cart) {
      m.scale.setScalar(1); this.cart.sit(m, this.actor?.hip ?? 0.93); h.pose = this.cart.pose(); h.amp = 0; h.k = 0;
      if (this.actor) { this.settle(dt); this.pose3d(dt); } return;
    }
    if (a) {
      const bob = Math.abs(Math.sin(a.phase)) * 0.05 * Math.min(1, a.speed / 1.6);
      m.position.copy(a.pos); m.position.y += a.spec.seat - 0.84 + bob;
      m.position.x -= Math.sin(a.heading) * 0.06; m.position.z -= Math.cos(a.heading) * 0.06;
      m.rotation.set(-a.tilt * 0.4 + Math.min(0.22, a.speed * 0.016), a.heading, 0);
      m.scale.setScalar(1);
      h.pose = this.strikeT > 0 ? POSE.STRIKE : POSE.RIDE; h.amp = 0; h.phase = a.phase;
      if (h.pose === POSE.STRIKE) h.pose = POSE.RIDE;
      h.k = 0;
      if (this.actor) { m.rotation.x = -a.tilt * 0.5; m.position.y += 0.02; this.settle(dt); this.pose3d(dt); }
      return;
    }
    const v = this.moving ? this.speedNow : 0;
    this.amp += (Math.min(1.15, v / (this.crouching ? 1.8 : 3.4)) - this.amp) * Math.min(1, dt * 10);
    if (this.air) this.amp += (0.9 - this.amp) * Math.min(1, dt * 8);
    const before = Math.sin(this.phase);
    this.phase += dt * (this.air ? 1 : (3.4 + v * 1.35) * Math.min(1, v));
    if (v > 0.5 && !this.air && before * Math.sin(this.phase) < 0) this.onStep?.(v);
    this.fall += ((this.stun > 0.4 ? 1 : 0) - this.fall) * Math.min(1, dt * 8);
    m.position.copy(this.pos); m.position.y += this.fall * 0.18;
    m.rotation.set(-this.fall * 1.5 + Math.min(0.16, v * 0.02) * (1 - this.fall) + (this.crouching ? 0.28 : 0), this.heading, 0);
    m.scale.set(1, this.crouching ? 0.82 : 1, 1);
    h.phase = this.phase; h.amp = this.amp;
    h.pose = this.strikeT > 0 ? POSE.STRIKE : (this.pose ?? POSE.NORMAL);
    h.k = this.strikeT > 0 ? 1 - this.strikeT / STRIKE : 0;
    if (this.actor) { m.position.copy(this.pos); m.rotation.set(0, this.heading, 0); m.scale.setScalar(1); this.settle(dt); this.pose3d(dt); }
  }

  updateBoat(dt, t) {
    const inp = this.input, b = this.boat, w = this.world;
    const mv = inp.moveVector();
    this.boatSpeed += (mv.y * (inp.running() ? 9 : 5.5) - this.boatSpeed) * Math.min(1, dt * 0.8);
    this.heading -= mv.x * dt * 0.8 * (0.3 + Math.min(1, Math.abs(this.boatSpeed) / 3));
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let nx = b.position.x + fx * this.boatSpeed * dt, nz = b.position.z + fz * this.boatSpeed * dt;
    // Barco só navega em água com profundidade
    if (w.heightAt(nx, nz) > w.water.level - 0.8) { this.boatSpeed *= -0.3; nx = b.position.x; nz = b.position.z; }
    const B = w.bounds - 5;
    nx = clamp(nx, -B, B); nz = clamp(nz, -B, B);
    const y = w.water.heightAt(nx, nz);
    const yF = w.water.heightAt(nx + fx * 3, nz + fz * 3), yB = w.water.heightAt(nx - fx * 3, nz - fz * 3);
    const yL = w.water.heightAt(nx + fz * 1.2, nz - fx * 1.2), yR = w.water.heightAt(nx - fz * 1.2, nz + fx * 1.2);
    b.position.set(nx, y - 0.3, nz);
    b.rotation.set(0, 0, 0);
    b.rotateY(this.heading - Math.PI / 2);
    b.rotateZ(Math.atan2(yF - yB, 6));
    b.rotateX(Math.atan2(yR - yL, 2.4));
    this.pos.set(nx, y, nz);
    this.model.position.set(nx - fx * 2.2, y + 0.25, nz - fz * 2.2);
    this.model.rotation.set(0, this.heading, 0);
    this.model.scale.set(1, 1, 1);
    this.anim.pose = POSE.NORMAL; this.anim.amp = 0; this.anim.k = 0;
    this.speedNow = Math.abs(this.boatSpeed);
    this.dress(); if (this.actor) this.pose3d(dt);
    if (b.userData.sail) b.userData.sail.scale.x = 1 + Math.sin(t * 3) * 0.05;
  }

  updateCamera(dt, snap = false) {
    if (this.firstPerson) { // interiores: nos olhos de André
      this.pitch = clamp(this.pitch, -0.9, 0.9); const p = this.pitch, x = this.pos.x, y = this.pos.y + 1.62, z = this.pos.z; this.camera.position.set(x, y, z);
      this.camera.lookAt(x - Math.sin(this.yaw) * Math.cos(p), y - Math.sin(p), z - Math.cos(this.yaw) * Math.cos(p)); this.camTarget.set(x, y, z); this.camD = 3; return;
    }
    if (this.cart && this.inside && this.boardT <= 0) {
      const c = this.cart, b = c.body, e = c.seat(this._t), h = b.heading; e.y += c.standing ? 1.62 : 0.80; e.x += Math.sin(h) * 0.10; e.z += Math.cos(h) * 0.10;
      this.camera.position.copy(e); this.pitch = clamp(this.pitch, -0.7, 0.9); const p = this.pitch + b.pitch * -0.6;
      this.camera.lookAt(e.x - Math.sin(this.yaw) * Math.cos(p), e.y - Math.sin(p), e.z - Math.cos(this.yaw) * Math.cos(p)); this.camTarget.set(this.pos.x, this.pos.y + 1.6, this.pos.z); this.camD = 3; return;
    }
    const look = this.camTarget, w = this.world, want = this._t, dir = this._d;
    const eye = this.boat ? 2 : this.cart ? 1.9 : this.mount ? this.mount.spec.seat + 0.85 : this.crouching ? 1.25 : 1.6;
    want.set(this.pos.x, this.pos.y + eye, this.pos.z);
    // Personagem levemente à esquerda do centro, para enxergar o caminho
    if (!this.boat) { want.x += Math.cos(this.yaw) * 0.35; want.z -= Math.sin(this.yaw) * 0.35; }
    if (snap) look.copy(want); else look.lerp(want, Math.min(1, dt * 14));
    const cp = Math.cos(this.pitch);
    dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    let d = this.dist + (this.cart ? Math.min(3, Math.abs(this.cart.speed) * 0.28) : 0);
    if (w) {
      d = w.clearance(look.x, look.y, look.z, dir.x, dir.y, dir.z, d);
      // Não entra em carro nem animal parado atrás do jogador
      const h2 = Math.hypot(dir.x, dir.z); if (h2 > 0.3) for (const m of w.movers) {
        if (m.owner === this.cart && m.owner || m.owner === this.mount && m.owner) continue; const mx = m.x - look.x, mz = m.z - look.z; if (mx * mx + mz * mz > 90) continue;
        const ux = dir.x / h2, uz = dir.z / h2, s = mx * ux + mz * uz, q = m.r + 0.35, p2 = mx * mx + mz * mz - s * s; if (s < q || p2 > q * q) continue;
        const e = (s - Math.sqrt(q * q - p2)) / h2; if (e > 0.6 && e < d && look.y + dir.y * e < this.pos.y + 2.4) d = Math.max(0.9, e);
      }
      // Encurta diante de encostas
      for (let k = 1; k <= 6; k++) {
        const s = d * k / 6, gy = w.heightAt(look.x + dir.x * s, look.z + dir.z * s) + 0.35;
        if (look.y + dir.y * s < gy && look.y + dir.y * s < gy - 1.2) { d = Math.max(1.2, d * (k - 1) / 6); break; }
      }
    }
    // Aproxima rápido (obstáculo), afasta devagar
    this.camD = snap ? d : (this.camD ?? d) + (d - (this.camD ?? d)) * Math.min(1, dt * (d < this.camD ? 20 : 4));
    const c = this.camera.position;
    c.copy(look).addScaledVector(dir, this.camD);
    if (w) {
      const gh = w.heightAt(c.x, c.z) + 0.45;
      if (c.y < gh) c.y = gh;
      if (w.water && c.y < w.water.level + 0.6) c.y = w.water.level + 0.6;
    }
    this.camPos.copy(c);
    if (this.shake > (this.shake0 ?? 0) + 0.05) this.input.vibra(Math.min(1, this.shake * 1.6)); this.shake0 = this.shake;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const s = Math.min(1, this.shake) * 0.3 * valor.tremor();
      c.x += (Math.random() - 0.5) * s;
      c.y += (Math.random() - 0.5) * s;
    }
    // Leve abertura de campo em alta velocidade
    const fast = this.mount?.speed ?? this.cart?.speed ?? 0, fov = 60 + Math.min(12, Math.max(0, fast - 5) * 1.5) * valor.tremor();
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(look);
  }
}
