// Casco: as malhas de um carro, juntas por material. O carro continua a ser a mesma árvore de peças (caixa, rodas, portas, eixo),
// mas elas são os ossos de poucas malhas: uma carruagem de 32 peças custa 8 desenhos de perto e 1 de longe.
import * as THREE from 'three';
import { models } from '../world/Models.js';
import { modelMaterial } from '../world/Materials.js';

const PECA = /^(VehicleRoot|Body|Drawbar|Part_|Door_|Wheel|Axle|DriverSeat|PassengerSeat|Lantern|Hitch)/, SEM = /_LOD1$/;
// De longe, uma cor por material (a média da textura dele) basta
const COR = { Madeira: 0x7e5d3c, MadeiraEscura: 0x5a4430, Ferro: 0x55575a, Bronze: 0x8a6a3a, Couro: 0x5a3420, Pano: 0xc4b792, Palha: 0xb19457, Corda: 0xa08a5c, Chama: 0xd89040 };
const feitos = {}, I = new THREE.Matrix4(); let longe = null;

// A malha e a peça que a move (a própria ou a de cima)
const dona = (o, raiz) => { while (o !== raiz && !PECA.test(o.name)) o = o.parent; return o; };
function junta(lista, cor) {
  let nv = 0, ni = 0; for (const q of lista) { nv += q.geo.attributes.position.count; ni += q.geo.index ? q.geo.index.count : q.geo.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = cor ? new Float32Array(nv * 3) : null, osso = new Uint16Array(nv * 4), peso = new Float32Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color(); let a = 0, b = 0;
  for (const q of lista) {
    const P = q.geo.attributes.position, N = q.geo.attributes.normal, U = q.geo.attributes.uv, n = P.count; nm.getNormalMatrix(q.m); if (cor) c.set(cor(q.mat));
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(q.m).toArray(pos, (a + i) * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, (a + i) * 3); if (U) { uv[(a + i) * 2] = U.getX(i); uv[(a + i) * 2 + 1] = U.getY(i); }
      osso[(a + i) * 4] = q.osso; peso[(a + i) * 4] = 1; if (cor) c.toArray(col, (a + i) * 3);
    }
    if (q.geo.index) for (let i = 0; i < q.geo.index.count; i++) idx[b++] = a + q.geo.index.getX(i); else for (let i = 0; i < n; i++) idx[b++] = a + i; a += n;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (cor) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); else g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(osso, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.shared = true; return g;
}
// O que é igual em todos os carros do tipo: lista de ossos e listas de malhas por material
function molde(kind) {
  return feitos[kind] ||= (() => {
    const raiz = models.vehicles[kind], ossos = [], perto = {}, fora = []; raiz.updateMatrixWorld(true);
    raiz.traverse(o => {
      if (!o.isMesh || o.name.startsWith('COL_')) return; const d = dona(o, raiz), n = d.name.replace(SEM, ''); let i = ossos.indexOf(n); if (i < 0) i = ossos.push(n) - 1;
      const q = { geo: o.geometry, m: d.matrixWorld.clone().invert().multiply(o.matrixWorld), osso: i, mat: o.material.name }; if (SEM.test(d.name)) fora.push(q); else (perto[q.mat] ||= []).push(q);
    });
    for (const k in perto) perto[k] = junta(perto[k]);
    return { ossos, perto, fora, longe: {} };
  })();
}
// Só as peças, sem malha nenhuma
export function arvore(kind) {
  const copia = o => { const n = new THREE.Object3D(); n.name = o.name; n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale); for (const f of o.children) if (!/^COL_|_LOD1$/.test(f.name) && (PECA.test(f.name) || !f.isMesh)) n.add(copia(f)); return n; };
  return copia(models.vehicles[kind]);
}
// Uma peça avulsa, com malhas, para quando ela se solta do carro
export function pecaSolta(kind, nome, materiais) {
  const g = models.vehicles[kind].getObjectByName(nome).clone(true); g.traverse(o => { if (o.isMesh) { o.material = materiais(o.material.name); o.castShadow = o.receiveShadow = true; } }); return g;
}
// Os ossos só vão para a placa quando o carro se mexeu
class Esqueleto extends THREE.Skeleton { constructor(ossos) { super(ossos, ossos.map(() => I)); this.mudou = true; } update() { if (!this.mudou) return; this.mudou = false; super.update(); } }

// Veste a árvore de peças: devolve as malhas de perto, a de longe e o esqueleto
export function casco(kind, nodes, grupo, materiais, tinta) {
  const M = molde(kind), esq = new Esqueleto(M.ossos.map(n => nodes[n])), bola = new THREE.Sphere(new THREE.Vector3(0, 1, 0.6), 3.6);
  const malha = (g, m) => { const s = new THREE.SkinnedMesh(g, m); s.bind(esq, I); s.boundingSphere = bola; s.castShadow = s.receiveShadow = true; grupo.add(s); return s; };
  longe ||= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, name: 'CarroLonge' }), { userData: { shared: true } });
  return { esq, perto: Object.entries(M.perto).map(([k, g]) => malha(g, materiais(k))), longe: [malha(M.longe[tinta] ||= junta(M.fora, k => k === 'Tinta' ? tinta : COR[k] ?? 0x7a6248), longe)] };
}
