// Lotes: casas, móveis e objetos parados do mundo inteiro em poucos desenhos.
// Perto, cada objeto usa o modelo completo: o que tem textura (madeira, barro, pano, telha…) vai no lote dela e o resto num lote liso, com cor,
// brilho e metal guardados nos vértices. Longe, tudo menos a parede vai num lote só, com a cor média de cada material. A sombra é outro lote só.
import * as THREE from 'three';
import { models } from './Models.js';
import { modelMaterial, soak } from './Materials.js';
import { Trechos, matrizes, cores } from '../core/Trechos.js';
import { olho } from '../core/Fila.js';
import { soSombra } from '../core/Sombra.js';

// [cor, rugosidade, metal, luz]: luz 1 = janela, 2 = chama
const LISO = { Ferro: [0x6a6c70, 0.48, 0.85], Bronze: [0xb98a4a, 0.34, 0.95], Couro: [0x5a3420, 0.58, 0], Barro: [0xb06a40, 0.86, 0], Fruta: [0xffffff, 0.55, 0], Corda: [0xa08a5c, 1, 0], Grao: [0xc89c44, 1, 0], Escuro: [0x0a0705, 1, 0], Janela: [0x2a1a0c, 1, 0, 1], Chama: [0x3a2410, 1, 0, 2] };
// O que tem textura, visto de longe: a média dela já com a cor do material
const MEDIA = { Madeira: [0x7e5d3c, 0.8], MadeiraEscura: [0x5f4527, 0.8], Pano: [0xe9e4da, 0.95, 0, 0, 1], Palha: [0xb19457, 0.95], Terra: [0xa5845b, 0.95], Telha: [0x965737, 0.9], Pedra: [0xb09a72, 0.9], Rocha: [0x8b8069, 0.92] };
const LUZ = { uJanela: { value: new THREE.Color() }, uChama: { value: new THREE.Color() } }, JANELA = new THREE.Color(0xff9a40), CHAMA = new THREE.Color(0xffa040);
export function brilho(janela, chama) { LUZ.uJanela.value.copy(JANELA).multiplyScalar(janela); LUZ.uChama.value.copy(CHAMA).multiplyScalar(chama); }

// Material sem textura: a UV leva a rugosidade (+2 janela, +4 chama) e o metal (+2 quando a cor do objeto tinge o pano)
// Um por tipo de malha: o three refaz a conta do programa a cada troca quando o mesmo material serve a tipos diferentes.
const prontos = {};
export function liso(tipo = 'malha') {
  if (prontos[tipo]) return prontos[tipo]; const m = prontos[tipo] = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'Liso' }); m.userData.shared = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, LUZ);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLz;').replace('#include <color_vertex>', `#ifdef USE_COLOR_ALPHA
      vColor = color;
      #else
      vColor = color.rgb;
      #endif
      float lz = floor(uv.x * .5), tg = floor(uv.y * .5); vLz = vec3(uv.x - lz * 2., uv.y - tg * 2., lz);
      #ifdef USE_BATCHING_COLOR
      if (tg > .5) vColor.rgb *= getBatchingColor(getIndirectIndex(gl_DrawID)).rgb;
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLz; uniform vec3 uJanela, uChama;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vLz.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vLz.y;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLz.z > 1.5 ? uChama : vLz.z > .5 ? uJanela : vec3(0.);');
  };
  return soak(m);
}
const _c = new THREE.Color();
export const ESCURA = new THREE.Color(0x9a8068);      // madeira escura: a mesma textura, mais fechada
// Miudezas somem de longe e não fazem sombra; madeira fina só faz sombra perto
const MIUDO = /Ferro|Bronze|Corda|Fruta|Couro|Grao|Escuro/, FINO = /Madeira|Barro/;
// Cor e UV de um trecho liso, para quem junta malhas (também usado pelos carros)
export function pinta(mat, longe = false) { const q = (longe && MEDIA[mat]) || LISO[mat] || [0x7a6248, 0.9]; return { cor: new THREE.Color(q[0]), u: q[1] + (q[3] ?? 0) * 2, v: (q[2] ?? 0) + (q[4] ? 2 : 0) }; }
export const semTextura = m => m in LISO;

