// Física dos carros puxados por animais. Sem Three.js: roda igual no jogo e nos testes (tests/fisica.mjs).
//
// Corpo no plano (posição, rumo, velocidade ao longo e de lado, giro) com passo fixo de 1/120 s, mais molas por roda para a
// caixa. Forças ao longo do carro: tração dos animais (limitada pela força no arranque e pela potência em velocidade), gravidade
// na ladeira, rolamento, ar e freio. De lado: a aderência das rodas segura até um limite; além dele o carro desliza.
// Unidades: kg, m, s, N. slope > 0: a frente está mais alta.
export const G = 9.81, STEP = 1 / 120;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);

export class CartBody {
  // d: dados de assets/vehicles/lista.json · animalMass: kg por animal
  constructor(d, { animalMass = 300, load = 0 } = {}) {
    this.d = d; this.mass = d.massa + load; this.total = this.mass + d.hitch.length * animalMass;
    this.wheels = d.rodas.map(([name, x, y, z, r]) => ({ name, x, z, r, spin: 0, h: 0, comp: 0, front: /_F/.test(name) }));
    this.four = this.wheels.length > 2;
    this.zRear = Math.min(...this.wheels.map(w => w.z)); this.base = this.four ? d.eixo[2] - this.zRear : d.hitch[0][2];   // o que gira em torno de quê
    this.x = 0; this.z = 0; this.y = 0; this.heading = 0; this.v = 0; this.side = 0; this.yaw = 0; this.steer = 0; this.vy = 0;
    this.heave = 0; this.heaveV = 0; this.pitch = 0; this.pitchV = 0; this.roll = 0; this.rollV = 0; this.gp = 0; this.gr = 0;
    this.throttle = 0; this.brake = 0; this.turn = 0; this.whip = 0; this.parked = true; this.damage = 0; this.air = false; this.slip = 0; this.acc = 0; this.hit = 0; this.stamina = 1;
    this.mu = 0.62; this.surface = 1;                       // aderência e resistência do piso (1 estrada, maior fora dela)
  }
  place(x, z, heading, ground) { Object.assign(this, { x, z, heading, v: 0, side: 0, yaw: 0, steer: 0, vy: 0, air: false }); this.y = this.support(ground).y; const s = this.support(ground); this.gp = this.pitch = s.pitch; this.gr = this.roll = s.roll; }

