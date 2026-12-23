// Motor de missões do mundo aberto. As missões são só dados (js/missoes/dados*.js); criar outra não pede mudança aqui.
// Guia dos campos: docs/missoes.md. O progresso fica em save.missoes, a cada passo; saves antigos ganham o campo vazio.
import * as THREE from 'three';
import { opcoes } from '../core/Opcoes.js';
import { TOWNS, roadDist } from '../sandbox/geography.js';
import { townInfo } from '../sandbox/towns.js';
import { SPECIES, Animal } from '../characters/Animals.js';
import { POSE } from '../characters/Humanoid.js';
import { figure } from '../world/Builders.js';
import { TIPOS } from './Tipos.js';
import { objeto } from './Objetos.js';
import { PRINCIPAIS } from './dados.js';
import { SECUNDARIAS, DESAFIOS } from './dados2.js';

export const MISSOES = [...PRINCIPAIS, ...SECUNDARIAS, ...DESAFIOS];
const dn = n => `${n} denário${n === 1 ? '' : 's'}`, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// A condição { chave: valor } ou { chave: [valores] } confere com o que o jogador já decidiu
export const vale = (se, est) => !se || Object.entries(se).every(([k, v]) => Array.isArray(v) ? v.includes(est[k]) : est[k] === v);

export class Missoes {
  constructor(sb) {
    this.sb = sb; this.ctx = sb.ctx; this.world = sb.world; this.save = sb.save.missoes; this.save.dados ??= {}; this.save.fama ??= []; this.save.vantagens ??= {};
    this.atual = null; this.gente = {}; this.guardas = []; this.soltos = []; this.fixos = []; this.vez = 0; this.pontos = new Map(); this.fecha = false;
    for (const m of MISSOES) this.poeDono(m);
    for (const m of MISSOES) if (this.dado(m.id).fim) this.consequencia(m);
    this.vantagens();
  }
  dado(id) { return this.save.dados[id] ??= { passo: 0, est: {} }; }
  acha(id) { return MISSOES.find(m => m.id === id); }
  aberta(m) { return (!m.depois || this.ctx.state.isDone(m.depois)) && (m.repete || !this.dado(m.id).fim); }
  tem(v) { return !!this.save.vantagens[v]; }
  get est() { return this.dado(this.atual.id).est; }

  // ---------------------------------------------------------------- Lugares: ['vila', dx, dz] a partir da praça, [x, z] no mapa ou '$chave' sorteada
  ponto(v) {
    if (typeof v === 'string') v = v[0] === '$' ? this.est[v.slice(1)] : [v, 0, 6]; const k = v.join(); if (this.pontos.has(k)) return this.pontos.get(k); let x, z;
    if (typeof v[0] === 'string') {
      const t = TOWNS[v[0]], nav = this.sb.navs[v[0]], qx = t.plaza[0] + v[1], qz = t.plaza[1] + v[2]; [x, z] = [qx, qz];
      // Só vale lugar aonde se chega a pé saindo da praça
      if (nav?.has(x, z)) { const ini = this.praca(v[0], nav); let bom = null; for (let r = 0; r < 12 && !bom; r += 1.5) for (let a = 0; a < 8 && !bom; a++) { const c = nav.near(qx + Math.sin(a * 0.785) * r, qz + Math.cos(a * 0.785) * r, 3); if (c < 0) continue; const q = nav.center(c); if (nav.find(...ini, ...q)) bom = q; if (!r) break; } if (bom) [x, z] = bom; }
    } else { [x, z] = this.world.resolve(v[0], v[1], 0.9); }
    const p = { x, z }; this.pontos.set(k, p); return p;
  }
  praca(id, nav) { const t = TOWNS[id]; return nav.center(nav.near(t.plaza[0], t.plaza[1] + 5, 6)); }
  quem(k) { const m = this.atual; if (k !== 'dono') return this.gente[k]; const o = m.donoPoi ? this.sb.pois.find(q => q.id === m.donoPoi) : m.poi; return { pos: { x: o.x, z: o.z }, nome: m.dono.nome }; }
  nome(k) { return k === 'dono' ? this.atual.dono.nome : this.atual.gente?.[k]?.nome ?? 'alguém'; }
  alt(p) { return this.world.heightAt(p.x, p.z); }

