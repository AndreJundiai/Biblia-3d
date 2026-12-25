// Geografia do mundo aberto: a Terra de Israel do século I comprimida em 1,6 km × 1,6 km.
// x cresce para o leste, z cresce para o sul, nível da água em 0. Distâncias comprimidas,
// posições relativas preservadas (mar a oeste, lago ao norte, Jordão, mar Morto, serra central).
import { chao } from '../world/Amostra.js';
import * as THREE from 'three';
import { fbm, smoothstep, lerp, clamp } from '../core/Noise.js';
import { textures, pbr } from '../world/Materials.js';
import { Mosaico } from '../core/Mosaico.js';
import { Tarefa } from '../core/Folga.js';

export const SIZE = 1600, HALF = SIZE / 2, CELL = 4, N = SIZE / CELL;

export const TOWNS = {
  jerusalem: { name: 'Jerusalém', x: 50, z: 330, y: 40, R: 88, plaza: [28, 330], pr: 17, style: 'limestone', people: 64, guards: 7 },
  belem: { name: 'Belém', x: 20, z: 540, y: 36, R: 40, style: 'limestone', people: 20, guards: 0 },
  jerico: { name: 'Jericó', x: 250, z: 300, y: 4.5, R: 44, style: 'mud', people: 24, guards: 2 },
  sicar: { name: 'Sicar', x: 10, z: 20, y: 30, R: 36, style: 'limestone', people: 18, guards: 0 },
  nazare: { name: 'Nazaré', x: 40, z: -320, y: 27, R: 34, style: 'limestone', people: 18, guards: 0 },
  cafarnaum: { name: 'Cafarnaum', x: 170, z: -545, y: 3.2, R: 46, style: 'basalt', people: 30, guards: 3 },
  cesareia: { name: 'Cesareia', x: -500, z: -150, y: 4, R: 60, style: 'marble', people: 40, guards: 8 },
};
for (const [id, t] of Object.entries(TOWNS)) { t.id = id; t.plaza ||= [t.x, t.z]; t.pr ||= 14; }

export const LAKE = { x: 330, z: -480, rx: 120, rz: 150, name: 'Mar da Galileia' };
export const DEAD = { x: 350, z: 580, rx: 90, rz: 190, name: 'Mar Morto' };
export const TRACK = { x: -470, z: 60, rx: 62, rz: 30, y: 4 };           // hipódromo de Cesareia
export const jordanX = z => 320 + Math.sin(z * 0.012) * 22 + Math.sin(z * 0.031) * 8;
const coastX = z => -578 + Math.sin(z * 0.011) * 12 + Math.sin(z * 0.037) * 4;

