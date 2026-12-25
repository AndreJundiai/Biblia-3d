// Ajustes no Three.js r170 que aliviam o processador. São invisíveis para o resto do jogo.
import * as THREE from 'three';

// Posições. O Three.js refaz a matriz de todo objeto em todo quadro, mesmo parado ou escondido, e no mundo aberto são uns 1.700.
// Aqui só refaz quem mudou de lugar, giro ou tamanho, e não entra em galhos invisíveis: eles se acertam ao reaparecer.
const O = THREE.Object3D.prototype, junta = O.add;
O.updateMatrixWorld = function (force) {
  if (this.matrixAutoUpdate) {
    const p = this.position, q = this.quaternion, s = this.scale; let c = this._antes; if (c === undefined) { c = this._antes = new Float64Array(10); c[0] = NaN; }
    if (c[0] !== p.x || c[1] !== p.y || c[2] !== p.z || c[3] !== q._x || c[4] !== q._y || c[5] !== q._z || c[6] !== q._w || c[7] !== s.x || c[8] !== s.y || c[9] !== s.z) {
      c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q._x; c[4] = q._y; c[5] = q._z; c[6] = q._w; c[7] = s.x; c[8] = s.y; c[9] = s.z; this.updateMatrix();
    }
  }
  if (this.matrixWorldNeedsUpdate || force) {
    if (this.matrixWorldAutoUpdate === true) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); }
    this.matrixWorldNeedsUpdate = false; force = true;
  }
  const f = this.children; for (let i = 0; i < f.length; i++) { const o = f[i]; if (o.visible) o.updateMatrixWorld(force); else if (force) o.matrixWorldNeedsUpdate = true; }
};
// Quem muda de pai precisa refazer a conta mesmo sem ter se mexido
O.add = function (...o) { for (const x of o) if (x?.isObject3D) x.matrixWorldNeedsUpdate = true; return junta.apply(this, o); };

// Visível de verdade: ele e todos os pais
export function aVista(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
