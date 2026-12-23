// Carros do mundo aberto: estacionados nas vilas, conduzidos por moradores nas estradas e o do jogador.
import * as THREE from 'three';
import { Cart, setLanterns } from './Cart.js';
import { models } from '../world/Models.js';
import { TOWNS, ROADS, roadAt, roadDist } from '../sandbox/geography.js';
import { TUNE } from '../sandbox/config.js';
import { POSE } from '../characters/Humanoid.js';
import { figure } from '../world/Builders.js';
import { PIGMENTS, SKIN_TONES } from '../world/Materials.js';

const pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Jeito de conduzir: parte da velocidade de trote, reação (s), distância de folga, desvio na pista
export const TEMPER = {
  calmo: { v: 0.72, react: 0.25, gap: 3, sway: 0.05 },
  apressado: { v: 1.25, react: 0.15, gap: 1.6, sway: 0.1, passes: true },
  distraido: { v: 0.85, react: 0.8, gap: 1.8, sway: 0.55 },
};
const SHOUT = { apressado: ['Abram caminho!', 'Saia da estrada!', 'Tenho pressa, homem!'], calmo: ['Com calma, amigo.', 'Passe, eu espero.', 'A paz! Pode ir.'], distraido: ['Opa! Não vi você.', 'Hã? Ah, desculpe!', 'Eu estava contando as tâmaras…'] };
const LANE = 1.55;
const NPC = [['raeda', 0], ['carroca', 1], ['carroca', 3], ['carro_boi', 1], ['biga', 0], ['carroca', 5], ['raeda', 5], ['carroca', 4]];
const PARKED = [['jerusalem', 'carroca'], ['jerusalem', 'raeda'], ['cesareia', 'biga'], ['cesareia', 'raeda'], ['jerico', 'carroca'], ['cafarnaum', 'carroca'], ['belem', 'carroca'], ['sicar', 'carroca'], ['nazare', 'carro_boi']];