export const ROADS = [
  { name: 'Caminho do Mar', pts: [[-545, -150], [-500, -150], [-430, -140], [-330, -95], [-220, -60], [-110, -5], [-40, 18], [10, 20]] },
  { name: 'Caminho da Galileia', pts: [[10, 20], [24, -70], [10, -170], [34, -250], [40, -320], [70, -390], [90, -460], [130, -520], [170, -545]] },
  { name: 'Caminho de Damasco', pts: [[170, -545], [200, -600], [240, -665], [330, -705], [440, -735]] },
  { name: 'Caminho dos Patriarcas', pts: [[10, 20], [-8, 100], [22, 180], [28, 250], [28, 330], [28, 425], [14, 480], [20, 540]] },
  { name: 'Descida para Jericó', pts: [[28, 330], [34, 284], [100, 281], [140, 290], [172, 330], [205, 332], [226, 306], [250, 300]] },
  { name: 'Caminho do Jordão', pts: [[250, 300], [262, 210], [270, 110], [262, 0], [272, -110], [262, -220], [232, -320], [188, -400], [176, -470], [170, -545]] },
  { name: 'Hipódromo', pts: [[-500, -150], [-492, -80], [-474, 20]] },
];
// Suaviza cada estrada com Catmull-Rom
for (const r of ROADS) {
  const c = new THREE.CatmullRomCurve3(r.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.35);
  r.line = c.getSpacedPoints(Math.max(8, Math.round(c.getLength() / 9))).map(p => [p.x, p.z]);
  r.len = [0];
  for (let i = 1; i < r.line.length; i++) r.len.push(r.len[i - 1] + Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1]));
  r.total = r.len.at(-1);
}
// Ponto na estrada à distância s: [x, z, direção]
export function roadAt(r, s) {
  s = clamp(s, 0, r.total - 0.01);
  let i = Math.min(r.line.length - 2, Math.floor(s / r.total * (r.line.length - 1)));
  while (i > 0 && r.len[i] > s) i--;
  while (i < r.line.length - 2 && r.len[i + 1] < s) i++;
  const k = (s - r.len[i]) / (r.len[i + 1] - r.len[i]), a = r.line[i], b = r.line[i + 1];
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[0] - a[0], b[1] - a[1])];
}
// Hash dos segmentos para consultas rápidas de distância
const segHash = new Map(), SH = 40;
for (const r of ROADS) for (let i = 0; i < r.line.length - 1; i++) {
  const [ax, az] = r.line[i], [bx, bz] = r.line[i + 1], s = [ax, az, bx, bz];
  for (let u = Math.floor((Math.min(ax, bx) - 20) / SH); u <= Math.floor((Math.max(ax, bx) + 20) / SH); u++) for (let v = Math.floor((Math.min(az, bz) - 20) / SH); v <= Math.floor((Math.max(az, bz) + 20) / SH); v++) {
    const k = u * 1000 + v; (segHash.get(k) || segHash.set(k, []).get(k)).push(s);
  }
}
export function roadDist(x, z) {
  const l = segHash.get(Math.floor(x / SH) * 1000 + Math.floor(z / SH));
  let best = 20;
  if (l) for (const [ax, az, bx, bz] of l) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

const ell = (e, x, z) => Math.hypot((x - e.x) / e.rx, (z - e.z) / e.rz);

function rawHeight(x, z) {
  // Serra central: mais alta na Judeia, mais suave na Galileia
  const H = lerp(25, 39, smoothstep(-320, 260, z));
  const d = x - (25 + Math.sin(z * 0.006) * 18);
  const ridge = Math.exp(-((d / (d < 0 ? 250 : 125)) ** 2));
  const east = smoothstep(415, 560, x);
  let h = 3.6 + H * ridge + 30 * east;
  const rough = clamp(ridge * 0.95 + east + 0.06, 0, 1);
  const rd = roadDist(x, z), calm = smoothstep(2, 18, rd);
  h += ((fbm(x * 0.012, z * 0.012, 4, 3) - 0.5) * 30 + (fbm(x * 0.05, z * 0.05, 3, 8) - 0.5) * 5) * rough * lerp(0.25, 1, calm);
  h = Math.max(h, 1.7);
  // Vilas em terraços
  for (const id in TOWNS) {
    const t = TOWNS[id], q = Math.hypot(x - t.x, z - t.z);
    if (q < t.R * 1.9) h = lerp(h, t.y, smoothstep(t.R * 1.85, t.R * 1.04, q));
  }
  const tq = Math.hypot((x - TRACK.x) / (TRACK.rx + 16), (z - TRACK.z) / (TRACK.rz + 16));
  if (tq < 1.6) h = lerp(h, TRACK.y, smoothstep(1.6, 1.05, tq));
  // Montanhas de borda (norte, leste, sul)
  const edge = Math.max(smoothstep(715, 795, z), smoothstep(-752, -798, z), smoothstep(700, 795, x));
  h += edge * (48 + 30 * fbm(x * 0.02, z * 0.02, 3, 5));
  // Águas
  if (z > -350 && z < 420) h = Math.min(h, lerp(-0.62, h, smoothstep(3.5, 13, Math.abs(x - jordanX(z)))));
  h = lerp(-7, h, smoothstep(0.9, 1.07, ell(LAKE, x, z)));
  h = lerp(-7, h, smoothstep(0.93, 1.05, ell(DEAD, x, z)));
  const cx = coastX(z);
  if (x < cx + 40) h = lerp(-8, h, smoothstep(cx - 32, cx + 14, x));
  return h;
}

// Grade de alturas compartilhada entre malha e física
const grid = new Float32Array((N + 1) * (N + 1));
const alturas = new Tarefa(function* () { for (let j = 0; j <= N; j++) { for (let i = 0; i <= N; i++) grid[j * (N + 1) + i] = rawHeight(i * CELL - HALF, j * CELL - HALF); if (j % 4 === 3) yield; } });
function heights() { if (!alturas.pronta) alturas.termina(); return grid; }
// Mesma triangulação da malha: o pé do jogador toca exatamente o chão desenhado
export function terraHeight(x, z) {
  const g = heights();
  const fx = clamp((x + HALF) / CELL, 0, N - 0.001), fz = clamp((z + HALF) / CELL, 0, N - 0.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * (N + 1) + i;
  const a = g[k], d = g[k + 1], b = g[k + N + 1], c = g[k + N + 2];
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}

// Cor do solo por bioma: Galileia verde, Judeia calcária, deserto no vale do Jordão ao sul
export function biome(x, z) {
  const green = smoothstep(120, -260, z) * 0.75 + 0.25 * smoothstep(-150, -420, x);
  const desert = smoothstep(90, 230, x) * smoothstep(40, 240, z);
  const oasis = Math.max(Math.exp(-(((x - 250) ** 2 + (z - 300) ** 2) / 3800)), Math.exp(-(((x - jordanX(z)) / 26) ** 2)) * (z < 420 ? 1 : 0));
  return { green: clamp(green + oasis * 0.8, 0, 1), desert: desert * (1 - oasis) };
}
const C = (r, g, b) => new THREE.Color(r, g, b);
const COL = { judea: C(0.5, 0.4, 0.24), grass: C(0.2, 0.25, 0.085), dry: C(0.36, 0.31, 0.13), desert: C(0.6, 0.43, 0.24), sand: C(0.62, 0.5, 0.32), rock: C(0.32, 0.26, 0.19), bed: C(0.2, 0.19, 0.13) };
function groundColor(x, z, h, slope, out) {
  const b = biome(x, z), n = fbm(x * 0.022, z * 0.022, 3, 4), m = fbm(x * 0.09, z * 0.09, 2, 14);
  out.copy(COL.judea).lerp(COL.dry, smoothstep(0.4, 0.62, n) * 0.8);
  out.lerp(COL.grass, clamp(b.green * (0.45 + n), 0, 0.92));
  out.lerp(COL.desert, b.desert * 0.9);
  out.lerp(COL.rock, smoothstep(0.45, 0.95, slope) * 0.8);
  if (h < 1.5) out.lerp(COL.sand, smoothstep(1.5, 0.7, h));
  if (h < 0) out.lerp(COL.bed, smoothstep(0, -1.5, h));
  out.multiplyScalar(0.86 + m * 0.3);
}

// ---- Pintura do mapa: estradas, praças e lavouras (usada no solo e no minimapa)
export const FIELDS = [
  { x: -38, z: 560, w: 46, d: 60, rot: 0.2, kind: 'trigo' }, { x: 80, z: 580, w: 50, d: 40, rot: -0.3, kind: 'trigo' },
  { x: -62, z: 30, w: 56, d: 44, rot: 0.1, kind: 'trigo' }, { x: -300, z: -30, w: 80, d: 60, rot: 0.3, kind: 'trigo' },
  { x: -10, z: -350, w: 40, d: 40, rot: 0, kind: 'vinha' }, { x: 100, z: -300, w: 40, d: 36, rot: 0.1, kind: 'trigo' },
  { x: 105, z: -575, w: 44, d: 50, rot: 0.2, kind: 'trigo' }, { x: 214, z: 350, w: 30, d: 30, rot: 0, kind: 'trigo' },
];
const inField = (f, x, z, pad = 0) => { const c = Math.cos(f.rot), s = Math.sin(f.rot), dx = x - f.x, dz = z - f.z; return Math.abs(dx * c - dz * s) < f.w / 2 + pad && Math.abs(dx * s + dz * c) < f.d / 2 + pad; };
export const fieldAt = (x, z, pad) => FIELDS.find(f => inField(f, x, z, pad));

let maskCanvas = null;
function mask() {
  if (maskCanvas) return maskCanvas;
  const S = 2048, k = S / SIZE, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.setTransform(k, 0, 0, k, S / 2, S / 2);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  // verde: chão batido das vilas
  for (const id in TOWNS) { const t = TOWNS[id], q = g.createRadialGradient(t.x, t.z, t.R * 0.5, t.x, t.z, t.R * 1.1); q.addColorStop(0, 'rgba(0,200,0,1)'); q.addColorStop(1, 'rgba(0,200,0,0)'); g.fillStyle = q; g.fillRect(t.x - t.R * 1.2, t.z - t.R * 1.2, t.R * 2.4, t.R * 2.4); }
  // vermelho: estradas e pista
  const path = l => { g.beginPath(); l.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); };
  for (const [w, c] of [[8, 'rgba(70,0,0,1)'], [5.4, 'rgba(120,0,0,1)'], [4, 'rgba(120,0,0,1)']]) { g.lineWidth = w; g.strokeStyle = c; for (const r of ROADS) { path(r.line); g.stroke(); } }
  g.lineWidth = 15; g.strokeStyle = 'rgba(210,0,0,1)'; g.beginPath(); g.ellipse(TRACK.x, TRACK.z, TRACK.rx - 6, TRACK.rz - 6, 0, 0, 7); g.stroke();
  // azul: lavouras em sulcos
  for (const f of FIELDS) { g.save(); g.translate(f.x, f.z); g.rotate(-f.rot); g.fillStyle = 'rgba(0,0,230,1)'; g.fillRect(-f.w / 2, -f.d / 2, f.w, f.d); g.restore(); }
  return maskCanvas = cv;
}

// Normal e cor de cada ponto da grade; o desenho em placas fica no Mosaico
const pele = {};
const cores = new Tarefa(function* () {
  alturas.termina(); const H = grid, L = N + 1, nor = pele.nor = new Int16Array(L * L * 4), cor = pele.cor = new Uint8Array(L * L * 4), c = new THREE.Color();
  for (let j = 0; j < L; j++) {
    for (let i = 0; i < L; i++) {
      const k = j * L + i, sx = (H[i ? k - 1 : k] - H[i < N ? k + 1 : k]) / (2 * CELL), sz = (H[j ? k - L : k] - H[j < N ? k + L : k]) / (2 * CELL), g = Math.sqrt(sx * sx + sz * sz), l = 32767 / Math.sqrt(sx * sx + 1 + sz * sz);
      nor[k * 4] = sx * l; nor[k * 4 + 1] = l; nor[k * 4 + 2] = sz * l; groundColor(i * CELL - HALF, j * CELL - HALF, H[k], g, c); cor[k * 4] = Math.min(255, c.r * 255 + 0.5); cor[k * 4 + 1] = Math.min(255, c.g * 255 + 0.5); cor[k * 4 + 2] = Math.min(255, c.b * 255 + 0.5); cor[k * 4 + 3] = 255;
    }
    if (j % 4 === 3) yield;
  }
});

export function buildTerrainMesh(world) {
  const H = heights();
  const maskTex = new THREE.CanvasTexture(mask());
  maskTex.flipY = false; maskTex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, map: textures().ground });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uMask = { value: maskTex }; 
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;').replace('#include <uv_vertex>', '#include <uv_vertex>\n' + ['MAP', 'NORMALMAP', 'ROUGHNESSMAP', 'AOMAP'].map((k, i) => `#ifdef USE_${k}\n${['vMapUv', 'vNormalMapUv', 'vRoughnessMapUv', 'vAoMapUv'][i]} = position.xz * .23;\n#endif`).join('\n')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN0 = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0; uniform sampler2D uMask; float vPud;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dist = length(vViewPosition);
        #ifdef USE_MAP
        vec3 det = sampledDiffuseColor.rgb;
        #else
        vec3 det = vec3(.4);
        #endif
        vec3 big = texture2D(map, vW.xz * .012).rgb;
        diffuseColor.rgb *= mix(vec3(1.), det * 2.0, .75 * (1. - smoothstep(20., 70., dist))) * (.72 + .8 * big);
        vec3 mk = texture2D(uMask, vW.xz / ${SIZE}. + .5).rgb;
        float edge = mk.r + (det.r - .4) * .5 * step(.05, mk.r);
        vec3 dust = vec3(.55, .43, .28) * (.86 + .5 * det.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, dust * .92, mk.g * .75);
        float fur = .5 + .5 * sin(vW.x * 3.2 + sin(vW.z * .2) * .6);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.3,.2,.1), vec3(.5,.38,.13), fur), mk.b * .85);
        diffuseColor.rgb = mix(diffuseColor.rgb, dust * 1.08, smoothstep(.2, .75, edge) * .9);
        // poças nos lugares planos, onde o ruído largo faz baixada
        vPud = 0.; if (uWetG > .001) { vPud = uWetG * smoothstep(.40, .33, texture2D(map, vW.xz * .037 + .3).g) * smoothstep(.965, .995, normalize(vN0).y) * (1. - smoothstep(60., 110., dist)); diffuseColor.rgb *= 1. - .45 * vPud; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .04, vPud);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vNormal), vPud));');
  };
  pbr(mat, 'chao', { normal: 0.5 }); chao(mat);
  mat.map.repeat.set(1, 1);
  cores.termina(); const { nor, cor } = pele;
  const m = new Mosaico({ n: N, cel: CELL, alt: H, nor, cor, material: mat, nitidez: () => world.nitidez ?? 1 }); m.name = 'terreno'; m.receiveShadow = true; m.renderOrder = 5;      // depois do que está em cima dele: o chão tapado não é calculado
  return world.add(m);
}

