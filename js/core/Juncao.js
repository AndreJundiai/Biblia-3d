// Junta várias geometrias numa só. Cada peça: { g, m (matriz), tinta: {cor, u, v} (material liso) ou mult (cor que multiplica a textura), osso, dobra (dois lados) }
import * as THREE from 'three';

export function junta(lista, { osso = false, so = false } = {}) {
  let nv = 0, ni = 0; for (const p of lista) { const n = p.g.attributes.position.count, k = p.dobra ? 2 : 1; nv += n * k; ni += (p.g.index?.count ?? n) * k; }
  const pos = new Float32Array(nv * 3), nor = so ? null : new Int16Array(nv * 4), uv = so ? null : new Float32Array(nv * 2), cor = so ? null : new Uint8Array(nv * 4), ossos = osso ? new Uint8Array(nv * 4) : null, peso = osso ? new Uint8Array(nv * 4) : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new THREE.Vector3(), N = new THREE.Matrix3(), I = new THREE.Matrix4(), lim = x => Math.max(0, Math.min(255, Math.round(x * 255))); let a = 0, b = 0;
  for (const p of lista) for (let lado = p.dobra ? 0 : 1; lado < 2; lado++) {
    const A = p.g.attributes, n = A.position.count, m = p.m ?? I, c = p.tinta?.cor ?? p.mult, s = lado ? 32767 : -32767, espelho = m.determinant() < 0; N.getNormalMatrix(m);
    for (let i = 0; i < n; i++) {
      const o = a + i; v.fromBufferAttribute(A.position, i).applyMatrix4(m).toArray(pos, o * 3); if (osso) { if (A.skinIndex) for (let q = 0; q < 4; q++) { ossos[o * 4 + q] = A.skinIndex.getComponent(i, q); peso[o * 4 + q] = Math.round(A.skinWeight.getComponent(i, q) * 255); } else { ossos[o * 4] = p.osso; peso[o * 4] = 255; } }
      if (so) continue; v.fromBufferAttribute(A.normal, i).applyMatrix3(N).normalize(); nor[o * 4] = v.x * s; nor[o * 4 + 1] = v.y * s; nor[o * 4 + 2] = v.z * s;
      if (p.tinta) { uv[o * 2] = p.tinta.u; uv[o * 2 + 1] = p.tinta.v; } else if (A.uv) { uv[o * 2] = A.uv.getX(i); uv[o * 2 + 1] = A.uv.getY(i); }
      const C = A.color; cor[o * 4] = lim((C ? C.getX(i) : 1) * (c?.r ?? 1)); cor[o * 4 + 1] = lim((C ? C.getY(i) : 1) * (c?.g ?? 1)); cor[o * 4 + 2] = lim((C ? C.getZ(i) : 1) * (c?.b ?? 1)); cor[o * 4 + 3] = 255;
    }
    const k = p.g.index?.count ?? n, at = i => a + (p.g.index ? p.g.index.getX(i) : i), vira = espelho === !!lado;
    for (let i = 0; i < k; i += 3) { idx[b++] = at(i); idx[b++] = at(i + (vira ? 2 : 1)); idx[b++] = at(i + (vira ? 1 : 2)); } a += n;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (!so) { g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(cor, 4, true)); }
  if (osso) { g.setAttribute('skinIndex', new THREE.BufferAttribute(ossos, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4, true)); }
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.shared = true; return g;
}
