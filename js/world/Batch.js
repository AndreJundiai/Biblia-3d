// Junta peças paradas que usam o mesmo material em poucas malhas, por quadras de 48 m.
// Os construtores avisam o que nunca se move com world.fixed(obj); quem se move leva userData.moves = true.
import * as THREE from 'three';

const CELL = 48, _n = new THREE.Matrix3(), _v = new THREE.Vector3();

function join(list) {
  let nv = 0, ni = 0; for (const { geo } of list) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, k = 0;
  for (const { geo, m } of list) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, n = P.count, flip = m.determinant() < 0; _n.getNormalMatrix(m);
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, (v + i) * 3); _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize().toArray(nor, (v + i) * 3);
      if (U) { uv[(v + i) * 2] = U.getX(i); uv[(v + i) * 2 + 1] = U.getY(i); }
    }
    const c = geo.index ? geo.index.count : n, at = i => geo.index ? geo.index.getX(i) : i;
    for (let i = 0; i < c; i += 3) { idx[k++] = v + at(i); idx[k++] = v + at(i + (flip ? 2 : 1)); idx[k++] = v + at(i + (flip ? 1 : 2)); }
    v += n;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); return g;
}

export function bake(objects, add) {
  const lots = new Map(), gone = [];
  const visit = o => {
    if (o.userData.moves || !o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.material.transparent && o.geometry.attributes.normal && !o.geometry.attributes.color) {
      const e = o.matrixWorld.elements, key = `${o.material.uuid}|${Math.floor(e[12] / CELL)}|${Math.floor(e[14] / CELL)}|${+o.castShadow}${+o.receiveShadow}`;
      let l = lots.get(key); if (!l) lots.set(key, l = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] }); l.list.push({ geo: o.geometry, m: o.matrixWorld }); gone.push(o);
    }
    o.children.forEach(visit);
  };
  for (const o of objects) { o.updateWorldMatrix(true, true); visit(o); }
  for (const l of lots.values()) { const m = new THREE.Mesh(join(l.list), l.mat); m.castShadow = l.cast; m.receiveShadow = l.recv; m.name = 'lote'; m.matrixAutoUpdate = false; add(m); }
  for (const o of gone) { o.removeFromParent(); o.geometry.dispose(); }
  for (const o of objects) { let any = false; o.traverse(c => { if (c !== o && (c.isMesh || c.isLight || c.isPoints)) any = true; }); if (!any && !o.isMesh) o.removeFromParent(); }
}
