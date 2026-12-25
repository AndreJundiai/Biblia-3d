// Construção das vilas, do Templo, do porto e da vegetação. Tudo é agrupado em poucas malhas
// (uma por material e por vila) para caber em qualquer navegador.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materials, pbr, modelMaterial } from '../world/Materials.js';
import { parede, folhas, planta } from '../world/Amostra.js';
import { models, Scatter } from '../world/Models.js';
import { rng, fbm, smoothstep } from '../core/Noise.js';
import { Canteiros } from '../core/Fila.js';
import { TOWNS, ROADS, TRACK, FIELDS, LAKE, HALF, roadDist, roadAt, fieldAt, biome, jordanX, terraHeight, drawHousesOnMap } from './geography.js';

const CLOTHS = [0x9c3b2b, 0x2f4a7a, 0xc9a24a, 0x6b5a7a, 0x7a8456, 0xd8ccb0];
export const nightGlow = new THREE.MeshStandardMaterial({ color: 0x2a1a0c, emissive: 0xff9a40, emissiveIntensity: 0, roughness: 1 });
nightGlow.userData.shared = true;
// O mesmo brilho para as janelas e tochas dos lotes (o tipo de malha muda o programa da GPU)
const glowLot = { Janela: nightGlow.clone(), Chama: new THREE.MeshStandardMaterial({ color: 0x3a2410, emissive: 0xffa040, emissiveIntensity: 0.25, roughness: 1 }) };
for (const k in glowLot) glowLot[k].userData.shared = true;
export function setGlow(night, t = 0) { nightGlow.emissiveIntensity = glowLot.Janela.emissiveIntensity = night * 2.2; glowLot.Chama.emissiveIntensity = 0.2 + night * (3.2 + Math.sin(t * 17) * 0.35 + Math.sin(t * 29) * 0.25); }
const matCache = {};
function mat(key) {
  const M = materials();
  if (key === 'janela') return nightGlow;
  if (key.startsWith('pano')) return matCache[key] ||= Object.assign(M.cloth(CLOTHS[+key.slice(4)]), { side: THREE.DoubleSide });
  if (key === 'limestone') return matCache.lime ||= parede(pbr(new THREE.MeshStandardMaterial({ map: M.limestoneWarm.map, color: 0xe6dccb, roughness: 0.9 }), 'calcario'));
  if (key === 'basalt') return matCache.bas ||= pbr(new THREE.MeshStandardMaterial({ map: M.limestone.map, color: 0x5d5856, roughness: 0.95 }), 'basalto', { color: 0xffffff });
  if (key === 'cal') return matCache.cal ||= pbr(new THREE.MeshStandardMaterial({ map: M.plaster.map, color: 0xe9ddc4, roughness: 0.95 }), 'reboco');
  if (key === 'telha') return matCache.telha ||= pbr(new THREE.MeshStandardMaterial({ map: M.plaster.map, color: 0xa85a38, roughness: 0.9 }), 'telha', { color: 0xffffff });
  return M[key];
}

// Acumulador de caixas/colunas por material
class Batch {
  constructor() { this.parts = {}; }
  geo(key, g) { (this.parts[key] ||= []).push(g); return this; }
  box(key, x, y, z, w, h, d, rot = 0, ox = 0, oz = 0, tile = 3) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; uv.setXY(i, uv.getX(i) * a / tile, uv.getY(i) * b / tile); }
    g.translate(ox, 0, oz); g.rotateY(rot); g.translate(x, y + h / 2, z);
    return this.geo(key, g);
  }
  cyl(key, x, y, z, r, h, r2 = r, seg = 10) { return this.geo(key, new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y + h / 2, z)); }
  build(world) {
    for (const k in this.parts) {
      const m = new THREE.Mesh(mergeGeometries(this.parts[k]), mat(k));
      m.material.userData.shared = true;
      m.castShadow = m.receiveShadow = true;
      world.add(m);
    }
  }
}

const mapHouses = [];
// Casas do Blender. body: volumes sólidos [x, z, largura, fundo, altura]; door: x da porta; steps: escada externa
const WALL = { limestone: 'pedra', basalt: 'negra', mud: 'barro', marble: 'reboco' }, MAPC = { limestone: '#6b5232', mud: '#6b5232', basalt: '#3c3835', marble: '#a5573a' };
const HOUSES = {
  casa_a: { door: [-0.95, 2.7] }, casa_b: { door: [-1.2, 3], steps: 1 }, casa_c: { door: [-1.4, 3], steps: 1 }, casa_d: { door: [-1.5, 3.2] }, casa_e: { door: [0.7, 2.5] },
  casa_f: { door: [-1.3, 3.3], body: [[-1.5, 0, 4.6, 6.6, 3.9], [2.3, -1.65, 3, 3.3, 3.3], [3.65, 1.6, 0.3, 3.2, 1.5], [3.3, 3.15, 0.9, 0.3, 1.5], [1.2, 3.15, 0.8, 0.3, 1.5]] },
};
const pickHouse = (style, q) => style === 'marble' ? (q < 0.62 ? 'casa_d' : q < 0.8 ? 'casa_c' : 'casa_f') : q < 0.24 ? 'casa_a' : q < 0.46 ? 'casa_b' : q < 0.66 ? 'casa_c' : q < 0.84 ? 'casa_e' : 'casa_f';
function modelHouse(world, S, name, x, z, y, { rot, style, r, info, tint }) {
  const H = HOUSES[name], q = models.size[name], c = Math.cos(rot), s = Math.sin(rot), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], hs = 0.94 + r() * 0.12;
  S.put(name, x, y, z, rot, { s: [1, hs, 1], mats: { Parede: WALL[style] }, tint, near: 34, far: 760 });
  for (const [lx, lz, w, d, h] of H.body ?? [[0, 0, q.w, q.d, (name === 'casa_c' ? 6 : name === 'casa_d' ? 4.6 : q.h + 0.8) * hs]]) world.addBoxCollider(...at(lx, lz), w, d, rot, h);
  if (H.steps) world.addBoxCollider(...at(q.w / 2 + 0.42, q.d / 2 - 1.75), 0.86, 3.3, rot, 2.4);
  if (name === 'casa_e') for (const k of [-1, 1]) world.addCircleCollider(...at(0.7 + k * 1.15, q.d / 2 + 1.6), 0.08);
  const [dx, dz] = at(H.door[0], H.door[1] + 0.75); info.doors.push({ x: dx, z: dz, rot });
  mapHouses.push({ x, z, w: q.w, d: q.d, rot, c: MAPC[style] });
}
function house(world, B, x, z, y, { w, d, h, rot, style, r }) {
  const wall = style === 'marble' ? 'cal' : style === 'mud' ? 'mud' : style;
  const trim = style === 'basalt' ? 'mud' : style === 'marble' ? 'telha' : 'mud';
  const c = Math.cos(rot), s = Math.sin(rot), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  B.box(wall, x, y - 1.2, z, w, h + 1.2, d, rot);
  const two = r() < 0.32, h2 = two ? 2.5 : 0;
  if (style === 'marble' && !two) { // telhado romano de duas águas
    const g = new THREE.CylinderGeometry(d * 0.62, d * 0.62, w + 0.7, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 6 * 3);
    g.scale(1, 0.55, 1); g.translate(0, d * 0.17, 0); g.rotateY(rot); g.translate(x, y + h, z); B.geo('telha', g);
  } else {
    B.box(trim, x, y + h, z, w + 0.3, 0.22, d + 0.3, rot);
    for (const q of [1, -1]) { B.box(wall, x, y + h + 0.2, z, w + 0.1, 0.55, 0.22, rot, 0, q * d / 2); B.box(wall, x, y + h + 0.2, z, 0.22, 0.55, d + 0.1, rot, q * w / 2, 0); }
    if (two) { B.box(wall, x, y + h + 0.2, z, w * 0.55, h2, d * 0.95, rot, -w * 0.2, 0); B.box(trim, x, y + h + h2 + 0.2, z, w * 0.6, 0.2, d, rot, -w * 0.2, 0); B.box('janela', x, y + h + 1.1, z, 0.6, 0.8, 0.06, rot, -w * 0.2, d * 0.475 + 0.02); }
  }
  B.box('darkWood', x, y, z, 1.05, 2.05, 0.12, rot, -w * 0.18, d / 2 + 0.02);
  B.box(style === 'basalt' ? 'limestone' : 'wood', x, y + 2.05, z, 1.4, 0.2, 0.25, rot, -w * 0.18, d / 2 + 0.03);
  B.box('janela', x, y + 1.35, z, 0.55, 0.65, 0.06, rot, w * 0.26, d / 2 + 0.01);
  B.box('janela', x, y + 1.4, z, 0.06, 0.6, 0.5, rot, w / 2 + 0.01, -d * 0.15);
  if (r() < 0.45) { // toldo
    const key = 'pano' + Math.floor(r() * CLOTHS.length);
    const g = new THREE.PlaneGeometry(2.6, 1.7, 5, 3).rotateX(-Math.PI / 2 + 0.32), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - Math.cos(p.getX(i) * 1.2) * 0.14);
    g.computeVertexNormals(); g.translate(-w * 0.18, 2.45, d / 2 + 0.85); g.rotateY(rot); g.translate(x, y, z); B.geo(key, g);
    for (const q of [-1, 1]) { const [px, pz] = at(-w * 0.18 + q * 1.2, d / 2 + 1.6); B.cyl('wood', px, y, pz, 0.05, 2.15, 0.05, 6); }
  }
  if (r() < 0.4) for (let i = 0; i < 6; i++) B.box(wall, x, y, z, 0.85, (i + 1) * h / 6, 0.5, rot, w / 2 + 0.42, d / 2 - 0.4 - i * 0.5);
  world.addBoxCollider(x, z, w, d, rot, h + h2 + 0.4);
  mapHouses.push({ x, z, w, d, rot, c: style === 'basalt' ? '#3c3835' : style === 'marble' ? '#a5573a' : '#6b5232' });
}