  // Altura e inclinação do plano que toca as rodas
  support(ground) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading); let f = 0, r = 0, L = 0, R = 0, n = 0;
    for (const w of this.wheels) { w.h = ground(this.x + w.x * c + w.z * s, this.z - w.x * s + w.z * c); if (w.x > 0) L += w.h; else R += w.h; if (w.front) f += w.h; else r += w.h; n++; }
    const half = n / 2, width = Math.abs(this.wheels[0].x) * 2; L /= half; R /= half;
    let pitch;
    if (this.four) pitch = Math.atan2(f / 2 - r / 2, this.base);
    else { const q = this.d.hitch[0][2]; pitch = Math.atan2(ground(this.x + s * q, this.z + c * q) - (L + R) / 2, q); }   // o varal apoia nos animais
    return { y: (L + R) / 2, pitch, roll: Math.atan2(L - R, width) };
  }

  // Avança dt. collide(x, z) -> [x, z] corrigidos (ou nulo)
  update(dt, ground, collide = null) {
    this.acc += Math.min(dt, 0.1); this.hit = 0;
    while (this.acc >= STEP) { this.acc -= STEP; this.tick(STEP, ground, collide); }
  }
  // Força que os animais conseguem fazer agora
  pull(v) { const k = (1 - 0.55 * this.damage) * (0.55 + 0.45 * this.stamina); return Math.min(this.d.tracao, this.d.potencia * (1 + 0.6 * this.whip) / Math.max(0.6, Math.abs(v))) * k; }

  tick(dt, ground, collide) {
    const d = this.d, m = this.total, sup = this.support(ground), slope = sup.pitch, N = m * G * Math.cos(slope), on = !this.air;
    const top = d.vmax * (this.whip > 0.5 ? 1 : 0.62), broken = this.damage >= 1;
    // ---- ao longo
    let F = 0;
    const grav = -m * G * Math.sin(slope), roll = 0.022 * this.surface * (1 + 2.2 * this.damage), rollF = roll * N;
    if (on) {
      F += grav - 0.9 * this.v * Math.abs(this.v);
      const wild = this.v > 0 ? this.v - d.vmax : -this.v - 2.6; if (wild > 0) F -= sgn(this.v) * wild * m * 2.4;   // os animais não deixam disparar
      const th = this.parked || broken ? 0 : this.throttle;
      if (th > 0) { const over = clamp((top * th - this.v) / 1.2, 0, 1); F += this.pull(this.v) * th * over; }
      else if (th < 0) F -= d.tracao * 0.38 * -th * clamp((1.3 + this.v) / 0.5, 0, 1);             // recuo, devagar
      this.stamina = clamp(this.stamina + dt * (this.whip > 0.5 && th > 0.5 ? -0.035 : 0.05), 0, 1);
      // o que só resiste: rolamento, freio e os animais fincando os pés. Nunca inverte o movimento nem empurra o carro parado
      let hold = rollF + this.brake * this.mu * 0.8 * N + (this.parked ? this.mu * 0.9 * N : 0);
      if (!th && !this.parked && this.v > 0) hold += d.tracao * 0.30;                               // sem comando, seguram a descida
      if (broken) hold += 0.25 * N;
      if (Math.abs(this.v) < 0.02 && Math.abs(F) <= hold) { this.v = 0; F = 0; }
      else { const lim = Math.abs(this.v) * m / dt + (sgn(F) === -sgn(this.v) ? 0 : Math.abs(F)); F -= (sgn(this.v) || sgn(F)) * Math.min(hold, lim); }
    }
    const a = F / m, v0 = this.v; this.v += a * dt;
    if (v0 && sgn(v0) !== sgn(this.v) && on && Math.abs(grav) < rollF + (this.brake || this.parked ? 1e9 : 0)) this.v = 0;
    this.accel = (this.accel ?? 0) + (a - (this.accel ?? 0)) * Math.min(1, dt * 10);
    // ---- direção: os animais viram a frente e o resto segue
    const maxS = (this.four ? 0.62 : 0.80) / (1 + Math.max(0, Math.abs(this.v) - 2) * 0.27);
    // os animais não fecham a curva além do que o carro aguenta, a não ser açoitados ou freando de repente
    const safe = Math.atan((this.whip > 0.5 || this.brake > 0.5 ? 1.35 : 0.8) * this.mu * G * this.base / Math.max(1, this.v * this.v));
    this.steer += clamp(this.turn * Math.min(maxS, safe) - this.steer, -1.9 * dt, 1.9 * dt);
    const want = this.v * Math.tan(this.steer) / this.base, grip = this.mu * G * (this.brake > 0.5 && Math.abs(this.v) > 2 ? 0.55 : 1) * (on ? 1 : 0);
    this.yaw += clamp(want - this.yaw, -7 * dt, 7 * dt) * (on ? 1 : 0.1);
    this.heading += this.yaw * dt;
    // no referencial do carro, girar joga a velocidade para fora; a aderência traz de volta até o limite
    this.side += this.v * this.yaw * dt;
    const need = this.side, can = grip * dt; this.side -= clamp(need, -can, can);
    this.slip = clamp(Math.abs(this.side) / 2, 0, 1); if (Math.abs(this.side) > 0.5) this.v -= sgn(this.v) * Math.min(Math.abs(this.v), this.slip * 2.2 * dt);
    // ---- posição e batidas. Lado positivo aponta para fora da curva
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    let nx = this.x + (s * this.v - c * this.side) * dt, nz = this.z + (c * this.v + s * this.side) * dt;
    if (collide) {
      const q = collide(nx, nz, this.heading);
      if (q) {
        const px = q[0] - nx, pz = q[1] - nz, l = Math.hypot(px, pz);
        if (l > 1e-5) {
          const ux = px / l, uz = pz / l, vx = s * this.v - c * this.side, vz = c * this.v + s * this.side, into = -(vx * ux + vz * uz);
          if (into > 0) {
            const e = 1.12, bx = vx + ux * into * e, bz = vz + uz * into * e; this.v = bx * s + bz * c; this.side = -(bx * c - bz * s); this.yaw *= 0.6;
            if (into > this.hit) this.hit = into;
            if (into > 1.6) { this.damage = Math.min(1, this.damage + (into - 1.6) ** 1.35 * 0.030 * Math.min(1.6, 700 / this.mass)); this.pitchV -= into * 0.16; this.rollV += (ux * c - uz * s) * into * 0.12; }
          }
          nx = q[0]; nz = q[1];
        }
      }
    }
    this.x = nx; this.z = nz;
    // ---- vertical: apoiado, acompanha o chão; se o chão some, cai
    const n = this.support(ground), dy = (n.y - this.y) / dt;
    if (this.air || n.y < this.y - 0.30) { this.air = true; this.vy -= G * dt; this.y += this.vy * dt; if (this.y <= n.y) { this.y = n.y; this.air = false; if (this.vy < -3) { this.heaveV += this.vy * 0.5; this.damage = Math.min(1, this.damage + (-this.vy - 3) * 0.05); this.hit = Math.max(this.hit, -this.vy * 0.5); } this.vy = 0; } }
    else { this.y = n.y; this.vy = clamp(dy, -4, 1.5); }
    // ---- caixa sobre molas: arfa, inclina e pende para fora nas curvas
    const k = 90, z = 11, lat = this.v * this.yaw, h = d.cm;
    const tp = clamp(-this.accel * h * 0.018, -0.09, 0.09), tr = clamp(lat * h * 0.016, -0.13, 0.13);
    this.gp += (n.pitch - this.gp) * Math.min(1, dt * 16); this.gr += (n.roll - this.gr) * Math.min(1, dt * 16);
    const bump = clamp(dy, -3, 3) * Math.min(1, Math.abs(this.v) / 3);
    this.heaveV += (-k * this.heave - z * this.heaveV - (bump - (this.b0 ?? bump)) * 14) * dt; this.b0 = bump; this.heave = clamp(this.heave + this.heaveV * dt, -0.10, 0.10);
    this.pitchV += (-k * (this.pitch - this.gp + tp) - z * this.pitchV) * dt; this.pitch += this.pitchV * dt;
    this.rollV += (-k * (this.roll - this.gr - tr) - z * this.rollV) * dt; this.roll += this.rollV * dt;
    for (const w of this.wheels) { const e = this.v + (w.x > 0 ? -1 : 1) * this.yaw * Math.abs(w.x) * 1; w.spin += (this.brake > 0.8 && Math.abs(this.v) > 1.5 ? 0.15 : 1) * e / w.r * dt; w.comp = this.heave; }
  }
}
