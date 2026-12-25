// Relevo grande numa malha só, desenhado em placas: perto com todos os pontos da grade; longe, com um a cada dois ou quatro.
// Cada placa tem uma saia que desce na borda, para não abrir fresta entre dois níveis. É um desenho por quadro, só com o que a câmera vê.
import * as THREE from 'three';
import { Trechos } from './Trechos.js';

const SAIA = 12, PARTE = [0, 130, 340], _t = new THREE.Frustum(), _m = new THREE.Matrix4();
const perto = (a, b) => a.d - b.d;

export class Mosaico extends Trechos {
  // n: quadrados por lado; cel: metros por quadrado; q: quadrados por placa; alt: alturas; nor: normais em Int16 x4; cor: cores em Uint8 x4
  constructor({ n, cel, q = 25, alt, nor, cor, material, nitidez = () => 1 }) {
    const L = n + 1, meio = n * cel / 2, r = n / q + 1, nv = L * L + 2 * r * L, pos = new Float32Array(nv * 3), N = new Int16Array(nv * 4), C = new Uint8Array(nv * 4);
    let blocos = 0; for (let p = 1; p <= 4; p *= 2) blocos += (n / q / p) ** 2;
    const poe = (v, i, j, desce) => { const k = j * L + i; pos[v * 3] = i * cel - meio; pos[v * 3 + 1] = alt[k] - desce; pos[v * 3 + 2] = j * cel - meio; for (let c = 0; c < 4; c++) { N[v * 4 + c] = nor[k * 4 + c]; C[v * 4 + c] = cor[k * 4 + c]; } };
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) poe(j * L + i, i, j, 0);
    const SX = L * L, SZ = SX + r * L; for (let a = 0; a < r; a++) for (let i = 0; i < L; i++) { poe(SX + a * L + i, i, a * q, SAIA); poe(SZ + a * L + i, a * q, i, SAIA); }
    const idx = new Uint32Array(blocos * (q * q * 6 + q * 24)); let o = 0; const niveis = [];
    const face = (a, b, c, d, vira) => { idx[o++] = a; idx[o++] = vira ? c : b; idx[o++] = vira ? b : c; idx[o++] = b; idx[o++] = vira ? c : d; idx[o++] = vira ? d : c; };
    for (let l = 0, p = 1; p <= 4; l++, p *= 2) {
      const lado = n / q / p, B = niveis[l] = [];
      for (let bz = 0; bz < lado; bz++) for (let bx = 0; bx < lado; bx++) {
        const i0 = bx * q * p, j0 = bz * q * p, ini = o; let y0 = Infinity, y1 = -Infinity;
        for (let j = 0; j <= q; j++) for (let i = 0; i <= q; i++) {
          const k = (j0 + j * p) * L + i0 + i * p, h = alt[k]; if (h < y0) y0 = h; if (h > y1) y1 = h; if (i === q || j === q) continue;
          idx[o++] = k; idx[o++] = k + p * L; idx[o++] = k + p; idx[o++] = k + p * L; idx[o++] = k + p * L + p; idx[o++] = k + p;
        }
        const i1 = i0 + q * p, j1 = j0 + q * p, a0 = bz * p, a1 = a0 + p, b0 = bx * p, b1 = b0 + p;
        for (let s = 0; s < q; s++) {
          const i = i0 + s * p, j = j0 + s * p;
          face(j0 * L + i, j0 * L + i + p, SX + a0 * L + i, SX + a0 * L + i + p, false); face(j1 * L + i, j1 * L + i + p, SX + a1 * L + i, SX + a1 * L + i + p, true);
          face(j * L + i0, (j + p) * L + i0, SZ + b0 * L + j, SZ + b0 * L + j + p, true); face(j * L + i1, (j + p) * L + i1, SZ + b1 * L + j, SZ + b1 * L + j + p, false);
        }
        const m = q * p * cel / 2, x = i0 * cel - meio + m, z = j0 * cel - meio + m, F = l ? [0, 1].flatMap(v => [0, 1].map(u => niveis[l - 1][(bz * 2 + v) * lado * 2 + bx * 2 + u])) : null;
        if (F) for (const f of F) { y0 = Math.min(y0, f.caixa.min.y); y1 = Math.max(y1, f.caixa.max.y); }
        B.push({ x, z, m, l, ini: ini * 4, n: o - ini, F, d: 0, caixa: new THREE.Box3(new THREE.Vector3(x - m, y0, z - m), new THREE.Vector3(x + m, y1, z + m)) });
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    super(g, material, blocos); this.nitidez = nitidez; this.raiz = niveis[2]; this.lista = []; this.fecha(); this.visible = true;
  }
  desce(b, x, z, k) {
    if (!_t.intersectsBox(b.caixa)) return; const dx = Math.max(Math.abs(x - b.x) - b.m, 0), dz = Math.max(Math.abs(z - b.z) - b.m, 0); b.d = Math.sqrt(dx * dx + dz * dz);
    if (b.F && b.d < PARTE[b.l] * k) for (const f of b.F) this.desce(f, x, z, k); else this.lista.push(b);
  }
  onBeforeRender(renderer, scene, cam) {
    const e = cam.matrixWorld.elements, L = this.lista, k = this.nitidez(); L.length = 0; _t.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const b of this.raiz) this.desce(b, e[12], e[14], k); L.sort(perto);                    // de perto para longe: o que está atrás é descartado cedo
    this.zera(); for (const b of L) this.poe(b.ini, b.n);
  }
  onBeforeShadow(renderer, object, camera, luz) { this.onBeforeRender(renderer, null, luz); }
}