function well(world, B, x, z, y) {
  B.cyl('limestone', x, y - 0.3, z, 1.25, 1.15, 1.2, 14); B.cyl('darkRock', x, y + 0.7, z, 0.95, 0.17, 0.95, 14);
  for (const q of [-1, 1]) B.cyl('wood', x + q * 1.1, y, z, 0.07, 2.5, 0.07, 6);
  B.box('wood', x, y + 2.4, z, 2.6, 0.12, 0.14);
  world.addCircleCollider(x, z, 1.35);
}
export function stall(world, B, x, z, y, rot, seed) {
  const r = rng(seed), key = 'pano' + Math.floor(r() * 5), c = Math.cos(rot), s = Math.sin(rot);
  B.box('wood', x, y + 0.75, z, 3, 0.1, 1.3, rot); B.box('darkWood', x, y, z, 2.9, 0.75, 0.1, rot, 0, 0.55);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const lx = a * 1.45, lz = b * 0.62; B.cyl('wood', x + lx * c + lz * s, y, z - lx * s + lz * c, 0.05, b > 0 ? 2.2 : 2.6, 0.05, 6); }
  const g = new THREE.PlaneGeometry(3.4, 2, 6, 2).rotateX(-Math.PI / 2 + 0.22), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - Math.cos(p.getX(i)) * 0.1);
  g.computeVertexNormals(); g.translate(0, 2.5, 0.1); g.rotateY(rot); g.translate(x, y, z); B.geo(key, g);
  for (let i = 0; i < 12; i++) { const lx = -1.2 + (i % 6) * 0.48, lz = i < 6 ? -0.25 : 0.25; B.geo(['pano2', 'pano0', 'pano4'][Math.floor(r() * 3)], new THREE.SphereGeometry(0.13 + r() * 0.06, 7, 5).translate(x + lx * c + lz * s, y + 0.93, z - lx * s + lz * c)); }
  world.addBoxCollider(x, z, 3, 1.4, rot, 1.2);
}

