// Motor de cenas: um capítulo é uma lista de passos (missões) mais uma função que monta o cenário.
// Tipos de passo:
//   falar    ir até alguém e conversar
//   visitar  vários pontos, em qualquer ordem (recolher, distribuir, ouvir pessoas)
//   escoltar levar pessoas até um ponto sem ser visto pelas patrulhas
//   seguir   acompanhar alguém que caminha
// Cada passo pode ter: ir [x,z] (leva o jogador até lá), env {}, som {}, antes (falas), falas, volta [x,z], patrulha, ao(ctx,k).
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { Water } from '../world/Water.js';
import { fbm, smoothstep } from '../core/Noise.js';
import { house, oliveTree, palmTree, rocks, npc, radiantFigure, grass, lamp, wall } from '../world/Builders.js';
import { materials, PIGMENTS } from '../world/Materials.js';
import { Crowd } from '../crowd/Crowd.js';
import { POSE, HAND } from '../characters/Humanoid.js';
import { nextStory } from '../sandbox/content.js';
import { wait, campfire, beacon } from './common.js';

// Falas curtas: J e B citam o texto em paráfrase; F é criada para o jogo a partir dele; X é ficção; Q traz escolhas.
export const B = (s, t, r, o) => ({ s, t, r, ...o });
export const J = (t, r) => ({ s: 'O Mestre', t, r });
export const N = (t, r) => ({ s: 'Narrador', t, r });
export const F = (s, t, r) => ({ s, t, r, f: 1 });
export const X = (s, t) => ({ s, t });
export const A = t => ({ s: 'André', t });
export const Q = (t, ...c) => ({ s: 'Você', t, choices: c.map(([t2, v, then]) => ({ t: t2, v: v ? { [v]: 1 } : undefined, then })) });

const ROUPA = i => ({ robe: PIGMENTS[i % PIGMENTS.length], hood: PIGMENTS[(i * 5 + 3) % PIGMENTS.length], skin: [0x8d5a3b, 0x9e6b47, 0xa87452, 0xb58560][i % 4] });
export const mulher = i => ({ ...ROUPA(i), face: 'woman' }), homem = i => ({ ...ROUPA(i), face: 'man' }), velho = i => ({ ...ROUPA(i), face: 'elder' }), moco = i => ({ ...ROUPA(i), face: 'youth', long: 0 }), romano = { armor: true, hand: HAND.SPEAR };
export { POSE, HAND };

// Peças simples para recolher ou decorar
function peca(tipo) {
  const m = materials(), g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  if (tipo === 'cesto') { add(new THREE.CylinderGeometry(0.34, 0.25, 0.36, 14), m.mud, 0, 0.18); for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.12, 8, 6), m.cloth(0xc9954a), Math.sin(i * 1.26) * 0.16, 0.38, Math.cos(i * 1.26) * 0.16); }
  else if (tipo === 'jarro') { add(new THREE.SphereGeometry(0.27, 14, 10), m.mud, 0, 0.3).scale.y = 1.2; add(new THREE.CylinderGeometry(0.1, 0.13, 0.22, 10), m.mud, 0, 0.66); }
  else if (tipo === 'fardo') { add(new THREE.BoxGeometry(1, 0.8, 0.8), m.wood, 0, 0.4); add(new THREE.BoxGeometry(1.04, 0.1, 0.84), m.darkWood, 0, 0.4); }
  else if (tipo === 'rolo') { const r = add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10), m.cloth(0xe6d3a3), 0, 1.08); r.rotation.z = Math.PI / 2; add(new THREE.BoxGeometry(0.8, 1, 0.6), m.wood, 0, 0.5); }
  else if (tipo === 'mesa') { add(new THREE.BoxGeometry(2, 0.08, 1), m.wood, 0, 0.75); for (const x of [-0.9, 0.9]) add(new THREE.BoxGeometry(0.1, 0.75, 0.9), m.darkWood, x, 0.37); for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 10), m.gold, -0.5 + i * 0.25, 0.82, 0.1); }
  else if (tipo === 'tear') { for (const x of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.1, 1.9, 0.1), m.darkWood, x, 0.95); add(new THREE.BoxGeometry(1.5, 0.1, 0.1), m.darkWood, 0, 1.85); add(new THREE.PlaneGeometry(1.2, 1.3), new THREE.MeshStandardMaterial({ map: m.cloth(0x9c3b2b).map, color: 0xb8743a, side: THREE.DoubleSide }), 0, 1.15); }
  else if (tipo === 'altar') { add(new THREE.BoxGeometry(1.4, 1.3, 1.4), m.marble, 0, 0.65); add(new THREE.BoxGeometry(1.7, 0.2, 1.7), m.marble, 0, 1.4); }
  else if (tipo === 'candelabro') { add(new THREE.CylinderGeometry(0.12, 0.45, 2.6, 12), m.gold, 0, 1.3); add(new THREE.CylinderGeometry(0.35, 0.15, 0.25, 12), m.gold, 0, 2.7); add(new THREE.SphereGeometry(0.17, 10, 8), m.glow(0xffb050, 3), 0, 2.98).scale.y = 1.6; }
  else if (tipo === 'pedra') { add(new THREE.DodecahedronGeometry(0.4, 0), m.limestoneWarm, 0, 0.25); add(new THREE.DodecahedronGeometry(0.3, 0), m.limestoneWarm, 0.5, 0.2, 0.2); }
  else if (tipo === 'trono') { add(new THREE.BoxGeometry(2, 1, 2), m.marble, 0, 0.5); add(new THREE.BoxGeometry(2, 2.6, 0.4), m.marble, 0, 2.2, -0.8); }
  return g;
}

