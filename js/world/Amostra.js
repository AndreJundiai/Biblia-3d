// Imagem nova (Fase 5): pedra, reboco e lajes, desgaste e sombra de contato no pé das paredes, folhagem, luz e céu recalibrados e poeira no ar.
// Começou como amostra em Jerusalém e vale para o mundo aberto. Liga e desliga no menu de pausa para comparar imagem e custo.
import * as THREE from 'three';
import { retexture, anisotropy, texture } from './Materials.js';

// Plantas das cidades numa textura só: Jerusalém no quadrado da esquerda, as outras em grade 3 x 3 no da direita
const PW = 2048, PH = 1024, uCid = { value: [] }, uCel = { value: [] };
const lista = [], uPlano = { value: null }, uLaje = { value: null }, uLajeN = { value: null };
export { uLaje, uLajeN };
export const amostra = { on: true, look: 0 };

const RUIDO = `
float aH(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float aN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(aH(i), aH(i + vec2(1, 0)), f.x), mix(aH(i + vec2(0, 1)), aH(i + vec2(1, 1)), f.x), f.y); }`;

export function registra(m, nome, nova, velha, remenda) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey?.bind(m), k = 'nova-' + nome;
  m.onBeforeCompile = (sh, r) => { antes?.call(m, sh, r); if (m.defines?.AMOSTRA !== undefined) remenda(sh); };
  m.customProgramCacheKey = () => (chave?.() ?? '') + k; const e = { m, nova, velha }; lista.push(e); aplica(e); m.addEventListener('dispose', () => { const i = lista.indexOf(e); if (i >= 0 && !m.userData.fixo && !m.userData.shared) lista.splice(i, 1); }); return m;
}
function aplica({ m, nova, velha }) {
  m.defines ||= {}; if (amostra.on) m.defines.AMOSTRA = ''; else delete m.defines.AMOSTRA;
  if (nova) retexture(m, amostra.on ? nova : velha); m.needsUpdate = true;
}
// Ruas de placa lisa do visual antigo: no novo o calçamento é pintado no próprio terreno
const placas = [];
export const zeraPlacas = () => { placas.length = 0; };
export function placaVelha(m) { m.visible = !amostra.on; placas.push(m); return m; }
export function ligaAmostra(on) { amostra.on = on; lista.forEach(aplica); placas.forEach(m => { m.visible = !on; }); lajes(); }

// Paredes. Cada estilo diz qual textura entra e como a casa envelhece; sem estilo é muro: só varia a cor, com blocos maiores.
// Nas casas de pedra o reboco cobre parte da parede e falha em alguns pontos; adobe e reboco romano mudam de cor de casa para casa.
const CAL = (v, claro, medio, forte) => `aCal = smoothstep(.42, .5, a1 * .5 + a2 * .32 + a3 * .12 + min(vPe, 3.) * .055 + (aId - ${v}) * 1.5);
  vec3 cal = mix(${medio}, mix(${claro}, ${forte}, smoothstep(.72, .9, aId2)), smoothstep(.15, .5, aId2)) * (.86 + .16 * a2 + .07 * a3);
  diffuseColor.rgb = mix(diffuseColor.rgb, cal, aCal * .94);`;