export class Traffic {
  constructor(sb) {
    this.sb = sb; this.world = sb.world; this.ctx = sb.ctx; this.carts = []; this.drivers = []; this.leaving = []; this.t = 0;
    if (!models.ready) return;
    this.rough = (x, z) => clamp((roadDist(x, z) - 2.5) / 6, 0, 1); this.wet = () => sb.wet ?? 0;
    for (const [id, kind] of PARKED) { const q = this.spotNear(TOWNS[id]); if (q) this.add(kind, ...q, { owner: 'morador' }); }
    const c = sb.save.cart; if (c && models.info[c.kind]) { this.own = this.add(c.kind, c.x, c.z, c.h, { paint: c.paint, owner: 'eu' }); this.own.body.damage = Math.min(0.99, c.damage || 0); this.own.wear(); }
    const n = this.world.grassScale > 0.6 ? NPC.length : 4;
    for (let i = 0; i < n; i++) this.addDriver(NPC[i][0], ROADS[NPC[i][1]], ['calmo', 'apressado', 'distraido', 'calmo', 'apressado', 'calmo'][i % 6]);
  }
  add(kind, x, z, h, o = {}) { const c = new Cart(this.world, kind, x, z, h, o); c.rough = this.rough; c.wet = this.wet; this.carts.push(c); return c; }
  remove(c) { c.unblock?.(); c.dispose(); this.carts = this.carts.filter(q => q !== c); this.drivers = this.drivers.filter(q => q.cart !== c); }
  freeAt(kind, x, z, h, me = null) { // cabe um carro aqui?
    const d = models.info[kind], w = this.world, F = d.hitch[0][2];
    for (const dz of [-1.2, 0, F * 0.5, F]) { const cx = x + Math.sin(h) * dz, cz = z + Math.cos(h) * dz, [a, b] = w.resolve(cx, cz, 1.05, me); if (Math.hypot(a - cx, b - cz) > 0.02 || w.groundAt(cx, cz).deep) return false; }
    return !this.carts.some(c => c !== me && Math.hypot(c.pos.x - x, c.pos.z - z) < 6);
  }
  // Vaga ao lado da estrada, dentro da vila (ou a mais próxima de um ponto)
  spotNear(t, kind = 'raeda', R = t.R) {
    let best = null, bd = 1e9; const [px, pz] = t.plaza ?? [t.x, t.z];
    for (const r of ROADS) for (let s = 8; s < r.total - 8; s += 4) {
      const [x, z, h] = roadAt(r, s), d = Math.hypot(x - px, z - pz); if (d > R * 0.95 || d >= bd) continue;
      for (const q of [1, -1]) { const X = x + Math.cos(h) * q * 4.1, Z = z - Math.sin(h) * q * 4.1; if (roadDist(X, Z) > 3.6 && this.freeAt(kind, X, Z, h)) { best = [X, Z, h]; bd = d; break; } }
    }
    return best;
  }
  addDriver(kind, road, temper) {
    const s = 20 + Math.random() * (road.total - 40), cart = this.add(kind, 0, 0, 0, { owner: 'condutor', load: kind === 'carroca' ? 120 : 0 });
    const f = figure({ detail: 0.6, robe: pick(PIGMENTS), skin: pick(SKIN_TONES), hood: pick(PIGMENTS), face: kind === 'biga' ? 'youth' : pick(['man', 'elder', 'man']), long: 0, tone: 0.9 + Math.random() * 0.2 }), hm = f.userData.human; hm.auto = false; hm.pose = cart.pose(); this.world.add(f); cart.driver = f;
    if (kind === 'raeda' || (kind === 'carroca' && Math.random() < 0.6)) { const g = figure({ detail: 0.6, robe: pick(PIGMENTS), skin: pick(SKIN_TONES), hood: pick(PIGMENTS), face: pick(['woman', 'man']), tone: 1 }); g.userData.human.auto = false; g.userData.human.pose = POSE.SIT; this.world.add(g); cart.passengers.push(g); }
    const q = { cart, road, s, dir: Math.random() < 0.5 ? 1 : -1, temper, ...TEMPER[temper], delay: 0, seen: 9, wait: 0, off: LANE, far: true, stuck: 0, scare: 0, told: 0, ph: Math.random() * 9 }; this.drivers.push(q); this.onRoad(q); return q;
  }
  lane(q, s) { const [x, z, h] = roadAt(q.road, s), f = q.dir > 0 ? h : h + Math.PI; return [x - Math.cos(f) * q.off, z + Math.sin(f) * q.off, f]; }
  onRoad(q) { const [x, z, f] = this.lane(q, q.s); q.cart.place(x, z, f); q.stuck = 0; }