  // ---------------------------------------------------------------- Gente e objetos
  pessoa(g, em) {
    const p = this.ponto(em); if (g.animal) { const a = new Animal(this.world, g.animal, p.x, p.z, { heading: 1, cloth: g.pano }); a.missao = true; return { a, f: a.group, pos: a.pos }; }
    const f = figure({ detail: 0.6, ...g.traje }); f.position.set(p.x, this.alt(p), p.z); f.rotation.y = g.rot ?? Math.atan2(TOWNS.sicar.x - p.x, 1); if (g.pose) f.userData.human.pose = POSE[g.pose]; this.world.add(f); return { f, pos: f.position, g };
  }
  tira(o) { this.world.root.remove(o); }
  toque(def) { const it = this.world.interact(def); this.soltos.push({ fim: () => { this.world.interactables = this.world.interactables.filter(q => q !== it); if (it.mesh) this.tira(it.mesh); } }); return it; }
  coisa(tipo, p, rot = 0) { const o = objeto(tipo); o.position.set(p.x, this.alt(p), p.z); o.rotation.y = rot; this.world.add(o); this.soltos.push({ fim: () => this.tira(o) }); return o; }
  farol(p, cor = 0x9fe3ff) { if (opcoes.marcador) return; const b = this.ctx.beam(cor, { radius: 1, height: 30, opacity: 0.26 }); b.position.set(p.x, this.alt(p), p.z); this.soltos.push({ fim: () => this.tira(b) }); return b; }
  poeDono(m) {
    if (m.donoPoi || !this.aberta(m) && !this.dado(m.id).fim) return; const p = this.ponto(m.em);
    m.poi = this.sb.poi({ id: 'missao-' + m.id, icon: 'missao', x: p.x, z: p.z, fixed: true, pose: m.dono.pose ? POSE[m.dono.pose] : undefined, who: m.dono.traje, radius: 2.8, label: `Falar com ${m.dono.nome}`, always: true, enabled: () => !this.escondido(m) && this.atual?.id !== m.id && !(this.sb.job && !this.atual && !this.dado(m.id).fim), action: () => this.fala(m) });
    m.poi.quieto = () => !this.aberta(m); if (this.escondido(m)) m.poi.fig.visible = false; m.poi.some = () => this.escondido(m);
  }
  escondido(m) { const d = this.dado(m.id); return !!d.fim && (m.mundo ?? []).some(c => c.dono === 'some' && vale(c.se, d.fim)); }
  // Oferta, retomada ou lembrança, conforme o estado da missão
  async fala(m) {
    const d = this.dado(m.id); if (d.fim && !m.repete) return this.conversa(m.lembra, d.fim, m);
    if (this.sb.stars) return this.sb.say(m.dono.nome, 'Com os soldados atrás de você? Volte quando isso passar.');
    if (this.atual) return this.sb.say(m.dono.nome, 'Vejo que está ocupado. Termine e volte.');
    if (d.passo > 0) return this.comeca(m, true);
    let sim = false; const ofe = m.oferta, fim = ofe.at(-1);
    await this.conversa(ofe.slice(0, -1), d.est, m); await this.ctx.say([{ ...this.linha(fim, d.est, m), choices: [{ t: m.sim ?? 'Eu ajudo', then: [() => { sim = true; }] }, { t: 'Agora não' }] }]);
    if (sim) this.comeca(m);
  }
  linha(l, est, m) {
    if (!Array.isArray(l)) return l; const [s, t, o = {}] = l, r = { s: s === 'dono' ? m.dono.nome : m?.gente?.[s]?.nome ?? s, t: t.replace(/\$(\w+)/g, (_, k) => est[k + 'Nome'] ?? est[k] ?? ''), ...o };
    if (r.escolhas) r.choices = r.escolhas.filter(c => vale(c.se, est) && (!c.custa || this.sb.save.money >= c.custa)).map(c => ({ t: c.t + (c.custa ? ` (${dn(c.custa)})` : ''), v: c.v && { [c.v]: 1 }, then: [() => { if (c.custa) this.sb.money(-c.custa); if (c.marca) est[c.marca[0]] = c.marca[1]; }, ...(c.falas ?? []).map(f => this.linha(f, est, m))] }));
    return r;
  }
  // Falas com "se" são decididas na hora, depois das escolhas anteriores
  async conversa(falas, est = this.est, m = this.atual) {
    let lote = []; for (const l of falas ?? []) { if (!vale(l[2]?.se, est)) continue; const q = this.linha(l, est, m); lote.push(q); if (q.choices) { await this.ctx.say(lote); lote = []; } } if (lote.length) await this.ctx.say(lote);
  }