// Junta geometrias num só par de buffers; cada peça vira um trecho [início em bytes, quantidade]
class Pilha {
  constructor(so) { this.so = so; this.lista = []; this.nv = this.ni = 0; }
  // As peças de resto = true ficam no fim do trecho, para poderem ser deixadas de fora (m: quantidade sem elas)
  poe(pecas) { const t = { ini: this.ni * 4, n: 0, m: 0 }; for (const p of [...pecas.filter(p => !p.resto), ...pecas.filter(p => p.resto)]) { const n = p.g.index.count; this.lista.push(p); this.nv += p.g.attributes.position.count; this.ni += n; t.n += n; if (!p.resto) t.m += n; } return t; }
  geometria() {
    const pos = new Float32Array(this.nv * 3), idx = new Uint32Array(this.ni), nor = this.so ? null : new Float32Array(this.nv * 3), uv = this.so ? null : new Float32Array(this.nv * 2), cor = this.so ? null : new Float32Array(this.nv * 3); let v = 0, k = 0;
    for (const { g, tinta, mult } of this.lista) {
      const A = g.attributes, n = A.position.count; pos.set(A.position.array, v * 3); for (let i = 0, I = g.index.array; i < I.length; i++) idx[k++] = I[i] + v;
      if (nor) { nor.set(A.normal.array, v * 3); if (tinta) for (let i = 0; i < n; i++) { uv[(v + i) * 2] = tinta.u; uv[(v + i) * 2 + 1] = tinta.v; } else uv.set(A.uv.array, v * 2); const c = tinta?.cor ?? mult, C = A.color.array; for (let i = 0; i < n * 3; i += 3) { cor[v * 3 + i] = C[i] * (c ? c.r : 1); cor[v * 3 + i + 1] = C[i + 1] * (c ? c.g : 1); cor[v * 3 + i + 2] = C[i + 2] * (c ? c.b : 1); } }
      v += n;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (nor) { g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(cor, 3)); } g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), _b = new THREE.Sphere(), perto = (a, b) => a.d - b.d;
const QUADRA = 40;
export class Lotes {
  constructor(world) { this.world = world; this.items = []; this.suja = true; this.v = { x: 1e9, y: 0, z: 0, dx: 0, dy: 0, dz: 0, lente: 0 }; this.lista = []; }
  // tint colore as partes de pano; mats troca um material (Parede -> pedra da vila)
  put(name, x, y, z, rot = 0, { s = 1, mats = null, tint = null, near = 26, far = 260 } = {}) {
    if (!models.parts[name]) return null; const it = { name, x, y, z, rot, s: Array.isArray(s) ? s : [s, s, s], mats, tint, near, far, d: 0, id: this.items.length, hidden: false }; this.items.push(it); return it;
  }
  setVisible(it, on) { it.hidden = !on; this.suja = true; }
  build() {
    const pilhas = {}, tipos = new Map(), I = this.items, M = this.matrizes = matrizes(I.length), C = cores(I.length), raio = {};
    const lote = (k, faz) => pilhas[k] ||= { p: new Pilha(k === 'sombra'), faz };
    const tipo = it => {
      const k = it.name + '|' + (it.mats?.Parede ?? ''); let t = tipos.get(k); if (t) return t; const L = models.parts[it.name], G = [{}, {}, {}], v = it.mats?.Parede ?? '';
      const junta = (l, chave, faz, p) => (G[l][chave] ||= { faz, ps: [] }).ps.push(p);
      L[0].forEach(([m, g]) => { const w = it.mats?.[m] ?? ''; if (semTextura(m)) junta(0, 'liso', () => liso('perto'), { g, tinta: pinta(m) }); else if (/^Madeira/.test(m)) junta(0, 'Madeira', () => modelMaterial('Madeira', '', true), { g, mult: m === 'MadeiraEscura' ? ESCURA : null }); else junta(0, m + '|' + w, () => modelMaterial(m, w, true), { g }); });
      L[1].forEach(([m, g]) => { if (m === 'Parede') junta(1, 'Parede|' + v, () => modelMaterial('Parede', v, true), { g }); else junta(1, 'longe', () => liso('longe'), { g, tinta: pinta(m, true), resto: MIUDO.test(m) }); if (m !== 'Janela' && m !== 'Chama' && !MIUDO.test(m)) junta(2, 'sombra', liso, { g, resto: FINO.test(m) }); });
      t = G.map(q => Object.entries(q).map(([c, { faz, ps }]) => ({ l: lote(c, faz), t: lote(c, faz).p.poe(ps) }))); tipos.set(k, t); return t;
    };
    const esfera = n => raio[n] ||= (() => { const B = new THREE.Box3(); for (const [, g] of models.parts[n][0]) { g.boundingBox || g.computeBoundingBox(); B.union(g.boundingBox); } return B.getBoundingSphere(new THREE.Sphere()); })();
    const quadras = this.quadras = new Map();
    for (const it of I) {
      it.partes = tipo(it); _m.compose(_p.set(it.x, it.y, it.z), _q.setFromAxisAngle(Y, it.rot), _s.set(...it.s)).toArray(M.image.data, it.id * 16); if (it.tint !== null) _c.set(it.tint).toArray(C.image.data, it.id * 4);
      const e = _b.copy(esfera(it.name)).applyMatrix4(_m); it.cx = e.center.x; it.cy = e.center.y; it.cz = e.center.z; it.r = e.radius;
      const k = Math.floor(it.cx / QUADRA) * 10007 + Math.floor(it.cz / QUADRA); let q = quadras.get(k); if (!q) quadras.set(k, q = { itens: [], B: new THREE.Box3(), longe: 0 }); q.itens.push(it); q.longe = Math.max(q.longe, it.far); q.B.expandByPoint(_p.set(it.cx - it.r, it.cy - it.r, it.cz - it.r)); q.B.expandByPoint(_p.set(it.cx + it.r, it.cy + it.r, it.cz + it.r));
    }
    for (const q of quadras.values()) { q.B.getBoundingSphere(_b); q.x = _b.center.x; q.y = _b.center.y; q.z = _b.center.z; q.r = _b.radius; }
    this.lots = [];
    for (const k in pilhas) {
      const P = pilhas[k], so = k === 'sombra', b = P.b = new Trechos(P.p.geometria(), P.faz(), I.length, { matrizes: M, cores: k === 'longe' || k === 'Pano|' ? C : null }); b.name = 'lote-' + k; b.castShadow = false; b.receiveShadow = !so; b.renderOrder = -0.5;
      if (so) this.sombra = soSombra(b); this.world.root.add(b); this.lots.push(b);
    }
    for (const t of tipos.values()) for (const g of t) for (const q of g) q.b = q.l.b;
    this.world.canteiros.push(this);
  }
  // Refaz as listas só quando a câmera andou ou girou um pouco; a folga nas esferas cobre o que entra na tela até a próxima vez
  monta(foco, k = 1) {
    const v = this.v, o = olho, Z = this.world.sombra; if (!foco || (!this.suja && Math.abs(v.x - o.x) + Math.abs(v.y - o.y) + Math.abs(v.z - o.z) < 1.2 && v.dx * o.dx + v.dy * o.dy + v.dz * o.dz > 0.9994 && Math.abs(v.lente - o.lente) < 0.02 && Math.abs(v.sx - Z.X.x) + Math.abs(v.sz - Z.X.z) < 0.02)) return;
    this.suja = false; v.sx = Z.X.x; v.sz = Z.X.z; v.x = o.x; v.y = o.y; v.z = o.z; v.dx = o.dx; v.dy = o.dy; v.dz = o.dz; v.lente = o.lente;
    const L = this.lista, S = this.sombra, K = this.world.fino ?? 1, { X, Y, C } = Z, R = Z.R + 3; L.length = 0; for (const b of this.lots) b.zera();
    for (const q of this.quadras.values()) {
      const dx = q.x - foco.x, dz = q.z - foco.z, df = Math.sqrt(dx * dx + dz * dz); if (df > q.longe * k + q.r) continue; const d = Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z), junto = Math.abs((q.x - C.x) * X.x + (q.z - C.z) * X.z) < R + q.r && Math.abs((q.x - C.x) * Y.x + (q.y - C.y) * Y.y + (q.z - C.z) * Y.z) < R + q.r;
      _b.center.set(q.x, q.y, q.z); _b.radius = q.r + 1.5 + d * 0.04; const vista = o.tela.intersectsSphere(_b); if (!vista && !junto) continue;
      for (const it of q.itens) {
        if (it.hidden) continue; const x = it.cx - foco.x, z = it.cz - foco.z, f = Math.sqrt(x * x + z * z); if (f > it.far * k) continue;
        if (junto) { const u = it.cx - C.x, h = it.cy - C.y, w = it.cz - C.z; if (Math.abs(u * X.x + w * X.z) < R + it.r && Math.abs(u * Y.x + h * Y.y + w * Y.z) < R + it.r) for (const p of it.partes[2]) S.poe(p.t.ini, f < 34 ? p.t.n : p.t.m, it.id); }
        if (!vista) continue; it.d = Math.hypot(it.cx - o.x, it.cy - o.y, it.cz - o.z) - it.r; _b.center.set(it.cx, it.cy, it.cz); _b.radius = it.r + 1.5 + Math.max(0, it.d) * 0.04; if (o.tela.intersectsSphere(_b)) { it.nivel = f < it.near * K ? 0 : 1; it.fim = f > 75 * K; L.push(it); }
      }
    }
    L.sort(perto); for (const it of L) for (const p of it.partes[it.nivel]) p.b.poe(p.t.ini, it.fim && it.nivel ? p.t.m : p.t.n, it.id);           // de perto para longe: o que fica atrás é descartado cedo
    for (const b of this.lots) b.fecha(); if (S) { S.visible = false; S.userData.cheia = S._multiDrawCount > 0; }
  }
}