// Distância até a água mais próxima (aproximada, em metros): grade de 16 m, preenchida em duas passadas
let molhado = null;
export function aguaPerto(x, z) {
  const Q = 100, P = N / Q;
  if (!molhado) {
    const H = heights(), D = molhado = new Float32Array(Q * Q).fill(1e4), L = N + 1, q = (i, j) => i < 0 || j < 0 || i >= Q || j >= Q ? 1e4 : D[j * Q + i], m = P * CELL;
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { let ha = false; for (let v = 0; v <= P && !ha; v++) for (let u = 0; u <= P; u++) if (H[(j * P + v) * L + i * P + u] < 0.3) { ha = true; break; } if (ha) D[j * Q + i] = 0; }
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) D[j * Q + i] = Math.min(D[j * Q + i], q(i - 1, j) + m, q(i, j - 1) + m, q(i - 1, j - 1) + m * 1.414, q(i + 1, j - 1) + m * 1.414);
    for (let j = Q - 1; j >= 0; j--) for (let i = Q - 1; i >= 0; i--) D[j * Q + i] = Math.min(D[j * Q + i], q(i + 1, j) + m, q(i, j + 1) + m, q(i + 1, j + 1) + m * 1.414, q(i - 1, j + 1) + m * 1.414);
  }
  const i = Math.floor((x + HALF) / (P * CELL)), j = Math.floor((z + HALF) / (P * CELL)), fora = Math.max(0, -i, i - Q + 1, -j, j - Q + 1); if (fora) return 0;
  return Math.min(molhado[j * Q + i], HALF - Math.abs(x), HALF - Math.abs(z));
}

