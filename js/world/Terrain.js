// Terreno procedural por região: malha com cores por vértice (calcário, basalto, grama, areia)
// e a mesma função de altura usada pela física do jogador (grounding).
import * as THREE from 'three';
import { fbm } from '../core/Noise.js';
import { textures, pbr } from './Materials.js';
import { solo } from './Cenario.js';

export function buildTerrain({ size = 400, segments = 200, height, color }) {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const hsl = {};
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = height(x, z);
    pos.setY(i, y);
    color(x, y, z, c);
    // Mais saturação e menos brilho: solo com cara de terra, não de gesso
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(1, hsl.s * 1.45), hsl.l * 0.8);
    const n = 0.9 + fbm(x * 0.3, z * 0.3, 2, 9) * 0.2;
    colors[i * 3] = c.r * n; colors[i * 3 + 1] = c.g * n; colors[i * 3 + 2] = c.b * n;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const tex = textures().ground;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: tex });
  pbr(mat, 'chao', { normal: 0.5 }); solo(mat, size);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain'; mesh.userData.calcada = color === palettes.urban;
  return mesh;
}

// Paletas de solo reutilizáveis
export const palettes = {
  judean(x, y, z, c) {
    // Calcário claro da Judeia, com vales mais verdes
    const g = fbm(x * 0.02, z * 0.02, 3, 4);
    if (y < 0.3) c.setRGB(0.55, 0.5, 0.36);
    else if (g > 0.55) c.setRGB(0.5, 0.52, 0.32);
    else c.setRGB(0.74, 0.66, 0.5);
  },
  galilee(x, y, z, c) {
    const g = fbm(x * 0.03, z * 0.03, 3, 6);
    if (y < 0.6) c.setRGB(0.62, 0.56, 0.42);                     // praia
    else if (g > 0.5) c.setRGB(0.36, 0.45, 0.22);                // grama
    else c.setRGB(0.42, 0.44, 0.28);
    if (fbm(x * 0.08, z * 0.08, 2, 3) > 0.68) c.setRGB(0.22, 0.21, 0.2); // basalto aflorando
  },
  desert(x, y, z, c) {
    const g = fbm(x * 0.05, z * 0.05, 3, 2);
    c.setRGB(0.78 + g * 0.08, 0.66 + g * 0.05, 0.46);
  },
  island(x, y, z, c) {
    if (y < 0.5) c.setRGB(0.6, 0.55, 0.42);
    else if (y > 9) c.setRGB(0.5, 0.46, 0.4);
    else c.setRGB(0.48, 0.47, 0.32);
  },
  urban(x, y, z, c) {
    const g = fbm(x * 0.04, z * 0.04, 2, 8);
    c.setRGB(0.66 + g * 0.1, 0.6 + g * 0.08, 0.48 + g * 0.05);
  },
};
