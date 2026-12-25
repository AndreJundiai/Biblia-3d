// Casco: as malhas de um carro, juntas por material. O carro continua a ser a mesma árvore de peças (caixa, rodas, portas, eixo),
// mas elas são os ossos de poucas malhas: uma carruagem de 32 peças custa 4 desenhos de perto, 1 de longe e 1 na sombra.
import * as THREE from 'three';
import { models } from '../world/Models.js';
import { modelMaterial } from '../world/Materials.js';
import { liso, pinta, semTextura, ESCURA } from '../world/Lotes.js';
import { junta } from '../core/Juncao.js';
import { soSombra } from '../core/Sombra.js';

const PECA = /^(VehicleRoot|Body|Drawbar|Part_|Door_|Wheel|Axle|DriverSeat|PassengerSeat|Lantern|Hitch)/, SEM = /_LOD1$/, MIUDO = /Bronze|Corda|Chama/;
const feitos = {}, I = new THREE.Matrix4();

// A malha e a peça que a move (a própria ou a de cima)
const dona = (o, raiz) => { while (o !== raiz && !PECA.test(o.name)) o = o.parent; return o; };
const tinta = (mat, cor, longe) => mat === 'Tinta' ? { cor: new THREE.Color(cor), u: 0.4, v: 0 } : pinta(mat, longe);
// O que é igual em todos os carros do tipo: lista de ossos e malhas por material; o que leva tinta é feito por cor
function molde(kind) {
  return feitos[kind] ||= (() => {
    const raiz = models.vehicles[kind], ossos = [], grupos = {}, fora = []; raiz.updateMatrixWorld(true);
    raiz.traverse(o => {
      if (!o.isMesh || o.name.startsWith('COL_')) return; const d = dona(o, raiz), n = d.name.replace(SEM, ''), mat = o.material.name; let i = ossos.indexOf(n); if (i < 0) i = ossos.push(n) - 1;
      const q = { g: o.geometry, m: d.matrixWorld.clone().invert().multiply(o.matrixWorld), osso: i, mat, dobra: mat === 'Tinta' }; if (SEM.test(d.name)) { fora.push(q); return; }
      if (/^Madeira/.test(mat)) q.mult = mat === 'MadeiraEscura' ? ESCURA : null; (grupos[mat === 'Tinta' || semTextura(mat) ? 'liso' : /^Madeira/.test(mat) ? 'Madeira' : mat] ||= []).push(q);
    });
    const perto = {}; for (const k in grupos) if (k !== 'liso') perto[k] = junta(grupos[k], { osso: true });
    return { ossos, perto, grupos, fora, sombra: junta(fora.filter(q => !MIUDO.test(q.mat)), { osso: true, so: true }), liso: {}, longe: {} };
  })();
}
const pintado = (lista, cor, longe) => junta(lista.map(q => ({ ...q, tinta: tinta(q.mat, cor, longe) })), { osso: true });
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
export function casco(kind, nodes, grupo, cor) {
  const M = molde(kind), esq = new Esqueleto(M.ossos.map(n => nodes[n])), bola = new THREE.Sphere(new THREE.Vector3(0, 1, 0.6), 3.6);
  const malha = (g, m) => { const s = new THREE.SkinnedMesh(g, m); s.bind(esq, I); s.boundingSphere = bola; s.receiveShadow = true; grupo.add(s); return s; };
  const perto = Object.entries(M.perto).map(([k, g]) => malha(g, modelMaterial(k, '', 'pele'))); if (M.grupos.liso) perto.push(malha(M.liso[cor] ||= pintado(M.grupos.liso, cor, false), liso('pele')));
  soSombra(malha(M.sombra, liso('pele'))); return { esq, perto, longe: [malha(M.longe[cor] ||= pintado(M.fora, cor, true), liso('pele'))] };
}