function kit(ctx, c) {
  const { world } = ctx, k = {
    THREE, m: materials(), world, ctx,
    prop(tipo, x, z, rot = 0, y) { const g = peca(tipo); g.position.set(x, y ?? world.heightAt(x, z), z); g.rotation.y = rot; world.add(g); return g; },
    casas(lista, mat = 'limestone', o = {}) { lista.forEach(([x, z, w = 7, d = 7, h = 3.6, rot = 0], i) => house(world, x, z, { w, d, h, rot, mat: k.m[mat], stairs: i % 3 === 0, ...o })); },
    // Fileiras de casas dos dois lados de uma rua no eixo X
    rua(x1, x2, z, larg = 12, mat = 'limestone') { for (let x = x1, i = 0; x <= x2; x += 10, i++) for (const s of [-1, 1]) house(world, x, z + s * (larg / 2 + 4), { w: 8, d: 7, h: 3.4 + (i * 7 + s + 1) % 3 * 0.7, mat: k.m[mat], stairs: false, rot: s > 0 ? Math.PI : 0 }); },
    olivas(n, x, z, w, d, seed = 1, evitar = () => false) { let s = seed * 97 + 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = x + (r() - 0.5) * w, b = z + (r() - 0.5) * d; if (!evitar(a, b) && !world.groundAt(a, b).deep && world.heightAt(a, b) > (world.water?.level ?? -99) + 0.4) oliveTree(world, a, b, seed * 50 + i); } },
    palmas(l) { l.forEach(([x, z], i) => palmTree(world, x, z, i + 9)); },
    pedras(n, evitar, mat = 'rock') { rocks(world, n, { x: 0, z: 0, w: 330, d: 330 }, 7, { mat: k.m[mat], avoid: evitar }); },
    capim(n, x, z, w, d, evitar, o = {}) { grass(world, n, { x, z, w, d }, { seed: 11, avoid: evitar, ...o }); },
    // Sala com paredes e porta aberta ao sul, vigas em cima e lamparinas
    sala(x, z, w, d, h = 3.6, mat = 'plaster') { const b = world.heightAt(x, z), P = (a, e, f, g) => wall(world, x + a, z + e, x + f, z + g, { h, t: 0.5, mat: k.m[mat], base: b - 0.4 }); P(-w / 2, -d / 2, w / 2, -d / 2); P(-w / 2, -d / 2, -w / 2, d / 2); P(w / 2, -d / 2, w / 2, d / 2); P(-w / 2, d / 2, -1.6, d / 2); P(1.6, d / 2, w / 2, d / 2);
      for (let i = 0; i <= w / 2; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, d), k.m.darkWood); v.position.set(x - w / 2 + i * 2, b + h - 0.1, z); v.castShadow = true; world.add(v); } for (const q of [-1, 1]) lamp(world, x + q * w * 0.32, b + 1.6, z - d / 2 + 0.7, { intensity: 9, distance: 13 }); },
    caixa(x, y, z, w, h, d, mat, solido = true) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === 'string' ? k.m[mat] : mat); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; world.add(o); if (solido) world.addBoxCollider(x, z, w, d, 0, h); return o; },
    estrada(x1, z1, x2, z2, w = 5) { const len = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(len / 2), geo = new THREE.PlaneGeometry(len, w, n, 3).rotateX(-Math.PI / 2), m = k.m.road.clone(), an = Math.atan2(z2 - z1, x2 - x1), p = geo.attributes.position, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2; m.map = m.map.clone(); m.map.repeat.set(len / 6, 1); m.map.needsUpdate = true; for (const q of ['normalMap', 'roughnessMap', 'aoMap']) if (m[q]) { m[q] = m[q].clone(); m[q].repeat.set(len / 6, 1); }
      for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), X0 = cx + a * Math.cos(an) - b * Math.sin(an), Z0 = cz + a * Math.sin(an) + b * Math.cos(an); p.setXYZ(i, X0, world.heightAt(X0, Z0) + 0.07, Z0); } geo.computeVertexNormals(); const o = new THREE.Mesh(geo, m); o.receiveShadow = true; world.rua(o, cx, cz, len, w, -an); },
    multidao(count, x, z, w, d, o = {}) { return new Crowd(world, { count: Math.round(count * ((world.grassScale ?? 1) > 0.5 ? 1 : 0.6)), area: { x, z, w, d }, seed: 31, ...o }); },
    rodear(cr, x, z, minR = 4, maxR = 13, arc = Math.PI * 2, facing = 0) { cr.gather(new THREE.Vector3(x, 0, z), { minR, maxR, fraction: 1, arc, facing }); },
    fogo: (x, z) => campfire(ctx, x, z), farol: (x, z, cor) => beacon(ctx, x, z, cor), wait, lamp: (x, y, z, o) => lamp(world, x, y, z, o),
  };
  return k;
}

