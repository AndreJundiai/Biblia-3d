// Fila de desenho: muitas cópias da mesma malha num desenho só e num envio só por quadro.
// A cada quadro: zera(), uma vaga() para cada cópia que aparece e fecha(). Quem fica fora da tela não custa nada à placa.
import * as THREE from 'three';

export class Fila {
  // campos: [['instanceMatrix', 16], ['aCor', 3], ...] na ordem em que ficam na memória de cada cópia
  constructor(molde, campos, material, { sombra = null, faz = true, max = 32 } = {}) {
    this.campos = campos; this.passo = campos.reduce((s, c) => s + c[1], 0); this.max = 0; this.n = 0;
    const g = new THREE.BufferGeometry(); g.index = molde.index; for (const k in molde.attributes) g.setAttribute(k, molde.attributes[k]);
    g.userData.keep = Object.keys(molde.attributes);                 // vértices do molde são de todos: não descartar
    const m = this.mesh = new THREE.InstancedMesh(g, material, 0); m.name = 'fila'; m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(); m.visible = false; m.matrixAutoUpdate = false;
    m.castShadow = faz; m.receiveShadow = true; if (sombra) m.customDepthMaterial = sombra;
    this.cresce(max);
  }
  cresce(max) {
    const antes = this.dados; this.max = max; this.dados = new Float32Array(max * this.passo); if (antes) this.dados.set(antes);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.dados, this.passo, 1); this.buffer.setUsage(THREE.DynamicDrawUsage);
    let o = 0; for (const [n, t] of this.campos) { const a = new THREE.InterleavedBufferAttribute(this.buffer, t, o); if (n === 'instanceMatrix' || n === 'instanceColor') this.mesh[n] = a; else this.mesh.geometry.setAttribute(n, a); o += t; }
  }
  zera() { this.n = 0; }
  // Onde escrever a próxima cópia em this.dados
  vaga() { if (this.n === this.max) this.cresce(this.max * 2); return this.n++ * this.passo; }
  // Várias cópias de uma vez, já prontas na memória
  junta(bloco) { const k = bloco.length / this.passo; while (this.n + k > this.max) this.cresce(this.max * 2); this.dados.set(bloco, this.n * this.passo); this.n += k; }
  fecha() {
    const m = this.mesh, n = this.n; m.count = n; m.visible = n > 0; if (!n) return;
    const b = this.buffer; b.clearUpdateRanges(); b.addUpdateRange(0, n * this.passo); b.needsUpdate = true;
  }
}

// Olho da câmera para quem monta filas: o que está em vista e a que distância
const _m = new THREE.Matrix4(), _s = new THREE.Sphere();
export const olho = {
  x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, lente: 0, tela: new THREE.Frustum(),
  abre(cam) { const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; this.dx = -e[8]; this.dy = -e[9]; this.dz = -e[10]; this.lente = p[0] + p[5] * 7; this.tela.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); },
  // Distância até o ponto, ou -1 se está fora da tela. folga: raio extra perto, porque a sombra de quem está logo ao lado aparece
  longe(x, y, z, raio, folga) { const d = Math.hypot(x - this.x, y - this.y, z - this.z); _s.center.set(x, y, z); _s.radius = d < 50 ? folga : raio; return this.tela.intersectsSphere(_s) ? d : -1; },
};
// Está na cena, com ele e todos os pais visíveis
export function naCena(o) { for (;;) { if (!o.visible) return false; if (!o.parent) return o.isScene === true; o = o.parent; } }

