// Amostra gráfica da Fase 5: só Jerusalém no mundo aberto. Pedra e lajes novas, casas caiadas e gastas, sujeira e sombra de contato
// no pé das paredes, luz e céu recalibrados e poeira no ar. Liga e desliga no menu de pausa para comparar imagem e custo.
import * as THREE from 'three';
import { retexture, anisotropy, texture } from './Materials.js';

const C = [50, 330], LADO = 200;                 // centro e lado (m) da planta da cidade
const lista = [], uPlano = { value: null }, uLaje = { value: null }, uLajeN = { value: null };
export const amostra = { on: true, look: 0 };

const RUIDO = `
float aH(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float aN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(aH(i), aH(i + vec2(1, 0)), f.x), mix(aH(i + vec2(0, 1)), aH(i + vec2(1, 1)), f.x), f.y); }`;

function registra(m, nova, velha, remenda) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey?.bind(m), k = 'amostra' + lista.length;
  m.onBeforeCompile = (sh, r) => { antes?.call(m, sh, r); if (m.defines?.AMOSTRA !== undefined) remenda(sh); };
  m.customProgramCacheKey = () => (chave?.() ?? '') + k; const e = { m, nova, velha }; lista.push(e); aplica(e); return m;
}
function aplica({ m, nova, velha }) {
  m.defines ||= {}; if (amostra.on) m.defines.AMOSTRA = ''; else delete m.defines.AMOSTRA;
  if (nova) retexture(m, amostra.on ? nova : velha); m.needsUpdate = true;
}
export function ligaAmostra(on) { amostra.on = on; lista.forEach(aplica); lajes(); }

// Paredes. casas: parte delas recebe reboco de cal, falhado, que deixa ver a pedra; muros só envelhecem, com blocos maiores
export function parede(m, { casas = false } = {}) {
  return registra(m, 'pedra', 'calcario', sh => {
    const E = casas ? '' : ['vMapUv', 'vNormalMapUv', 'vRoughnessMapUv', 'vAoMapUv'].map((v, i) => `#ifdef ${['USE_MAP', 'USE_NORMALMAP', 'USE_ROUGHNESSMAP', 'USE_AOMAP'][i]}\n${v} *= .78;\n#endif\n`).join('');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCasa; varying float vPe;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvPe = transformed.y; vCasa = vec2(0.);\n#ifdef USE_BATCHING\nvCasa = batchingMatrix[3].xz;\n#endif\n${E}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCasa; varying float vPe; float aCal;${RUIDO}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 aP = vMapUv * 1.1 + vCasa; float a1 = aN(aP), a2 = aN(aP * 3.7 + 9.), a3 = aN(aP * 13.);
        diffuseColor.rgb *= vec3(1.05, 1., .94) * (.88 + .3 * a1);
        ${casas ? `float aId = aH(floor(vCasa * 3.) + .5), aId2 = aH(floor(vCasa * 5.) + 7.5);
        aCal = smoothstep(.42, .5, a1 * .5 + a2 * .32 + a3 * .12 + min(vPe, 3.) * .055 + (aId - .62) * 1.5);
        vec3 cal = mix(vec3(.70, .61, .47), mix(vec3(.80, .75, .65), vec3(.66, .50, .36), smoothstep(.72, .9, aId2)), smoothstep(.15, .5, aId2)) * (.86 + .16 * a2 + .07 * a3);
        diffuseColor.rgb = mix(diffuseColor.rgb, cal, aCal * .94);
        float aS = 1. - smoothstep(0., .55 + a1 * .9, vPe); diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .49, .36), aS * .75);` : `aCal = 0.; diffuseColor.rgb *= .92 + .14 * a2;`}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vNormal) * faceDirection, aCal * .95));')
      .replace('#include <aomap_fragment>', `#ifdef USE_AOMAP
        float ambientOcclusion = mix((texture2D(aoMap, vAoMapUv).r - 1.) * aoMapIntensity + 1., 1., aCal * .9); reflectedLight.indirectDiffuse *= ambientOcclusion;
        #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .93, aCal);');
  });
}

// Chão: lajes na praça e nas ruas principais; escurece junto às paredes. Usa vW, det e big do shader do terreno
export function chao(m) {
  return registra(m, null, null, sh => {
    Object.assign(sh.uniforms, { uPlano, uLaje, uLajeN });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPlano, uLaje, uLajeN; float aLj;')
      .replace('// poças', `vec2 aU = (vW.xz - vec2(${C[0]}., ${C[1]}.)) / ${LADO}. + .5; aLj = 0.;
        if (aU.x > 0. && aU.y > 0. && aU.x < 1. && aU.y < 1.) {
          vec3 pl = texture2D(uPlano, aU).rgb; vec3 g2 = texture2D(map, vW.xz * .071).rgb;
          aLj = smoothstep(.34, .6, pl.g + (g2.g - .33) * 1.5 + (det.g - .33) * .5);
          vec3 lj = texture2D(uLaje, vW.xz / 4.6).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, lj * (.56 + .6 * g2.r), aLj);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.30, .25, .20), pl.r);
        }
        // poças`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .66, aLj);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 aNm = texture2D(uLajeN, vW.xz / 4.6).xyz * 2. - 1.; normal = normalize(mix(normal, normalize(tbn * vec3(aNm.xy * .9, aNm.z)), aLj));
        #endif`);
  });
}