const ESTILO = {
  pedra: { nova: 'pedra', velha: 'calcario', cor: CAL('.62', 'vec3(.80, .75, .65)', 'vec3(.70, .61, .47)', 'vec3(.66, .50, .36)') },
  negra: { nova: 'negra', velha: 'basalto', cor: CAL('.86', 'vec3(.60, .54, .44)', 'vec3(.50, .43, .33)', 'vec3(.55, .43, .31)') },
  barro: { cor: `diffuseColor.rgb *= mix(vec3(.92, .90, .86), vec3(1.28, 1.24, 1.16), aId); float aRe = smoothstep(.5, .6, a1 * .6 + a2 * .4 + (aId2 - .5) * .3);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .47, .31) * (.85 + .25 * a3), aRe * .55); diffuseColor.rgb *= 1. - .16 * smoothstep(.55, .8, aN(vec2(aP.x * 7., aP.y * .8)));` },
  caiada: { nova: 'pedra', velha: 'reboco', cor: CAL('.16', 'vec3(.80, .75, .65)', 'vec3(.74, .67, .54)', 'vec3(.68, .54, .40)') },
  reboco: { cor: `diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.02, .86, .64), vec3(.98, .74, .60), step(.8, aId)), step(.52, aId)); diffuseColor.rgb *= 1. - .14 * smoothstep(.5, .8, aN(vec2(aP.x * 6., aP.y * .7)));
    if (aId2 > .45) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .13, .08) * (.8 + .4 * a2), .85 * (1. - smoothstep(1.02, 1.05, vPe)) * smoothstep(.12, .3, a1 * .6 + a2 * .4));` },
};
export function parede(m, estilo) {
  const S = ESTILO[estilo] ?? { nova: 'pedra', velha: 'calcario' };
  return registra(m, 'parede' + (estilo ?? ''), S.nova, S.velha, sh => {
    const E = S.cor ? '' : ['vMapUv', 'vNormalMapUv', 'vRoughnessMapUv', 'vAoMapUv'].map((v, i) => `#ifdef ${['USE_MAP', 'USE_NORMALMAP', 'USE_ROUGHNESSMAP', 'USE_AOMAP'][i]}\n${v} *= .78;\n#endif\n`).join('');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCasa; varying float vPe;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvPe = transformed.y; vCasa = vec2(0.);\n#ifdef USE_BATCHING\nvCasa = batchingMatrix[3].xz;\n#elif defined(CASA_UV)\nvPe = uv.y * 3.;\n#endif\n${E}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCasa; varying float vPe; float aCal;${RUIDO}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 aCa = vCasa;
        #ifdef CASA_UV
        aCa = floor(vMapUv.x / 32.) * vec2(3.17, 1.73) + .1;
        #endif
        vec2 aP = vMapUv * 1.1 + aCa; float a1 = aN(aP), a2 = aN(aP * 3.7 + 9.), a3 = aN(aP * 13.); aCal = 0.;
        diffuseColor.rgb *= vec3(1.05, 1., .94) * (.88 + .3 * a1);
        ${S.cor ? `float aId = aH(floor(aCa * 3.) + .5), aId2 = aH(floor(aCa * 5.) + 7.5);
        ${S.cor}
        float aS = 1. - smoothstep(0., .55 + a1 * .9, vPe); diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .49, .36), aS * .75);` : 'diffuseColor.rgb *= .92 + .14 * a2;'}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vNormal) * faceDirection, aCal * .95));')
      .replace('#include <aomap_fragment>', `#ifdef USE_AOMAP
        float ambientOcclusion = mix((texture2D(aoMap, vAoMapUv).r - 1.) * aoMapIntensity + 1., 1., aCal * .9); reflectedLight.indirectDiffuse *= ambientOcclusion;
        #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .93, aCal);');
  });
}

// Copas: manchas de luz e sombra entre as folhas, miolo escuro e contorno irregular (só no que é verde; tronco fica como está)
export function folhas(m) {
  return registra(m, 'folhas', null, null, sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvFo = position + instanceMatrix[3].xyz;\n#else\nvFo = (modelMatrix * vec4(position, 1.)).xyz;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFo;${RUIDO}
      float aF(vec3 p) { return (aN(p.xy + p.z * .37) + aN(p.zy + p.x * .41 + 7.)) * .5; }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        float aVe = smoothstep(.0, .03, diffuseColor.g - diffuseColor.r * .96), aPt = 1. - smoothstep(45., 90., length(vViewPosition));
        if (aVe > 0.) { float f1 = aF(vFo * 3.1), f2 = mix(.5, aF(vFo * 10.), aPt), f = f1 * .5 + f2 * .5;
          if (abs(dot(normal, normalize(vViewPosition))) < (f2 - .42) * 1.7 * aPt) discard;
          diffuseColor.rgb *= mix(1., .42 + 1.15 * smoothstep(.3, .68, f), aVe); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.05, .72), aVe * f1 * .5);
          normal = normalize(normal + (vec3(aF(vFo * 7.), aF(vFo * 7. + 31.), .5) - .5) * 1.8 * aVe * aPt); }`);
  });
}