// ---------------------------------------------------------------- Vilas
export const townInfo = {};   // id -> { stalls:[], posts:[] }
export const jarSpots = [];
export const lampPosts = [];
export let scatter = null;
let vestidas = false;
export function buildTowns(world) {
  if (!vestidas) { vestidas = true; for (const v of Object.values(WALL)) parede(modelMaterial('Parede', v, true), v); }
  const Sc = scatter = models.ready ? new Scatter(world) : null;
  mapHouses.length = jarSpots.length = lampPosts.length = 0;
  for (const id in TOWNS) {
    const t = TOWNS[id], r = rng(id.length * 97 + Math.round(t.x)), B = new Batch(), [px, pz] = t.plaza, placed = [];
    const lamp = (x, z, y) => { if (Sc) { Sc.put('tocha', x, y, z, r() * 6, { near: 22, far: 170 }); world.addCircleCollider(x, z, 0.12); lampPosts.push(new THREE.Vector3(x, y + 2.75, z)); return; } B.cyl('darkWood', x, y, z, 0.07, 2.3, 0.05, 6); B.cyl('bronze', x, y + 2.3, z, 0.1, 0.16, 0.2, 8); B.geo('janela', new THREE.SphereGeometry(0.13, 7, 6).scale(1, 1.6, 1).translate(x, y + 2.6, z)); lampPosts.push(new THREE.Vector3(x, y + 2.8, z)); };
    const temple = id === 'jerusalem' ? { x: 94, z: 330, hw: 31, hd: 39 } : null;
    const info = townInfo[id] = { stalls: [], doors: [], seats: [], work: [], lines: [] };
    const free = (x, z, R) => roadDist(x, z) > R + 2.6 && Math.hypot(x - px, z - pz) > t.pr + R && !(temple && Math.abs(x - temple.x) < temple.hw + R && Math.abs(z - temple.z) < temple.hd + R) && !(temple && x < temple.x && Math.abs(z - temple.z) < 7 + R) && !(id === 'cesareia' && Math.abs(x + 545) < 14 && Math.abs(z + 150) < 16);
    const step = id === 'jerusalem' ? 9.2 : 10.5;
    for (let gx = -t.R; gx <= t.R; gx += step) for (let gz = -t.R; gz <= t.R; gz += step) {
      const x = t.x + gx + (r() - 0.5) * 2.5, z = t.z + gz + (r() - 0.5) * 2.5;
      const kind = Sc && pickHouse(t.style, r()), ms = kind && models.size[kind];
      const w = ms ? ms.w : 5.4 + r() * 2.4, d = ms ? ms.d : 5.2 + r() * 2.2, rad = Math.hypot(w, d) / 2;
      const lim = id === 'jerusalem' ? t.R - 9 : t.R - 2;
      if (Math.hypot(x - t.x, z - t.z) > lim || !free(x, z, rad - 0.6) || r() < 0.1) continue;
      if (terraHeight(x, z) < 2 || placed.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + rad - 0.9)) continue;
      // Fachada voltada para a praça, em ângulos retos com leve desvio
      const face = Math.round(Math.atan2(px - x, pz - z) / (Math.PI / 2)) * Math.PI / 2 + (r() - 0.5) * 0.12;
      if (Sc) modelHouse(world, Sc, kind, x, z, terraHeight(x, z), { rot: face, style: t.style, r, info, tint: CLOTHS[Math.floor(r() * CLOTHS.length)] });
      else house(world, B, x, z, terraHeight(x, z), { w, d, h: 2.9 + r() * 0.7, rot: face, style: t.style, r });
      placed.push([x, z, rad]);
      if (r() < 0.45) { const a = face + (r() - 0.5), q = rad + 0.4; const jx = x + Math.sin(a) * q, jz = z + Math.cos(a) * q; if (roadDist(jx, jz) > 2.5) jarSpots.push([jx, jz]); }
    }
    // Praça: poço, barracas e tochas
    if (id !== 'jerusalem') { info.well = [px + 4.5, pz - 5]; if (Sc) { Sc.put('poco', px + 4.5, t.y, pz - 5, 0.4, { near: 24, far: 220 }); world.addCircleCollider(px + 4.5, pz - 5, 1.35); } else well(world, B, px + 4.5, pz - 5, t.y); }
    const ns = id === 'jerusalem' ? 7 : id === 'cesareia' ? 5 : 3;
    for (let i = 0, a = 0.6; i < 24 && info.stalls.length < ns; i++, a += 2.399) {
      const q = t.pr - 2.2, x = px + Math.sin(a) * q, z = pz + Math.cos(a) * q;
      if (roadDist(x, z) < 4 || info.stalls.some(s => Math.hypot(s.x - x, s.z - z) < 4.6)) continue;
      const rot = a + Math.PI; if (Sc) { Sc.put('barraca', x, terraHeight(x, z), z, rot, { tint: CLOTHS[(i + ns) % 5], near: 20, far: 240 }); world.addBoxCollider(x, z, 3, 1.4, rot, 1.2); } else stall(world, B, x, z, terraHeight(x, z), rot, i * 31 + ns);
      info.stalls.push({ x, z, rot, fx: x + Math.sin(rot) * 1.7, fz: z + Math.cos(rot) * 1.7, bx: x - Math.sin(rot) * 1.2, bz: z - Math.cos(rot) * 1.2 });
      jarSpots.push([x + Math.cos(rot) * 2.1, z - Math.sin(rot) * 2.1], [x + Math.cos(rot) * 2.5, z - Math.sin(rot) * 2.5 + 0.5]);
    }
    for (let i = 0; i < (id === 'jerusalem' ? 8 : 4); i++) { const a = i * 1.571 + 0.79, q = i < 4 ? t.pr * 0.72 : t.R * 0.6, x = px + Math.sin(a) * q, z = pz + Math.cos(a) * q; if (roadDist(x, z) > 3 && !placed.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + 0.5) && !(temple && Math.abs(x - temple.x) < 32 && Math.abs(z - temple.z) < 40)) lamp(x, z, terraHeight(x, z)); }
    if (Sc) dressTown(world, Sc, id, t, info, placed, r, temple);
    if (id === 'jerusalem') { cityWalls(world, B, t); templeMount(world, B, temple); }
    if (id === 'cesareia') harbour(world, B);
    if (id === 'cafarnaum') pier(world, B);
    B.build(world);
  }
  const B = new Batch(); hippodrome(world, B); aqueduct(world, B); milestones(world, B, Sc); B.build(world);
  if (Sc) { Sc.scale = world.detail ?? 1; Sc.build(k => glowLot[k]); world.onUpdate(() => Sc.refresh()); }
  drawHousesOnMap(mapHouses); planta(mapHouses, ROADS.map(r => r.line), TOWNS);
}

