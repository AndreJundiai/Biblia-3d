// Regras do mundo aberto: suspeita e soldados, salteadores, montarias, viajantes, comércio,
// trabalhos e vida das cidades. Nada aqui é letal: quem cai se levanta.
import { ANDAR } from '../player/ajustes.js';
import { opcoes } from '../core/Opcoes.js';
import * as THREE from 'three';
import { TUNE } from './config.js';
import { TOWNS, ROADS, TRACK, roadAt, roadDist, placeName, jordanX, terraHeight } from './geography.js';
import { townInfo, Jars, GrassField, vines, lampPosts, setGlow } from './towns.js';
import { profile, speak } from './people.js';
import { STORY, nextStory, PARABLES, BARKS, TRY } from './content.js';
import { HUD } from './HUD.js';
import { Crowd, STATE } from '../crowd/Crowd.js';
import { Nav } from '../crowd/Nav.js';
import { Routine } from '../crowd/Routine.js';
import { Animal, SPECIES } from '../characters/Animals.js';
import { makeFigure, POSE, HAND, COVER } from '../characters/Humanoid.js';
import { figure, grassKit, grassTime } from '../world/Builders.js';
import { Traffic } from '../vehicles/Traffic.js';
import { models } from '../world/Models.js';
import { PIGMENTS, SKIN_TONES, wet } from '../world/Materials.js';
import { wetness } from '../characters/People.js';
import { Missoes } from '../missoes/Missoes.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dn = n => `${n} denário${n === 1 ? '' : 's'}`;

export const newSave = () => ({ money: TUNE.startMoney, health: 100, mount: 'jumento', sandals: false, scrolls: [], tried: {}, done: {}, pos: null, time: 0.34, tip: 0, alms: {}, met: {}, people: {}, missoes: {} });
// Quem inicia um trabalho não atende durante uma missão; padeiros, hospedarias e a história atendem
const TRABALHO = /^(carga-|pastor|pesca|vinha|corrida|centuriao|ferido)/;

export class Sandbox {
  static vila(id) { return TOWNS[id]?.name ?? ''; }
  constructor(ctx) {
    this.ctx = ctx; this.world = ctx.world; this.state = ctx.state;
    this.save = Object.assign(newSave(), ctx.state.data.sandbox); ctx.state.data.sandbox = this.save;
    this.health = this.save.health; this.heat = 0; this.lostT = 0; this.hitT = 99; this.job = null; this.waypoint = null;
    this.pois = []; this.animals = []; this.riders = []; this.placeName = ''; this.tick = 0; this.squadT = 0; this.combo = 0;
    this.buildPeople(); this.buildAnimals(); this.buildPlaces(); this.buildTravellers(); this.traffic = new Traffic(this); this.buildMinds();
    this.jars = new Jars(this.world, ctx);
    this.grass = new GrassField(this.world, grassKit, this.world.grassScale ?? 1);
    this.lights = Array.from({ length: this.world.lights ?? 3 }).map(() => { const l = new THREE.PointLight(0xffa050, 0, 20, 1.6); this.world.add(l); return l; });
    this.hud = new HUD(this); this.missoes = new Missoes(this);
    ctx.player.onStrike = () => this.strike();
    ctx.player.onStep = v => ctx.audio.step?.(v); ctx.player.onHoof = h => ctx.audio.hoof?.(h);
    ctx.player.onWheel = (v, slip) => ctx.audio.wheel?.(v, slip); ctx.player.onCrash = (v, c) => this.crash(v, c);
    ctx.player.onQueda = h => { this.hitT = 0; this.health = Math.max(5, this.health - (h - ANDAR.quedaLivre) * ANDAR.danoQueda); ctx.audio.sfx?.('hurt'); };
    ctx.player.onSolto = () => ctx.toast('O carro estava preso e foi posto em lugar livre.');
    ctx.player.speedMul = this.save.sandals ? 1.12 : 1;
    this.world.onUpdate((dt, t) => this.update(dt, t));
  }
  destroy() { this.missoes.vez++; document.body.classList.remove('has-job'); const p = this.ctx.player; p.onStrike = p.onStep = p.onHoof = p.onWheel = p.onCrash = p.onQueda = p.onSolto = null; p.speedMul = 1; wet.value = wetness.value = 0; p.pose = undefined; this.persist(); this.hud.destroy(); document.getElementById('mini').classList.add('hidden'); }
  persist() { const p = this.ctx.player, s = this.save; s.health = Math.max(20, this.health); s.time = this.ctx.env.time; s.cart = this.traffic?.save(); if (!p.mount?.race) s.pos = [p.pos.x, p.pos.z, p.heading]; }
  get stars() { return Math.min(5, Math.ceil(this.heat - 0.001)); }

  // ================================================================ Povo
  buildPeople() {
    const w = this.world; this.crowds = [];
    const strike = c => i => Math.hypot(c.px[i] - this.ctx.player.pos.x, c.pz[i] - this.ctx.player.pos.z) < 2.6 && this.damage(c.kind[i] === 1 ? TUNE.guardDamage : TUNE.banditDamage, c.px[i], c.pz[i], c.kind[i]);
    for (const id in TOWNS) {
      const t = TOWNS[id], R = t.R * 1.35;
      const c = new Crowd(w, { count: Math.round(t.people * (w.grassScale > 0.6 ? 1 : 0.6)), guards: t.guards, area: { x: t.plaza[0], z: t.plaza[1], w: R, d: R }, seed: id.length * 13 + t.people, sleepR: 95, speed: 1.25 });
      c.town = id; c.onStrike = strike(c); this.crowds.push(c);
    }
    this.bandits = new Crowd(w, { count: 6, bandits: 6, area: { x: 172, z: 326, w: 56, d: 40 }, seed: 66, sleepR: 80, speed: 1.1 });
    this.bandits.onStrike = strike(this.bandits); this.bandits.town = null; this.crowds.push(this.bandits);
    this.squad = new Crowd(w, { count: 8, guards: 8, area: { x: 0, z: 0, w: 1, d: 1 }, seed: 5, sleepR: 1e9 });
    this.squad.onStrike = strike(this.squad); this.squad.alive = false; this.squad.state.fill(STATE.GONE); this.crowds.push(this.squad);
  }
  // Navegação e rotina de cada vila (depois de todos os colisores no lugar)
  buildMinds() {
    this.navs = {}; const at = (x, z) => { for (const id in this.navs) if (this.navs[id].has(x, z)) return this.navs[id]; return null; };
    for (const c of this.crowds) { c.navAt = at; if (!c.town) continue; const t = TOWNS[c.town]; this.navs[c.town] = new Nav(this.world, t.x, t.z, t.R * 1.5); }
    for (const c of this.crowds) if (c.town) c.brain = new Routine(c, townInfo[c.town], this.navs[c.town], this.ctx.env, () => this.raining);
  }
  say(name, text) { this.hud.say(name, text); }

  // Conversa rápida com quem está por perto (quando não há nada mais importante)
  extra() {
    const p = this.ctx.player; if (p.mount || p.cart || this.job?.block) return null;
    const hurt = this.traffic.near(p.pos, 3.2); if (hurt && hurt.body.damage > 0.3 && !hurt.driver) return { label: `Consertar: ${hurt.name} (${Math.round(hurt.body.damage * 100)}% de dano)`, action: () => this.repair(hurt) };
    for (const c of this.crowds) {
      if (c.asleep || !c.town) continue;
      const i = c.nearest(p.pos, 2, p.heading, 0.1);
      if (i < 0 || c.kind[i] === 3 || c.state[i] === STATE.FLEE || c.state[i] === STATE.CHASE) continue;
      return { label: c.kind[i] === 1 ? 'Falar com o soldado' : this.known(c, i), action: () => {
        c.pause[i] = 5; c.heading[i] = Math.atan2(p.pos.x - c.px[i], p.pos.z - c.pz[i]); this.ctx.audio.voice?.();
        if (c.kind[i] === 1) return this.say('Soldado', pick(this.stars ? ['Alto! Em nome de César!'] : ['Circulando.', 'Roma mantém a ordem aqui.', 'Contentem-se com o soldo, disse o homem do Jordão… (Lc 3:14)']));
        const night = this.night > 0.6, pool = this.stars ? BARKS.procurado : night && Math.random() < 0.5 ? BARKS.noite : Math.random() < 0.6 ? BARKS[c.town] : BARKS.any;
        const who = profile(c.town, i, c.looks[i].face), mem = this.save.people[who.id] ||= {}, nova = !this.stars && !mem.medo && (mem.n ?? 0) % 3 !== 2 && this.missoes.boato(c.town);
        // O mundo lembra: uma vez a cada três conversas ninguém fala do que você fez
        if (nova && !(mem.ouvi === nova.t)) { mem.ouvi = nova.t; mem.n = (mem.n ?? 0) + 1; if (nova.bom < 0) c.pause[i] = 1; return this.say(`${who.nome}, ${who.idade} anos`, nova.t); }
        this.say(`${who.nome}, ${who.idade} anos`, this.stars ? pick(BARKS.procurado) : speak(who, mem, pick(pool)));
      } };
    }
    return null;
  }