export function cena(c) {
  const key = p => `${c.id}_${p.id}`, P = c.passos; P.at(-1).id = 'fim';
  const indice = state => { const i = P.findIndex(p => !state.isDone(key(p))); return i < 0 ? P.length : i; };
  // Ao recarregar no meio do capítulo, valem o lugar e o horário do último passo que os mudou
  const herdado = (i, campo) => P.slice(0, i + 1).findLast(p => p[campo])?.[campo];
  const vistos = (state, p) => state.data.choices[key(p) + '_v'] ?? [];
  return {
    id: c.id, act: c.act, title: c.title, ref: c.ref, era: c.era, bloom: c.bloom,
    env: { fixedTime: true, time: 0.4, fog: 0.003, fogColor: 0xe0cfa8, exposure: 1.3, ...c.env }, mood: { root: 146.83, scale: 'dorian', density: 0.5, wind: 0.2, crowd: 0.2, waves: 0, ...c.mood },
    spawn: { x: c.spawn[0], z: c.spawn[1], heading: c.spawn[2] ?? Math.PI },
    start(state) { const q = herdado(indice(state), 'ir') ?? c.spawn; return { x: q[0], z: q[1], heading: q[2] ?? c.spawn[2] ?? Math.PI }; },
    passos: () => ({ spawn: c.spawn, passos: P }),   // usado pelos testes
    objective(state) { const p = P[indice(state)]; if (!p) return 'Siga viagem'; return p.obj + (p.tipo === 'visitar' ? ` (${vistos(state, p).length}/${p.pontos.length})` : ''); },
    build(ctx) {
      const { world, state, player } = ctx, ch = c.chao ?? {}, planos = ch.planos ?? [];
      const altura = ch.fn ?? ((x, z) => { let h = (fbm(x * 0.013 + (ch.seed ?? 3), z * 0.013, 4, ch.seed ?? 3) - 0.35) * (ch.alt ?? 8) + 1.5; for (const [px, pz, r, y = 2] of planos) { const s = smoothstep(r, r + 14, Math.hypot(x - px, z - pz)); h = h * s + y * (1 - s); } return h; });
      world.setTerrain(altura); if (c.limite) world.bounds = c.limite;
      if (!ch.sem) world.add(buildTerrain({ size: 400, segments: 180, height: altura, color: palettes[ch.pal ?? 'judean'] }));
      if (ch.agua !== undefined) { world.water = new Water({ size: 420, level: ch.agua, color: ch.cor ?? 0x2a5a62 }); world.add(world.water.mesh); }
      const k = kit(ctx, c); k.i = () => indice(state); c.montar?.(ctx, k);

      // Pessoas em cena só nos passos delas (de..ate); o colisor acompanha
      const elenco = (c.gente ?? []).map(g => {
        const [x, z, o = {}, rot = 0, de = 0, ate = 99] = g, f = o.mestre ? radiantFigure(world, x, z, { y: o.y }) : npc(world, x, z, o, rot); f.rotation.y = rot; if (o.pose) f.userData.human.pose = o.pose;
        return { f, de, ate, col: world.cellAt(x, z).findLast(q => !q.box && Math.abs(q.x - x) < 1e-6 && Math.abs(q.z - z) < 1e-6) };
      });
      const cena = ctx.cena = { lider: null, guardas: [], grupo: [] }; let atual = -1, preso = false, fechando = false;
      const limpar = () => { for (const g of [...cena.guardas.map(q => q.f), ...cena.grupo, cena.lider?.f]) if (g) g.visible = false; cena.guardas = []; cena.grupo = []; cena.lider = null; };
      async function entrar(i, inicio = false) {
        atual = i; const p = P[i]; limpar(); for (const e of elenco) { e.f.visible = i >= e.de && i <= e.ate; if (e.col) e.col.off = !e.f.visible; } if (!p) return;
        if (p.ir && !inicio) await ctx.fade(1500, () => { player.spawn(world, p.ir[0], p.ir[1], p.ir[2] ?? player.heading); if (p.env) ctx.env.configure({ ...c.env, fixedTime: true, ...p.env }); });
        else { const e = inicio ? herdado(i, 'env') : p.env; if (e) ctx.env.configure({ ...c.env, fixedTime: true, ...e }); }
        const som = inicio ? herdado(i, 'som') : p.som; if (som) ctx.audio.setMood(som); ctx.rain(p.chuva ?? 0); ctx.env.overcast = p.chuva ?? herdado(i, 'env')?.overcast ?? c.env?.overcast ?? 0;
        if (p.tipo === 'escoltar') {
          cena.guardas = p.patrulha.map(rota => ({ rota, k: 0, f: npc2(world, rota[0], romano) }));
          cena.grupo = (p.grupo ?? []).map((o, n) => npc2(world, [player.pos.x - 1.2 * (n + 1), player.pos.z + 0.8 * (n % 2 ? 1 : -1)], o));
        }
        if (p.tipo === 'seguir') cena.lider = { f: p.lider.mestre ? radiantFigure(world, p.rota[0][0], p.rota[0][1]) : npc2(world, p.rota[0], p.lider), k: 1, rota: p.rota };
        if (cena.lider && p.lider.mestre) { const q = world.cellAt(...p.rota[0]).at(-1); if (q) q.off = true; }
        p.ao?.(ctx, k); ctx.refresh();
        if (p.antes) { await ctx.wait(inicio ? 1500 : 250); while (inicio && ctx.busy()) await wait(200); if (ctx.cena !== cena) return; await ctx.say(p.antes); }
        if (p.tipo === 'visitar' && vistos(state, p).length >= p.pontos.length) await concluir(p);   // o jogo foi fechado no meio da fala final
      }
      async function concluir(p) {
        if (fechando || state.isDone(key(p))) return; fechando = true;   // apertar E durante a cena final não conclui duas vezes
        try { await p.fim?.(ctx, k); } finally { fechando = false; } if (ctx.cena !== cena) return; const i = P.indexOf(p); if (i < P.length - 1) ctx.complete(key(p));
        if (i < P.length - 1) return entrar(i + 1);
        ctx.complete(key(p)); const n = nextStory(state); if (n) state.unlockRegion(n.id); ctx.travel(n?.id ?? 'terra', { white: !!c.env?.vision });
      }
      P.forEach((p, i) => {
        const vez = () => atual === i && !preso && !fechando && !state.isDone(key(p));
        if (p.tipo === 'visitar') p.pontos.forEach((q, n) => {
          const feito = () => vistos(state, p).includes(n), g = q.peca ? k.prop(q.peca, q.x, q.z, 0, q.y) : null; if (g && p.some) { g.visible = false; world.onUpdate(() => { g.visible = i >= atual && !feito() && (p.sempre || i === atual); }); }
          world.interact({ id: `${key(p)}_${n}`, pos: [q.x, q.y ?? null, q.z], radius: q.r ?? 2.6, label: q.label ?? p.label, markerHeight: q.peca ? 1.5 : 2.6, enabled: () => vez() && !feito(), action: async () => {
            if (q.falas) await ctx.say(q.falas); else { ctx.audio.chord([0, 7], 0.12); if (q.aviso) ctx.toast(q.aviso); }
            state.setChoice(key(p) + '_v', [...vistos(state, p), n]); ctx.refresh(); if (vistos(state, p).length >= p.pontos.length) { if (p.depois) await ctx.say(p.depois); await concluir(p); }
          } });
        });
        else { const alvo = p.tipo === 'seguir' ? p.rota.at(-1) : [p.x, p.z];
          world.interact({ id: key(p), pos: [alvo[0], p.y ?? null, alvo[1]], radius: p.r ?? 3.4, label: p.label ?? 'Aproximar-se', enabled: () => vez() && (p.tipo !== 'seguir' || cena.lider?.chegou), action: async () => { if (p.falas) await ctx.say(p.falas); await concluir(p); } }); }
      });
      P.forEach((p, i) => { if (p.tipo === 'seguir') { const g = world.interact({ id: key(p) + '_guia', pos: [p.rota[0][0], null, p.rota[0][1]], radius: 0, label: '', markerHeight: 2.6, enabled: () => atual === i && !!cena.lider && !cena.lider.chegou, action() {} }); world.onUpdate(() => { if (atual === i && cena.lider) { g.pos.copy(cena.lider.f.position); g.mesh.position.x = g.pos.x; g.mesh.position.z = g.pos.z; } }); } });
      // Patrulhas, acompanhantes e guia
      const olho = new THREE.Vector3();
      world.onUpdate(dt => {
        const p = P[atual]; if (!p) return; const px = player.pos.x, pz = player.pos.z;
        for (const g of cena.guardas) {
          if (ctx.busy()) break; andar(world, g.f, g.rota[g.k], 1.7 * dt) && (g.k = (g.k + 1) % g.rota.length);
          const dx = px - g.f.position.x, dz = pz - g.f.position.z, d = Math.hypot(dx, dz), alcance = player.crouching ? 5.5 : 10; olho.set(g.f.position.x, g.f.position.y + 1.6, g.f.position.z);
          const frente = (dx * Math.sin(g.f.rotation.y) + dz * Math.cos(g.f.rotation.y)) / (d || 1);
          if (!preso && d < alcance && (frente > 0.5 || d < 1.8) && world.clearance(olho.x, olho.y, olho.z, dx / d, -0.4 / d, dz / d, d) >= d - 0.6) { preso = true; ctx.toast(p.visto ?? `A patrulha viu você. Espere, ${ctx.input.isTouch ? 'toque em Agachar' : `agache (${ctx.input.nome('c')})`} e passe por trás das casas.`); ctx.audio.rumble(1); (async () => { await ctx.fade(1400, () => { const v = p.volta ?? p.ir ?? c.spawn; player.spawn(world, v[0], v[1], player.heading); cena.grupo.forEach((f, n) => f.position.set(v[0] - 1.2 * (n + 1), world.heightAt(v[0], v[1]), v[1])); }); preso = false; })(); }
        }
        cena.grupo.forEach((f, n) => { const t = n ? cena.grupo[n - 1].position : player.pos, d = Math.hypot(t.x - f.position.x, t.z - f.position.z); if (d > 22) f.position.set(t.x - 1, world.heightAt(t.x - 1, t.z), t.z); else if (d > 1.7) andar(world, f, [t.x, t.z], Math.min(7, d * 1.6) * dt); });
        const L = cena.lider; if (L && !L.chegou && !ctx.busy()) { const d = Math.hypot(px - L.f.position.x, pz - L.f.position.z); if (d < 13 && andar(world, L.f, L.rota[L.k], (p.ritmo ?? 2.3) * dt)) { if (++L.k >= L.rota.length) L.chegou = true; else if (p.meio?.[L.k - 1]) ctx.say(p.meio[L.k - 1]); } }
      });
      entrar(indice(state), true);
    },
  };
}
function npc2(world, [x, z], o) { const f = npc(world, x, z, o, 0), q = world.cellAt(x, z).findLast(a => !a.box && a.x === x && a.z === z); if (q) q.off = true; return f; }
function andar(world, f, [x, z], passo) {
  const dx = x - f.position.x, dz = z - f.position.z, d = Math.hypot(dx, dz); if (d < Math.max(0.15, passo)) return true;
  f.position.x += dx / d * passo; f.position.z += dz / d * passo; f.position.y = world.heightAt(f.position.x, f.position.z); let a = Math.atan2(dx, dz) - f.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); f.rotation.y += a * Math.min(1, passo * 3); return false;
}
