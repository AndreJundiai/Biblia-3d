// O dia dos moradores. Cada um escolhe tarefas conforme a hora, a idade e o que há livre na vila:
// passear, conversar em dupla, sentar, ler, trabalhar num ofício, buscar água, comprar, ir para casa.
import { POSE } from '../characters/Humanoid.js';
import { STATE } from './Crowd.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Peso de cada tarefa ao longo do dia: manhã (6-10h), meio do dia, tarde (15-19h), noite
const PLAN = {
  passear: [3, 2, 3, 2], conversar: [2, 3, 5, 2], sentar: [1, 3, 3, 1], ler: [0.7, 1, 1, 0], chao: [0.4, 1.2, 1, 0.3], trabalhar: [4, 3, 2, 0], agua: [4, 1, 3, 0], comprar: [3, 3, 2, 0], casa: [1, 2, 1.4, 9],
};

export class Routine {
  constructor(crowd, info, nav, env, raining = () => false) {
    Object.assign(this, { c: crowd, info, nav, env, raining }); this.task = new Array(crowd.count).fill(null); this.home = []; this.used = new Set();
    for (let i = 0; i < crowd.count; i++) { const near = info.doors.filter(d => Math.hypot(d.x - crowd.px[i], d.z - crowd.pz[i]) < 50), l = near.length ? near : info.doors; this.home[i] = l.length ? l[Math.floor(crowd.r() * l.length)] : null; }
    for (let i = 0; i < crowd.count; i++) if (crowd.kind[i] === 0 && crowd.r() < 0.6) this.start(i, true);        // o mundo já começa no meio do dia
  }
  part() { const t = this.env.time; return t < 0.23 || t > 0.8 ? 3 : t < 0.42 ? 0 : t < 0.62 ? 1 : 2; }
  who(i) { return this.c.looks[i].face; }

  choose(i) {
    const c = this.c, p = this.part(), rain = this.raining(), f = this.who(i), w = {}; let sum = 0;
    for (const k in PLAN) {
      let v = PLAN[k][p];
      if (k === 'agua') v *= f === 'woman' && this.info.well ? 1.6 : 0; if (k === 'ler') v *= f === 'elder' ? 2.5 : f === 'man' ? 1 : 0.2; if (k === 'sentar') v *= f === 'elder' ? 2 : 1; if (k === 'chao') v *= f === 'youth' ? 2.5 : f === 'elder' ? 1.2 : 0.4; if (k === 'casa' && !this.home[i]) v = 0;
      if (rain) v *= k === 'casa' ? 8 : k === 'sentar' || k === 'ler' || k === 'chao' ? 0 : 0.5;
      if (k === 'trabalhar' && !this.info.work.length) v = 0; w[k] = v; sum += v;
    }
    let q = c.r() * sum; for (const k in w) if ((q -= w[k]) <= 0) return k; return 'passear';
  }
  spot(list) { const free = list.filter(s => !this.used.has(s)); return free.length ? free[Math.floor(this.c.r() * free.length)] : null; }
  release(i) { const t = this.task[i]; if (!t) return; if (t.spot) this.used.delete(t.spot); if (t.mate !== undefined) { const m = this.task[t.mate]; if (m?.mate === i) { m.t = Math.min(m.t, 0.5); m.mate = undefined; } } if (t.jar) this.jar(i, false); this.c.act[i] = 0; this.c.scroll[i] = 0; this.task[i] = null; }
  jar(i, on) { this.c.looks[i].jar = on; this.c.actors?.[i]?.setJar(on); }