  known(c, i) { const w = profile(c.town, i, c.looks[i].face); return this.save.people[w.id]?.n ? `Falar com ${w.nome}` : 'Cumprimentar'; }
  // Tirar o celular do bolso perto de alguém assusta, e a pessoa lembra
  showPhone() {
    const p = this.ctx.player.pos; let name = null;
    for (const c of this.crowds) if (!c.asleep && c.town) for (let i = 0; i < c.count; i++) if (c.kind[i] === 0 && c.state[i] < STATE.DOWN && Math.hypot(c.px[i] - p.x, c.pz[i] - p.z) < 6) { const w = profile(c.town, i, c.looks[i].face); (this.save.people[w.id] ||= {}).medo = 1; c.pause[i] = 3; c.heading[i] = Math.atan2(p.x - c.px[i], p.z - c.pz[i]); name ??= w.nome; }
    if (name) this.say(name, pick(['Que pedra é essa que brilha?!', 'Há uma lâmpada na sua mão, e não tem fogo!', 'Guarde isso! O que você é?'])); return !!name;
  }
  // ================================================================ Montarias e animais
  buildAnimals() {
    const w = this.world, add = (sp, x, z, o = {}) => { const [a, b] = w.resolve(x, z, 0.8); const an = new Animal(w, sp, a, b, o); Object.assign(an, o); this.animals.push(an); return an; };
    this.add = add;
    this.own = add(this.save.mount, 0, 0, { owned: true, cloth: 0x2f4a7a });
    // Montarias amarradas nas vilas (têm dono: levar é furto)
    for (const [id, list] of Object.entries({ jerusalem: ['jumento', 'cavalo', 'camelo'], cesareia: ['cavalo', 'cavalo', 'jumento'], cafarnaum: ['jumento', 'jumento'], jerico: ['camelo', 'camelo', 'jumento'], sicar: ['jumento'], nazare: ['jumento'], belem: ['jumento'] })) {
      const t = TOWNS[id]; list.forEach((sp, i) => { const a = 2.2 + i * 0.42, q = t.pr - 3.5; add(sp, t.plaza[0] + Math.sin(a) * q, t.plaza[1] + Math.cos(a) * q, { tied: true, heading: a + Math.PI, coat: sp === 'cavalo' ? pick([0x6a3d20, 0x2a1c14, 0xcfc6b8, 0x8a5a30]) : undefined }); });
    }
    // Rebanhos
    for (const [x, z, n, sp, r] of [[-50, 500, 9, 'ovelha', 26], [120, 520, 6, 'ovelha', 22], [90, -250, 7, 'ovelha', 24], [-90, 60, 3, 'boi', 20], [-250, -110, 3, 'boi', 22], [90, -520, 2, 'boi', 14], [300, 240, 4, 'camelo', 26]]) for (let i = 0; i < n; i++) add(sp, x + (Math.random() - 0.5) * r, z + (Math.random() - 0.5) * r, { range: r * 0.7, wild: true });
  }
  placeOwn(x, z) { const o = this.own; o.pos.set(x, this.world.heightAt(x, z), z); o.speed = 0; o.place(0); }
  setMount(sp) { this.trocaMontaria(sp); this.missoes?.sela(); }
  trocaMontaria(sp) { // troca a montaria própria
    const o = this.own, { x, z } = this.ctx.player.pos; if (this.ctx.player.mount === o) this.ctx.player.dismount();
    this.world.root.remove(o.group); this.animals = this.animals.filter(a => a !== o); this.save.mount = sp;
    this.own = this.add(sp, x + 2, z + 1, { owned: true, cloth: 0x2f4a7a });
  }
  nearAnimal() { const p = this.ctx.player.pos; let b = null, bd = 3; for (const a of this.animals) { if (!a.spec.seat || a.wild || a.race || a.carry || a.rider) continue; const d = dist(a.pos, p); if (d < bd) { bd = d; b = a; } } return b; }
  toggleMount() {
    const p = this.ctx.player;
    if (p.cart) { if (Math.abs(p.cart.speed) > 6) this.tried('pular'); return p.dismount(); }
    if (p.mount) { if (p.mount.race) return; const a = p.mount; if (a.speed > 6) this.tried('pular'); p.dismount(); a.home = { x: a.pos.x, z: a.pos.z }; return; }
    const c = this.traffic.near(p.pos), a = this.nearAnimal();
    if (c && !(a && dist(a.pos, p.pos) < 1.6)) { if (c.broken) return this.ctx.toast('A roda se soltou. Conserte com E.'); return this.traffic.enter(c); }
    if (!a || p.stun > 0) return;
    p.ride(a); this.ctx.audio.sfx?.('neigh', a.species);
    if (a.owned) this.tried('montar');
    else if (!a.taken) { a.taken = true; a.tied = false; if (this.crime('steal', p.pos)) this.ctx.toast('Alguém viu você levar o animal!'); else this.ctx.toast('Ninguém viu… mas ele tem dono.'); }
  }
  async repair(c) {
    const p = this.ctx.player; if (this.fixing) return; this.fixing = true; p.frozen = true; p.pose = POSE.WORK; p.heading = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z); const n = c.broken ? 4 : 3;
    for (let i = 0; i < n; i++) { this.ctx.audio.sfx?.('hit'); await this.ctx.wait(700); }
    c.repair(); p.frozen = false; p.pose = undefined; this.fixing = false; this.ctx.audio.chord([0, 4, 7], 0.12); this.ctx.toast(`${c.name}: roda firme e peças no lugar.`); this.tried('conserto');
  }
  crash(v, c) {
    if (this.crashT > this.tick) return; this.crashT = this.tick + 0.35; this.ctx.audio.crash?.(v); const p = this.ctx.player; this.dust(p.pos.x + Math.sin(p.heading) * 1.5, p.pos.z + Math.cos(p.heading) * 1.5);
    if (v > 6) { this.health -= Math.min(30, (v - 5) * 5); this.hitT = 0; if (this.health <= 0) { this.health = 1; p.dismount(); p.stun = 1.8; } }
    if (v > 3) this.missoes.bateu = true;
    if (c.broken) this.say('', `A roda se soltou! Desça (${this.ctx.input.nome('f')}) e conserte o carro (${this.ctx.input.nome('e')}).`);
  }
  async carpenter() {
    const T = this.traffic, P = models.info, s = this.save; let act = null; const own = T.own;
    const buy = k => ({ t: `Comprar ${P[k].nome.toLowerCase()} (${dn(P[k].preco)})`, then: [() => { act = ['buy', k]; }] });
    await this.ctx.say([{ s: 'Carpinteiro de carros', t: own ? `A sua ${own.name.toLowerCase()} foi bem feita. Quer trocar por outra?` : 'Roda boa se faz com madeira seca e paciência. O que você precisa?', choices: [...['carroca', 'biga', 'raeda'].filter(k => k !== own?.kind && s.money >= P[k].preco).map(buy).slice(0, 2), ...(s.money >= TUNE.rent ? [{ t: `Alugar uma carroça por hoje (${dn(TUNE.rent)})`, then: [() => { act = ['rent', 'carroca']; }] }] : []), { t: s.money < TUNE.rent ? 'Só estou olhando (carroça: 35 denários; aluguel: 4)' : 'Hoje não' }] }]);
    if (!act) return; this.money(-(act[0] === 'buy' ? P[act[1]].preco : TUNE.rent)); const c = T[act[0]](act[1]); this.ctx.toast(`${c.name} esperando por você ao lado da estrada (ponto verde). Suba com F.`); if (act[0] === 'buy') this.tried('carro');
  }
  whistle() {
    const p = this.ctx.player, o = this.own; if (p.cart) return this.traffic.shout(); if (p.mount || o.carry) return;
    this.ctx.audio.sfx?.('whistle'); o.called = 12;
    if (dist(o.pos, p.pos) > 45) { // aparece fora da vista, atrás da câmera
      for (let k = 0; k < 14; k++) { const a = p.yaw + (Math.random() - 0.5) * 1.6, x = p.pos.x + Math.sin(a) * 24, z = p.pos.z + Math.cos(a) * 24, [rx, rz] = this.world.resolve(x, z, 0.8); if (!this.world.groundAt(rx, rz).deep) { this.placeOwn(rx, rz); break; } }
    }
  }

  // ---- Viajantes nas estradas
  buildTravellers() {
    this.travel = [];
    const main = ROADS.slice(0, 6), n = this.world.grassScale > 0.6 ? 10 : 5;
    for (let i = 0; i < n; i++) {
      const road = main[i % main.length], sp = pick(['jumento', 'jumento', 'camelo', 'camelo', 'cavalo']), a = new Animal(this.world, sp, 0, 0, { cloth: pick([0x7a2a1c, 0x2f4a7a, 0xb8743a]) });
      const rider = figure({ detail: 0.6, robe: pick(PIGMENTS), skin: pick(SKIN_TONES), hood: pick(PIGMENTS), face: 'man', long: 0 }); rider.userData.human.auto = false; rider.userData.human.pose = POSE.RIDE; this.world.add(rider);
      a.rider = rider; this.travel.push({ road, a, rider, s: Math.random() * road.total, dir: i % 2 ? 1 : -1, v: SPECIES[sp].trot * (0.55 + Math.random() * 0.3), stop: 0 });
    }
  }
  seat(a, f) { f.position.copy(a.pos); f.position.y += a.spec.seat - 0.84 + Math.abs(Math.sin(a.phase)) * 0.05 * Math.min(1, a.speed); f.rotation.y = a.heading; }
  updateTravellers(dt) {
    const p = this.ctx.player;
    for (const q of this.travel) {
      const near = dist(q.a.pos, p.pos) < 230; q.a.group.visible = q.rider.visible = near;
      const [x0, z0, h] = roadAt(q.road, q.s), face = q.dir > 0 ? h : h + Math.PI;
      // Para se alguém estiver na frente
      const dx = p.pos.x - q.a.pos.x, dz = p.pos.z - q.a.pos.z, d = Math.hypot(dx, dz), ahead = d < 4 && (dx * Math.sin(face) + dz * Math.cos(face)) > 0;
      const v = ahead ? 0 : q.v; q.a.speed += (v - q.a.speed) * Math.min(1, dt * 2);
      if (ahead && !q.told) { q.told = true; if (Math.random() < 0.5) this.say('Viajante', pick(['Dê passagem, amigo!', 'Shalom! Longa é a estrada.', 'Cuidado com o meu animal!'])); } else if (d > 20) q.told = false;
      q.s += q.dir * q.a.speed * dt; if (q.s < 6 || q.s > q.road.total - 6) { q.dir *= -1; q.s = Math.max(6, Math.min(q.road.total - 6, q.s)); }
      const x = x0 + Math.cos(face) * -1.4, z = z0 + Math.sin(face) * 1.4;
      if (near) { q.a.pos.set(x, this.world.heightAt(x, z), z); q.a.heading += wrap(face - q.a.heading) * Math.min(1, dt * 3); q.a.place(dt); this.seat(q.a, q.rider); } else q.a.pos.set(x, 0, z);
    }
  }

  // ================================================================ Tempo: chuva de inverno, chão molhado que seca devagar
  weather(dt) {
    const W = this.sky ||= { rain: 0, goal: 0, t: 200 + Math.random() * 260, bolt: 9 }, env = this.ctx.env;
    if ((W.t -= dt) < 0) { W.goal = W.goal ? 0 : 0.45 + Math.random() * 0.55; W.t = W.goal ? 80 + Math.random() * 90 : 260 + Math.random() * 320; if (W.goal) this.say('', 'Nuvens escuras vêm do mar.', 3500); }
    W.rain += Math.max(-dt * 0.06, Math.min(dt * 0.04, W.goal - W.rain)); const wetGoal = W.rain > 0.05 ? 1 : 0; this.wet = Math.max(0, Math.min(1, (this.wet ?? 0) + (wetGoal ? dt * 0.03 * (0.5 + W.rain) : -dt * 0.007)));
    env.overcast += (Math.min(0.8, W.rain * 1.1 + (W.goal ? 0.25 : 0)) - env.overcast) * Math.min(1, dt * 0.25); this.ctx.rain(Math.max(0, W.rain - 0.05)); wet.value = this.wet; wetness.value = this.wet * (W.rain > 0.05 ? 1 : 0.7);
    this.raining = W.rain > 0.2; if (W.rain > 0.7 && (W.bolt -= dt) < 0) { W.bolt = 12 + Math.random() * 22; this.ctx.lightning(); }
  }
  // ================================================================ Suspeita
  witness(pos, skip = null) {
    for (const c of this.crowds) { if (c.asleep || c === this.bandits) continue; for (let i = 0; i < c.count; i++) { if (c.state[i] >= STATE.DOWN && c !== skip) continue; const d = Math.hypot(c.px[i] - pos.x, c.pz[i] - pos.z); if (d < (c.kind[i] === 1 ? TUNE.guardSeeR : TUNE.witnessR)) return true; } }
    return false;
  }
  crime(kind, pos) {
    if (!this.witness(pos)) return false; const vila = this.crowds.find(c => c.town && Math.hypot(pos.x - TOWNS[c.town].x, pos.z - TOWNS[c.town].z) < TOWNS[c.town].R * 1.3)?.town; if (kind !== 'break') this.missoes.falado(kind === 'trample' ? 'hit' : kind, vila);
    const before = this.stars; this.heat = Math.min(5, this.heat + TUNE.crimes[kind]); this.lostT = 0; this.avista();
    for (const c of this.crowds) if (!c.asleep) c.curiosos(pos, 9, 30);
    if (this.stars > before) this.ctx.audio.sfx?.('alert');
    if (!this.save.met.heat && this.stars) { this.save.met.heat = 1; this.hud.say('', 'Você está sob suspeita. Saia da vista dos soldados até eles desistirem, ou acerte as contas com Zaqueu, em Jericó.', 8000); }
    return true;
  }
  // Os soldados só sabem do último lugar em que alguém viu você
  avista() { const p = this.ctx.player.pos, v = this.visto ||= { x: 0, z: 0 }; v.x = p.x; v.z = p.z; }
  updateHeat(dt) {
    const p = this.ctx.player, st = this.stars;
    if (!st) { if (this.squad.alive && !this.squad.state.some((s, i) => s !== STATE.GONE && Math.hypot(this.squad.px[i] - p.pos.x, this.squad.pz[i] - p.pos.z) < 60)) { this.squad.alive = false; this.squad.state.fill(STATE.GONE); } this.updateRiders(dt, 0); this.heat = Math.max(0, this.heat); return; }
    let seen = false; const busca = this.lostT > 1.5, cone = Math.cos(TUNE.searchCone * Math.PI / 180); if (!this.visto) this.avista(); const range = (TUNE.guardSeeR + st * 5) * (this.missoes.tem('manto') ? 0.85 : 1);
    if (!this.ctx.busy()) for (const c of this.crowds) {
      if (c.asleep || c === this.bandits) continue;
      for (let i = 0; i < c.count; i++) if (c.kind[i] === 1 && c.state[i] < STATE.DOWN) {
        const dx = p.pos.x - c.px[i], dz = p.pos.z - c.pz[i], d = Math.hypot(dx, dz); if (d > range) continue;
        const dir = [dx / d, dz / d], clear = d < 6 || this.world.clearance(c.px[i], c.py[i] + 1.5, c.pz[i], dir[0], (p.pos.y + 1.2 - c.py[i] - 1.5) / d, dir[1], d) >= d;
        // procurando, só enxergam para a frente; na perseguição, já sabem para onde olhar
        if (clear && !(p.crouching && d > 14) && (!busca || d < 5 || (dir[0] * Math.sin(c.heading[i]) + dir[1] * Math.cos(c.heading[i])) > cone)) { seen = true; c.chase(i, this.visto, 4); }
      }
    }
    seen = this.updateRiders(dt, st) || seen;
    if (seen) this.avista();
    this.lostT = seen ? 0 : this.lostT + dt; const v = this.visto, fora = Math.hypot(p.pos.x - v.x, p.pos.z - v.z) > TUNE.searchR;
    if (this.lostT > 1.5 && (this.buscaT = (this.buscaT ?? 0) - dt) < 0) {
      this.buscaT = 0.7; for (const c of this.crowds) if (!c.asleep && c !== this.bandits) for (let i = 0; i < c.count; i++) if (c.kind[i] === 1 && (c.state[i] === STATE.CHASE || c.state[i] === STATE.PATROL && !(c.busca[i] > 0 && Math.hypot(c.px[i] - c.tx[i], c.pz[i] - c.tz[i]) > 1.5)) && Math.hypot(c.px[i] - v.x, c.pz[i] - v.z) < 70) c.procura(i, v.x, v.z, TUNE.searchR);
    }
    if (this.lostT > TUNE.loseTime * (fora ? 0.55 : 1)) { this.heat -= dt / TUNE.decayTime; if (this.heat <= 0) { this.heat = 0; this.tried('fuga'); this.ctx.toast('Os soldados perderam o seu rastro.'); } }
    // Reforços
    this.squadT -= dt;
    if (st >= TUNE.squadAt && this.squadT < 0 && this.lostT < 5) {
      this.squadT = 5; const s = this.squad; s.alive = true; let on = 0;
      for (let i = 0; i < s.count; i++) if (s.state[i] !== STATE.GONE) { if (Math.hypot(s.px[i] - p.pos.x, s.pz[i] - p.pos.z) > 80) s.state[i] = STATE.GONE; else on++; }
      for (let i = 0, add = 2; i < s.count && add && on < st * 2 - 1; i++) if (s.state[i] === STATE.GONE) {
        for (let k = 0; k < 10; k++) { const a = p.yaw + (Math.random() - 0.5) * 2.4, x = p.pos.x + Math.sin(a) * 36, z = p.pos.z + Math.cos(a) * 36, [rx, rz] = this.world.resolve(x, z, 0.5); if (this.world.groundAt(rx, rz).deep || rx !== x || rz !== z) continue; s.px[i] = x; s.pz[i] = z; s.py[i] = this.world.heightAt(x, z); s.hp[i] = 4; s.fall[i] = 0; s.area = { x, z, w: 30, d: 30 }; s.state[i] = STATE.PATROL; s.chase(i, this.visto, 12); on++; add--; break; }
      }
    }
  }
  updateRiders(dt, st) { // cavalaria a partir do nível 4
    const p = this.ctx.player; let seen = false;
    if (st >= TUNE.ridersAt && this.riders.length < 2 && !(this.riderT > 0)) {
      this.riderT = 9; const a = p.yaw + (Math.random() - 0.5), x = p.pos.x + Math.sin(a) * 46, z = p.pos.z + Math.cos(a) * 46;
      if (!this.world.groundAt(x, z).deep) { const h = new Animal(this.world, 'cavalo', x, z, { coat: 0x2a1c14, cloth: 0x8a2418 }), f = figure({ armor: true, skin: 0xb58560 }); f.userData.human.auto = false; f.userData.human.pose = POSE.RIDE; this.world.add(f); this.riders.push({ h, f, cool: 1 }); }
    }
    this.riderT = (this.riderT ?? 0) - dt;
    this.riders = this.riders.filter(r => {
      const d = dist(r.h.pos, p.pos); if ((!st && d > 40) || d > 130) { this.world.root.remove(r.h.group, r.f); return false; }
      const away = r.flee > 0 || !st; r.flee = (r.flee ?? 0) - dt; r.cool -= dt;
      const linha = () => { const e = r.h.pos, dx = (p.pos.x - e.x) / d, dz = (p.pos.z - e.z) / d; return this.world.clearance(e.x, e.y + 2.2, e.z, dx, (p.pos.y + 1.2 - e.y - 2.2) / d, dz, d) >= d; };
      if ((r.vT = (r.vT ?? 0) - dt) < 0) { r.vT = 0.2; r.ve = d < 6 || d < 55 && !(p.crouching && d > 14) && linha(); }
      const v = this.visto ?? p.pos; if (!r.ve && (r.rT = (r.rT ?? 0) - dt) < 0) { r.rT = 4; const a = Math.random() * 6.283, q = Math.random() * TUNE.searchR; r.bx = v.x + Math.sin(a) * q; r.bz = v.z + Math.cos(a) * q; }
      const ax = r.ve || away ? p.pos.x : r.bx, az = r.ve || away ? p.pos.z : r.bz, want = Math.atan2(ax - r.h.pos.x, az - r.h.pos.z) + (away ? Math.PI : 0), q = wrap(want - r.h.heading); r.h.heading += Math.max(-2.2 * dt, Math.min(2.2 * dt, q));
      const top = d < 3 && !away ? 2 : 10.8 * (Math.abs(q) > 1.2 ? 0.45 : 1); r.h.speed += Math.max(-12 * dt, Math.min(6 * dt, top - r.h.speed));
      let x = r.h.pos.x + Math.sin(r.h.heading) * r.h.speed * dt, z = r.h.pos.z + Math.cos(r.h.heading) * r.h.speed * dt; [x, z] = this.world.resolve(x, z, 0.7);
      if (!this.world.groundAt(x, z).deep) { r.h.pos.x = x; r.h.pos.z = z; } r.h.pos.y += (this.world.heightAt(x, z) - r.h.pos.y) * Math.min(1, dt * 12); r.h.place(dt); this.seat(r.h, r.f);
      if (!away && d < 2.6 && r.cool < 0 && !this.ctx.busy()) { r.cool = 2.2; this.damage(p.cart ? 9 : 14, r.h.pos.x, r.h.pos.z, 1); }
      if (r.ve && !away) seen = true; return true;
    });
    return seen && st > 0;
  }

  // ================================================================ Combate
  strike() {
    const p = this.ctx.player, at = { x: p.pos.x + Math.sin(p.heading) * 0.9, z: p.pos.z + Math.cos(p.heading) * 0.9, y: p.pos.y }; let hit = false;
    this.ctx.audio.sfx?.('swing');
    for (const c of this.crowds) {
      if (c.asleep) continue;
      for (let n = 0; n < (c.kind[0] === 3 || c === this.squad ? 2 : 1); n++) {
        const i = c.nearest(at, 1.7, p.heading, -0.1); if (i < 0) break; hit = true;
        this.hitAgent(c, i, p.heading, ++this.combo % 3 === 0 ? 7 : 4);
      }
    }
    for (const r of this.riders) if (dist(r.h.pos, at) < 2.6) { r.flee = 6; hit = true; this.crime('hitGuard', p.pos); }
    const n = this.jars.hit(at, 1.25); if (n) { hit = true; this.jarBreak(n, at); }
    if (hit) { p.shake = Math.max(p.shake, 0.16); this.ctx.audio.sfx?.('hit'); this.ctx.hitstop?.(0.05); }
  }
  hitAgent(c, i, dir, force) {
    const k = c.kind[i], pos = { x: c.px[i], y: 0, z: c.pz[i] }; if (!c.knock(i, dir, force)) return;
    this.dust(pos.x, pos.z);
    if (k === 0) { c.flee(pos, 16); this.say('Morador', pick(['Socorro! Guardas!', 'Está louco?', 'Por que me fere? (Jo 18:23)'])); this.crime('hit', pos); }
    else if (k === 1) { this.heat = Math.max(this.heat, 1); this.crime('hitGuard', pos); }
    else if (k === 3) { this.banditsAngry = 10; if (c.hp[i] === 0) { this.money(2); this.ctx.toast('O salteador largou 2 denários e fugiu.'); this.job?.onBandit?.(); if (c.state.every((s, j) => c.hp[j] === 0)) this.banditRest = 150; } }
  }
  jarBreak(n, at) { this.ctx.audio.sfx?.('jar'); if (Math.random() < 0.4) { this.money(1); } else if (Math.random() < 0.4 && this.health < 100) { this.heal(12); this.ctx.toast('Havia figos no vaso.'); } if (this.crime('break', at)) this.say('Dono do vaso', 'Ei! Isso custou caro!'); }
  dust(x, z) { const y = this.world.heightAt(x, z); this.fx ||= this.makeDust(); this.fx.burst(x, y + 0.9, z); }
  makeDust() {
    const n = 48, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3).fill(-999), v = new Float32Array(n * 3), life = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8c49a, size: 0.22, transparent: true, opacity: 0.7, depthWrite: false })); m.frustumCulled = false; this.world.add(m); let k = 0;
    return { burst: (x, y, z, c = 12) => { for (let i = 0; i < c; i++, k = (k + 1) % n) { pos.set([x, y, z], k * 3); v.set([(Math.random() - 0.5) * 4, Math.random() * 2.4, (Math.random() - 0.5) * 4], k * 3); life[k] = 0.6 + Math.random() * 0.3; } }, update: dt => { for (let i = 0; i < n; i++) if (life[i] > 0) { life[i] -= dt; for (let a = 0; a < 3; a++) pos[i * 3 + a] += v[i * 3 + a] * dt; v[i * 3 + 1] -= 5 * dt; if (life[i] <= 0) pos[i * 3 + 1] = -999; } g.attributes.position.needsUpdate = true; } };
  }
  damage(n, x, z, kind) {
    const p = this.ctx.player; if (p.stun > 0.4 || this.ctx.busy() || this.downing) return;
    this.health -= n; this.hitT = 0; p.hurt(Math.atan2(p.pos.x - x, p.pos.z - z), p.mount ? 2 : 3.2); this.ctx.audio.sfx?.('hurt'); this.lastBy = kind;
    const e = document.getElementById('hurt'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
    if (this.health <= 0) this.down(kind);
  }
  heal(n) { this.health = Math.min(100, this.health + n); }
  money(n) { this.save.money = Math.max(0, this.save.money + n); if (n > 0) this.ctx.audio.sfx?.('coin'); }
  async down(kind) {
    if (this.downing) return; this.downing = true; const { ctx } = this, p = ctx.player, s = this.save; this.health = 1; if (this.job?.missao) this.missoes.caiu(); else if (this.job) this.endJob(false);
    p.dismount(); p.stun = 3; await ctx.wait(1300); const guard = kind === 1;
    await ctx.fade(1800, () => {
      const lost = guard ? Math.min(TUNE.fineMax, Math.ceil(s.money * TUNE.fine)) : Math.ceil(s.money * TUNE.robbed); s.money -= lost; this.lostMoney = lost; this.heat = 0; this.squad.state.fill(STATE.GONE); for (const r of this.riders) this.world.root.remove(r.h.group, r.f); this.riders = [];
      for (const c of this.crowds) for (let i = 0; i < c.count; i++) if (c.state[i] === STATE.CHASE) c.state[i] = STATE.PATROL;
      const t = guard ? (p.pos.z < -300 ? TOWNS.cafarnaum : p.pos.x < -250 ? TOWNS.cesareia : TOWNS.jerusalem) : TOWNS.jerico;
      p.spawn(this.world, t.plaza[0] + 1.5, t.plaza[1] + 6, 0); this.placeOwn(...this.world.resolve(t.plaza[0] - 3, t.plaza[1] + 8, 0.8)); this.health = guard ? 60 : 80; ctx.env.time = (ctx.env.time + 0.12) % 1; this.world.focus.copy(p.pos); this.grass.update(true);
    });
    p.stun = 0;
    await ctx.say(guard ? [{ s: 'Carcereiro', t: `Você passou horas na prisão e pagou ${dn(this.lostMoney)} de multa. Da próxima vez, entre em acordo com o seu adversário antes de chegar ao juiz.`, r: 'cf. Mt 5:25-26' }]
      : [{ s: 'Hospedeiro', t: `Um samaritano achou você caído na estrada, cuidou das suas feridas e pagou a diária. Os salteadores levaram ${dn(this.lostMoney)}.`, r: 'cf. Lc 10:33-35' }]);
    this.downing = false;
  }

  // ================================================================ Lugares, comércio e trabalhos
  poi(o) { // {id, icon, x, z, label, who, action, enabled, radius}
    const w = this.world; let f = null;
    if (o.who) { const [x, z] = o.fixed ? [o.x, o.z] : w.resolve(o.x, o.z, 0.5); o.x = x; o.z = z; f = figure({ detail: 0.6, ...o.who }); f.position.set(x, w.heightAt(x, z), z); f.rotation.y = o.rot ?? Math.random() * 6; const h = f.userData.human; h.auto = false; h.pose = o.pose ?? POSE.NORMAL; w.add(f); w.addCircleCollider(x, z, 0.4); o.fig = f; }
    const it = w.interact({ id: o.id, pos: [o.x, w.heightAt(o.x, o.z), o.z], radius: o.radius ?? 2.6, label: o.label, enabled: () => !this.downing && (!this.job || o.always || (this.job.missao && !TRABALHO.test(o.id))) && (o.enabled?.() ?? true), markerHeight: o.who ? 2.35 : 2.6, action: o.action });
    o.it = it; this.pois.push(o); return o;
  }
  buildPlaces() {
    const S = (id, i = 0) => townInfo[id].stalls[i % townInfo[id].stalls.length], seller = { robe: 0xb8743a, skin: 0x9e6b47, hood: 0xe8dfc8, face: 'man' };
    // Padeiros em todas as vilas
    for (const id in TOWNS) { const s = S(id); if (s) this.poi({ id: 'pao-' + id, icon: 'pao', x: s.bx, z: s.bz, fixed: true, rot: s.rot, radius: 4.2, who: { ...seller, robe: pick(PIGMENTS) }, label: `Comprar pão (${dn(TUNE.prices.pao)})`, always: true, action: () => { const custa = this.missoes.preco(id, 1); if (this.save.money < custa) return this.say('Padeiro', 'Sem denário, sem pão. Procure trabalho: veja os símbolos no mapa (M).'); if (custa) this.money(-custa); this.heal(45); this.ctx.audio.sfx?.('eat'); this.say('Padeiro', pick(['Pão de cevada, ainda quente!', 'O pão nosso de cada dia…', 'Coma e siga em paz.'])); } }); }
    // Hospedarias
    for (const id of ['jerusalem', 'jerico', 'cafarnaum', 'cesareia']) { const s = S(id, 1); this.poi({ id: 'hosp-' + id, icon: 'cama', x: s.bx, z: s.bz, fixed: true, rot: s.rot, radius: 4.2, who: { robe: 0x5d6b8a, skin: 0xa87452, hood: null, face: 'elder' }, label: `Dormir até o amanhecer (${dn(TUNE.prices.hospedaria)})`, enabled: () => !this.stars, action: () => this.sleep() }); }
    // Montarias à venda
    for (const [id, sp, i] of [['belem', 'jumento', 1], ['jerico', 'camelo', 2], ['cesareia', 'cavalo', 2], ['jerusalem', 'cavalo', 2]]) { const s = S(id, i); if (!s) continue; const P = () => this.missoes?.preco(id, TUNE.prices[sp]) ?? TUNE.prices[sp]; this.poi({ id: 'vende-' + sp + id, icon: 'cavalo', x: s.bx, z: s.bz, fixed: true, rot: s.rot, radius: 4.2, who: { ...seller, robe: 0x7a8456 }, label: `Comprar ${SPECIES[sp].name.toLowerCase()} (${dn(P())})`, enabled: () => this.save.mount !== sp, action: async () => { if (this.save.money < P()) return this.say('Tratador', `Este animal vale ${dn(P())}. Você tem ${this.save.money}.`); let ok = false; await this.ctx.say([{ s: 'Tratador', t: `Bom ${SPECIES[sp].name.toLowerCase()}! Fico com o seu ${SPECIES[this.save.mount].name.toLowerCase()} como parte do negócio. Fechado?`, choices: [{ t: `Comprar por ${dn(P())}`, then: [() => { ok = true; }] }, { t: 'Agora não' }] }]); if (ok) { this.money(-P()); this.setMount(sp); if (sp === 'cavalo') this.tried('cavalo'); this.ctx.toast(`${SPECIES[sp].name} comprado. Monte com F.`); } } }); }
    { const s = S('jerusalem', 3); this.poi({ id: 'sandalias', icon: 'sandalia', x: s.bx, z: s.bz, fixed: true, rot: s.rot, radius: 4.2, who: { ...seller, robe: 0x9c3b2b }, label: `Sandálias de viagem (${dn(TUNE.prices.sandalias)})`, enabled: () => !this.save.sandals, action: () => { if (this.save.money < TUNE.prices.sandalias) return this.say('Sapateiro', `São ${dn(TUNE.prices.sandalias)}. Couro bom, sola dupla.`); this.money(-TUNE.prices.sandalias); this.save.sandals = true; this.ctx.player.speedMul = 1.12; this.ctx.toast('Sandálias novas: você anda e corre mais rápido.'); } }); }
    // Mendigos
    for (const [id, dx, dz] of [['jerusalem', -9, 11], ['jerico', 10, -7], ['cafarnaum', -8, 7], ['cesareia', 9, -8], ['sicar', -8, 7]]) { const t = TOWNS[id]; this.poi({ id: 'esmola-' + id, icon: 'mao', x: t.plaza[0] + dx * 1.25, z: t.plaza[1] + dz * 1.25, pose: POSE.KNEEL, who: { robe: 0x6a5a48, skin: 0x7a4d33, hood: 0x8a7a64, face: 'elder' }, label: 'Dar 1 denário', enabled: () => !this.save.alms[id], action: () => { if (!this.save.money) return this.say('Mendigo', 'Você tem tão pouco quanto eu. Deus o abençoe mesmo assim.'); this.money(-1); this.save.alms[id] = 1; this.state.addVirtue('amor', 1); this.say('Mendigo', 'Deus lhe pague! Que a sua mão esquerda não saiba o que fez a direita. (Mt 6:3)'); } }); }
    for (const [id, dx, dz] of [['jerusalem', 9, -13], ['jerico', -10, -9], ['cesareia', -11, 9], ['cafarnaum', 9, 8]]) { const t = TOWNS[id]; if (models.ready) this.poi({ id: 'carros-' + id, icon: 'roda', x: t.plaza[0] + dx, z: t.plaza[1] + dz, who: { ...seller, robe: 0x5a4a34, face: 'man' }, label: 'Falar com o carpinteiro de carros', action: () => this.carpenter() }); }
    // Zaqueu
    { const t = TOWNS.jerico; this.poi({ id: 'zaqueu', icon: 'balanca', x: t.x - 9, z: t.z - 7, who: { robe: 0x6b5a7a, skin: 0xb58560, hood: 0xc9a24a, face: 'man', scale: 0.88 }, always: true, label: 'Falar com Zaqueu', action: () => this.zaqueu() }); }
    // Trabalhos
    const boss = { robe: 0x2f3e66, skin: 0x8d5a3b, hood: 0xc9a24a, face: 'man' };
    for (const id of ['jerusalem', 'cesareia', 'cafarnaum', 'jerico', 'sicar']) { const t = TOWNS[id]; this.poi({ id: 'carga-' + id, icon: 'carga', x: t.plaza[0] - 5, z: t.plaza[1] - 8, who: boss, label: 'Levar uma carga', action: () => this.delivery(id) }); }
    this.shepherd = this.poi({ id: 'pastor', icon: 'ovelha', x: 4, z: 503, who: { robe: 0xb59a72, skin: 0x9e6b47, hood: 0xe8dfc8, face: 'youth', hand: HAND.STAFF, long: 0 }, label: 'Ajudar o pastor Eliabe', action: () => this.lostSheep() });
    { const [x, z] = townInfo.cafarnaum.shore; this.poi({ id: 'pesca', icon: 'peixe', x, z: z + 3, who: { robe: 0x5d6b8a, skin: 0x7a4d33, hood: null, face: 'man', long: 0 }, label: 'Trabalhar na pesca', action: () => this.fishing() }); }
    this.poi({ id: 'vinha', icon: 'uva', x: 14, z: -338, who: { robe: 0xe8dfc8, skin: 0xa87452, hood: 0x6b5a7a, face: 'elder' }, label: 'Trabalhar na vinha', action: () => this.vineyard() });
    this.poi({ id: 'corrida', icon: 'coroa', x: TRACK.x + 8, z: TRACK.z + TRACK.rz + 6, who: { robe: 0xf0ead8, skin: 0xb58560, hood: 0x9c3b2b, face: 'roman', cover: COVER.NONE }, label: 'Correr no hipódromo', action: () => this.race() });
    { const t = TOWNS.jerico; this.poi({ id: 'centuriao', icon: 'espada', x: t.x - 24, z: t.z + 9, who: { armor: true, skin: 0xb58560 }, label: 'Falar com o centurião', enabled: () => !this.stars, action: () => this.clearRoad() }); }
    this.wounded = this.poi({ id: 'ferido', icon: 'mao', x: 184, z: 336.5, who: { robe: 0xc8b490, skin: 0x9e6b47, hood: null, face: 'man' }, label: 'Socorrer o homem ferido', enabled: () => !this.save.done.samaritano, action: () => this.samaritan() });
    this.wounded.fig.rotation.set(-1.5, 0.8, 0, 'YXZ'); this.wounded.fig.position.y += 0.2; if (this.save.done.samaritano) this.wounded.fig.visible = false;
    // Parábolas escondidas
    const geo = new THREE.CylinderGeometry(0.09, 0.09, 0.55, 10).rotateZ(1.57), mat = new THREE.MeshStandardMaterial({ color: 0xf0dcae, emissive: 0xffc060, emissiveIntensity: 0.7 });
    this.scrolls = PARABLES.filter(p => !this.save.scrolls.includes(p.id)).map(p => { const [x, z] = this.world.resolve(p.x, p.z, 0.8), m = new THREE.Mesh(geo, mat), y = this.world.heightAt(x, z); m.position.set(x, y + 1, z); this.world.add(m); return { p, m, y, x, z }; });
    // Capítulos
    const next = this.story(); if (next) { this.storyBeam = this.ctx.beam(next.id === 'belem' ? 0xffd34d : 0x7fe3ff, { radius: 1.3, height: 46, opacity: 0.32 }); this.storyBeam.position.set(next.x, this.world.heightAt(next.x, next.z), next.z); this.poi({ id: 'historia', icon: next.id === 'belem' ? 'historia' : 'kairos', x: next.x, z: next.z, radius: 4.5, label: `História: ${next.title}`, always: false, enabled: () => !this.stars, action: () => { this.persist(); this.ctx.enterChapter(next.id); } }); }
  }
  story() { return nextStory(this.state); }
  tried(id) { if (this.save.tried[id]) return; this.save.tried[id] = 1; const n = Object.keys(this.save.tried).length; this.hud?.say('Diário', `${TRY.find(t => t[0] === id)[1]}: feito! (${n}/${TRY.length})`, 4200); this.ctx.audio.chord([0, 4, 7], 0.15); }
  async sleep() {
    if (this.save.money < TUNE.prices.hospedaria) return this.say('Hospedeiro', 'São dois denários. Volte quando tiver.');
    this.money(-TUNE.prices.hospedaria); await this.ctx.fade(1600, () => { this.ctx.env.time = 0.28; this.health = 100; this.save.alms = {}; this.persist(); this.state.save(); }); this.say('Hospedeiro', 'Dormiu bem? O sol já nasceu.');
  }
  async zaqueu() {
    if (!this.stars) { const m = this.missoes.acha('balancas'); if (this.missoes.aberta(m) && !this.missoes.atual) return this.missoes.fala(m); }
    const cost = this.stars * TUNE.restitution; let pay = false;
    if (!this.stars) return this.ctx.say([{ s: 'Zaqueu', t: 'Eu cobrava mais do que devia. Um dia ele olhou para cima da figueira, me chamou pelo nome e quis jantar na minha casa.', r: 'Lc 19:1-7' }, { s: 'Zaqueu', t: 'Desde então, devolvo quatro vezes o que tirei. Se um dia você errar e os soldados o procurarem, venha: eu ajudo a acertar as contas.', r: 'Lc 19:8', codex: 'par_zaqueu' }]);
    await this.ctx.say([{ s: 'Zaqueu', t: `Os soldados procuram você. Restituir custa ${dn(cost)}: levo aos prejudicados e o caso se encerra.`, r: 'cf. Lc 19:8', choices: [...(this.save.money >= cost ? [{ t: `Restituir ${dn(cost)}`, then: [() => { pay = true; }] }] : [{ t: 'Não tenho tudo isso' }]), { t: 'Ainda não' }] }]);
    if (pay) { this.money(-cost); this.heat = 0; for (const c of this.crowds) for (let i = 0; i < c.count; i++) if (c.kind[i] === 1 && c.state[i] === STATE.CHASE) c.state[i] = STATE.PATROL; this.state.addVirtue('fe', 1); this.missoes.perdoa(); this.tried('restituir'); }
  }

  // ---- Trabalhos: um de cada vez; X desiste
  startJob(j) { j.targets ??= []; j.animals ??= []; j.things = []; this.job = j; document.body.classList.add('has-job'); this.ctx.audio.sfx?.('start'); this.ctx.refresh(); }
  endJob(ok, reward = 0, msg = '') {
    const j = this.job; if (!j) return; if (j.missao) return j.time !== undefined && j.time <= 0 ? this.missoes.tempoFim() : this.missoes.para(); this.job = null; document.body.classList.remove('has-job'); j.cleanup?.(ok); for (const o of j.things) this.world.root.remove(o); document.getElementById('mini').classList.add('hidden');
    if (ok) { this.missoes.falado(j.id, { ovelha: 'belem', samaritano: 'jerico', salteadores: 'jerico' }[j.id]); this.money(reward); this.tried(j.id); this.save.done[j.id] = (this.save.done[j.id] || 0) + 1; this.ctx.audio.chord([0, 4, 7, 12], 0.25); this.ctx.banner?.(msg || 'Trabalho feito', reward ? `+${dn(reward)}` : ''); }
    else this.ctx.banner?.(msg || 'Não foi desta vez', 'Você pode tentar de novo quando quiser');
    this.state.save(); this.ctx.refresh();
  }
  beacon(x, z, c = 0xffd27a) { const b = this.ctx.beam(c, { radius: 1.1, height: 32, opacity: 0.3 }); b.position.set(x, this.world.heightAt(x, z), z); this.job.things.push(b); return b; }

  async delivery(from) {
    const opts = Object.keys(TOWNS).filter(k => k !== from).sort(() => Math.random() - 0.5).slice(0, 2).map(id => { const t = TOWNS[id], f = TOWNS[from], d = Math.hypot(t.x - f.x, t.z - f.z) * 1.25; return { id, t, time: Math.round(d / TUNE.delivery.speed + TUNE.delivery.slack), pay: Math.round(TUNE.delivery.base + d * TUNE.delivery.perMeter) }; });
    let ch = null; const cargo = pick(['azeite', 'tâmaras', 'tecido de púrpura', 'sal do mar Morto', 'peixe salgado', 'trigo']);
    await this.ctx.say([{ s: 'Caravaneiro', t: `Preciso que esta carga de ${cargo} chegue logo. Para onde você vai?`, choices: [...opts.map(o => ({ t: `${o.t.name}: ${dn(o.pay)}, em ${Math.floor(o.time / 60)}min${String(o.time % 60).padStart(2, '0')}s`, then: [() => { ch = o; }] })), { t: 'Hoje não' }] }]);
    if (!ch) return; const [x, z] = ch.t.plaza;
    this.startJob({ id: 'entrega', title: `Leve ${cargo} até ${ch.t.name}`, time: ch.time, targets: [{ x, z }], update: () => { if (Math.hypot(this.ctx.player.pos.x - x, this.ctx.player.pos.z - z) < 8) { const early = this.job.time > ch.time * 0.35, k = this.ctx.player.cart?.kind, more = k && k !== 'biga' ? Math.ceil(ch.pay / 2) : 0; this.endJob(true, ch.pay + (early ? 3 : 0) + more, early ? 'Entregue com folga!' : 'Carga entregue'); } }, fail: 'A carga atrasou' });
    this.beacon(x, z);
    if (!this.save.met.carga) { this.save.met.carga = 1; this.say('Caravaneiro', 'De carroça você leva mais: pago metade a mais.'); }
  }
  async lostSheep() {
    let ok = false; await this.ctx.say([{ s: 'Eliabe, o pastor', t: 'Conto e reconto: faltam três! As outras estão seguras, mas não durmo enquanto essas três estiverem perdidas nos montes.', r: 'cf. Lc 15:4' }, { s: 'Eliabe, o pastor', t: 'Escute o balido e olhe as marcas no mapa. Chegue perto, que elas seguem você.', choices: [{ t: 'Eu vou buscá-las', then: [() => { ok = true; }] }, { t: 'Agora não posso' }] }]);
    if (!ok) return; const home = this.shepherd, list = [];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 40; k++) { const a = i * 2.1 + Math.random() * 1.6, d = 70 + Math.random() * 75, x = home.x + Math.sin(a) * d, z = home.z + Math.cos(a) * d, [rx, rz] = this.world.resolve(x, z, 0.6); if (rx !== x || terraHeight(x, z) < 2 || roadDist(x, z) < 6 || Math.hypot(x - 20, z - 540) < 46 || Math.hypot(x - 50, z - 330) < 100) continue; const s = this.add('ovelha', x, z, { wild: true, range: 5, lost: true }); s.hint = { x: x + (Math.random() - 0.5) * 26, z: z + (Math.random() - 0.5) * 26 }; list.push(s); break; }
    this.startJob({ id: 'ovelha', animals: list, get title() { const f = list.filter(s => s.found).length; return f < list.length ? `Ache as ovelhas perdidas (${f}/${list.length})` : 'Leve as ovelhas ao pastor Eliabe'; }, baa: 0,
      update: dt => { const p = this.ctx.player, j = this.job; j.baa -= dt; for (const s of list) { const d = dist(s.pos, p.pos); if (!s.found && d < 4.5) { s.found = true; this.ctx.audio.sfx?.('baa'); this.ctx.toast('Achei a ovelha que estava perdida! (Lc 15:6)'); this.ctx.refresh(); } if (!s.found && j.baa < 0 && d < 55) { j.baa = 2.5 + Math.random() * 3; this.ctx.audio.sfx?.('baa', 1 - d / 60); } } if (list.every(s => s.found && Math.hypot(s.pos.x - home.x, s.pos.z - home.z) < 13)) { this.state.unlockCodex('par_ovelha'); if (!this.save.done.ovelha) this.state.addVirtue('amor', 1); this.endJob(true, TUNE.sheep, 'Alegrem-se comigo!'); } },
      cleanup: () => { for (const s of list) { if (s.found) { s.lost = s.found = false; s.home = { x: home.x + 6, z: home.z - 8 }; s.range = 12; } else { this.world.root.remove(s.group); this.animals = this.animals.filter(a => a !== s); } } } });
  }
  async fishing() {
    let ok = false; await this.ctx.say([{ s: 'Pescador', t: 'Trabalhamos a noite toda e nada. Puxe a rede comigo: quando o sinal passar pela faixa clara, puxe!', r: 'cf. Lc 5:5', choices: [{ t: 'Lançar a rede (5 vezes)', then: [() => { ok = true; }] }, { t: 'Hoje não' }] }]);
    if (!ok) return; const el = document.getElementById('mini'), z = el.querySelector('.zone'), m = el.querySelector('.mark'), out = el.querySelector('.res'); el.classList.remove('hidden');
    const p = this.ctx.player, [px, pz] = townInfo.cafarnaum.pier; p.dismount(); p.pos.set(px, this.world.heightAt(px, pz), pz); p.heading = Math.PI / 2; p.yaw = p.heading + Math.PI; p.vel.set(0, 0, 0);
    const J = { id: 'pesca', title: `Puxe a rede na hora certa (${this.ctx.input.nome('e')})`, block: true, n: 0, fish: 0, t: 0, wait: 0.6 }; const next = () => { J.w = 0.26 - J.n * 0.03; J.a = 0.1 + Math.random() * (0.8 - J.w); J.v = 0.75 + J.n * 0.16; z.style.left = J.a * 100 + '%'; z.style.width = J.w * 100 + '%'; out.textContent = `Lance ${J.n + 1} de 5 · ${J.fish} peixes`; }; next();
    J.update = dt => { p.pose = POSE.TALK; p.vel.set(0, 0, 0); p.pos.x = px; p.pos.z = pz; const i = this.ctx.input; if (J.wait > 0) { J.wait -= dt; if (J.wait <= 0) { if (J.n >= 5) { const f = J.fish; if (f >= 10) { this.state.unlockCodex('pescaBC'); } return this.endJob(f > 0, f * TUNE.fish / 2 | 0, f >= 12 ? 'Rede cheia, quase se rompe!' : f ? `${f} peixes na rede` : 'Rede vazia'); } next(); } return; }
      J.t += dt * J.v; const q = 0.5 - 0.5 * Math.cos(J.t * Math.PI * 1.4); m.style.left = q * 100 + '%';
      if (i.hit('e') || i.hit(' ') || i.hit('attack')) { const c = Math.abs(q - J.a - J.w / 2) / (J.w / 2), g = c < 0.35 ? 4 : c < 1 ? 2 : 0; J.fish += g; J.n++; J.wait = 0.9; out.textContent = g === 4 ? 'Perfeito! +4' : g ? 'Boa! +2' : 'Escapou…'; this.ctx.audio.sfx?.(g ? 'splash' : 'swing'); } };
    J.cleanup = () => { p.pose = undefined; }; this.startJob(J);
  }
  async vineyard() {
    let ok = false; await this.ctx.say([{ s: 'Dono da vinha', t: 'Por que ficar parado o dia todo? Vá para a minha vinha. Pago o que for justo, até a quem chegar na última hora.', r: 'cf. Mt 20:6-7', choices: [{ t: 'Colher 12 cachos', then: [() => { ok = true; }] }, { t: 'Agora não' }] }]);
    if (!ok) return; const spots = [...vines].sort(() => Math.random() - 0.5).slice(0, 12), g = new THREE.SphereGeometry(0.24, 8, 6), mt = new THREE.MeshStandardMaterial({ color: 0x7a3aa0, emissive: 0x9a4ad0, emissiveIntensity: 0.8 }); let got = 0;
    this.startJob({ id: 'vinha', time: 80, get title() { return `Colha os cachos maduros (${got}/12)`; }, targets: spots.map(([x, z]) => ({ x, z, small: true })), fail: 'O sol se pôs',
      update: () => { const p = this.ctx.player.pos, j = this.job; for (let i = spots.length - 1; i >= 0; i--) if (Math.hypot(spots[i][0] - p.x, spots[i][1] - p.z) < 1.7) { this.world.root.remove(j.grapes[i]); j.grapes.splice(i, 1); spots.splice(i, 1); j.targets.splice(i, 1); got++; this.ctx.audio.sfx?.('pick'); this.ctx.refresh(); if (got === 12) { this.endJob(true, TUNE.vineyard, 'Os últimos serão primeiros'); return; } } } });
    this.job.grapes = spots.map(([x, z]) => { const m = new THREE.Mesh(g, mt); m.position.set(x, this.world.heightAt(x, z) + 1.65, z); this.world.add(m); this.job.things.push(m); return m; });
  }
  async race() {
    let ok = false; const fee = this.save.done.corrida ? 3 : 0;
    await this.ctx.say([{ s: 'Mestre da corrida', t: `Duas voltas ao redor da espina. Todos correm, mas um só leva o prêmio: ${dn(TUNE.race)} e a coroa de folhas.${fee ? ` A inscrição custa ${dn(fee)}.` : ' Empresto um cavalo.'}`, r: 'cf. 1Co 9:24-25', choices: [...(this.save.money >= fee ? [{ t: 'Correr!', then: [() => { ok = true; }] }] : []), { t: 'Só olhar' }] }]);
    if (!ok) return; this.money(-fee); const { x: cx, z: cz } = TRACK, p = this.ctx.player, rx = TRACK.rx - 6, rz = TRACK.rz - 6;
    const at = (a, o) => [cx + Math.sin(a) * (rx + o), cz + Math.cos(a) * (rz + o)], head = a => Math.atan2(Math.cos(a) * rx, -Math.sin(a) * rz);
    const mine = new Animal(this.world, 'cavalo', ...at(0, 3), { coat: 0xcfc6b8, cloth: 0xc9a24a }); mine.race = true; mine.heading = head(0); p.dismount(); p.ride(mine); p.yaw = mine.heading + Math.PI; p.dist = 8;
    const foes = [0x2a1c14, 0x8a5a30, 0x4a2a18].map((coat, i) => { const o = -4 + i * 2.4, a = 0.03, h = new Animal(this.world, 'cavalo', ...at(a, o), { coat, cloth: [0x2f4a7a, 0x9c3b2b, 0x4a6a30][i] }), f = figure({ robe: [0x2f4a7a, 0x9c3b2b, 0x4a6a30][i], hood: null, face: 'roman', long: 0 }); f.userData.human.auto = false; f.userData.human.pose = POSE.RIDE; this.world.add(f); h.heading = head(a); return { h, f, a, o, v: 9.6 + i * 0.75, ph: Math.random() * 6 }; });
    let prev = 0, sum = 0, go = 3.2, last = 4; p.frozen = true; const LAPS = Math.PI * 4;
    const rank = () => 1 + foes.filter(q => q.a > sum).length;
    this.startJob({ id: 'corrida', block: true, get title() { return go > 0 ? 'Prepare-se…' : `Volta ${Math.min(2, 1 + Math.floor(sum / (Math.PI * 2)))}/2 · ${rank()}º lugar · siga a pista`; },
      update: (dt, t) => {
        if (go > 0) { go -= dt; const n = Math.ceil(go); if (n !== last) { last = n; if (n > 0 && n < 4) { this.ctx.banner?.(String(n), ''); this.ctx.audio.sfx?.('tick'); } else if (n <= 0) { this.ctx.banner?.('Já!', 'Shift para galopar'); this.ctx.audio.sfx?.('start'); p.frozen = false; } } foes.forEach(q => { q.h.place(dt); this.seat(q.h, q.f); }); return; }
        let a = Math.atan2((p.pos.x - cx) / rx, (p.pos.z - cz) / rz), d = wrap(a - prev); const off = Math.hypot((p.pos.x - cx) / rx, (p.pos.z - cz) / rz); prev = a; if (off > 0.55 && Math.abs(d) < 0.5) sum += d; if (off > 1.35) mine.speed = Math.min(mine.speed, 7);
        for (const q of foes) { const lead = q.a - sum, v = q.v * (1 + Math.sin(t * 0.7 + q.ph) * 0.07) * (lead > 0.7 ? 0.9 : lead < -0.9 ? 1.1 : 1); q.h.speed += (v - q.h.speed) * Math.min(1, dt * 1.6); q.a += q.h.speed * dt / Math.hypot(rx * Math.cos(q.a), rz * Math.sin(q.a)); const [x, z] = at(q.a, q.o); q.h.pos.set(x, this.world.heightAt(x, z), z); q.h.heading = head(q.a); q.h.place(dt); this.seat(q.h, q.f); }
        this.refT = (this.refT ?? 0) - dt; if (this.refT < 0) { this.refT = 0.4; this.ctx.refresh(); }
        if (sum >= LAPS) { const r = rank(); this.endJob(r === 1, r === 1 ? TUNE.race : 0, r === 1 ? 'A coroa é sua!' : `${r}º lugar`); if (r === 1) this.state.unlockCodex('par_corrida'); }
        else if (foes.filter(q => q.a > LAPS + 0.6).length === 3) this.endJob(false, 0, 'Os outros já chegaram');
      },
      cleanup: () => { p.frozen = false; p.dismount(); for (const q of [mine, ...foes.map(f => f.h)]) this.world.root.remove(q.group); foes.forEach(q => this.world.root.remove(q.f)); const [x, z] = [cx + 6, cz + TRACK.rz + 9]; p.pos.set(x, this.world.heightAt(x, z), z); this.placeOwn(x + 4, z + 1); } });
  }
  async clearRoad() {
    let ok = false; await this.ctx.say([{ s: 'Centurião', t: 'Entre Jerusalém e Jericó, um bando assalta quem viaja sozinho. Minha guarnição é pequena. Ponha-os para correr e recebe quinze denários.', r: 'cf. Lc 10:30' }, { s: 'Centurião', t: 'Use o cajado e não deixe que o cerquem. E nada de matar: quero que aprendam, não que morram.', choices: [{ t: 'Eu cuido da estrada', then: [() => { ok = true; }] }, { t: 'Não é comigo' }] }]);
    if (!ok) return; const b = this.bandits; let n = 0; for (let i = 0; i < b.count; i++) { b.setKind(i, 3); b.place(i); } this.banditRest = 0;
    this.startJob({ id: 'salteadores', get title() { return `Ponha os salteadores para correr (${n}/${b.count})`; }, targets: [{ x: 172, z: 328 }], update: () => {}, onBandit: () => { n++; this.ctx.refresh(); if (n >= b.count) { this.state.addVirtue('esperanca', this.save.done.salteadores ? 0 : 1); this.endJob(true, TUNE.bandits, 'Estrada livre'); } } });
  }
  async samaritan() {
    let ok = false; const p = this.ctx.player; if (p.mount || p.cart) p.dismount();
    await this.ctx.say([{ s: 'Homem ferido', t: 'Água… Levaram tudo. Um sacerdote passou, um levita também. Viraram o rosto e foram pelo outro lado.', r: 'cf. Lc 10:30-32', choices: [{ t: 'Limpar as feridas e colocá-lo na sua montaria', then: [() => { ok = true; }] }, { t: 'Seguir viagem' }] }]);
    if (!ok) return; const o = this.own, f = this.wounded.fig; this.placeOwn(...this.world.resolve(this.wounded.x + 1.8, this.wounded.z + 0.5, 0.7)); o.carry = true; f.rotation.set(0, 0, 0); f.userData.human.pose = POSE.RIDE;
    const [x, z] = [TOWNS.jerico.x, TOWNS.jerico.z + 4];
    this.startJob({ id: 'samaritano', title: 'Vá a pé e leve o ferido à hospedaria de Jericó', targets: [{ x, z }],
      update: () => { this.seat(o, f); if (Math.hypot(p.pos.x - x, p.pos.z - z) < 8 && dist(o.pos, p.pos) < 14 && !this.job.paid) { this.job.paid = true; (async () => { let pay = false; await this.ctx.say([{ s: 'Hospedeiro', t: 'Ele vai precisar de dias de cama. Quem paga?', choices: [...(this.save.money >= 2 ? [{ t: '"Cuide dele. Aqui estão dois denários; o que gastar a mais, eu pago na volta." (Lc 10:35)', then: [() => { pay = true; }] }] : []), { t: '"Não tenho dinheiro, mas fico e ajudo a cuidar dele."' }] }]); if (pay) this.money(-2); this.state.addVirtue('amor', 2); this.state.unlockCodex('par_samaritano'); f.visible = false; this.endJob(true, 0, 'Vá e faça o mesmo'); })(); } },
      cleanup: ok2 => { o.carry = false; if (!ok2) { f.userData.human.pose = POSE.NORMAL; f.position.set(this.wounded.x, this.world.heightAt(this.wounded.x, this.wounded.z) + 0.2, this.wounded.z); f.rotation.set(-1.5, 0.8, 0, 'YXZ'); } } });
    this.beacon(x, z);
  }

  // ================================================================ Mapa
  blips(all = false) {
    const out = [], j = this.job, p = this.ctx.player;
    if (!j || j.missao) for (const o of this.pois) if (o.it.enabled() && !o.quieto?.() && (!j || o.icon !== 'missao')) out.push({ icon: o.icon, x: o.x, z: o.z, far: o.id === 'historia' });
    if (j) { for (const t of j.targets) out.push(t.small ? { x: t.x, z: t.z, dot: '#c99aff' } : { icon: 'destino', x: t.x, z: t.z, far: true }); for (const s of j.animals) out.push(s.found ? { x: s.pos.x, z: s.pos.z, dot: '#fff' } : { x: s.hint.x, z: s.hint.z, r: 30 }, ...(s.found ? [] : [{ x: s.hint.x, z: s.hint.z, dot: '#ffe08a', far: true, size: 4.5 }])); if (j.id === 'ovelha') out.push({ icon: 'ovelha', x: this.shepherd.x, z: this.shepherd.z, far: true }); }
    if (p.mount !== this.own) out.push({ x: this.own.pos.x, z: this.own.pos.z, dot: '#6fb7ff', far: true, size: 5 });
    { const c = this.traffic?.own; if (c && p.cart !== c) out.push({ x: c.pos.x, z: c.pos.z, dot: '#7fe07a', far: true, size: 5 }); for (const c2 of this.traffic?.carts ?? []) if (c2.rented && p.cart !== c2) out.push({ x: c2.pos.x, z: c2.pos.z, dot: '#7fe07a', far: true, size: 5 }); }
    if (this.waypoint) out.push({ icon: 'destino', ...this.waypoint, far: true });
    if (this.stars && this.lostT > 1.5 && this.visto) out.push({ x: this.visto.x, z: this.visto.z, r: TUNE.searchR, cor: 'rgba(255,74,52,.28)' });
    if (!all) { for (const c of this.crowds) if (!c.asleep) for (let i = 0; i < c.count; i++) if (c.state[i] < STATE.DOWN && ((this.stars && c.kind[i] === 1) || (c.kind[i] === 3 && c.state[i] === STATE.CHASE))) out.push({ x: c.px[i], z: c.pz[i], dot: '#ff4a34' }); for (const r of this.riders) out.push({ x: r.h.pos.x, z: r.h.pos.z, dot: '#ff4a34', size: 5.5 }); }
    return out;
  }
  // Para onde aponta a seta do objetivo: destino marcado, trabalho ou o próximo ponto da história
  rumo() {
    const p = this.ctx.player.pos; if (this.waypoint) return this.waypoint; if (!this.job) return this.story() ?? null;
    let m = null, md = Infinity; for (const l of [this.job.targets, this.job.animals]) for (const q of l) { const o = q.pos ? (q.found ? null : q.hint) : q; if (!o) continue; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < md) { md = d; m = o; } }
    return m;
  }
  objective() { if (this.job) return this.job.title + (this.ctx.input.isTouch ? '' : `  ·  ${this.ctx.input.nome('x')} desiste`); const n = this.story(); return n ? `${n.title}: ${n.motivo} (${n.hint})` : 'A história terminou. O mundo continua aberto.'; }

  // ================================================================ Laço
  update(dt, t) {
    const { ctx, world: w } = this, p = ctx.player, inp = ctx.input, busy = ctx.busy(); this.tick += dt; grassTime.value += dt;
    this.grass.update(); this.jars.update(dt); this.fx?.update(dt);
    // Noite: janelas e tochas
    const day = Math.sin((ctx.env.time - 0.25) * Math.PI * 2); this.night = Math.max(0, Math.min(1, 0.55 - day * 2.6)); setGlow(this.night, t);
    if (this.night > 0.05) { const l = this.near3 && this.tick % 0.5 > dt ? this.near3 : this.near3 = [...lampPosts].sort((a, b) => a.distanceToSquared(p.pos) - b.distanceToSquared(p.pos)).slice(0, this.lights.length); this.lights.forEach((q, i) => { if (!i && this.missoes.tem('lamparina')) q.position.set(p.pos.x, p.pos.y + 1.9, p.pos.z); else if (l[i]) q.position.copy(l[i]); q.intensity = this.night * (26 + Math.sin(t * 13 + i * 2) * 3); }); } else for (const q of this.lights) q.intensity = 0;
    for (const id in this.navs) this.navs[id].run();
    // Animais
    const own = this.own; own.called = (own.called ?? 0) - dt;
    for (const a of this.animals) {
      if (a === p.mount) continue; const d = dist(a.pos, p.pos), vis = d < 200; a.group.visible = vis; if (!vis || (d > 90 && !a.carry && !a.found)) continue;
      const fol = a.carry || a.found || (a === own && a.called > 0 && d > 3) ? p.pos : null;
      if (a.tied) { a.speed = 0; if (d < 45) a.place(dt); } else a.idle(dt, fol);
    }
    this.updateTravellers(dt); this.traffic.update(dt);
    if (!busy && !this.downing) {
      if (inp.hit('f')) this.toggleMount();
      if (inp.hit('h')) this.whistle();
      if ((inp.hit('attack') || inp.hit('q')) && !this.job?.block) { if (p.cart) this.traffic.shout(); else p.attack(); }
      if (inp.hit('x') && this.job) this.endJob(false, 0, 'Trabalho abandonado');
    }
    this.missoes.update(); this.updateHeat(dt); this.trample(); this.weather(dt);
    // Salteadores: atacam quem passa na estrada
    const b = this.bandits; this.banditRest = (this.banditRest ?? 0) - dt; this.banditsAngry = (this.banditsAngry ?? 0) - dt;
    if (!b.asleep && !busy && !this.stars) for (let i = 0; i < b.count; i++) { if (b.state[i] === STATE.PATROL && Math.hypot(b.px[i] - p.pos.x, b.pz[i] - p.pos.z) < (this.banditsAngry > 0 ? 30 : p.crouching ? 6 : 17)) { b.chase(i, p.pos, 7); if (!this.warned) { this.warned = true; this.say('Salteador', 'A bolsa ou a surra!'); ctx.audio.sfx?.('alert'); } } }
    if (b.asleep) { this.warned = false; if (this.banditRest < 0 && !this.job?.onBandit) for (let i = 0; i < b.count; i++) if (b.state[i] === STATE.GONE) { b.setKind(i, 3); b.place(i); } }
    // Saúde, trabalho, coletas
    this.hitT += dt; if (this.hitT > TUNE.regenDelay) this.health = Math.min(100, this.health + TUNE.regenRate * dt);
    const j = this.job; if (j && !busy) { if (j.time !== undefined && (j.time -= dt) <= 0) this.endJob(false, 0, j.fail); else j.update(dt, t); }
    for (const s of this.scrolls) { s.m.rotation.y += dt; const d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); s.m.visible = d < 160; if (d < 1.8 && Math.abs(p.pos.y - s.y) < 3) { this.scrolls = this.scrolls.filter(q => q !== s); w.root.remove(s.m); this.save.scrolls.push(s.p.id); this.state.unlockCodex(s.p.id); ctx.audio.chord([0, 7, 12, 16], 0.22); ctx.banner?.(s.p.title, `${s.p.ref} · parábola ${this.save.scrolls.length} de ${PARABLES.length}`); this.hud.say('', s.p.text, 9000); if (this.save.scrolls.length === PARABLES.length) this.tried('parabolas'); break; } }
    if (this.waypoint && Math.hypot(this.waypoint.x - p.pos.x, this.waypoint.z - p.pos.z) < 12) { this.waypoint = null; ctx.toast('Você chegou ao destino.'); }
    if (p.pos.x > jordanX(p.pos.z) + 14 && p.pos.z > -320 && p.pos.z < 390) this.tried('jordao');
    if ((this.slowT = (this.slowT ?? 0) - dt) < 0) { this.slowT = 0.5; for (const o of this.pois) if (o.fig && !o.some?.() && (o.id !== 'ferido' || (!this.save.done.samaritano && !this.own.carry))) o.fig.visible = Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < 110; this.placeName = placeName(p.pos.x, p.pos.z); this.ambience(p); this.cumprimento(p); if (this.tick % 5 < 0.6) this.persist(); }
    this.tutorial(p); this.hud.update(dt);
  }
  trample() {
    const p = this.ctx.player, car = p.cart, m = p.mount ?? (car && { heading: car.heading, get speed() { return car.body.v; }, set speed(v) { car.body.v = v; } }); if (!m || m.speed < (car ? 3 : 4.5)) return;
    for (const c of this.crowds) { if (c.asleep) continue; const F = car ? car.d.hitch[0][2] + 0.6 : 0.9, i = c.nearest({ x: p.pos.x + Math.sin(m.heading) * F, y: p.pos.y, z: p.pos.z + Math.cos(m.heading) * F }, car ? 1.45 : 1.05); if (i < 0) continue; const k = c.kind[i], a = m.heading + (Math.random() - 0.5); if (!c.knock(i, a, 5 + m.speed * 0.25, 2)) continue; m.speed *= car ? 0.88 : 0.75; p.shake = 0.2; this.ctx.audio.sfx?.('hit'); this.dust(c.px[i], c.pz[i]); if (k !== 3) this.crime(k === 1 ? 'hitGuard' : 'trample', p.pos); if (k === 0) this.say('Morador', pick(['Olhe por onde anda!', 'Segure esse animal!', 'Ai! Minha perna!'])); if (k === 3 && c.hp[i] === 0) { this.money(2); this.job?.onBandit?.(); } }
    const n = this.jars.hit(p.pos, car ? 1.3 : 1); if (n) this.jarBreak(n, p.pos);
  }
  ambience(p) {
    let crowd = 0; for (const id in TOWNS) crowd = Math.max(crowd, 1 - Math.max(0, Math.hypot(p.pos.x - TOWNS[id].x, p.pos.z - TOWNS[id].z) - TOWNS[id].R * 0.6) / 40);
    const waves = Math.max(0, 1 - Math.max(0, p.pos.x + 575) / 70, Math.min(1, 1.6 - Math.hypot((p.pos.x - 330) / 120, (p.pos.z + 480) / 150)) * 0.7);
    this.ctx.audio.setMoodImmediate({ crowd: crowd * (1 - this.night * 0.7), waves, wind: 0.25 + 0.3 * (1 - crowd) + 0.4 * (this.sky?.rain ?? 0), density: this.stars || !this.warned === false ? 1.1 : 0.45 });
    const sc = this.stars ? 'phrygian' : 'dorian'; if (this.ctx.audio.mood.scale !== sc) this.ctx.audio.setMood({ scale: sc });
  }
  // Primeiro minuto: ensina fazendo, um passo por vez
  // Quem ouviu falar de você cumprimenta ou se afasta ao cruzar na rua
  cumprimento(p) {
    if ((this.oiT = (this.oiT ?? 20) - 0.5) > 0 || this.stars || this.job?.block || p.mount || p.cart || this.ctx.busy()) return; for (const c of this.crowds) { if (c.asleep || !c.town) continue; const i = c.nearest(p.pos, 3.2, p.heading, 0.3); if (i < 0 || c.kind[i] !== 0 || c.state[i] >= STATE.DOWN) continue; const b = this.missoes.boato(c.town); this.oiT = b ? 75 : 20; if (!b) return;
      const w = profile(c.town, i, c.looks[i].face); if (b.bom > 0) { c.pause[i] = 3; c.heading[i] = Math.atan2(p.pos.x - c.px[i], p.pos.z - c.pz[i]); } this.say(w.nome, b.t); return; }
  }
  tutorial(p) {
    const s = this.save, inp = this.ctx.input, touch = inp.isTouch, k = t => `<kbd>${inp.nome(t)}</kbd>`; let h = ''; if (opcoes.dicas && s.tip < 4) s.tip = 4;
    if (p.cart) { if (s.tip < 2) { s.tip = 2; this.tipT = this.tick; } if (p.cart.body.damage > 0.6 && !p.cart.broken) h = 'O carro está quase quebrando: pare e conserte (' + inp.nome('e') + ', a pé)'; }
    else if (s.tip === 0) { h = `${touch ? 'Use o direcional para andar e arraste a tela para olhar' : `${k('wasd')} andar · ${k('mouse')} olhar · ${k('shift')} correr`}`; if (p.moving) this.tipT = (this.tipT ?? 0) + 1 / 60; if (this.tipT > 2) { s.tip = 1; this.tipT = 0; } }
    else if (s.tip === 1) { h = `Chegue ao seu ${SPECIES[s.mount].name.toLowerCase()} (ponto azul) e monte: ${k('f')}`; if (p.mount || p.cart) { s.tip = 2; this.tipT = this.tick; } }
    else if (s.tip === 2) { h = `Segure ${k('shift')} para galopar. Siga a estrela dourada do minimapa ou procure um trabalho`; if (this.tick - this.tipT > 14) { s.tip = 3; this.tipT = this.tick; } }
    else if (s.tip === 3) { h = `${k('m')} abre o mapa: toque num lugar para marcar o destino. ${k('h')} chama a montaria`; if (this.tick - this.tipT > 12) { s.tip = 4; } }
    else if (!p.mount && !p.cart && !this.ctx.busy()) { const a = this.nearAnimal(), c = this.traffic.near(p.pos); if (c) h = c.broken ? '' : `${k('f')} ${this.traffic.label(c)}`; else if (a && !this.job) h = `${k('f')} ${a.owned ? 'Montar' : a.taken ? 'Montar' : 'Levar este animal (tem dono)'}`; }
    this.hud.setTip(h);
  }
}
