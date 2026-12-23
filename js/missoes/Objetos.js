// Peças das missões: usa os modelos do jogo quando existem e formas simples quando não.
import * as THREE from 'three';
import { models } from '../world/Models.js';
import { materials, modelMaterial } from '../world/Materials.js';
import { fishingBoat } from '../world/Builders.js';

const MODELO = new Set(['anfora', 'talha', 'pote', 'cesto', 'saco', 'fardo', 'caixote', 'banco', 'mesa', 'forno', 'tear', 'balanca', 'bau', 'lenha', 'rede', 'sacos_graos']);
export function objeto(tipo) {
  const g = new THREE.Group(), M = materials(), add = (geo, mat, x = 0, y = 0, z = 0, r) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (r) o.rotation.set(...r); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  if (MODELO.has(tipo) && models.parts?.[tipo]) { for (const [m, geo] of models.parts[tipo][0]) add(geo, modelMaterial(m, '')); return g; }
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  if (tipo === 'viga') add(C(0.13, 0.15, 3.4, 9), M.wood, 0, 0.16, 0, [0, 0, Math.PI / 2]);
  else if (tipo === 'corda') for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.26 - i * 0.02, 0.045, 6, 16), M.cloth(0xb79a62), 0, 0.06 + i * 0.08, 0, [Math.PI / 2, 0, 0]);
  else if (tipo === 'roldana') { add(C(0.24, 0.24, 0.12, 16), M.darkWood, 0, 0.26, 0, [Math.PI / 2, 0, 0]); add(C(0.05, 0.05, 0.3), M.wood, 0, 0.26, 0, [Math.PI / 2, 0, 0]); }
  else if (tipo === 'destroco') { add(B(1.5, 0.07, 0.24), M.wood, 0, 0.1, 0, [0.1, 0.5, 0.12]); add(B(0.9, 0.07, 0.2), M.darkWood, 0.4, 0.16, 0.3, [0, -0.6, -0.1]); }
  else if (tipo === 'remo') { add(C(0.035, 0.035, 2.4, 7), M.wood, 0, 0.1, 0, [0, 0, 1.5]); add(B(0.5, 0.04, 0.2), M.wood, 1.25, 0.18); }
  else if (tipo === 'pegadas') for (let i = 0; i < 6; i++) add(new THREE.CircleGeometry(0.11, 8), M.darkRock, i % 2 ? 0.16 : -0.16, 0.045, i * 0.42 - 1, [-Math.PI / 2, 0, 0]).castShadow = false;
  else if (tipo === 'po') { add(new THREE.SphereGeometry(0.45, 10, 6), M.mud, 0, 0, 0).scale.y = 0.25; add(new THREE.SphereGeometry(0.28, 8, 6), M.mud, 0.35, 0, 0.2).scale.y = 0.3; }
  else if (tipo === 'barro') { add(new THREE.DodecahedronGeometry(0.34, 1), M.mud, 0, 0.18).scale.y = 0.7; add(new THREE.DodecahedronGeometry(0.22, 1), M.mud, 0.34, 0.1, 0.1); }
  else if (tipo === 'fragmento') add(B(0.62, 0.12, 0.44), M.limestoneWarm, 0, 0.1, 0, [0.12, 0.4, 0.05]);
  else if (tipo === 'lapide' || tipo === 'lapide_raspada') { add(B(1.5, 1.05, 0.2), M.limestoneWarm, 0, 0.55, 0, [-0.14, 0, 0]); if (tipo === 'lapide') for (let i = 0; i < 4; i++) add(B(1.15 - i % 2 * 0.2, 0.045, 0.03), M.darkRock, 0, 0.86 - i * 0.19, 0.075 + i * 0.027, [-0.14, 0, 0]); }
  else if (tipo === 'porta') { add(B(1.05, 1.9, 0.1), M.darkWood, 0, 0.95); add(B(1.3, 0.14, 0.18), M.wood, 0, 1.95); }
  else if (tipo === 'porta_caida') add(B(1.05, 0.1, 1.9), M.darkWood, 0, 0.12, 0, [0.05, 0.5, 0.08]);
  else if (tipo === 'barco') g.add(fishingBoat(0x6b4a2c));
  else if (tipo === 'barco_quebrado') { const b = fishingBoat(0x4a3a2c); b.rotation.set(0.1, 0, 0.55); b.position.y = 0.35; g.add(b); }
  else if (tipo === 'peso') add(C(0.13, 0.15, 0.2, 8), M.darkRock, 0, 0.1);
  else if (tipo === 'mesa_posta') { add(B(3.4, 0.09, 1), M.wood, 0, 0.62); for (const x of [-1.5, 1.5]) add(B(0.1, 0.6, 0.8), M.darkWood, x, 0.3); for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.13, 10, 6), M.cloth(0xc9954a), -1.3 + i * 0.5, 0.72, i % 2 ? 0.2 : -0.2).scale.y = 0.6; }
  else add(new THREE.DodecahedronGeometry(0.3, 0), M.limestoneWarm, 0, 0.2);
  return g;
}