// Mobília das ruas: o que cada casa tem à porta, os ofícios e os lugares de sentar
const DOORSTEP = [['talha', 0.36], ['anfora', 0.2], ['cesto', 0.3], ['banco', 0], ['banco', 0], ['lenha', 0.55], ['saco', 0.28], ['bau', 0.45], ['caixote', 0.42], ['fardo', 0.36], ['pote', 0.18]];
const TRADES = { jerusalem: ['tear', 'forno', 'moinho', 'varal', 'mesa', 'mesa'], belem: ['forno', 'tear', 'cocho'], jerico: ['moinho', 'forno', 'cocho', 'tenda', 'varal'], sicar: ['forno', 'tear', 'cocho'], nazare: ['forno', 'mesa', 'tear', 'cocho'], cafarnaum: ['rede', 'rede', 'forno', 'mesa'], cesareia: ['mesa', 'forno', 'varal', 'moinho', 'cocho'] };
const TRADE = { tear: [1, 0.5, 0.9], forno: [0.95, 1.05, 1.5], moinho: [1.1, 1.1, 1.9], varal: [1.7, 0.2, 0.8], mesa: [0.9, 0.45, 0.95], cocho: [0.9, 0.4, 1], tenda: [2, 1.7, 2.5], rede: [1.45, 0.3, 0.9] }; // meia largura, meio fundo, onde se trabalha
function dressTown(world, S, id, t, info, placed, r, temple) {
  const free = (x, z, R) => { const [a, b] = world.resolve(x, z, R); return Math.hypot(a - x, b - z) < 0.01 && roadDist(x, z) > R + 2.7 && terraHeight(x, z) > 1.4 && !(temple && x < temple.x && Math.abs(z - temple.z) < 8); };
  const tint = () => CLOTHS[Math.floor(r() * CLOTHS.length)];
  for (const d of info.doors) {
    const c = Math.cos(d.rot), s = Math.sin(d.rot);
    for (const side of [-1, 1]) for (let k = 0; k < 2; k++) {
      if (r() < 0.42) continue;
      const [n, R] = DOORSTEP[Math.floor(r() * DOORSTEP.length)], o = side * (1.15 + k * 0.85 + r() * 0.2), x = d.x + o * c - 0.38 * s, z = d.z - o * s - 0.38 * c;
      if (!free(x, z, Math.max(R, 0.3) * 0.7)) continue;
      const y = terraHeight(x, z);
      if (n === 'banco') { if (k) continue; const bx = d.x + side * 1.9 * c - 0.33 * s, bz = d.z - side * 1.9 * s - 0.33 * c; if (!free(bx, bz, 0.38) || !free(bx + 0.6 * c, bz - 0.6 * s, 0.38) || !free(bx - 0.6 * c, bz + 0.6 * s, 0.38)) continue; S.put('banco', bx, y, bz, d.rot, { near: 16, far: 90 }); world.addBoxCollider(bx, bz, 1.4, 0.3, d.rot, 0.5); for (const q of [-0.4, 0.4]) info.seats.push({ x: bx + q * c, z: bz - q * s, rot: d.rot, h: 0.47 }); continue; }
      S.put(n, x, y, z, d.rot + (r() - 0.5) * 0.8, { tint: [0xcdb98e, 0xb89a6a, 0xa8906c][k + (side > 0 ? 1 : 0)], near: 15, far: 85, s: 0.92 + r() * 0.16 }); if (R > 0.25) world.addCircleCollider(x, z, R * 0.8);
    }
  }
  // Barracas: mercadoria em volta e balança no balcão
  info.stalls.forEach((q, i) => {
    const c = Math.cos(q.rot), s = Math.sin(q.rot), at = (lx, lz) => [q.x + lx * c + lz * s, q.z - lx * s + lz * c];
    for (const [n, lx, lz] of [[['sacos_graos', 'caixote', 'fardo', 'cesto'][i % 4], -2.35, 0.1], [['talha', 'sacos_graos', 'anfora', 'caixote'][(i + id.length) % 4], 2.3, -0.4]]) { const [x, z] = at(lx, lz); if (free(x, z, 0.3)) { S.put(n, x, terraHeight(x, z), z, q.rot + lx, { tint: tint(), near: 18, far: 110 }); world.addCircleCollider(x, z, 0.4); } }
    const [x, z] = at(1.36, -0.3); S.put('balanca', x, terraHeight(x, z) + 0.83, z, q.rot + 0.5, { near: 12, far: 40 });
  });
  // Ofícios num anel entre a praça e as casas
  const [px, pz] = t.plaza;
  for (const n of TRADES[id]) for (let k = 0; k < 60; k++) {
    const a = r() * 6.28, q = t.pr * 0.9 + r() * t.R * 0.62, x = px + Math.sin(a) * q, z = pz + Math.cos(a) * q, [hw, hd, fz] = TRADE[n], R = Math.hypot(hw, hd) + 0.5, rot = a + Math.PI;
    if (!free(x, z, R) || Math.hypot(x - t.x, z - t.z) > t.R - 4) continue;
    const y = terraHeight(x, z), fx = x + Math.sin(rot) * fz, fw = z + Math.cos(rot) * fz; if (!free(fx, fw, 0.35)) continue;
    S.put(n, x, y, z, rot, { tint: tint(), near: 20, far: 130 }); if (n === 'forno' || n === 'moinho') world.addCircleCollider(x, z, hw); else if (n !== 'tenda') world.addBoxCollider(x, z, hw * 2, hd * 2, rot, 1);
    if (n !== 'cocho' && n !== 'tenda') info.work.push({ x: fx, z: fw, rot: rot + Math.PI, kind: n }); if (n === 'cocho') info.trough = [x, z];
    break;
  }
  // Bancos da praça
  for (let i = 0, n = 0; i < 40 && n < 4; i++) { const a = i * 2.4 + 0.2, q = t.pr * (0.4 + (i % 5) * 0.1), x = px + Math.sin(a) * q, z = pz + Math.cos(a) * q; if (!free(x, z, 0.9)) continue; n++; const rot = a + Math.PI, c = Math.cos(rot), s = Math.sin(rot); S.put('banco', x, terraHeight(x, z), z, rot, { near: 18, far: 110 }); world.addBoxCollider(x, z, 1.4, 0.3, rot, 0.5); for (const g of [-0.4, 0.4]) info.seats.push({ x: x + g * c, z: z - g * s, rot, h: 0.47 }); }
}

function cityWalls(world, B, t) {
  const K = 28, R = t.R, P = i => [t.x + Math.sin(i / K * Math.PI * 2) * R, t.z + Math.cos(i / K * Math.PI * 2) * R];
  const seg = (x1, z1, x2, z2) => {
    const L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.5) return;
    const x = (x1 + x2) / 2, z = (z1 + z2) / 2, rot = -Math.atan2(z2 - z1, x2 - x1), y = Math.min(terraHeight(x1, z1), terraHeight(x2, z2)) - 1;
    B.box('limestone', x, y, z, L + 0.4, 9, 2, rot); B.box('limestone', x, y + 9, z, L + 0.6, 0.35, 2.6, rot);
    for (let k = 0; k < L / 2.1; k++) B.box('limestone', x, y + 9.3, z, 1.1, 0.95, 0.5, rot, -L / 2 + 1 + k * 2.1, 0.95);
    world.addBoxCollider(x, z, L + 0.4, 2, rot, 9);
    mapHouses.push({ x, z, w: L + 1, d: 3, rot, c: '#3f3220' });
  };
  const tower = (x, z, h = 12) => { const y = terraHeight(x, z) - 1; B.box('limestone', x, y, z, 5, h, 5); B.box('limestone', x, y + h, z, 5.7, 0.4, 5.7); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) B.box('limestone', x + a * 2.4, y + h + 0.4, z + b * 2.4, 0.95, 0.95, 0.95); world.addBoxCollider(x, z, 5, 5, 0, h); mapHouses.push({ x, z, w: 6, d: 6, rot: 0, c: '#3f3220' }); };
  for (let i = 0; i < K; i++) {
    const [x1, z1] = P(i), [x2, z2] = P(i + 1);
    // Portas onde as estradas cruzam o muro
    let best = 99, bt = 0;
    for (let k = 0; k <= 30; k++) { const d = roadDist(x1 + (x2 - x1) * k / 30, z1 + (z2 - z1) * k / 30); if (d < best) { best = d; bt = k / 30; } }
    if (best < 1.2) {
      const L = Math.hypot(x2 - x1, z2 - z1), g = 4.6 / L, ux = (x2 - x1), uz = (z2 - z1), a = Math.max(0, bt - g), b = Math.min(1, bt + g);
      seg(x1, z1, x1 + ux * a, z1 + uz * a); seg(x1 + ux * b, z1 + uz * b, x2, z2);
      const gx = x1 + ux * bt, gz = z1 + uz * bt, rot = -Math.atan2(uz, ux), q = 7 / L;
      tower(x1 + ux * (bt - q), z1 + uz * (bt - q)); tower(x1 + ux * (bt + q), z1 + uz * (bt + q));
      const y = terraHeight(gx, gz); B.box('limestone', gx, y + 5.6, gz, 12, 3.2, 2.4, rot); B.box('wood', gx, y + 5.3, gz, 9.4, 0.35, 2.2, rot);
    } else seg(x1, z1, x2, z2);
    if (i % 4 === 0 && best > 9) tower(x1, z1, 11);
  }
}