  start(i, already = false, kind = this.choose(i)) {
    this.release(i); const c = this.c, r = c.r, I = this.info; let t = { kind, phase: 'go', t: 6 + r() * 10 };
    if (kind === 'conversar') {
      let m = -1, bd = 26; for (let j = 0; j < c.count; j++) if (j !== i && c.kind[j] === 0 && c.state[j] === STATE.WANDER && !this.task[j]?.spot && this.task[j]?.kind !== 'conversar' && !this.task[j]?.jar) { const d = Math.hypot(c.px[i] - c.px[j], c.pz[i] - c.pz[j]); if (d < bd) { bd = d; m = j; } }
      if (m < 0) t.kind = 'passear';
      else { // encontram-se no meio do caminho, de frente um para o outro
        let x = (c.px[i] + c.px[m]) / 2, z = (c.pz[i] + c.pz[m]) / 2; const k = this.nav.near(x, z, 6); if (k >= 0) [x, z] = this.nav.center(k); const a = r() * 6.28, len = 10 + r() * 22;
        this.release(m); const mk = (q, s, e) => ({ kind: 'conversar', phase: 'go', x: x + Math.sin(a) * 0.52 * q, z: z + Math.cos(a) * 0.52 * q, rot: a + (q > 0 ? Math.PI : 0), t: len, mate: s, first: e });
        t = mk(1, m, true); this.task[m] = mk(-1, i, false); this.route(m);
      }
    }
    if (kind === 'sentar' || (kind === 'ler' && r() < 0.6)) { const s = this.spot(I.seats); if (s) Object.assign(t, { spot: s, x: s.x + Math.sin(s.rot) * 0.55, z: s.z + Math.cos(s.rot) * 0.55, rot: s.rot, t: 18 + r() * 40, pose: POSE.SIT, pin: s }); else t.kind = 'passear'; }
    else if (kind === 'ler') Object.assign(t, this.edge(i), { t: 14 + r() * 20, pose: POSE.READ });
    else if (kind === 'chao') Object.assign(t, this.edge(i), { t: 20 + r() * 30, pose: POSE.SIT_GROUND });
    if (kind === 'ler') t.read = true;
    if (kind === 'trabalhar') { const s = this.spot(I.work); if (s) Object.assign(t, { spot: s, x: s.x, z: s.z, rot: s.rot, t: 25 + r() * 45, pose: POSE.WORK }); else t.kind = 'passear'; }
    if (kind === 'comprar') { const s = this.spot(I.stalls); if (s) { const o = (r() - 0.5) * 1.6; Object.assign(t, { spot: s, x: s.fx + Math.cos(s.rot) * o, z: s.fz - Math.sin(s.rot) * o, rot: s.rot + Math.PI, t: 6 + r() * 9, pose: r() < 0.4 ? POSE.POINT : POSE.TALK }); } else t.kind = 'passear'; }
    if (kind === 'agua') { const [x, z] = I.well, a = r() * 6.28; Object.assign(t, { x: x + Math.sin(a) * 1.9, z: z + Math.cos(a) * 1.9, rot: a + Math.PI, t: 5, pose: POSE.WORK, next: 'levar' }); }
    if (kind === 'levar') { const d = this.home[i] ?? this.spot(I.doors); if (d) { this.jar(i, true); Object.assign(t, { jar: true, x: d.x, z: d.z, rot: d.rot + Math.PI, t: 2.5 }); } else t.kind = 'passear'; }
    if (kind === 'casa') { const d = this.home[i]; if (d) Object.assign(t, { x: d.x, z: d.z, rot: d.rot + Math.PI, door: d, t: this.part() === 3 ? 60 + r() * 120 : 18 + r() * 40 }); else t.kind = 'passear'; }
    if (t.kind === 'passear' && t.x === undefined) { const a = c.area; for (let k = 0; k < 8; k++) { const x = a.x + (r() - 0.5) * a.w * 0.8, z = a.z + (r() - 0.5) * a.d * 0.8; if (this.nav.has(x, z) && this.nav.free(this.nav.index(x, z))) { t.x = x; t.z = z; break; } } t.t = r() < 0.5 ? 0 : 2 + r() * 6; if (t.x === undefined) { t.x = c.px[i]; t.z = c.pz[i]; } }
    this.task[i] = t;
    if (already && t.kind !== 'agua' && t.kind !== 'levar') { c.px[i] = t.pin?.x ?? t.x; c.pz[i] = t.pin?.z ?? t.z; c.py[i] = this.nav.world.heightAt(c.px[i], c.pz[i]); if (t.door) this.indoors(i, t.t * c.r()); else { t.phase = 'do'; t.t *= 0.3 + c.r() * 0.7; if (t.rot !== undefined) c.heading[i] = t.rot; if (t.mate !== undefined) { const m = this.task[t.mate], j = t.mate; m.phase = 'do'; m.t = t.t; c.px[j] = m.x; c.pz[j] = m.z; c.py[j] = c.py[i]; c.heading[j] = m.rot; } } }
    else this.route(i);
  }
  // Um canto encostado na parede de alguma casa
  edge(i) { const I = this.info, d = I.doors[Math.floor(this.c.r() * I.doors.length)]; if (!d) return {}; const s = Math.sin(d.rot), k = Math.cos(d.rot), o = (this.c.r() < 0.5 ? -1 : 1) * (1.4 + this.c.r()), x = d.x + o * k - 0.35 * s, z = d.z - o * s - 0.35 * k, q = this.nav.near(x, z, 3); if (q < 0) return {}; const [a, b] = this.nav.center(q); return { x: a, z: b, rot: d.rot }; }
  route(i) { const t = this.task[i], c = this.c; if (!t) return; t.path = null; t.wait = true; this.nav.ask(c.px[i], c.pz[i], t.x, t.z, p => { if (this.task[i] !== t) return; t.wait = false; t.path = p; t.k = 0; if (!p) t.fail = true; }); }
  indoors(i, time) { const c = this.c; c.state[i] = STATE.HOME; c.timer[i] = time; c.act[i] = 0; if (this.part() === 3) (this.slept ||= [])[i] = 1; }

  // Vai se esconder em casa (pânico). Devolve se há para onde ir.
  hide(i, fx, fz) {
    const c = this.c; let best = null, bd = 1e9; for (const d of this.info.doors) { const a = Math.hypot(d.x - c.px[i], d.z - c.pz[i]), b = Math.hypot(d.x - fx, d.z - fz); if (b < a * 0.8 || a > 45) continue; if (a < bd) { bd = a; best = d; } }
    this.release(i); if (!best) return false; this.task[i] = { kind: 'fugir', phase: 'go', x: best.x, z: best.z, rot: best.rot + Math.PI, door: best, t: 14 + c.r() * 16 }; this.route(i); return true;
  }