// Coisas que não andam (árvores, pedras, capim, vasos), guardadas por canteiro. As filas só são refeitas quando a câmera anda ou gira um pouco,
// e cada canteiro em vista entra inteiro. De perto usa a malha completa, com sombra; de longe, a leve.
const PRONTO = [['instanceMatrix', 16], ['instanceColor', 3]], SOMBRA = 48;
export class Canteiros {
  // tipos: { nome: { perto, longe, material, alcance, corte } } ; lado: tamanho do canteiro em metros ; alto: altura das peças
  constructor(world, tipos, { lado = 50, alto = 6, sombra = true } = {}) {
    this.world = world; this.lado = lado; this.alto = alto; this.sombra = sombra; this.tipos = {}; this.blocos = new Map(); this.suja = true; this.v = { x: 1e9, y: 0, z: 0, dx: 0, dy: 0, dz: 0, lente: 0 };
    for (const k in tipos) {
      const t = tipos[k], faz = (g, s) => { const f = new Fila(g, PRONTO, t.material, { faz: s, max: 32 }); world.add(f.mesh); return f; };
      this.tipos[k] = { alcance: t.alcance ?? 400, corte: t.longe ? t.corte ?? 60 : Infinity, perto: faz(t.perto, sombra), longe: t.longe ? faz(t.longe, false) : null };
    }
    world.canteiros.push(this);
  }
  // Guarda uma peça; devolve onde ela ficou, para quem quiser mudá-la depois (mexe)
  poe(tipo, m, cor) {
    const e = m.elements, i = Math.floor(e[12] / this.lado), j = Math.floor(e[14] / this.lado), k = i * 100003 + j; let b = this.blocos.get(k);
    if (!b) this.blocos.set(k, b = { x: (i + 0.5) * this.lado, z: (j + 0.5) * this.lado, y0: Infinity, y1: -Infinity, partes: {} }); const l = b.partes[tipo] ||= []; for (let q = 0; q < 16; q++) l.push(e[q]); l.push(cor.r, cor.g, cor.b);
    b.y0 = Math.min(b.y0, e[13]); b.y1 = Math.max(b.y1, e[13] + this.alto); this.suja = true; return { b, tipo, o: l.length - 19 };
  }
  mexe(q, m) { q.b.partes[q.tipo].set(m.elements, q.o); this.suja = true; }
  tira(k) { this.blocos.delete(k); this.suja = true; }
  fecha(b) { for (const k in b.partes) b.partes[k] = Float32Array.from(b.partes[k]); b.y = (b.y0 + b.y1) / 2; b.r = Math.hypot(this.lado * 0.71 + 2, (b.y1 - b.y0) / 2); }
  pronto() { for (const b of this.blocos.values()) if (b.r === undefined) this.fecha(b); }
  monta(foco, k = 1) {
    const v = this.v, o = olho; if (!this.suja && Math.abs(v.x - o.x) + Math.abs(v.y - o.y) + Math.abs(v.z - o.z) < 1.2 && v.dx * o.dx + v.dy * o.dy + v.dz * o.dz > 0.9994 && Math.abs(v.lente - o.lente) < 0.02) return;
    this.suja = false; v.x = o.x; v.y = o.y; v.z = o.z; v.dx = o.dx; v.dy = o.dy; v.dz = o.dz; v.lente = o.lente;
    const T = this.tipos; for (const n in T) { T[n].perto.zera(); T[n].longe?.zera(); }
    for (const b of this.blocos.values()) {
      const x = b.x - o.x, z = b.z - o.z, d = Math.sqrt(x * x + z * z), junto = this.sombra && foco && Math.abs(b.x - foco.x) < SOMBRA + b.r && Math.abs(b.z - foco.z) < SOMBRA + b.r;
      if (!junto) { _s.center.set(b.x, b.y, b.z); _s.radius = b.r + 3 + d * 0.04; if (!o.tela.intersectsSphere(_s)) continue; }      // perto do jogador entra sempre, por causa da sombra; a folga cobre o giro até a próxima vez
      for (const n in b.partes) { const t = T[n]; if (d > t.alcance * k + b.r) continue; (junto || d < t.corte * k + b.r || !t.longe ? t.perto : t.longe).junta(b.partes[n]); }
    }
    for (const n in T) { T[n].perto.fecha(); T[n].longe?.fecha(); }
  }
}
