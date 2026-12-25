// Um desenho só, feito de muitos trechos da mesma geometria. Cada trecho aponta para uma cópia (posição e cor, em texturas que podem ser
// de vários desenhos). Quem escolhe os trechos é o dono: zera(), um poe() para cada trecho à vista e fecha().
import * as THREE from 'three';

export class Trechos extends THREE.BatchedMesh {
  constructor(geometria, material, max, { matrizes = null, cores = null } = {}) {
    super(max, 1, 1, material); this.geometry = geometria; this.boundingSphere = new THREE.Sphere(); this.frustumCulled = this.matrixAutoUpdate = this.sortObjects = false;
    if (matrizes) this._matricesTexture = matrizes; else { new THREE.Matrix4().toArray(this._matricesTexture.image.data, 0); this._matricesTexture.needsUpdate = true; }
    if (cores) this._colorsTexture = cores; this.ids = this._indirectTexture.image.data; this.mudou = true; this.visible = false;
  }
  zera() { this._multiDrawCount = 0; }
  poe(ini, n, id = 0) { const k = this._multiDrawCount++; this._multiDrawStarts[k] = ini; this._multiDrawCounts[k] = n; if (this.ids[k] !== id) { this.ids[k] = id; this.mudou = true; } }
  // A lista de cópias só vai para a placa quando mudou
  fecha() { this.visible = this._multiDrawCount > 0; if (this.mudou) { this.mudou = false; this._indirectTexture.needsUpdate = true; } }
  onBeforeRender() {}
  onBeforeShadow() {}
}
// Texturas com a posição e a cor de cada cópia
export function matrizes(n) { const s = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4), t = new THREE.DataTexture(new Float32Array(s * s * 4), s, s, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
export function cores(n) { const s = Math.ceil(Math.sqrt(n)), t = new THREE.DataTexture(new Float32Array(s * s * 4).fill(1), s, s, THREE.RGBAFormat, THREE.FloatType); t.colorSpace = THREE.ColorManagement.workingColorSpace; t.needsUpdate = true; return t; }