  // ---------------------------------------------------------------- Vida da missão
  async comeca(m, volta = false) {
    if (this.sb.job) { if (this.sb.job.missao) return; this.sb.endJob(false, 0, 'Trabalho abandonado'); }
    const d = this.dado(m.id); if (!volta) { d.passo = 0; d.est = {}; d.inicio = this.sb.tick; }
    this.atual = m; this.save.ativa = m.id;
    if (!volta) for (const [k, l] of Object.entries(m.sorteia ?? {})) { const q = l[Math.floor(Math.random() * l.length)]; d.est[k] = q.em; d.est[k + 'Nome'] = q.nome; }
    const eu = this, j = { missao: m.id, id: 'missao', animals: [], get targets() { return opcoes.marcador ? [] : eu.alvos(); }, get title() { return eu.titulo(); }, update: dt => this.anda(dt) };
    this.sb.startJob(j); if (!volta) this.ctx.banner?.(m.nome, m.repete ? 'Desafio' : m.epoca ?? 'Missão'); await this.entra(d.passo);
  }
  retoma(id) { const m = this.acha(id ?? this.save.ativa); if (m && !this.atual) return this.comeca(m, true); if (!this.atual) this.save.ativa = null; }
  // Para o diário do celular
  lista() { return MISSOES.map(m => { const d = this.dado(m.id), aberta = !m.depois || this.ctx.state.isDone(m.depois); return { m, d, ativa: this.atual === m, estado: this.atual === m ? 'ativa' : d.fim && !m.repete ? 'feita' : !aberta ? 'fechada' : d.passo > 0 ? 'guardada' : 'nova' }; }); }
  feitos(m) { const d = this.dado(m.id); return m.passos.filter((p, i) => i < d.passo && vale(p.se, d.est)).map(p => p.obj); }
  titulo() { const p = this.passo; if (!p) return ''; const c = this.tipo?.conta?.(); return `${this.atual.nome}: ${p.obj}${c ? ` (${c})` : ''}`; }
  alvos() { return (this.tipo?.alvos?.() ?? []).map(q => ({ x: q.x, z: q.z })); }
  limpa() { for (const s of this.soltos.splice(0)) s.fim(); this.guardas = []; const el = document.getElementById('mini'); el.classList.add('hidden'); this.ctx.player.pose = undefined; if (this.sb.job) { this.sb.job.time = undefined; this.sb.job.block = false; } }
  varreGente() { for (const k in this.gente) this.tira(this.gente[k].f); this.gente = {}; }

