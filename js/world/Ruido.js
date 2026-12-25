// Ruído pronto em textura: uma leitura no lugar de várias contas por pixel.
import * as THREE from 'three';

let grade = null, ceu = null;
const sorteio = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
function textura(d, n, mip) { const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mip; t.needsUpdate = true; return t; }
// Valores sorteados numa grade de 256 x 256: o filtro da placa faz a mistura entre os quatro vizinhos
export function pontos() { if (grade) return grade; const r = sorteio(7), d = new Uint8Array(65536); for (let i = 0; i < d.length; i++) d[i] = r() * 256; return grade = { value: textura(d, 256, false) }; }
export const RUIDO = `
uniform sampler2D uPontos;
float aH(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float aN(vec2 p){ vec2 i = floor(p), f = p - i; return texture2D(uPontos, (i + f * f * (3. - 2. * f) + .5) * .00390625).r; }`;
// Nuvens: cinco camadas somadas, cada uma com o dobro de detalhe da anterior; a figura se emenda nas bordas
export function nuvens() {
  if (ceu) return ceu; const n = 512, soma = new Float32Array(n * n), r = sorteio(3); let a = 0.5;
  for (let q = 16; q <= 256; q *= 2, a *= 0.5) {
    const g = new Float32Array(q * q).map(r), k = n / q, F = Float32Array.from({ length: k }, (_, i) => { const f = i / k; return f * f * (3 - 2 * f); });
    for (let y = 0; y < n; y++) {
      const j = y / k | 0, fy = F[y % k], l0 = j * q, l1 = (j + 1) % q * q, linha = y * n;
      for (let i = 0; i < q; i++) { const i1 = (i + 1) % q, p = g[l0 + i] + (g[l1 + i] - g[l0 + i]) * fy, s = g[l0 + i1] + (g[l1 + i1] - g[l0 + i1]) * fy; for (let x = 0; x < k; x++) soma[linha + i * k + x] += a * (p + (s - p) * F[x]); }
    }
  }
  const d = new Uint8Array(n * n); for (let i = 0; i < d.length; i++) d[i] = Math.min(255, soma[i] * 255); return ceu = textura(d, n, true);
}