function templeMount(world, B, { x: cx, z: cz, hw, hd }) {
  const base = TOWNS.jerusalem.y, top = base + 3.2;
  B.box('limestone', cx, base - 3, cz, hw * 2, 6.2, hd * 2, 0, 0, 0, 5);
  world.addPlatform(cx, cz, hw * 2, hd * 2, top);
  world.addRamp(cx - hw - 5, cz, 10, 12, base, top, 'x+');
  for (let i = 0; i < 10; i++) B.box('limestone', cx - hw - 9.5 + i, base - 1, cz, 1.02, 1 + (i + 0.5) * 0.32, 12);
  mapHouses.push({ x: cx, z: cz, w: hw * 2, d: hd * 2, rot: 0, c: '#d8c08c' }, { x: cx + 6, z: cz, w: 26, d: 15, rot: 0, c: '#8a6a2c' });
  // Pórticos
  const col = (x, z) => { B.cyl('marble', x, top, z, 0.42, 5, 0.36, 12); B.box('marble', x, top, z, 1.05, 0.3, 1.05); B.box('marble', x, top + 5, z, 1.1, 0.35, 1.1); world.addCircleCollider(x, z, 0.45); };
  for (let z = -hd + 2; z <= hd - 2; z += 5.35) { col(cx + hw - 6, cz + z); }
  for (let x = -hw + 3; x <= hw - 6; x += 5.35) { col(cx + x, cz + hd - 5); col(cx + x, cz - hd + 5); }
  B.box('wood', cx + hw - 3.3, top + 5.35, cz, 6.6, 0.5, hd * 2); B.box('limestone', cx + hw - 0.6, top, cz, 1.2, 5.4, hd * 2); world.addBoxCollider(cx + hw - 0.6, cz, 1.2, hd * 2, 0, 6);
  for (const q of [-1, 1]) { B.box('wood', cx - 3, top + 5.35, cz + q * (hd - 2.7), hw * 2 - 6, 0.5, 5.6); B.box('limestone', cx, top, cz + q * (hd - 0.6), hw * 2, 5.4, 1.2); world.addBoxCollider(cx, cz + q * (hd - 0.6), hw * 2, 1.2, 0, 6); }
  for (const q of [-1, 1]) { const L = hd - 9; B.box('limestone', cx - hw + 0.4, top, cz + q * (9 + L / 2 - 0.5), 0.8, 1, L); world.addBoxCollider(cx - hw + 0.4, cz + q * (9 + L / 2 - 0.5), 0.8, L, 0, 1); }
  // Santuário: fachada larga voltada para o poente da rampa (simplificação de percurso), ouro no alto
  const sx = cx + 6;
  B.box('marble', sx, top, cz, 27, 1.1, 19); B.box('marble', sx + 4, top + 1.1, cz, 18, 13, 11, 0, 0, 0, 6); B.box('marble', sx - 7, top + 1.1, cz, 5, 16, 18, 0, 0, 0, 6);
  B.box('gold', sx - 7, top + 17.1, cz, 5.5, 0.6, 18.6); B.box('gold', sx + 4, top + 14.1, cz, 18.5, 0.5, 11.5);
  B.box('gold', sx - 9.55, top + 1.1, cz, 0.12, 8, 4.4); B.box('pano0', sx - 9.62, top + 1.1, cz, 0.06, 7.4, 3.6);
  for (const q of [-7.4, -4.4, 4.4, 7.4]) { B.cyl('marble', sx - 10.4, top + 1.1, cz + q, 0.6, 12, 0.52, 14); B.box('gold', sx - 10.4, top + 13.1, cz + q, 1.5, 0.6, 1.5); }
  B.box('marble', sx - 10, top + 13.7, cz, 2.4, 1.2, 18);
  for (let i = -8; i <= 8; i += 2) { B.geo('gold', new THREE.ConeGeometry(0.12, 0.9, 5).translate(sx - 7, top + 18.1, cz + i)); }
  for (let i = 0; i < 3; i++) B.box('marble', sx - 14 - i * 0.7, top, cz, 0.7, 0.9 - i * 0.3, 12);
  world.addBoxCollider(sx, cz, 27, 19, 0, 18);
  // Altar do átrio
  B.box('limestone', cx - 16, top, cz + 14, 5.5, 2.4, 5.5); B.box('bronze', cx - 16, top + 2.4, cz + 14, 4.4, 0.25, 4.4); world.addBoxCollider(cx - 16, cz + 14, 5.5, 5.5, 0, 3);
}