// Mapa ilustrado (pergaminho) para o minimapa e a tela de mapa
let art = null;
export function mapArt() { if (!mapa.pronta) mapa.termina(); return art; }
const mapa = new Tarefa(function* () {
  const S = 1200, cv = document.createElement('canvas'), H = heights(), k = S / SIZE;
  cv.width = cv.height = S;
  const g = cv.getContext('2d'), P = 400, small = document.createElement('canvas');
  small.width = small.height = P;
  const sg = small.getContext('2d'), im = sg.createImageData(P, P), px = im.data, c = new THREE.Color(), VERDE = C(0.58, 0.6, 0.36), AREIA = C(0.86, 0.72, 0.48);
  for (let j = 0; j < P; j++) { if (j % 8 === 7) yield; for (let i = 0; i < P; i++) {
    const h = H[j * (N + 1) + i], hx = H[j * (N + 1) + i + 1], hz = H[(j + 1) * (N + 1) + i], x = i * CELL - HALF, z = j * CELL - HALF;
    const shade = clamp(1 + (h - hx + h - hz) * 0.09, 0.72, 1.25), b = biome(x, z), o = (j * P + i) * 4;
    if (h < -0.25) c.setRGB(0.3 - Math.min(0.12, -h * 0.02), 0.45, 0.5);
    else { c.setRGB(0.78, 0.68, 0.47).lerp(VERDE, b.green * 0.8).lerp(AREIA, b.desert * 0.8).multiplyScalar(shade * (0.92 + h * 0.002)); }
    px[o] = c.r * 255; px[o + 1] = c.g * 255; px[o + 2] = c.b * 255; px[o + 3] = 255;
  } }
  yield;
  sg.putImageData(im, 0, 0);
  g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, S, S);
  g.setTransform(k, 0, 0, k, S / 2, S / 2); g.lineCap = g.lineJoin = 'round';
  for (const f of FIELDS) { g.save(); g.translate(f.x, f.z); g.rotate(-f.rot); g.fillStyle = 'rgba(190,150,50,.45)'; g.fillRect(-f.w / 2, -f.d / 2, f.w, f.d); g.restore(); }
  for (const [w, col] of [[10, '#6b5230'], [6.5, '#f0dcae']]) { g.lineWidth = w; g.strokeStyle = col; for (const r of ROADS) { g.beginPath(); r.line.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); } }
  g.lineWidth = 9; g.strokeStyle = '#e2c48c'; g.beginPath(); g.ellipse(TRACK.x, TRACK.z, TRACK.rx - 6, TRACK.rz - 6, 0, 0, 7); g.stroke();
  art = cv;
});
// O que dá para deixar pronto antes de o jogador entrar
export const preparo = [alturas, cores, mapa];
export function drawHousesOnMap(list) {
  const cv = mapArt(), g = cv.getContext('2d');
  if (cv.dataset.houses) return; cv.dataset.houses = '1';
  for (const h of list) { g.save(); g.translate(h.x, h.z); g.rotate(-h.rot); g.fillStyle = h.c || '#5a4327'; g.fillRect(-h.w / 2, -h.d / 2, h.w, h.d); g.restore(); }
}
export const LABELS = [
  ...Object.values(TOWNS).map(t => ({ n: t.name, x: t.x, z: t.z - t.R - 14, big: true })),
  { n: 'Mar da Galileia', x: LAKE.x, z: LAKE.z, sea: true }, { n: 'Mar Morto', x: DEAD.x, z: DEAD.z, sea: true }, { n: 'Mar Grande', x: -690, z: 120, sea: true },
  { n: 'Rio Jordão', x: 385, z: 60, sea: true }, { n: 'GALILEIA', x: -120, z: -380 }, { n: 'SAMARIA', x: -160, z: 90 }, { n: 'JUDEIA', x: -140, z: 420 },
];
// Nome do lugar onde o jogador está
export function placeName(x, z) {
  for (const id in TOWNS) if (Math.hypot(x - TOWNS[id].x, z - TOWNS[id].z) < TOWNS[id].R * 1.15) return TOWNS[id].name;
  if (Math.hypot(x - TRACK.x, z - TRACK.z) < 85) return 'Hipódromo de Cesareia';
  let b = null, bd = 14;
  for (const r of ROADS) for (const [px, pz] of r.line) { const d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; b = r; } }
  if (b) return b.name;
  if (Math.abs(x - jordanX(z)) < 40 && z > -330 && z < 400) return 'Vale do Jordão';
  if (ell(LAKE, x, z) < 1.25) return LAKE.name;
  if (ell(DEAD, x, z) < 1.3) return DEAD.name;
  if (x < -540) return 'Costa do Mar Grande';
  if (biome(x, z).desert > 0.5) return 'Deserto da Judeia';
  return z < -180 ? 'Campos da Galileia' : z < 160 ? 'Montes de Samaria' : 'Montes da Judeia';
}