  async entra(i, tropeco = false) {
    const m = this.atual, d = this.dado(m.id), P = m.passos; while (P[i] && !vale(P[i].se, d.est)) i++;
    this.limpa(); if (!P[i]) return this.termina(); const vez = ++this.vez, p = P[i], pl = this.ctx.player; this.passo = p; this.tipo = null; if (!tropeco) this.quedas = 0; d.passo = i;
    this.entrando = true; this.ctx.state.save();
    // Horário e quem está em cena
    const h = p.hora ?? (this.pronta === m.id ? undefined : P.slice(0, i + 1).findLast(q => q.hora !== undefined)?.hora);
    const troca = () => {
      if (h !== undefined) { this.ctx.env.time = h; } if (p.leva) { const q = this.ponto(p.leva); if (pl.cart || pl.mount) pl.dismount(); pl.spawn(this.world, q.x, q.z, pl.heading); this.world.focus.copy(pl.pos); this.sb.grass.update(true); }
      for (const k in m.gente ?? {}) { const g = m.gente[k], on = vale(g.se, d.est) && (g.de === undefined || i >= this.indice(m, g.de)) && (g.ate === undefined || i <= this.indice(m, g.ate)), em = p.poe?.[k] ?? P.slice(0, i + 1).findLast(q => q.poe?.[k])?.poe[k] ?? g.em; let o = this.gente[k];
        if (!on) { if (o) { this.tira(o.f); delete this.gente[k]; } continue; } if (!o) o = this.gente[k] = this.pessoa(g, em); else if (p.poe?.[k]) { const q = this.ponto(em); o.pos.set(q.x, this.alt(q), q.z); } }
      this.segue = (p.seguem ?? []).filter(k => this.gente[k]); for (const k of this.segue) { const o = this.gente[k]; if (dist(o.pos, pl.pos) > 14) this.junto(o); }
    };
    if (p.leva || (h !== undefined && Math.abs(((h - this.ctx.env.time + 1.5) % 1) - 0.5) > 0.05)) await this.ctx.fade(1300, troca); else troca();
    if (vez !== this.vez) return; this.pronta = m.id; if (p.antes && !tropeco) await this.conversa(p.antes); if (vez !== this.vez) return;
    if (p.carro) await this.empresta(p.carro); if (p.cavalo) this.emprestaCavalo(); this.volta = { x: pl.pos.x, z: pl.pos.z, h: pl.heading };
    if (p.guardas) this.poeGuardas(p.guardas); this.inteiros = p.fragil ?? null; this.trancoT = 2;
    this.tipo = TIPOS[p.tipo](this, p, d.est); const folga = 1 + Math.min(3, this.quedas) * 0.25;
    if (p.tempo) this.sb.job.time = (typeof p.tempo === 'number' ? p.tempo : p.tempo.folga + dist(this.ponto(p.em), pl.pos) * 1.25 / p.tempo.v) * folga; this.tempo0 = this.sb.job.time;
    this.entrando = false; this.ctx.refresh();
  }
  indice(m, id) { return typeof id === 'number' ? id : m.passos.findIndex(q => q.id === id); }
  junto(o) { const p = this.ctx.player.pos, a = this.ctx.player.heading + Math.PI, [x, z] = this.world.resolve(p.x + Math.sin(a) * 1.6, p.z + Math.cos(a) * 1.6, 0.4); o.pos.set(x, this.world.heightAt(x, z), z); }
  async conclui() {
    if (this.fecha || !this.atual) return; this.fecha = true; const vez = this.vez, p = this.passo;
    try { this.sb.job.time = undefined; if (this.inteiros !== null) this.est.inteiros = this.inteiros; if (p.fim) await this.conversa(p.fim); } finally { this.fecha = false; }
    if (vez !== this.vez) return; if (p.vira) this.est[p.vira[0]] = p.vira[1]; this.ctx.audio.chord([0, 7], 0.14); await this.entra(this.dado(this.atual.id).passo + 1);
  }
  // Falhou: volta ao começo do passo, e fica um pouco mais fácil a cada tentativa
  async tropeca(motivo) {
    if (this.fecha || this.entrando || !this.atual) return; this.fecha = true; const vez = this.vez, v = this.volta, pl = this.ctx.player, i = this.dado(this.atual.id).passo, carro = pl.cart; this.quedas++; this.sb.job.time = undefined; this.ctx.toast(motivo);
    await this.ctx.fade(1500, () => { if (vez !== this.vez) return; if (this.passo.carro && this.carro) { pl.dismount(); this.devolve(); } else if (carro) pl.dismount(); pl.spawn(this.world, v.x, v.z, v.h); this.world.focus.copy(pl.pos); this.sb.grass.update(true); });
    this.fecha = false; if (vez === this.vez) await this.entra(i, true);
  }
  // Desistir guarda o progresso; o passo recomeça quando o jogador quiser
  para(msg = 'Missão guardada') { if (!this.atual || this.entrando || this.fecha) return; const m = this.atual; this.sai(); this.save.ativa = null; this.ctx.banner?.(msg, 'Fale com quem a pediu ou abra o celular para retomar'); this.ctx.state.save(); this.ctx.refresh(); return m; }
  sai() { this.vez++; this.limpa(); this.varreGente(); this.devolve(); this.pronta = null; this.atual = this.passo = this.tipo = null; this.segue = []; this.sb.job = null; document.body.classList.remove('has-job'); this.entrando = this.fecha = false; }
  async termina() {
    if (this.fecha) return; this.fecha = true; this.tipo = null; const m = this.atual, d = this.dado(m.id), est = d.est, prim = !d.fim; if (m.horaFim !== undefined) await this.ctx.fade(1200, () => { this.ctx.env.time = m.horaFim; }); if (this.atual !== m) return; await this.conversa(m.final); this.fecha = false; if (this.atual !== m) return;
    const v = m.premio ?? {}; let g = v.denarios ?? 0; if (v.por) g += (est[v.por] ?? 0) * (v.cada ?? 1); if (v.extra && vale(v.extra.se, est)) g += v.extra.denarios;
    let medalha = ''; if (v.medalha) { const f = est.sobra ?? 0; medalha = f > 0.4 ? 'ouro' : f > 0.2 ? 'prata' : 'bronze'; g += v.medalha[medalha]; }
    d.fim = { ...est }; d.vezes = (d.vezes ?? 0) + 1; d.passo = 0; if (v.recorde) d.melhor = Math.max(d.melhor ?? 0, est[v.recorde] ?? d.vezes);
    this.sai(); this.save.ativa = null; if (g) this.sb.money(g); if (v.vantagem && !this.tem(v.vantagem)) { this.save.vantagens[v.vantagem] = 1; this.vantagens(); } if (v.codex) this.ctx.state.unlockCodex(v.codex);
    if (prim) { for (const f of m.fama ?? []) if (vale(f.se, d.fim)) this.save.fama.push({ m: m.id, perto: f.perto, longe: f.longe, vila: f.vila ?? (typeof m.em[0] === 'string' ? m.em[0] : null), bom: f.bom ?? 1 }); this.consequencia(m); }
    this.ctx.audio.chord([0, 4, 7, 12], 0.25); this.ctx.banner?.(m.nome, [medalha && `Medalha de ${medalha}`, g && `+${dn(g)}`, prim && v.texto].filter(Boolean).join(' · ') || 'Missão concluída'); this.sb.save.done[m.id] = d.vezes; this.ctx.state.save(); this.ctx.refresh();
  }