function pier(world, B) {
  // Procura a margem entre Cafarnaum e o lago
  const t = TOWNS.cafarnaum; let k = 0;
  const X = q => t.x + (LAKE.x - t.x) * q, Z = q => t.z + 14 + (LAKE.z - t.z - 14) * q;
  while (terraHeight(X(k), Z(k)) > 0.6 && k < 1) k += 0.01;
  const x = X(k), z = Z(k); townInfo.cafarnaum.pier = [x + 14, z]; townInfo.cafarnaum.shore = [x - 3, z];
  B.box('wood', x + 7, 0.75, z, 20, 0.2, 2.6); for (let i = 0; i < 6; i++) for (const q of [-1.2, 1.2]) B.cyl('darkWood', x - 1 + i * 3.4, -4, z + q, 0.14, 5.6, 0.12, 6);
  world.addPlatform(x + 7, z, 20, 2.6, 0.95);
}
function harbour(world, B) {
  const z = -150; townInfo.cesareia.dock = [-572, z];
  B.box('limestone', -590, -7, z, 64, 8.6, 9); world.addPlatform(-590, z, 64, 9, 1.6);
  world.addRamp(-554, z, 10, 9, terraHeight(-549, z), 1.6, 'x-');
  B.box('limestone', -626, -7, z - 26, 9, 8.6, 60); world.addPlatform(-626, z - 26, 9, 60, 1.6);
  // Farol
  const fx = -626, fz = z - 52; B.box('limestone', fx, 1.6, fz, 7, 11, 7); B.box('marble', fx, 12.6, fz, 5, 7, 5); B.cyl('marble', fx, 19.6, fz, 1.8, 4, 1.6, 12); B.geo('janela', new THREE.SphereGeometry(1, 10, 8).translate(fx, 24.4, fz)); world.addBoxCollider(fx, fz, 7, 7, 0, 22);
  // Templo de Roma e Augusto
  const tx = -545, tz = -150 + 40, y = terraHeight(tx, tz) - 0.4;
  B.box('marble', tx, y - 1, tz, 15, 2.8, 20); world.addBoxCollider(tx, tz, 15, 20, 0, 12);
  for (let i = 0; i < 5; i++) for (const q of [-6, 6]) B.cyl('marble', tx + q, y + 1.8, tz - 8 + i * 4, 0.5, 6.4, 0.42, 12);
  for (const q of [-2, 2]) for (const e of [-8, 8]) B.cyl('marble', tx + q, y + 1.8, tz + e, 0.5, 6.4, 0.42, 12);
  B.box('cal', tx, y + 1.8, tz, 7.6, 6.4, 11); B.box('marble', tx, y + 8.2, tz, 14.6, 0.8, 19); B.geo('telha', new THREE.CylinderGeometry(8.6, 8.6, 19.4, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 2 * 0 + Math.PI).scale(1, 0.42, 1).translate(tx, y + 10.6, tz));
  mapHouses.push({ x: tx, z: tz, w: 15, d: 20, rot: 0, c: '#efe6d2' }, { x: -590, z, w: 64, d: 9, rot: 0, c: '#8a7a5c' }, { x: -626, z: z - 26, w: 9, d: 60, rot: 0, c: '#8a7a5c' });
}
function hippodrome(world, B) {
  const { x, z, rx, rz, y } = TRACK;
  for (let i = 0; i < 6; i++) B.box('limestone', x + 1, y + i * 0.55 - 0.5, z - rz - 7 - i * 0.9, 74, 0.6 + 0.5, 1);
  world.addBoxCollider(x + 1, z - rz - 9.4, 74, 5.8, 0, 3.4);
  B.box('limestone', x, y - 0.3, z, 66, 1.3, 1.6); world.addBoxCollider(x, z, 66, 1.6, 0, 1.2);
  for (const q of [-1, 1]) { B.geo('marble', new THREE.ConeGeometry(0.7, 4.5, 10).translate(x + q * 33, y + 3, z)); B.cyl('marble', x + q * 33, y - 0.2, z, 1.1, 1.2, 1.1, 12); }
  B.box('marble', x, y + 1, z, 1.1, 5, 1.1); B.geo('gold', new THREE.ConeGeometry(0.75, 1, 4).translate(x, y + 6.5, z));
  B.box('road', x, y + 0.03, z + rz - 6, 0.6, 0.05, 15);
  mapHouses.push({ x: x + 1, z: z - rz - 9.4, w: 74, d: 6, rot: 0, c: '#b9a27a' }, { x, z, w: 66, d: 2, rot: 0, c: '#7a6440' });
}
function aqueduct(world, B) {
  for (let i = 0; i < 20; i++) {
    const x = -478 + i * 1.4, z = -218 - i * 9.4, y = terraHeight(x, z), top = 13, rot = 0.147;
    B.box('limestone', x, y - 1, z, 2, top - y - 1.4, 2.4, rot); world.addBoxCollider(x, z, 2, 2.4, rot, 10);
    B.box('limestone', x + 0.7, top - 1.6, z - 4.7, 2.2, 1.6, 9.7, -rot); B.box('limestone', x + 0.7, top - 2.6, z - 4.7, 1.8, 1.1, 4, -rot, 0, 3.6); B.box('limestone', x + 0.7, top - 2.6, z - 4.7, 1.8, 1.1, 4, -rot, 0, -3.6);
    mapHouses.push({ x: x + 0.7, z: z - 4.7, w: 2.6, d: 9.6, rot: -rot, c: '#8a7450' });
  }
}
function milestones(world, B, Sc) {
  for (const r of ROADS) for (let s = 60; s < r.total - 40; s += 120) {
    const [x, z, h] = roadAt(r, s), mx = x + Math.cos(h) * 4.2, mz = z - Math.sin(h) * 4.2, y = terraHeight(mx, mz);
    if (y < 1 || Object.values(TOWNS).some(t => Math.hypot(t.x - mx, t.z - mz) < t.R)) continue;
    if (Sc) { Sc.put('marco', mx, y - 0.1, mz, h + Math.PI / 2 * 3, { near: 22, far: 160 }); world.addCircleCollider(mx, mz, 0.4); continue; }
    B.cyl('limestone', mx, y - 0.2, mz, 0.27, 1.7, 0.24, 9); B.box('limestone', mx, y - 0.3, mz, 0.75, 0.5, 0.75); world.addCircleCollider(mx, mz, 0.4);
  }
}

