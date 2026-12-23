// Imagem nova nos capítulos: casas, muros e terreno de 400 m. Usa os mesmos estilos de parede do mundo aberto (Amostra.js).
import * as THREE from 'three';
import { materials, pbr, textures } from './Materials.js';
import { registra, parede, folhas, neutras, lajes, uLaje, uLajeN } from './Amostra.js';

// UV de caixa em escala real (ladrilho em metros). n: número da casa (cada uma envelhece de um jeito); y0: altura da base dentro da casa
export function escalaUV(geo, tile = 3, n = 0, y0 = 0) {
  if (geo.type !== 'BoxGeometry' || geo.userData.uv || geo.attributes.uv.count !== 24) return geo; geo.userData.uv = true;
  const { width: w, height: h, depth: d } = geo.parameters, uv = geo.attributes.uv, D = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const f = i >> 2, [a, b] = D[f], topo = f === 2 || f === 3; uv.setXY(i, uv.getX(i) * a / tile + (n ? n * 32 + 1 : 0), uv.getY(i) * b / tile + (topo && n ? 1.3 : 0) + y0 / tile); }
  return geo;
}

// Material de parede das casas dos capítulos, a partir do material pedido pela cena
const casas = {}, BASE = { pedra: 'calcario', negra: 'basalto', barro: 'barro', reboco: 'reboco', caiada: 'reboco' };
export function deCasa(mat, romano) {
  const M = materials(), e = mat === M.limestone || mat === M.limestoneWarm ? 'pedra' : mat === M.basalt ? 'negra' : mat === M.mud ? 'barro' : mat === M.plaster ? (romano ? 'reboco' : 'caiada') : null; if (!e) return null;
  return casas[e] ||= (() => { const m = new THREE.MeshStandardMaterial({ map: textures().plaster, roughness: 0.9 }); m.userData.shared = m.userData.fixo = true; m.defines.CASA_UV = ''; return parede(pbr(m, BASE[e]), e); })();
}
let vestidos = false;
export function vesteMateriais() {
  if (vestidos) return; vestidos = true; const M = materials();
  for (const k of ['limestone', 'limestoneWarm', 'olive', 'leaf']) M[k].userData.fixo = true;
  for (const k of ['wood', 'darkWood']) M[k].userData.quadra = 144;   // peças pequenas (vergas, vigas): poucos triângulos, lotes maiores
  M.limestoneWarm.color.set(0xeee2cc); parede(M.limestone); parede(M.limestoneWarm); folhas(M.olive); folhas(M.leaf);
}

// Terreno dos capítulos: terra com pedrisco, sombra no pé das paredes e lajes onde a cidade era calçada
const uPlantaC = { value: null };
export function solo(m, lado) {
  return registra(m, 'solo' + lado, null, null, sh => {
    Object.assign(sh.uniforms, { uPlantaC, uLaje, uLajeN });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uPlantaC, uLaje, uLajeN; float aLj;')
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 det = texture2D(map, vW.xz * .23).rgb, big = texture2D(map, vW.xz * .013).rgb, g2 = texture2D(map, vW.xz * .071).rgb; float dist = length(vViewPosition);
        vec3 fi = texture2D(map, vW.xz * .83 + .4).rgb; float pt = 1. - smoothstep(18., 70., dist);
        diffuseColor.rgb *= mix(vec3(1.), det * 2.3 * mix(1., .35 + 1.7 * fi.g, 1. - smoothstep(6., 26., dist)), .9 * pt) * (.08 + .42 * big + .42 * g2.r); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))), diffuseColor.rgb, .86);
        vec3 pl = texture2D(uPlantaC, vW.xz / ${lado}. + .5).rgb;
        aLj = smoothstep(.34, .6, pl.g + (g2.g - .33) * 1.5 + (det.g - .33) * .5) * smoothstep(.03, .2, pl.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uLaje, vW.xz / 4.6).rgb * (.56 + .6 * g2.r), aLj);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.30, .25, .20), pl.r);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .66, aLj);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 aNm = texture2D(uLajeN, vW.xz / 4.6).xyz * 2. - 1.; normal = normalize(mix(normal, normalize(tbn * vec3(aNm.xy * .9, aNm.z)), aLj));
        #endif`);
  });
}
// pes: o que toca o chão [{x,z,w,d,rot, casa, rua, piso}]; calcada: a cidade tem calçamento em volta das construções
export function plantaCapitulo(pes, calcada, lado = 400) {
  const S = 1024, k = S / lado, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.setTransform(k, 0, 0, k, S / 2, S / 2);
  const faixa = (h, e) => { g.save(); g.translate(h.x, h.z); g.rotate(-h.rot); g.fillRect(-h.w / 2 - e / 2, -h.d / 2 - e / 2, h.w + e, h.d + e); g.restore(); };
  // o calçamento não soma entre casas vizinhas (fica o maior); a sombra soma
  if (calcada) { g.globalCompositeOperation = 'lighten'; for (const [e, a] of [[22, 60], [19, 130], [16, 200], [12, 255]]) { g.fillStyle = `rgb(0,${a},0)`; for (const h of pes) if (h.piso || h.casa) faixa(h, h.piso ? e - 12 : e); } }
  g.globalCompositeOperation = 'lighten'; for (const [e, a] of [[2.4, 70], [1, 150], [-0.4, 255]]) { g.fillStyle = `rgb(0,${a},0)`; for (const h of pes) if (h.rua) faixa(h, e); }
  g.globalCompositeOperation = 'lighter'; for (const [e, a] of [[2.8, 18], [1.9, 28], [1.2, 40], [0.6, 60]]) { g.fillStyle = `rgba(${a},0,0,1)`; for (const h of pes) if (!h.rua && !h.piso) faixa(h, e); }
  uPlantaC.value?.dispose(); const t = uPlantaC.value = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4; neutras(); lajes();
}