  // ---------------------------------------------------------------- Laço
  anda(dt) {
    if (this.entrando || this.fecha || !this.tipo) return; const p = this.passo; this.grupo(dt); if (this.rondas(dt)) return; if (this.inteiros !== null && this.trancos(dt)) return;
    if (this.sb.job.time !== undefined) this.est.sobra = this.sb.job.time / this.tempo0; this.tipo.passo?.(dt); if (p.carro && this.carro?.broken) this.avisa('Uma roda se soltou: desça e conserte.', 12);
  }
  avisa(t, cada = 6) { this.avisos ??= {}; if ((this.avisos[t] ?? -99) + cada > this.sb.tick) return; this.avisos[t] = this.sb.tick; this.sb.hud.say('', t, 4200); }
  // Quem acompanha: a pé vai atrás; de carro, senta na caçamba
  grupo(dt) {
    const pl = this.ctx.player, c = pl.cart; (this.segue ?? []).forEach((k, n) => { const o = this.gente[k]; if (!o) return; const h = o.f.userData.human;
      if (c) { o.bordo = true; h.auto = false; h.v = 0; h.pose = POSE.SIT_GROUND; const b = c.heading, t = c.kind === 'biga' ? 0.15 : 0.7 + n * 0.75, l = n % 2 ? 0.35 : -0.35, y = c.seat(_v).y; o.pos.set(c.pos.x - Math.sin(b) * t + Math.cos(b) * l, y - (c.standing ? 0.05 : 0.72), c.pos.z - Math.cos(b) * t - Math.sin(b) * l); o.f.rotation.y = b; return; }
      if (o.bordo) { o.bordo = false; h.auto = true; h.pose = 0; this.junto(o); }
      const a = n ? this.gente[this.segue[n - 1]].pos : pl.pos, d = dist(a, o.pos); if (d > 30) this.junto(o); else if (d > 1.9) this.caminha(o.f, a, Math.min(6.6, 1 + d * 1.1) * dt); });
  }
  caminha(f, q, passo) {
    const dx = q.x - f.position.x, dz = q.z - f.position.z, d = Math.hypot(dx, dz); if (d < Math.max(0.2, passo)) return true;
    const [x, z] = this.world.resolve(f.position.x + dx / d * passo, f.position.z + dz / d * passo, 0.35, 'nav'); const real = Math.hypot(x - f.position.x, z - f.position.z); f.position.set(x, this.world.heightAt(x, z), z); let a = Math.atan2(dx, dz) - f.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); f.rotation.y += a * Math.min(1, passo * 3);
    // Preso numa quina: contorna de lado
    if (real < passo * 0.3) { f.lado = (f.lado ?? 1) * ((f.preso = (f.preso ?? 0) + 1) % 40 ? 1 : -1); const [u, w] = this.world.resolve(f.position.x + dz / d * passo * f.lado, f.position.z - dx / d * passo * f.lado, 0.35, 'nav'); f.position.set(u, this.world.heightAt(u, w), w); } return false;
  }
  // Caminho pelas ruas: a lista de lugares vira pontos que contornam as casas
  rota(l) { const out = []; let a = null; for (const v of l) { const b = this.ponto(v), nav = a && this.sb.navs && Object.values(this.sb.navs).find(n => n.has(a.x, a.z) && n.has(b.x, b.z)), c = nav?.find(a.x, a.z, b.x, b.z); if (c) for (const [x, z] of c) out.push({ x, z }); else out.push(b); a = b; } return out; }
  poeGuardas(l) {
    const n = this.passo.guardasPor ? Math.min(l.length, 1 + (this.dado(this.atual.id).vezes ?? 0)) : l.length;
    this.guardas = l.slice(0, n).map(r => { const rota = this.rota([...r, r[0]]), f = figure({ detail: 0.6, armor: true, skin: 0xb58560, hand: 2 }); f.position.set(rota[0].x, this.alt(rota[0]), rota[0].z); this.world.add(f); this.soltos.push({ fim: () => this.tira(f) }); return { f, rota, k: 1, viu: 0 }; });
  }
  rondas(dt) {
    const pl = this.ctx.player.pos, baixo = this.ctx.player.crouching, alc = (baixo ? 6 : 12) * (this.tem('manto') ? 0.8 : 1) * (1 - Math.min(3, this.quedas) * 0.12);
    for (const g of this.guardas) {
      const f = g.f, dx = pl.x - f.position.x, dz = pl.z - f.position.z, d = Math.hypot(dx, dz) || 1, frente = (dx * Math.sin(f.rotation.y) + dz * Math.cos(f.rotation.y)) / d;
      const ve = (d < alc && frente > 0.45 || d < 1.6) && this.world.clearance(f.position.x, f.position.y + 1.6, f.position.z, dx / d, -0.4 / d, dz / d, d) >= d - 0.6;
      if (ve) { if (!g.viu) this.ctx.audio.sfx?.('tick'); g.viu += dt; f.rotation.y = Math.atan2(dx, dz); if (g.viu > 0.8) { this.ctx.audio.sfx?.('alert'); this.tropeca(this.passo.visto ?? 'A ronda viu você. Agache e espere que ela vire a esquina.'); return true; } }
      else { g.viu = Math.max(0, g.viu - dt); if (this.caminha(f, g.rota[g.k], 1.6 * dt)) g.k = (g.k + 1) % g.rota.length; }
    } return false;
  }
  // Carga frágil ou gente ferida: batida e pressa fora da estrada estragam
  trancos(dt) {
    const c = this.ctx.player.cart; if (!c) return false; this.trancoT -= dt; const v = Math.abs(c.speed), fora = roadDist(c.pos.x, c.pos.z) > 4.5 && v > 6.2; if (this.trancoT > 0 || !(fora || this.bateu)) return false;
    this.trancoT = 1.6; this.bateu = false; this.inteiros--; this.ctx.audio.sfx?.('jar'); this.ctx.refresh(); if (this.inteiros <= 0) { this.tropeca(this.passo.perde ?? 'Sacudiu demais.'); return true; }
    this.sb.hud.say('', `${this.passo.tranco ?? 'Cuidado com os trancos.'} (${this.inteiros})`, 2600); return false;
  }
  caiu() { this.recomeca = true; }
  tempoFim() { this.tropeca(this.passo?.falha ?? 'O tempo acabou. Tente de novo.'); }
  update() { // chamado pelo mundo a cada quadro
    if (this.recomeca && !this.sb.downing && !this.ctx.busy() && this.atual) { this.recomeca = false; this.entra(this.dado(this.atual.id).passo, true); }
    if (!this.tentou && this.save.ativa && !this.ctx.busy() && !this.sb.job) { this.tentou = true; this.retoma(); }
    if ((this.longeT = (this.longeT ?? 0) - 1) < 0) { this.longeT = 30; const p = this.ctx.player.pos; for (const o of this.fixos) o.f.visible = dist(o.p, p) < 130; }
  }

  // ---------------------------------------------------------------- Emprestados
  async empresta(tipo) {
    const T = this.sb.traffic, pl = this.ctx.player, serve = c => c && !c.broken && (tipo === 'qualquer' || c.kind === tipo || (tipo === 'carroca' && c.kind === 'raeda')); if (serve(pl.cart) || serve(this.carro) && dist(this.carro.pos, pl.pos) < 70 || !T.carts) return;
    this.devolve(); const c = T.deliver(tipo === 'qualquer' ? 'carroca' : tipo, { owner: 'missao' }); c.rented = true; this.carro = c; this.avisa(`${c.name} emprestada, à beira da estrada (ponto verde).`, 1);
  }
  emprestaCavalo() { const pl = this.ctx.player; if (pl.mount?.species === 'cavalo' || this.bicho) return; const a = this.sb.add('cavalo', pl.pos.x + 2.5, pl.pos.z + 1.5, { cloth: 0x8a2418 }); a.taken = true; this.bicho = a; this.avisa('Um cavalo emprestado espera ao seu lado.', 1); }
  devolve() {
    const pl = this.ctx.player; if (this.carro) { if (pl.cart === this.carro) pl.dismount(); this.sb.traffic.remove(this.carro); this.carro = null; }
    if (this.bicho) { if (pl.mount === this.bicho) pl.dismount(); this.tira(this.bicho.group); this.sb.animals = this.sb.animals.filter(a => a !== this.bicho); this.bicho = null; }
  }

  // ---------------------------------------------------------------- O que fica no mundo
  consequencia(m) {
    const fim = this.dado(m.id).fim; for (const c of m.mundo ?? []) {
      if (!vale(c.se, fim) || c.dono) continue; const p = this.ponto(c.em);
      if (c.obj) { const o = objeto(c.obj); o.position.set(p.x, this.alt(p) + (c.y ?? 0), p.z); o.rotation.y = c.rot ?? 0; if (c.s) o.scale.setScalar(c.s); this.world.add(o); this.fixos.push({ f: o, p }); }
      else if (c.animal) { const a = this.sb.add(c.animal, p.x, p.z, { range: 3, wild: true }); a.home = { x: p.x, z: p.z }; }
      else if (c.grupo) for (let i = 0; i < c.grupo.length; i++) { const a = (c.arco ?? Math.PI * 2) / c.grupo.length * i + (c.gira ?? 0), q = c.fila ? { x: p.x + Math.sin(c.gira ?? 0) * i * 1.1, z: p.z + Math.cos(c.gira ?? 0) * i * 1.1 } : { x: p.x + Math.sin(a) * (c.raio ?? 2.6), z: p.z + Math.cos(a) * (c.raio ?? 2.6) }, f = figure({ detail: 0.45, ...c.grupo[i] }); f.position.set(q.x, this.alt(q), q.z); f.rotation.y = Math.atan2(p.x - q.x, p.z - q.z) + (c.fila ? Math.PI : 0) || 0; f.userData.human.pose = POSE[c.pose ?? 'TALK']; this.world.add(f); this.fixos.push({ f, p: q }); }
      else { const o = this.sb.poi({ id: `mundo-${m.id}-${c.nome}`, icon: 'missao', x: p.x, z: p.z, fixed: true, pose: c.pose ? POSE[c.pose] : undefined, who: c.traje, label: `Falar com ${c.nome}`, always: true, action: () => this.conversa(c.falas, fim, m) }); o.quieto = () => true; }
    }
    if (m.poi && this.escondido(m)) m.poi.fig.visible = false;
  }
  vantagens() {
    const V = this.save.vantagens, sb = this.sb, feito = this.postas ??= {}, um = (k, fn) => { if (V[k] && !feito[k]) { feito[k] = 1; fn(); } }, poi = o => { const q = sb.poi({ always: true, icon: 'mao', radius: 3, ...o }); q.quieto = () => true; };
    um('agua', () => { const [x, z] = townInfo.sicar.well; poi({ id: 'agua', x, z, radius: 3.4, label: 'Beber água do poço', enabled: () => sb.health < 100, action: () => { sb.heal(60); this.ctx.audio.sfx?.('splash'); this.ctx.toast('Água fria do poço. Você se sente melhor.'); } }); });
    um('barco', () => { const [x, z] = townInfo.cafarnaum.shore, a = this.ponto([x, z - 4]), b = this.ponto([252, -336]), vai = q => async () => { const p = this.ctx.player; if (p.mount || p.cart) p.dismount(); await this.ctx.fade(1800, () => { p.spawn(this.world, q.x, q.z, p.heading); this.world.focus.copy(p.pos); sb.grass.update(true); this.ctx.env.time = (this.ctx.env.time + 0.02) % 1; }); };
      poi({ id: 'barco-a', ...a, label: 'Atravessar o lago de barco', enabled: () => !sb.stars, action: vai({ x: b.x + 2, z: b.z + 2 }) }); poi({ id: 'barco-b', ...b, label: 'Voltar a Cafarnaum de barco', enabled: () => !sb.stars, action: vai({ x: a.x - 2, z: a.z + 1 }) }); });
    um('casa', () => { const q = this.ponto(['cesareia', -8, 16]); poi({ id: 'casa-amiga', ...q, label: 'Descansar na casa amiga', who: { robe: 0x5d6b8a, skin: 0xa87452, hood: 0xe8dfc8, face: 'woman' }, enabled: () => !sb.stars && sb.health < 100, action: () => { sb.health = 100; sb.persist(); this.ctx.state.save(); sb.say('Júnia', 'Quem protegeu os nossos em Jerusalém tem lugar nesta mesa.'); } }); });
    if (V.sela) this.sela();
    um('feira', () => { const o = sb.pois.find(q => q.id === 'vende-camelojerico'); if (o) o.it.label = `Comprar camelo (${dn(this.preco('jerico', 50))})`; }); um('pao', () => { const o = sb.pois.find(q => q.id === 'pao-nazare'); if (o) o.it.label = 'Aceitar um pão (de graça)'; });
  }
  sela() { const o = this.sb.own; if (this.tem('sela') && !o.selada) { o.selada = true; o.spec = { ...SPECIES[o.species], max: SPECIES[o.species].max * 1.08 }; } }
  preco(vila, base) { return vila === 'nazare' && this.tem('pao') ? 0 : vila === 'jerico' && this.tem('feira') ? Math.max(1, Math.round(base * 0.8)) : base; }

  // ---------------------------------------------------------------- O mundo lembra (ideia I1)
  // O que se fala de André: na vila onde aconteceu, de perto; nas outras, como notícia que chegou
  boato(vila) { const l = this.save.fama.filter(f => f.vila === vila ? f.perto : f.longe); if (!l.length) return null; const f = l[(this.boatoN = (this.boatoN ?? Math.floor(Math.random() * 9)) + 1) % l.length]; return { t: f.vila === vila ? f.perto : f.longe, bom: f.bom }; }
  // Ações soltas também correm de boca em boca (furto, briga, socorro); guarda só a última de cada tipo
  falado(tipo, vila) { const T = FAMA[tipo]; if (!T || !vila) return; this.save.fama = this.save.fama.filter(f => f.m !== tipo); this.save.fama.push({ m: tipo, vila, perto: T[0], longe: T[1].replace('$vila', TOWNS[vila]?.name ?? ''), bom: T[2] }); }
  perdoa() { this.save.fama = this.save.fama.filter(f => f.bom > 0); this.save.fama.push({ m: 'acerto', vila: 'jerico', perto: 'Você acertou as contas com todos. Isso não se vê todo dia.', longe: 'Você é aquele que devolveu o que devia? Em Jericó só se fala disso.', bom: 1 }); }
}
const _v = new THREE.Vector3();
const FAMA = {
  hit: ['Você bateu em gente daqui. Não esqueci.', 'Ouvi dizer que você levantou a mão contra alguém em $vila. Fique longe dos meus.', -1], steal: ['Quem perdeu um animal nesta vila sabe quem levou.', 'Um forasteiro anda levando o que não é dele em $vila. Parece com você.', -1],
  samaritano: ['Você é o que trouxe o ferido nos braços. Deus lhe pague.', 'Em $vila contam de um viajante que parou na estrada quando ninguém parou.', 1], ovelha: ['O pastor Eliabe não para de falar de você.', 'Um pastor de $vila disse que um estranho procurou as ovelhas dele até de noite.', 1],
  salteadores: ['Graças a você, meu filho viaja sozinho de novo.', 'A estrada de Jericó está mais calma. Dizem que foi um homem só, com um cajado.', 1],
};