// ---------------------------------------------------------------- Vegetação
function colored(parts) { // [geometria, cor] -> malha única com cor por vértice
  const c = new THREE.Color();
  return mergeGeometries(parts.map(([g, col, dark = 0.55]) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.computeBoundingBox();
    const p = g.attributes.position, b = g.boundingBox, a = new Float32Array(p.count * 3); c.set(col);
    for (let i = 0; i < p.count; i++) { const k = dark + (1 - dark) * ((p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1)); a.set([c.r * k, c.g * k, c.b * k], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  }));
}
function blob(r, x, y, z, seed, sy = 0.8, det = 2) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 0.78 + 0.42 * fbm(v.x * 2.4 + seed + 9, v.y * 2.4 + v.z * 2.1 + 9, 3, 5); p.setXYZ(i, v.x * n * r + x, v.y * n * r * sy + y, v.z * n * r + z); g.attributes.normal.setXYZ(i, v.x, v.y * 0.8 + 0.35, v.z); }
  return g;
}
let moldes = null;
function templates() {
  if (moldes) return moldes;
  const trunk = (r1, r2, h, bend = 0, n = 7, v = 5) => { const g = new THREE.CylinderGeometry(r2, r1, h, n, v).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h; p.setX(i, p.getX(i) + bend * k * k + Math.sin(k * 6) * 0.05); } g.computeVertexNormals(); return g; };
  const frond = (n = 13, u = 2, w = 5) => { const parts = []; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(0.75, 2.9, u, w).rotateX(-Math.PI / 2).translate(0, 0, 1.5), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k), w = Math.sin(Math.min(1, z / 2.9) * 2.6 + 0.35); p.setX(k, p.getX(k) * w * (u < 2 ? 1.25 : 1)); p.setY(k, 0.75 * z - 0.36 * z * z * (0.8 + (i % 3) * 0.18) - Math.abs(p.getX(k)) * 0.5); } g.rotateY(i * 2.399); g.translate(0.75, 6.1, 0); g.computeVertexNormals(); parts.push([g, i % 2 ? 0x55702c : 0x6b8236, 0.6]); } return parts; };
  // geo: de perto · longe: a mesma silhueta com poucos triângulos, para depois de uns 50 m
  return moldes = {
    oliveira: { geo: colored([[trunk(0.36, 0.2, 2, 0.2), 0x8a7256], [blob(1.35, 0.2, 2.7, 0, 1), 0x98a676, 0.4], [blob(1.05, -0.8, 2.4, 0.5, 4, 0.8, 1), 0x8a9966, 0.4], [blob(1, 0.9, 2.3, -0.5, 7, 0.8, 1), 0xa5b283, 0.4]]), longe: colored([[trunk(0.36, 0.2, 2, 0.2, 3, 1), 0x8a7256], [blob(1.62, 0.05, 2.6, 0, 1, 0.72, 1), 0x98a676, 0.4]]), r: 0.4 },
    palmeira: { geo: colored([[trunk(0.24, 0.17, 6.2, 0.75), 0x7a6248], ...frond(), [blob(0.35, 0.8, 5.8, 0.2, 2, 1, 1), 0x9a5a24]]), longe: colored([[trunk(0.24, 0.17, 6.2, 0.75, 3, 2), 0x7a6248], ...frond(9, 1, 2)]), r: 0.3 },
    cipreste: { geo: colored([[trunk(0.16, 0.1, 1.2), 0x8a7256], [blob(0.85, 0, 4, 0, 3, 3.9), 0x5a7038, 0.35]]), longe: colored([[blob(0.86, 0, 3.9, 0, 3, 3.95, 1), 0x5a7038, 0.35]]), r: 0.35 },
    carvalho: { geo: colored([[trunk(0.32, 0.2, 2.2, -0.15), 0x8a7256], [blob(1.8, 0, 3.5, 0, 11, 0.82), 0x6f8a40, 0.35], [blob(1.3, 1.1, 2.9, 0.6, 15, 0.8, 1), 0x7f9a4a, 0.4], [blob(1.2, -1.1, 3, -0.5, 19, 0.8, 1), 0x64803a, 0.4]]), longe: colored([[trunk(0.32, 0.2, 2.2, -0.15, 3, 1), 0x8a7256], [blob(2.12, 0, 3.3, 0, 11, 0.72, 1), 0x6f8a40, 0.35]]), r: 0.4 },
    arbusto: { geo: colored([[blob(0.55, 0, 0.3, 0, 6, 0.75, 1), 0x74743e], [blob(0.38, 0.45, 0.24, 0.2, 8, 0.7, 1), 0x868248]]), longe: colored([[blob(0.66, 0.12, 0.28, 0.05, 6, 0.66, 0), 0x74743e]]), alcance: 260 },
    videira: { geo: colored([[trunk(0.06, 0.04, 1.1), 0x5a4330], [blob(0.6, 0, 1.15, 0, 5, 0.6, 1), 0x5f7a2e], [blob(0.13, 0.35, 0.8, 0.2, 5, 1.4, 1), 0x4a2454], [blob(0.13, -0.3, 0.78, -0.2, 6, 1.4, 1), 0x4a2454]]), longe: colored([[trunk(0.06, 0.04, 1.1, 0, 3, 1), 0x5a4330], [blob(0.62, 0, 1.12, 0, 5, 0.6, 0), 0x5f7a2e]]), r: 0.3 },
    pedra: { geo: colored([[blob(0.8, 0, 0.2, 0, 21, 0.65, 1), 0x9a8a70]]), longe: colored([[blob(0.82, 0, 0.2, 0, 21, 0.65, 0), 0x9a8a70]]), rock: true, alcance: 420 },
  };
}
export const vines = [];
export function buildNature(world, scale = 1) {
  const T = templates(), r = rng(4242), pes = [];
  vines.length = 0;
  const put = (k, x, z, s, y = terraHeight(x, z)) => { pes.push([k, x, y, z, s, r() * 6.28]); if (T[k].r) world.addCircleCollider(x, z, T[k].r * s); };
  const inTown = (x, z) => { for (const id in TOWNS) { const t = TOWNS[id], q = Math.hypot(x - t.x, z - t.z); if (q < t.R + 3) return 1; } return 0; };
  const slope = (x, z) => Math.abs(terraHeight(x + 2, z) - terraHeight(x - 2, z)) + Math.abs(terraHeight(x, z + 2) - terraHeight(x, z - 2));
  for (let i = 0; i < 15000 * scale; i++) {
    const x = (r() - 0.5) * SIZE_IN, z = (r() - 0.5) * SIZE_IN, h = terraHeight(x, z);
    if (h < 1.6 || roadDist(x, z) < 5.5 || inTown(x, z) || fieldAt(x, z, 2) || Math.hypot((x - TRACK.x) / 85, (z - TRACK.z) / 52) < 1) continue;
    const b = biome(x, z), dens = fbm(x * 0.014, z * 0.014, 2, 31), q = r(), sl = slope(x, z);
    if (q < 0.16) { put('pedra', x, z, 0.35 + r() * r() * 2.1, h - 0.1); continue; }
    if (q < 0.42) { if (r() < 0.75) put('arbusto', x, z, 0.6 + r() * 0.9); continue; }
    if (sl > 2.4 || r() > 0.42) continue;
    const jd = Math.abs(x - jordanX(z)), wet = z > -340 && z < 410 && jd < 34;
    if (wet || Math.hypot(x - 250, z - 300) < 85) { if (r() < 0.55) put('palmeira', x, z, 0.8 + r() * 0.45); continue; }
    if (x < -470) { if (r() < 0.35) put('palmeira', x, z, 0.85 + r() * 0.4); continue; }
    if (b.desert > 0.35 || dens < 0.46) continue;
    put(b.green > 0.45 ? (r() < 0.62 ? 'carvalho' : r() < 0.5 ? 'cipreste' : 'oliveira') : r() < 0.78 ? 'oliveira' : 'cipreste', x, z, 0.8 + r() * 0.5);
  }
  for (const id in TOWNS) { const t = TOWNS[id]; for (let i = 0; i < 9; i++) { const a = r() * 6.28, q = t.R * (1.04 + r() * 0.2), x = t.x + Math.sin(a) * q, z = t.z + Math.cos(a) * q; if (roadDist(x, z) > 5 && terraHeight(x, z) > 1.8 && id !== 'jerusalem') put(id === 'cesareia' || id === 'jerico' ? 'palmeira' : r() < 0.5 ? 'cipreste' : 'oliveira', x, z, 0.9 + r() * 0.3); } }
  for (const f of FIELDS) if (f.kind === 'vinha') for (let u = -f.w / 2 + 2; u < f.w / 2; u += 4) for (let v = -f.d / 2 + 1.5; v < f.d / 2; v += 2.1) { const x = f.x + u, z = f.z + v; if (roadDist(x, z) > 3) { put('videira', x, z, 0.9 + r() * 0.25); vines.push([x, z]); } }
  const mat = folhagem ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), novo = !mat.userData.shared; mat.userData.shared = true;
  if (novo) mat.onBeforeCompile = sh => { sh.uniforms.uT = wind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat wk = max(0., position.y - 1.) * .014; transformed.x += sin(uT * 1.3 + instanceMatrix[3][0] * .3 + position.z) * wk; transformed.z += cos(uT * 1.1 + instanceMatrix[3][2] * .3 + position.x) * wk;'); };
  if (novo) folhas(mat);
  const rockMat = rocha ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }); rockMat.userData.shared = true;
  const d = new THREE.Object3D(), col = new THREE.Color(), tipos = {}; for (const k in T) tipos[k] = { perto: T[k].geo, longe: T[k].longe, material: T[k].rock ? rockMat : mat, alcance: T[k].alcance ?? 680, corte: 55 };
  const mata = new Canteiros(world, tipos, { alto: 7 });
  for (const [k, x, y, z, s, rot] of pes) { d.position.set(x, y - 0.06, z); d.rotation.set(0, rot, 0); d.scale.set(s, s * (0.9 + (rot % 1) * 0.2), s); d.updateMatrix(); const v = 0.85 + (rot * 7 % 1) * 0.3; mata.poe(k, d.matrix, col.setRGB(v * 1.02, v, v * 0.94)); }
  mata.pronto(); world.onUpdate(dt => { wind.value += dt; });
}
let folhagem = null, rocha = null;
const SIZE_IN = 1490;
const wind = { value: 0 };