function lajes() {
  if (!amostra.on || !uPlano.value) return; texture('laje', 'cor').then(t => { if (t) uLaje.value = t; });
  if (anisotropy.value > 1) texture('laje', 'nrm').then(t => { if (t) uLajeN.value = t; });
}
// Planta: vermelho = perto de parede, verde = calçado
export function planta(casas, ruas, [px, pz], pr) {
  const S = 1024, k = S / LADO, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.setTransform(k, 0, 0, k, S / 2 - C[0] * k, S / 2 - C[1] * k); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  for (const [l, a] of [[2.4, 70], [0, 110], [-1.6, 75]]) {
    g.strokeStyle = g.fillStyle = `rgba(0,${a},0,1)`; g.beginPath(); g.arc(px, pz, pr + 1.5 + l, 0, 7); g.fill();
    g.lineWidth = 6.5 + l; for (const r of ruas) { g.beginPath(); r.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); }
    g.lineWidth = 9 + l; g.beginPath(); g.moveTo(px, pz); g.lineTo(60, pz); g.stroke();
  }
  // faixas somadas imitam um desfoque (o filtro de desfoque do canvas não existe no Safari)
  for (const h of casas) if (Math.abs(h.x - C[0]) < LADO * 0.6 && Math.abs(h.z - C[1]) < LADO * 0.6) { g.save(); g.translate(h.x, h.z); g.rotate(-h.rot); for (const [e, a] of [[2.6, 14], [1.9, 18], [1.3, 24], [0.85, 32], [0.5, 40], [0.22, 48]]) { g.fillStyle = `rgba(${a},0,0,1)`; g.fillRect(-h.w / 2 - e / 2, -h.d / 2 - e / 2, h.w + e, h.d + e); } g.restore(); }
  uPlano.value?.dispose(); const t = uPlano.value = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4;
  const v = new THREE.DataTexture(new Uint8Array([150, 138, 112, 255]), 1, 1); v.colorSpace = THREE.SRGBColorSpace; v.needsUpdate = true; uLaje.value ??= v;
  const n = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); n.needsUpdate = true; uLajeN.value ??= n; lajes();
}
export { lajes as refrescaLajes };

// Poeira iluminada em volta do jogador e transição da luz conforme se entra na cidade
export function ambiente(world, env) {
  const n = 110, B = 22, p = new Float32Array(n * 3).map(() => Math.random() * B), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: 0xffe2b0, size: 0.028, transparent: true, opacity: 0, depthWrite: false }), po = new THREE.Points(g, m); po.frustumCulled = false; world.add(po); let t = 0;
  world.onUpdate(dt => {
    const f = world.focus; if (!f) return; const d = Math.hypot(f.x - C[0], f.z - C[1]), alvo = amostra.on ? Math.max(0, Math.min(1, (150 - d) / 50)) : 0;
    amostra.look += (alvo - amostra.look) * Math.min(1, dt * (Math.abs(alvo - amostra.look) > 0.9 ? 60 : 1.5)); env.look = amostra.look;
    m.opacity = 0.5 * amostra.look * (env.day ?? 1) * (1 - env.overcast); po.visible = m.opacity > 0.02 && (world.detail ?? 1) >= 1; if (!po.visible) return;
    t += dt; const ox = f.x - B / 2, oy = f.y - 1, oz = f.z - B / 2; po.position.set(ox, oy, oz);
    for (let i = 0; i < n; i++) { const j = i * 3, w = (v, o) => ((v - o) % B + B) % B; p[j] = w(p[j] + Math.sin(t * 0.3 + i) * dt * 0.25 + dt * 0.18, ox - (po.ox ?? ox)); p[j + 1] = ((p[j + 1] + Math.sin(t * 0.5 + i * 2) * dt * 0.12) % 7 + 7) % 7; p[j + 2] = w(p[j + 2] + Math.cos(t * 0.25 + i) * dt * 0.2, oz - (po.oz ?? oz)); }
    po.ox = ox; po.oz = oz; g.attributes.position.needsUpdate = true;
  });
}