  // Carro que dá para usar daqui
  near(pos, R = 2.7) { let b = null, bd = R; for (const c of this.carts) { if (this.ctx.player.cart === c) continue; const s = c.seat(new THREE.Vector3()), d = Math.min(Math.hypot(s.x - pos.x, s.z - pos.z), Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z)); if (d < bd && Math.abs(c.pos.y - pos.y) < 2.5) { bd = d; b = c; } } return b; }
  label(c) { return c.broken ? `${c.name}: roda quebrada (${this.ctx.input.nome('e')} conserta)` : c.driver ? 'Tomar as rédeas (isso é furto)' : c.owner === 'eu' || c.rented || c.taken ? `Conduzir: ${c.name}` : `Levar: ${c.name} (tem dono)`; }
  enter(c) {
    const sb = this.sb, p = this.ctx.player; if (p.stun > 0) return false;
    if (c.driver) { // o condutor desce assustado
      const f = c.driver, q = this.drivers.find(d => d.cart === c), s = c.heading, k = c.seat(new THREE.Vector3()); this.drivers = this.drivers.filter(d => d !== q); c.driver = null;
      [f, ...c.passengers].forEach((o, i) => { const x = k.x - Math.cos(s) * (1.9 + i * 0.3), z = k.z + Math.sin(s) * (1.9 + i * 0.3) - i, [a, b] = this.world.resolve(x, z, 0.4); o.position.set(a, this.world.heightAt(a, b), b); o.rotation.set(0, Math.atan2(k.x - a, k.z - b), 0); const h = o.userData.human; h.pose = POSE.STARTLE; h.reins = null; this.leaving.push({ o, t: 2.4 + i * 0.4 }); }); c.passengers = [];
      sb.say('Condutor', pick(['Ladrão! Levaram o meu carro!', 'Guardas! Guardas!', 'Devolva! É o meu sustento!'])); this.ctx.audio.voice?.();
    }
    p.drive(c); this.ctx.audio.sfx?.('neigh', c.d.especie);
    if (c.owner !== 'eu' && !c.rented && !c.taken) { c.taken = true; this.ctx.toast(sb.crime('steal', p.pos) ? `Alguém viu você levar: ${c.name}!` : 'Ninguém viu… mas o carro tem dono.'); }
    else if (!c.taken || c.owner === 'eu') sb.tried('carro');
    if (!sb.save.met.carro) { sb.save.met.carro = 1; sb.hud.say('', (i => i.isTouch ? 'Direcional para cima anda, para baixo freia. Pular trava as rodas, Correr apressa, Chamar grita.' : `${i.device === 'controle' ? 'Analógico anda, freia e vira' : 'W anda · S freia e recua'} · ${i.nome(' ')} trava as rodas · ${i.nome('shift')} apressa · ${i.nome('v')} muda a câmera · ${i.device === 'controle' ? i.nome('attack') : 'Q'} grita · ${i.nome('f')} desce`)(this.ctx.input), 9000); }
    return true;
  }
  shout() { // a "buzina" do século I
    const p = this.ctx.player, c = p.cart; if (!c || this.horn > 0) return; this.horn = 1.2; this.ctx.audio.voice?.(); this.ctx.audio.sfx?.('neigh', c.d.especie); this.sb.say('Você', pick(['Eia! Abram caminho!', 'Olhem o carro!', 'Cuidado aí na frente!']));
    this.warn = { x: p.pos.x, z: p.pos.z, h: p.heading, t: 1.6 }; for (const q of this.drivers) if (Math.hypot(q.cart.pos.x - p.pos.x, q.cart.pos.z - p.pos.z) < 16) q.aside = 4;
  }

  drivePast(q, dt) { // decide o comando do condutor
    const c = q.cart, b = c.body, p = this.ctx.player, w = this.world, sb = this.sb, F = c.d.hitch[0][2] + 1.1, s = Math.sin(b.heading), k = Math.cos(b.heading);
    // onde estou na estrada
    const [x0, z0, h] = roadAt(q.road, q.s); q.s = clamp(q.s + (b.x - x0) * Math.sin(h) + (b.z - z0) * Math.cos(h), 0, q.road.total);
    if (q.s < 12 && q.dir < 0) q.dir = 1; if (q.s > q.road.total - 12 && q.dir > 0) q.dir = -1;
    const want0 = q.aside > 0 ? LANE + 1.2 : q.pass > 0 ? -LANE : LANE + Math.sin(this.t * 0.35 + q.ph) * q.sway; q.aside = (q.aside ?? 0) - dt; q.pass = (q.pass ?? 0) - dt; q.off += (want0 - q.off) * Math.min(1, dt * 0.9);
    const [tx, tz] = this.lane(q, clamp(q.s + q.dir * (F + 2.5 + b.v * 0.9), 0, q.road.total)), ang = wrap(Math.atan2(tx - b.x, tz - b.z) - b.heading);
    let v = c.d.vmax * 0.5 * q.v * (q.scare > 0 ? 1.9 : 1) * (1 - 0.6 * Math.min(1, Math.abs(ang) * 1.1)); q.scare -= dt;
    // o que há à frente
    let block = 1e9, who = null; const look = F + q.gap + Math.max(0, b.v) * 1.5, see = (x, z, r, o) => { const dx = x - b.x, dz = z - b.z, f = dx * s + dz * k; if (f < F - 0.8 || f > look + 2) return; const l = Math.abs(dx * k - dz * s); if (l < 0.95 + r && f - r - F < block) { block = f - r - F; who = o; } };
    if (p.cart !== c) see(p.pos.x, p.pos.z, 0.4, 'jogador'); for (const m of w.movers) if (m.owner !== c) see(m.x, m.z, m.r * 0.8, m);
    for (const cr of sb.crowds) if (!cr.asleep) for (let i = 0; i < cr.count; i++) if (cr.state[i] < 8 && Math.abs(cr.px[i] - b.x) < 14 && Math.abs(cr.pz[i] - b.z) < 14) see(cr.px[i], cr.pz[i], 0.35, 'povo');
    if (block < 1e8) { q.seen += dt; if (q.seen > q.react) v = Math.min(v, Math.max(0, block - q.gap * 0.5) * 0.9); q.delay += b.v < 0.4 ? dt : 0; } else { q.seen = 0; q.delay = Math.max(0, q.delay - dt * 2); }
    q.told -= dt;
    if (who === 'jogador' && q.delay > 0.9 && q.told < 0) { q.told = 9; sb.say(q.temper === 'apressado' ? 'Condutor apressado' : 'Condutor', pick(SHOUT[q.temper])); this.ctx.audio.voice?.(); }
    if (q.passes && who?.owner && who.v > -0.2 && Math.cos((who.h ?? 0) - b.heading) > 0.5 && q.pass <= 0 && !this.drivers.some(o => o !== q && o.road === q.road && o.dir !== q.dir && Math.abs(o.s - q.s) < 45)) q.pass = 7;
    q.wait -= dt; if (q.wait > 0) v = 0;
    if (b.v < 0.2 && q.ctl?.throttle > 0.1 && q.wait <= 0) q.stuck += dt; else q.stuck = Math.max(0, q.stuck - dt * 2);
    const m = q.ctl ||= {}; m.turn = clamp(ang * 2.1, -1, 1); m.whip = q.scare > 0 || v > c.d.vmax * 0.62 ? 1 : 0; m.throttle = v < 0.1 ? 0 : clamp(v / (c.d.vmax * (m.whip ? 1 : 0.62)), 0.12, 1); m.brake = v < 0.1 ? 0.8 : b.v > v + 0.7 ? 0.45 : 0;
    if (q.stuck > 2.5) { q.back = 2.2; q.stuck = 0; }
    if (q.back > 0) { q.back -= dt; m.throttle = -1; m.turn *= -1; m.brake = 0; q.lost = (q.lost ?? 0) + dt; if (q.lost > 9 && Math.hypot(b.x - p.pos.x, b.z - p.pos.z) > 70) { q.lost = 0; this.onRoad(q); } } else q.lost = Math.max(0, (q.lost ?? 0) - dt * 0.2);
    return m;
  }

  update(dt) {
    if (!models.ready) return;
    const p = this.ctx.player, sb = this.sb, w = this.world, night = sb.night ?? 0; this.t += dt; this.horn = (this.horn ?? 0) - dt; if (this.warn && (this.warn.t -= dt) < 0) this.warn = null;
    setLanterns(night); w.movers.length = 0; w.warn = this.warn;
    for (const c of this.carts) { c.away = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z); if (c.away < 120) w.movers.push(...c.circles); }
    for (const q of sb.travel ?? []) if (q.a.group.visible) w.movers.push(Object.assign(q.mv ||= { r: 0.6, owner: q.a }, { x: q.a.pos.x, z: q.a.pos.z, v: q.a.speed, h: q.a.heading }));
    for (const q of this.drivers) {
      const c = q.cart, near = c.away < 175; c.setVisible(near);
      if (!near) { q.far = true; q.s += q.dir * c.d.vmax * 0.42 * q.v * dt; if (q.s < 12) q.dir = 1; if (q.s > q.road.total - 12) q.dir = -1; const [x, z, f] = this.lane(q, q.s); c.pos.set(x, 0, z); c.body.x = x; c.body.z = z; c.body.heading = f; continue; }
      if (q.far) { q.far = false; this.onRoad(q); }
      const b = c.body; q.skip = (q.skip ?? 0) + dt; if (c.away > 80 && Math.floor(this.t * 30 + q.ph) % 2) continue; const e = q.skip; q.skip = 0;   // longe: metade dos quadros
      c.setLod(c.away < 32 ? 0 : 1); c.update(e, c.broken ? null : this.drivePast(q, e), true);
      if (b.hit > 1.2 && q.told < 6) { q.told = 10; q.wait = 3; if (c.away < 25) sb.say('Condutor', pick(['Olhe a minha roda!', 'Por acaso é cego?', 'Quem vai pagar por isto?'])); }
      const f = c.driver, h = f.userData.human; c.sit(f); h.reins = c.lod === 0 ? c.hands() : null; c.passengers.forEach((g, i) => { c.sit(g, 0.93, i + (c.kind === 'raeda' ? 2 : 1)); });
    }
    for (const c of this.carts) {
      if (c.driver || c === p.cart) continue; const near = c.away < 190; c.setVisible(near); if (!near) continue; c.setLod(c.away < 32 ? 0 : 1);
      const still = !c.debris.length && c.settled && c.away > 6; if (still && c.away > 45) continue; c.update(dt, null, c.away < 45); c.settled = c.body.v === 0 && Math.abs(c.body.side) < 0.01;
    }
    for (const c of this.carts) { // a multidão contorna o que está parado
      const still = !c.driver && c !== p.cart && c.body.v === 0; if (still && !c.unblock) { const n = Object.values(sb.navs ?? {}).find(q => q.has(c.body.x, c.body.z)); if (n) { c.update(0, null, false); c.unblock = n.block(c.circles); } } else if (!still && c.unblock) { c.unblock(); c.unblock = null; }
    }
    if (p.cart) { p.cart.setVisible(true); p.cart.setLod(0); p.cart.settled = false; }
    // quem foi tirado do carro: susto, depois vai embora
    this.leaving = this.leaving.filter(q => { q.t -= dt; const h = q.o.userData.human; if (q.t < 0 && h.pose === POSE.STARTLE) h.pose = POSE.POINT; if (q.t < -4) { h.pose = POSE.NORMAL; h.v = 2.6; q.a ??= q.o.rotation.y + Math.PI; const [x, z] = w.resolve(q.o.position.x + Math.sin(q.a) * 2.6 * dt, q.o.position.z + Math.cos(q.a) * 2.6 * dt, 0.4); q.o.position.set(x, w.heightAt(x, z), z); q.o.rotation.y = q.a; } if (q.t < -9 && Math.hypot(q.o.position.x - p.pos.x, q.o.position.z - p.pos.z) > 45) { w.root.remove(q.o); return false; } return true; });
  }
  save() { const c = this.own; return c ? { kind: c.kind, x: c.pos.x, z: c.pos.z, h: c.heading, paint: c.paint, damage: c.body.damage } : this.sb.save.cart ?? null; }
  buy(kind) { if (this.own) { if (this.ctx.player.cart === this.own) this.ctx.player.dismount(); this.remove(this.own); } this.own = this.deliver(kind, { owner: 'eu' }); this.sb.save.cart = this.save(); return this.own; }
  rent(kind) { const c = this.deliver(kind, { owner: 'morador' }); if (c) c.rented = true; return c; }
  deliver(kind, o) { const p = this.ctx.player.pos, q = this.spotNear({ x: p.x, z: p.z, R: 60 }, kind) ?? [p.x + 3, p.z, 0]; return this.add(kind, ...q, o); }
}