  // Um passo do agente i. Preenche o alvo em tx/tz e devolve se fica parado.
  step(i, dt) {
    const c = this.c; let t = this.task[i];
    if (c.pause[i] > 0) { c.pause[i] -= dt; return true; }                                     // o jogador puxou conversa
    if (!t) { this.start(i); t = this.task[i]; }
    if (t.kind !== 'casa' && t.kind !== 'fugir' && t.kind !== 'levar' && this.part() === 3 && this.home[i] && ((i * 37) % 100) / 100 < 0.78 && c.r() < dt * 0.12) { this.start(i, false, 'casa'); return true; }
    if (t.phase === 'go') {
      if (t.fail) { this.release(i); return true; } if (t.wait || !t.path) return true;
      let p = t.path[t.k]; while (p && Math.hypot(p[0] - c.px[i], p[1] - c.pz[i]) < (t.k < t.path.length - 1 ? 0.7 : Math.min(1.7, 0.28 + (t.late ?? 0) * 0.35))) p = t.path[++t.k];
      if (p) { // quem não avança (foi empurrado para trás de uma quina, por exemplo) recalcula; se não adianta, muda de ideia
        const m = Math.hypot(c.px[i] - (t.sx ?? 1e9), c.pz[i] - (t.sz ?? 0)); t.sit = (t.sit ?? 0) + dt; if (m > 0.35) { t.sx = c.px[i]; t.sz = c.pz[i]; t.sit = 0; }
        if (t.sit > 1.6) { t.sit = 0; if ((t.tries = (t.tries ?? 0) + 1) > 3) { this.release(i); return true; } this.route(i); return true; }
        c.tx[i] = p[0]; c.tz[i] = p[1]; t.go = (t.go ?? 0) + dt; if (t.k === t.path.length - 1 && Math.hypot(p[0] - c.px[i], p[1] - c.pz[i]) < 2) t.late = (t.late ?? 0) + dt; return false; }
      t.phase = 'turn'; t.s = 0;
    }
    if (t.phase === 'turn') { // vira-se para o lugar e, no banco, senta
      t.s += dt; if (t.rot !== undefined) c.face[i] = t.rot; const q = t.rot === undefined ? 0 : Math.abs(wrap(t.rot - c.heading[i]));
      if (t.pin && t.s > 0.35) { const k = Math.min(1, dt * 5); c.px[i] += (t.pin.x - c.px[i]) * k; c.pz[i] += (t.pin.z - c.pz[i]) * k; c.act[i] = t.pose; }
      if (q < 0.15 && t.s > (t.pin ? 1 : 0.1) || t.s > 2) { t.phase = 'do'; if (t.door) { t.phase = 'enter'; t.s = 0; } } return true;
    }
    if (t.phase === 'enter') { t.s += dt; const s = Math.sin(t.door.rot), k = Math.cos(t.door.rot); c.px[i] -= s * dt * 1.1; c.pz[i] -= k * dt * 1.1; c.glide[i] = 1.1; if (t.s > 0.75) { this.release(i); this.exit ||= []; this.exit[i] = t.door; this.indoors(i, t.t); } return true; }
    // fazendo
    if (t.rot !== undefined) c.face[i] = t.rot; if (t.mate !== undefined) { const m = this.task[t.mate]; if (!m || c.state[t.mate] !== STATE.WANDER) { t.mate = undefined; t.t = Math.min(t.t, 0.8); } else if (m.phase !== 'do' && m.phase !== 'turn') { t.t += dt * 0.5; c.act[i] = 0; return true; } }
    const say = t.mate !== undefined && ((Math.floor(t.t / 3.7) % 2 === 0) === t.first);              // fala um de cada vez
    c.act[i] = t.kind === 'conversar' ? (say ? POSE.TALK : 0) : t.pose ?? 0; c.scroll[i] = t.read ? 1 : 0; if (t.read && t.pin) c.act[i] = POSE.SIT;
    if ((t.t -= dt) <= 0) { const next = t.next; if (next) this.start(i, false, next); else this.release(i); }
    return true;
  }
  // Em casa: sai quando o tempo acaba e já é dia
  inside(i) {
    const c = this.c; if (this.part() !== 3 && this.slept?.[i]) { this.slept[i] = 0; c.timer[i] = Math.min(c.timer[i], c.r() * 25); } if (c.timer[i] > 0) return; if (this.part() === 3 && ((i * 37) % 100) / 100 < 0.78) { (this.slept ||= [])[i] = 1; c.timer[i] = 5 + c.r() * 25; return; }
    const d = this.exit?.[i] ?? this.home[i]; if (d) { c.px[i] = d.x; c.pz[i] = d.z; c.py[i] = this.nav.world.heightAt(d.x, d.z); c.heading[i] = d.rot; } c.vx[i] = c.vz[i] = 0; c.state[i] = STATE.WANDER; this.task[i] = null; this.start(i, false, this.part() === 3 ? 'passear' : undefined);
  }
}