// Chão: lajes na praça e nas ruas principais; escurece junto às paredes. Usa vW, det e big do shader do terreno
export function chao(m) {
  return registra(m, 'chao', null, null, sh => {
    Object.assign(sh.uniforms, { uPlano, uLaje, uLajeN, uCid, uCel }); const n = uCid.value.length;
    // a cidade é escolhida por vértice (a posição na planta varia linearmente): não pesa por pixel
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uCid[${n}], uCel[${n}]; varying vec3 vPl;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPl = vec3(0.); for (int i = 0; i < ${n}; i++) { vec2 q = (position.xz - uCid[i].xy) / uCid[i].z + .5; if (q.x >= 0. && q.y >= 0. && q.x <= 1. && q.y <= 1.) vPl = vec3(uCel[i].xy + q * uCel[i].zw, 1.); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPlano, uLaje, uLajeN; varying vec3 vPl; float aLj;')
      .replace('// poças', `aLj = 0.;
        if (vPl.z > .999) {
          vec3 pl = texture2D(uPlano, vPl.xy).rgb; vec3 g2 = texture2D(map, vW.xz * .071).rgb;
          aLj = smoothstep(.34, .6, pl.g + (g2.g - .33) * 1.5 + (det.g - .33) * .5) * smoothstep(.03, .2, pl.g);
          vec3 lj = texture2D(uLaje, vW.xz / 4.6).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, lj * (.56 + .6 * g2.r) * mix(vec3(1.), vec3(.50, .49, .49), smoothstep(.1, .5, pl.b)), aLj);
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

export function neutras() {
  if (uLaje.value) return; const v = uLaje.value = new THREE.DataTexture(new Uint8Array([150, 138, 112, 255]), 1, 1); v.colorSpace = THREE.SRGBColorSpace; v.needsUpdate = true;
  const n = uLajeN.value = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); n.needsUpdate = true;
}
export function lajes() {
  if (!amostra.on || !uLaje.value) return; texture('laje', 'cor').then(t => { if (t) uLaje.value = t; });
  if (anisotropy.value > 1) texture('laje', 'nrm').then(t => { if (t) uLajeN.value = t; });
}
// Planta: vermelho = perto de parede, verde = calçado, azul = calçado de basalto.
// Calçamento só em Jerusalém, Cesareia e na praça de Cafarnaum; nas aldeias o chão é de terra batida
const CALCADAS = { jerusalem: 1, cesareia: 1, cafarnaum: 2 };
export function planta(casas, ruas, cidades) {
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, PW, PH); g.lineCap = g.lineJoin = 'round';
  uCid.value.length = uCel.value.length = 0; let n = 0;
  for (const id in cidades) {
    const t = cidades[id], grande = id === 'jerusalem', S = grande ? 1024 : 341, X = grande ? 0 : 1024 + (n % 3) * 341, Y = grande ? 0 : Math.floor(n / 3) * 341, L = grande ? 200 : t.R * 2 + 24, k = S / L, [px, pz] = t.plaza, tipo = CALCADAS[id]; if (!grande) n++;
    uCid.value.push(new THREE.Vector4(t.x, t.z, L, 0)); uCel.value.push(new THREE.Vector4(X / PW, Y / PH, S / PW, S / PH));
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(X + 2, Y + 2, S - 4, S - 4); g.clip(); g.setTransform(k, 0, 0, k, X + S / 2 - t.x * k, Y + S / 2 - t.z * k); g.globalCompositeOperation = 'lighter';
    if (tipo) {
      g.save(); g.beginPath(); g.arc(t.x, t.z, t.R + 3, 0, 7); g.clip();
      for (const [l, a] of [[2.4, 70], [0, 110], [-1.6, 75]]) {
        g.strokeStyle = g.fillStyle = `rgba(0,${a},${tipo === 2 ? a : 0},1)`; g.beginPath(); g.arc(px, pz, t.pr + 1.5 + l, 0, 7); g.fill(); if (tipo === 2) continue;
        g.lineWidth = 6.5 + l; for (const r of ruas) { g.beginPath(); r.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); }
        if (grande) { g.lineWidth = 9 + l; g.beginPath(); g.moveTo(px, pz); g.lineTo(60, pz); g.stroke(); }
      }
      g.restore();
    }
    // faixas somadas imitam um desfoque (o filtro de desfoque do canvas não existe no Safari)
    for (const h of casas) if (Math.abs(h.x - t.x) < L * 0.6 && Math.abs(h.z - t.z) < L * 0.6) { g.save(); g.translate(h.x, h.z); g.rotate(-h.rot); for (const [e, a] of [[2.6, 14], [1.9, 18], [1.3, 24], [0.85, 32], [0.5, 40], [0.22, 48]]) { g.fillStyle = `rgba(${a},0,0,1)`; g.fillRect(-h.w / 2 - e / 2, -h.d / 2 - e / 2, h.w + e, h.d + e); } g.restore(); }
    g.restore();
  }
  uPlano.value?.dispose(); const t = uPlano.value = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4;
  neutras(); lajes();
}
export { lajes as refrescaLajes };

// Poeira iluminada em volta do jogador e a luz nova
export function ambiente(world, env) {
  const n = 110, B = 22, p = new Float32Array(n * 3).map(() => Math.random() * B), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: 0xffe2b0, size: 0.028, transparent: true, opacity: 0, depthWrite: false }), po = new THREE.Points(g, m); po.frustumCulled = false; world.add(po); let t = 0;
  world.onUpdate(dt => {
    const f = world.focus; if (!f) return; const alvo = amostra.on ? 1 : 0;
    amostra.look += (alvo - amostra.look) * Math.min(1, dt * (Math.abs(alvo - amostra.look) > 0.9 ? 60 : 1.5)); env.look = amostra.look;
    m.opacity = 0.5 * amostra.look * (env.day ?? 1) * (1 - env.overcast); po.visible = m.opacity > 0.02 && (world.detail ?? 1) >= 1; if (!po.visible) return;
    t += dt; const ox = f.x - B / 2, oy = f.y - 1, oz = f.z - B / 2; po.position.set(ox, oy, oz);
    for (let i = 0; i < n; i++) { const j = i * 3, w = (v, o) => ((v - o) % B + B) % B; p[j] = w(p[j] + Math.sin(t * 0.3 + i) * dt * 0.25 + dt * 0.18, ox - (po.ox ?? ox)); p[j + 1] = ((p[j + 1] + Math.sin(t * 0.5 + i * 2) * dt * 0.12) % 7 + 7) % 7; p[j + 2] = w(p[j + 2] + Math.cos(t * 0.25 + i) * dt * 0.2, oz - (po.oz ?? oz)); }
    po.ox = ox; po.oz = oz; g.attributes.position.needsUpdate = true;
  });
}