// ---------------------------------------------------------------- Vasos quebráveis
export class Jars {
  constructor(world, ctx) {
    this.world = world; this.ctx = ctx; this.spots = jarSpots.filter(([x, z]) => { const [a, b] = world.resolve(x, z, 0.25); return Math.hypot(a - x, b - z) < 0.05; });
    const g = new THREE.LatheGeometry([[0, 0], [0.13, 0.01], [0.25, 0.26], [0.27, 0.44], [0.2, 0.64], [0.1, 0.74], [0.14, 0.83], [0.1, 0.82]].map(([a, b]) => new THREE.Vector2(a, b)), 12);
    this.mat = new THREE.MeshStandardMaterial({ color: 0x96603f, roughness: 0.88, side: THREE.DoubleSide }); this.lote = new Canteiros(world, { vaso: { perto: g, material: this.mat, alcance: 90 } }, { lado: 24, alto: 1 });
    this.broken = new Array(this.spots.length).fill(0); this.d = new THREE.Object3D();
    const um = new THREE.Color(1, 1, 1); this.onde = this.spots.map((_, i) => this.lote.poe('vaso', this.pose(i, true), um)); this.lote.pronto();
    this.shard = [];
  }
  show(i, on) { this.lote.mexe(this.onde[i], this.pose(i, on)); }
  pose(i, on) { const [x, z] = this.spots[i], s = on ? 0.9 + (i * 37 % 10) * 0.035 : 0.0001; this.d.position.set(x, this.world.heightAt(x, z), z); this.d.rotation.set(0, i, 0); this.d.scale.setScalar(s); this.d.updateMatrix(); return this.d.matrix; }
  hit(pos, r) { // devolve quantos quebraram
    let n = 0;
    for (let i = 0; i < this.spots.length; i++) { const [x, z] = this.spots[i]; if (this.broken[i] || Math.abs(x - pos.x) > r || Math.abs(z - pos.z) > r || Math.hypot(x - pos.x, z - pos.z) > r) continue; this.broken[i] = 90; this.show(i, false); this.burst(x, z); n++; }
    return n;
  }
  burst(x, z) {
    const y = this.world.heightAt(x, z), geo = this.sg ||= new THREE.TetrahedronGeometry(0.13), m = new THREE.InstancedMesh(geo, this.mat, 12); m.frustumCulled = false;
    this.world.add(m); this.shard.push({ m, t: 2.2, p: Array.from({ length: 12 }, () => ({ x, y: y + 0.3, z, vx: (Math.random() - 0.5) * 4, vy: 1.5 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, r: Math.random() * 6 })) , y });
  }
  update(dt) {
    for (let i = 0; i < this.broken.length; i++) if (this.broken[i] > 0 && (this.broken[i] -= dt) <= 0) { const f = this.world.focus, [x, z] = this.spots[i]; if (Math.hypot(f.x - x, f.z - z) > 30) this.show(i, true); else this.broken[i] = 5; }
    this.shard = this.shard.filter(s => {
      s.t -= dt; s.p.forEach((p, i) => { p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < s.y + 0.05) { p.y = s.y + 0.05; p.vx *= 0.7; p.vz *= 0.7; p.vy = 0; } else p.r += dt * 9; this.d.position.set(p.x, p.y, p.z); this.d.rotation.set(p.r, p.r, 0); this.d.scale.setScalar(Math.min(1, s.t)); this.d.updateMatrix(); s.m.setMatrixAt(i, this.d.matrix); });
      s.m.instanceMatrix.needsUpdate = true; if (s.t <= 0) { this.world.root.remove(s.m); s.m.dispose(); return false; } return true;
    });
  }
}

// ---------------------------------------------------------------- Capim que acompanha o jogador
export class GrassField {
  constructor(world, makeKit, scale) {
    this.world = world; this.CELL = 11; this.K = scale > 0.6 ? 9 : 7; this.per = Math.round(150 * scale);
    const { geo, mat } = makeKit({ color: 0x75803a, tip: 0xc2b566 });
    this.d = new THREE.Object3D(); this.cells = new Map(); this.col = new THREE.Color();
    this.lote = new Canteiros(world, { capim: { perto: geo, material: mat, alcance: 90 } }, { lado: this.CELL, alto: 0.8, sombra: false });
  }
  fill(ci, cj) {
    const r = rng(ci * 7919 + cj * 104729 + 5), C = this.CELL; let q = null;
    for (let i = 0; i < this.per; i++) {
      const x = (ci + r()) * C, z = (cj + r()) * C, s = r(), a = r(), h = terraHeight(x, z);
      const f = fieldAt(x, z), b = biome(x, z);
      if (f?.kind === 'vinha' || h < 1.05 || roadDist(x, z) < 3.4 + s) continue;
      if (!f && a > 0.2 + 0.8 * Math.max(b.green, 0.55 - b.desert * 0.6) * smoothstep(0.3, 0.55, fbm(x * 0.05, z * 0.05, 2, 12))) continue;
      let town = false; for (const id in TOWNS) { const t = TOWNS[id]; if (Math.hypot(x - t.x, z - t.z) < t.R * 0.97) { town = true; break; } }
      if (town && s > 0.08) continue;
      this.d.position.set(x, h - 0.03, z); this.d.rotation.set(0, a * 40, 0);
      const H = f ? 0.95 + s * 0.3 : 0.25 + s * 0.4; this.d.scale.set(f ? 1.1 : 0.55 + s * 0.6, H, f ? 1.1 : 0.55 + s * 0.6); this.d.updateMatrix();
      if (f) this.col.setRGB(1.5, 1.15, 0.6); else this.col.setRGB(1.25 - b.green * 0.45, 1, 0.8); q = this.lote.poe('capim', this.d.matrix, this.col).b;
    }
    if (q) this.lote.fecha(q);
  }
  update(all = false) {
    const f = this.world.focus, C = this.CELL, h = this.K >> 1, ci = Math.floor(f.x / C), cj = Math.floor(f.z / C);
    for (const [k, c] of this.cells) if (Math.abs(c.i - ci) > h || Math.abs(c.j - cj) > h) { this.lote.tira(c.i * 100003 + c.j); this.cells.delete(k); }
    let left = all ? 999 : 3;
    for (let q = 0; q <= h && left > 0; q++) for (let i = -q; i <= q && left > 0; i++) for (let j = -q; j <= q && left > 0; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== q) continue;
      const k = (ci + i) + '|' + (cj + j); if (this.cells.has(k)) continue;
      this.fill(ci + i, cj + j); this.cells.set(k, { i: ci + i, j: cj + j }); left--;
    }
  }
}
