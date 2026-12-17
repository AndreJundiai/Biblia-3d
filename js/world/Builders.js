// Kit de construção procedural: arquitetura herodiana/romana, vilas galileias, vegetação
// mediterrânea, barcos e figuras humanas. Cada construtor registra colisores no mundo.
import * as THREE from 'three';
import { materials, PIGMENTS, SKIN_TONES } from './Materials.js';
import { rng } from '../core/Noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = () => materials();

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- Arquitetura
export function house(world, x, z, { w = 6, d = 6, h = 3.2, mat = M().basalt, rot = 0, roof = true, stairs = true } = {}) {
  const g = new THREE.Group();
  const y = world.heightAt(x, z);
  const body = mesh(new THREE.BoxGeometry(w, h, d), mat, 0, h / 2, 0);
  g.add(body);
  // Telhado plano de vigas, ramos e barro (Mc 2:4)
  if (roof) {
    const r = mesh(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4), M().mud, 0, h + 0.17, 0);
    g.add(r);
    const parapet = M().mud;
    g.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.5, 0.2), parapet, 0, h + 0.6, d / 2 + 0.1));
    g.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.5, 0.2), parapet, 0, h + 0.6, -d / 2 - 0.1));
  }
  // Porta
  const door = mesh(new THREE.BoxGeometry(1.1, 2, 0.1), M().darkWood, 0, 1, d / 2 + 0.03);
  g.add(door);
  // Escada externa para o terraço
  if (stairs) {
    for (let i = 0; i < 6; i++) {
      g.add(mesh(new THREE.BoxGeometry(0.9, (i + 1) * h / 6, 0.5), mat, w / 2 + 0.45, (i + 1) * h / 12, d / 2 - 0.5 - i * 0.5));
    }
  }
  g.position.set(x, y - 0.1, z);
  g.rotation.y = rot;
  world.add(g);
  world.addBoxCollider(x, z, w + (stairs ? 1.8 : 0), d, rot);
  return g;
}

export function column(world, x, z, { h = 7, r = 0.45, mat = M().marble, base } = {}) {
  const y = base ?? world.heightAt(x, z);
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 14), mat, 0, h / 2 + 0.3, 0));
  g.add(mesh(new THREE.BoxGeometry(r * 2.6, 0.3, r * 2.6), mat, 0, 0.15, 0));
  g.add(mesh(new THREE.BoxGeometry(r * 2.5, 0.35, r * 2.5), mat, 0, h + 0.45, 0));
  g.position.set(x, y, z);
  world.add(g);
  world.addCircleCollider(x, z, r * 1.2);
  return g;
}

export function colonnade(world, x1, z1, x2, z2, { count = 10, h = 7, roof = true, base, mat = M().marble } = {}) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
    column(world, x, z, { h, base, mat });
    pts.push([x, z]);
  }
  if (roof) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const by = (base ?? world.heightAt(x1, z1)) + h + 0.9;
    const beam = mesh(new THREE.BoxGeometry(len + 1.5, 0.8, 1.6), mat, (x1 + x2) / 2, by, (z1 + z2) / 2);
    beam.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    world.add(beam);
  }
  return pts;
}

export function wall(world, x1, z1, x2, z2, { h = 6, t = 1.6, mat = M().limestone, base, crenels = false } = {}) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const y = base ?? Math.min(world.heightAt(x1, z1), world.heightAt(x2, z2), world.heightAt(cx, cz)) - 0.5;
  const geo = new THREE.BoxGeometry(len, h + 0.5, t);
  const tex = mat.map;
  const m = mesh(geo, mat.clone(), cx, y + (h + 0.5) / 2, cz);
  if (tex) { m.material.map = tex.clone(); m.material.map.needsUpdate = true; m.material.map.repeat.set(len / 6, h / 6); }
  const rot = -Math.atan2(z2 - z1, x2 - x1);
  m.rotation.y = rot;
  world.add(m);
  if (crenels) {
    for (let i = 0; i < len / 2.2; i++) {
      const t2 = (i + 0.5) / (len / 2.2);
      const c = mesh(new THREE.BoxGeometry(1.1, 1, t), mat, x1 + (x2 - x1) * t2, y + h + 1, z1 + (z2 - z1) * t2);
      c.rotation.y = rot;
      world.add(c);
    }
  }
  world.addBoxCollider(cx, cz, len, t + 0.4, rot);
  return m;
}

export function steps(world, x, z, { w = 20, count = 8, rise = 0.35, run = 0.7, rot = 0, mat = M().limestone, base } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    g.add(mesh(new THREE.BoxGeometry(w, rise * (i + 1), run), mat, 0, rise * (i + 1) / 2, -i * run));
  }
  g.position.set(x, base ?? world.heightAt(x, z), z);
  g.rotation.y = rot;
  world.add(g);
  return g;
}

// Templo de Herodes (Segundo Templo) — escala reduzida, proporções preservadas:
// esplanada, Pórtico Real ao sul, Átrio dos Gentios, soreg, Átrio das Mulheres, Porta de Nicanor e o Santuário.
export function herodTemple(world, cx, cz, base) {
  const m = M();
  const platH = 6;
  const W = 110, D = 140;
  const g = new THREE.Group();
  g.position.set(cx, base, cz);
  world.add(g);
  // Esplanada (Monte do Templo) — plataforma caminhável
  const plat = mesh(new THREE.BoxGeometry(W, platH, D), m.limestoneWarm, 0, platH / 2, 0);
  plat.material = m.limestoneWarm.clone();
  plat.material.map = m.limestoneWarm.map.clone(); plat.material.map.needsUpdate = true;
  plat.material.map.repeat.set(12, 1.5);
  g.add(plat);
  world.addPlatform(cx, cz, W, D, base + platH);
  const top = base + platH;
  // Muros perimetrais com pórticos
  colonnade(world, cx - W / 2 + 3, cz - D / 2 + 3, cx + W / 2 - 3, cz - D / 2 + 3, { count: 18, h: 8, base: top });
  colonnade(world, cx - W / 2 + 3, cz - D / 2 + 3, cx - W / 2 + 3, cz + D / 2 - 3, { count: 22, h: 8, base: top });
  colonnade(world, cx + W / 2 - 3, cz - D / 2 + 3, cx + W / 2 - 3, cz + D / 2 - 3, { count: 22, h: 8, base: top });
  // Pórtico Real (Stoa) no lado sul, mais alto
  colonnade(world, cx - W / 2 + 3, cz + D / 2 - 3, cx + W / 2 - 3, cz + D / 2 - 3, { count: 18, h: 11, base: top });
  colonnade(world, cx - W / 2 + 3, cz + D / 2 - 8, cx + W / 2 - 3, cz + D / 2 - 8, { count: 18, h: 11, base: top });
  // Escadarias do sul (Portas de Hulda)
  steps(world, cx - 20, cz + D / 2 + 6, { w: 24, count: 12, rise: platH / 12, run: 0.6, rot: Math.PI, base: base - 0.2 });
  steps(world, cx + 20, cz + D / 2 + 6, { w: 16, count: 12, rise: platH / 12, run: 0.6, rot: Math.PI, base: base - 0.2 });
  world.addRamp(cx - 20, cz + D / 2 + 2.5, 24, 7.5, base, top, 'z-');
  world.addRamp(cx + 20, cz + D / 2 + 2.5, 16, 7.5, base, top, 'z-');

  // Soreg — balaustrada que limitava o acesso dos gentios
  const soreg = new THREE.Group();
  const sW = 52, sD = 82;
  for (let i = 0; i < 4; i++) {
    const horiz = i % 2 === 0;
    const len = horiz ? sW : sD;
    const b = mesh(new THREE.BoxGeometry(horiz ? len : 0.3, 1.4, horiz ? 0.3 : len), m.limestone, horiz ? 0 : (i === 1 ? sW / 2 : -sW / 2), 0.7, horiz ? (i === 0 ? -sD / 2 : sD / 2) : 0);
    soreg.add(b);
  }
  soreg.position.set(0, platH, -8);
  g.add(soreg);

  // Pátio interno elevado
  const inner = mesh(new THREE.BoxGeometry(44, 2.5, 72), m.limestone, 0, platH + 1.25, -10);
  g.add(inner);
  world.addPlatform(cx, cz - 10, 44, 72, top + 2.5);
  steps(world, cx, cz + 27.5, { w: 14, count: 5, rise: 0.5, run: 0.7, rot: Math.PI, base: top });
  world.addRamp(cx, cz + 27.2, 14, 3.6, top, top + 2.5, 'z-');
  // Muros do pátio interno
  const iTop = top + 2.5;
  wall(world, cx - 22, cz - 46, cx + 22, cz - 46, { h: 8, base: iTop, t: 1.2 });
  wall(world, cx - 22, cz - 46, cx - 22, cz + 26, { h: 8, base: iTop, t: 1.2 });
  wall(world, cx + 22, cz - 46, cx + 22, cz + 26, { h: 8, base: iTop, t: 1.2 });
  wall(world, cx - 22, cz + 26, cx - 5, cz + 26, { h: 8, base: iTop, t: 1.2 });
  wall(world, cx + 5, cz + 26, cx + 22, cz + 26, { h: 8, base: iTop, t: 1.2 });
  // Porta de Nicanor (bronze coríntio)
  const gate = mesh(new THREE.BoxGeometry(5, 7, 0.4), m.bronze, cx - cx, platH + 2.5 + 3.5, 16 - 10);
  g.add(gate);
  world.addBoxCollider(cx, cz + 6, 5, 0.8, 0);
  const gate2a = mesh(new THREE.BoxGeometry(3.5, 9, 3), m.limestone, -4.3, platH + 2.5 + 4.5, 6);
  const gate2b = gate2a.clone(); gate2b.position.x = 4.3;
  g.add(gate2a, gate2b);
  world.addBoxCollider(cx - 4.3, cz + 6, 3.5, 3, 0);
  world.addBoxCollider(cx + 4.3, cz + 6, 3.5, 3, 0);
  // Altar de holocaustos
  const altar = mesh(new THREE.BoxGeometry(8, 3, 8), m.rock, 0, platH + 2.5 + 1.5, -6);
  g.add(altar);
  world.addBoxCollider(cx, cz - 6, 8, 8, 0);
  // Santuário (Naos): fachada alta de mármore branco e ouro
  const sanct = new THREE.Group();
  sanct.add(mesh(new THREE.BoxGeometry(18, 22, 30), m.marble, 0, 11, 0));
  sanct.add(mesh(new THREE.BoxGeometry(28, 26, 4), m.marble, 0, 13, 16));
  sanct.add(mesh(new THREE.BoxGeometry(8, 14, 0.5), m.gold, 0, 9, 18.3));
  sanct.add(mesh(new THREE.BoxGeometry(28.4, 0.8, 4.4), m.gold, 0, 26, 16));
  // Pontas douradas contra pássaros no telhado
  for (let i = -6; i <= 6; i++) sanct.add(mesh(new THREE.ConeGeometry(0.15, 1.2, 6), m.gold, i * 2.2, 26.9, 16));
  sanct.position.set(0, platH + 2.5, -30);
  g.add(sanct);
  world.addBoxCollider(cx, cz - 30, 18, 30, 0);
  world.addBoxCollider(cx, cz - 14, 28, 4, 0);
  return { top, innerTop: iTop, sanctuary: new THREE.Vector3(cx, iTop, cz - 10), altar: new THREE.Vector3(cx, iTop, cz - 6) };
}

// Teatro romano (Éfeso: ~24.000 lugares; aqui em escala reduzida)
export function theater(world, cx, cz, { radius = 34, rows = 18, rot = 0 } = {}) {
  const m = M();
  const g = new THREE.Group();
  const y = world.heightAt(cx, cz);
  for (let i = 0; i < rows; i++) {
    const r = 12 + i * (radius - 12) / rows;
    const ring = mesh(new THREE.CylinderGeometry(r + 1.2, r + 1.2, 0.6 * (i + 1), 48, 1, false, -Math.PI * 0.6, Math.PI * 1.2), m.limestone, 0, 0.3 * (i + 1), 0);
    g.add(ring);
  }
  // Orquestra e palco (scaenae frons)
  g.add(mesh(new THREE.CylinderGeometry(11.5, 11.5, 0.2, 40), m.marble, 0, 0.1, 0));
  const scene = mesh(new THREE.BoxGeometry(40, 12, 4), m.marble, 0, 6, 14);
  g.add(scene);
  for (let i = -4; i <= 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 5, 10), m.marble, i * 4.2, 2.5, 11.5));
  g.position.set(cx, y, cz);
  g.rotation.y = rot;
  world.add(g);
  const s = Math.sin(rot), c = Math.cos(rot);
  world.addBoxCollider(cx + s * 14, cz + c * 14, 40, 4, rot);
  return g;
}

// ---------------------------------------------------------------- Vegetação e natureza
export function oliveTree(world, x, z, seed = 1) {
  const r = rng(seed);
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.25, 0.5, 2.4, 7), M().bark, 0, 1.2, 0);
  trunk.rotation.z = (r() - 0.5) * 0.4;
  g.add(trunk);
  for (let i = 0; i < 5; i++) {
    const s = 1.1 + r() * 0.9;
    const b = mesh(new THREE.IcosahedronGeometry(s, 1), M().olive, (r() - 0.5) * 2.4, 2.6 + r() * 1.2, (r() - 0.5) * 2.4);
    b.scale.y = 0.7;
    g.add(b);
  }
  g.position.set(x, world.heightAt(x, z), z);
  g.rotation.y = r() * Math.PI * 2;
  world.add(g);
  world.addCircleCollider(x, z, 0.5);
  return g;
}

export function palmTree(world, x, z, seed = 1) {
  const r = rng(seed);
  const g = new THREE.Group();
  const h = 6 + r() * 4;
  const lean = (r() - 0.5) * 0.3;
  const trunk = mesh(new THREE.CylinderGeometry(0.22, 0.35, h, 8), M().bark, 0, h / 2, 0);
  trunk.rotation.z = lean;
  g.add(trunk);
  const topX = -Math.sin(lean) * h, topY = Math.cos(lean) * h;
  for (let i = 0; i < 9; i++) {
    const frond = mesh(new THREE.PlaneGeometry(0.9, 4.2, 1, 4), M().palm, 0, 0, 0);
    const pos = frond.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) { const yy = pos.getY(k); pos.setZ(k, -Math.pow((yy + 2.1) / 4.2, 2) * 1.6); }
    frond.geometry.computeVertexNormals();
    frond.geometry.translate(0, 2.1, 0);
    frond.position.set(topX, topY, 0);
    frond.rotation.set(-1.0 - r() * 0.4, (i / 9) * Math.PI * 2, 0, 'YXZ');
    g.add(frond);
  }
  g.position.set(x, world.heightAt(x, z), z);
  world.add(g);
  world.addCircleCollider(x, z, 0.4);
  return g;
}

export function cypress(world, x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.ConeGeometry(0.9, 7, 8), M().leaf, 0, 4, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.2, 1, 6), M().bark, 0, 0.5, 0));
  g.position.set(x, world.heightAt(x, z), z);
  world.add(g);
  world.addCircleCollider(x, z, 0.6);
}

export function rocks(world, count, area, seed = 3, { min = 0.3, max = 1.5, mat = M().rock, avoid } = {}) {
  const r = rng(seed);
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < count * 3 && n < count; i++) {
    const x = area.x + (r() - 0.5) * area.w, z = area.z + (r() - 0.5) * area.d;
    if (avoid && avoid(x, z)) continue;
    const s = min + r() * (max - min);
    dummy.position.set(x, world.heightAt(x, z) + s * 0.2, z);
    dummy.rotation.set(r() * 3, r() * 3, r() * 3);
    dummy.scale.set(s, s * (0.5 + r() * 0.5), s);
    dummy.updateMatrix();
    inst.setMatrixAt(n++, dummy.matrix);
    if (s > 1) world.addCircleCollider(x, z, s * 0.8);
  }
  inst.count = n;
  inst.castShadow = inst.receiveShadow = true;
  world.add(inst);
  return inst;
}

// ---------------------------------------------------------------- Objetos
export function fishingBoat(color = 0x6b4a2c) {
  // Barco de pesca galileu (cf. "Barco de Jesus", Ginosar, ~8,2 m)
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-4, 0.9); hullShape.quadraticCurveTo(-4.3, 0, -3, -0.4);
  hullShape.lineTo(3, -0.4); hullShape.quadraticCurveTo(4.4, 0, 4.2, 1.1);
  hullShape.lineTo(-4, 0.9);
  const geo = new THREE.ExtrudeGeometry(hullShape, { depth: 2.2, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 2 });
  geo.translate(0, 0, -1.1);
  const mat = materials().wood.clone(); mat.color.set(color);
  const hull = mesh(geo, mat);
  g.add(hull);
  const deck = mesh(new THREE.BoxGeometry(7, 0.1, 2), materials().darkWood, 0, 0.5, 0);
  g.add(deck);
  const mast = mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), materials().darkWood, 0.5, 3.4, 0);
  g.add(mast);
  const sail = mesh(new THREE.PlaneGeometry(3.2, 3.6, 4, 4), materials().cloth(0xe8dfc8), 0.5, 4, 0.05);
  sail.material.side = THREE.DoubleSide;
  sail.rotation.y = Math.PI / 2;
  g.add(sail);
  g.userData.sail = sail;
  for (const s of [-1, 1]) {
    const oar = mesh(new THREE.BoxGeometry(0.08, 0.08, 4), materials().wood, -1.5, 0.8, s * 2);
    oar.rotation.x = s * 0.4;
    g.add(oar);
  }
  return g;
}

export function lamp(world, x, y, z, { color = 0xffa040, intensity = 6, distance = 14, flicker = true } = {}) {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.12, 8, 6), materials().mud);
  body.scale.set(1.4, 0.6, 1);
  g.add(body);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd080 }));
  flame.position.set(0.16, 0.08, 0);
  g.add(flame);
  const light = new THREE.PointLight(color, intensity, distance, 2);
  light.position.set(0.16, 0.25, 0);
  g.add(light);
  g.position.set(x, y, z);
  world.add(g);
  if (flicker) world.onUpdate((dt, t) => { light.intensity = intensity * (0.85 + Math.sin(t * 13 + x) * 0.08 + Math.random() * 0.07); });
  return light;
}

export function cross(world, x, z, h = 4.5) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.3, h, 0.3), materials().darkWood, 0, h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(2.4, 0.28, 0.28), materials().darkWood, 0, h - 1, 0));
  g.position.set(x, world.heightAt(x, z), z);
  world.add(g);
  world.addCircleCollider(x, z, 0.4);
  return g;
}

export function tomb(world, x, z, rot = 0) {
  // Túmulo escavado na rocha com pedra rolante (golel)
  const g = new THREE.Group();
  const rock = mesh(new THREE.BoxGeometry(8, 5, 6), materials().rock, 0, 2.5, 0);
  g.add(rock);
  const door = mesh(new THREE.BoxGeometry(1.4, 1.6, 0.4), new THREE.MeshStandardMaterial({ color: 0x050403 }), 0, 0.8, 3.0);
  g.add(door);
  const stone = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.45, 24), materials().rock, 0, 1.2, 3.35);
  stone.rotation.x = Math.PI / 2;
  g.add(stone);
  g.position.set(x, world.heightAt(x, z), z);
  g.rotation.y = rot;
  world.add(g);
  world.addBoxCollider(x, z, 8, 6, rot);
  return { group: g, stone };
}

export function cart(world, x, z, rot = 0) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.4, 0.5, 1.4), materials().wood, 0, 0.9, 0));
  for (const s of [-1, 1]) {
    const wheel = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.15, 12), materials().darkWood, 0, 0.6, s * 0.8);
    wheel.rotation.x = Math.PI / 2;
    g.add(wheel);
  }
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), materials().mud, -0.7 + i * 0.45, 1.35, 0));
  g.position.set(x, world.heightAt(x, z), z);
  g.rotation.y = rot;
  world.add(g);
  world.addBoxCollider(x, z, 2.4, 1.6, rot);
}

export function marketStall(world, x, z, rot = 0, seed = 1) {
  const r = rng(seed);
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(3, 1, 1.5), materials().wood, 0, 0.5, 0));
  for (const [px, pz] of [[-1.4, -0.7], [1.4, -0.7], [-1.4, 0.7], [1.4, 0.7]]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5), materials().darkWood, px, 1.3, pz));
  const awning = mesh(new THREE.BoxGeometry(3.4, 0.05, 2), materials().cloth(PIGMENTS[Math.floor(r() * PIGMENTS.length)]), 0, 2.6, 0);
  awning.rotation.x = 0.12;
  g.add(awning);
  const goods = [0xc9a24a, 0x9c3b2b, 0x7a8456, 0xb8743a];
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.SphereGeometry(0.16, 6, 5), materials().cloth(goods[i % 4]), -1 + (i % 3) * 0.9, 1.12, i < 3 ? -0.3 : 0.3));
  g.position.set(x, world.heightAt(x, z), z);
  g.rotation.y = rot;
  world.add(g);
  world.addBoxCollider(x, z, 3, 1.6, rot);
}

// ---------------------------------------------------------------- Figuras
// Corpo: túnica (torno) + mangas; "pele": cabeça com rosto pintado + pescoço, mãos e pés.
// Tudo fundido em poucas geometrias para que as multidões continuem com poucos draw calls.
const robeGeo = (() => {
  const pts = [
    [0.0, 0], [0.42, 0], [0.36, 0.6], [0.3, 1.1], [0.29, 1.3], [0.2, 1.45], [0.07, 1.5], [0.0, 1.5],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [new THREE.LatheGeometry(pts, 14)];
  for (const s of [-1, 1]) {
    // Mangas largas, levemente para a frente
    const sleeve = new THREE.CylinderGeometry(0.075, 0.11, 0.55, 8);
    sleeve.rotateZ(s * 0.16);
    sleeve.rotateX(-0.25);
    sleeve.translate(s * 0.31, 1.13, 0.05);
    parts.push(sleeve);
  }
  return mergeGeometries(parts.map(g => g.toNonIndexed()));
})();

function flatUV(geo, u = 0.05, v = 0.15) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  return geo;
}
const skinGeo = (() => {
  const head = new THREE.SphereGeometry(0.15, 20, 14);
  head.scale(0.92, 1.08, 0.98);
  head.translate(0, 1.67, 0);
  const nose = flatUV(new THREE.ConeGeometry(0.022, 0.06, 6));
  nose.rotateX(Math.PI / 2 + 0.3);
  nose.translate(0, 1.655, 0.155);
  const neck = flatUV(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 8));
  neck.translate(0, 1.52, 0);
  const parts = [head, nose, neck];
  for (const s of [-1, 1]) {
    const ear = flatUV(new THREE.SphereGeometry(0.035, 8, 6));
    ear.scale(0.45, 1.25, 0.8);
    ear.translate(s * 0.138, 1.665, -0.01);
    parts.push(ear);
    const hand = flatUV(new THREE.SphereGeometry(0.05, 8, 6));
    hand.scale(0.8, 1.1, 0.9);
    hand.translate(s * 0.35, 0.83, 0.12);
    const foot = flatUV(new THREE.SphereGeometry(0.06, 8, 6));
    foot.scale(0.8, 0.45, 1.6);
    foot.translate(s * 0.11, 0.025, 0.36);
    parts.push(hand, foot);
  }
  return mergeGeometries(parts.map(g => g.toNonIndexed()));
})();

export const FIGURE_GEO = {
  robe: robeGeo,
  head: skinGeo,
  // Capuz/manto de cabeça aberto na frente, para o rosto aparecer
  hood: new THREE.SphereGeometry(0.185, 14, 10, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.62).translate(0, 1.69, -0.015),
};

// Textura de rosto (equiretangular): o branco é tingido pela cor da pele de cada pessoa.
// Tipos: 'man' (barba cheia), 'elder' (barba grisalha), 'woman', 'roman' (barbeado),
// 'youth' (jovem sem barba, cabelo curto com laterais raspadas — usado na Testemunha).
const faceCache = {};
export function faceTexture(kind = 'man') {
  if (faceCache[kind]) return faceCache[kind];
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256);
  const cx = 128; // u = 0.25 → frente (+z)
  const hair = kind === 'elder' ? '#d8d2c8' : kind === 'youth' ? '#1c120c' : '#2a1c12';
  const ell = (x, y, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };

  // Volume: sombras suaves de bochechas, têmporas e queixo
  const shade = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(120,70,50,${a})`); gr.addColorStop(1, 'rgba(120,70,50,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const s of [-1, 1]) { shade(cx + s * 44, 145, 26, 0.22); shade(cx + s * 50, 100, 22, 0.15); }
  shade(cx, 178, 22, 0.15);
  const glow = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,240,225,${a})`); gr.addColorStop(1, 'rgba(255,240,225,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  glow(cx, 92, 26, 0.5); glow(cx, 132, 8, 0.6); for (const s of [-1, 1]) glow(cx + s * 30, 138, 12, 0.35);

  // Cabelo
  g.fillStyle = hair;
  if (kind === 'youth') {
    g.fillRect(0, 0, 512, 66);
    g.beginPath(); g.ellipse(cx, 66, 58, 16, 0, 0, Math.PI); g.fill();     // franja curta
    g.fillStyle = 'rgba(28,18,12,0.45)';                                    // laterais raspadas (degradê)
    g.fillRect(cx + 56, 60, 512 - 112, 60);
    g.fillRect(cx + 70, 60, 512 - 140, 80);
    g.fillStyle = hair; g.fillRect(cx + 90, 0, 512 - 180, 100);            // topo/nuca
  } else {
    g.fillRect(0, 0, 512, kind === 'woman' ? 92 : 80);
    g.fillRect(cx + 70, 0, 512 - 140, kind === 'woman' ? 230 : 150);
    g.beginPath(); g.ellipse(cx, 82, 62, 22, 0, 0, Math.PI); g.fill();
  }
  // Órbitas
  for (const s of [-1, 1]) ell(cx + s * 22, 118, 16, 9, 'rgba(110,70,55,0.28)');
  // Sobrancelhas (grossas e escuras no jovem)
  g.strokeStyle = kind === 'elder' ? '#8a8278' : '#1e120a'; g.lineCap = 'round';
  g.lineWidth = kind === 'youth' ? 7 : kind === 'woman' ? 3.5 : 5;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 9, 105); g.quadraticCurveTo(cx + s * 22, 98, cx + s * 35, 104); g.stroke(); }
  // Olhos amendoados com pálpebras
  for (const s of [-1, 1]) {
    const ex = cx + s * 22, ey = 119;
    g.fillStyle = '#f2ece2';
    g.beginPath(); g.moveTo(ex - 11, ey); g.quadraticCurveTo(ex, ey - 8, ex + 11, ey); g.quadraticCurveTo(ex, ey + 6, ex - 11, ey); g.fill();
    ell(ex, ey, 4.8, 4.8, '#3b2416'); ell(ex, ey, 2.2, 2.2, '#0a0604'); ell(ex - 1.4, ey - 1.6, 1.1, 1.1, '#ffffff');
    g.strokeStyle = '#140a04'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(ex - 12, ey + 0.5); g.quadraticCurveTo(ex, ey - 9, ex + 12, ey - 0.5); g.stroke();   // pálpebra superior
    g.strokeStyle = 'rgba(90,50,35,0.6)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(ex - 9, ey + 3); g.quadraticCurveTo(ex, ey + 7, ex + 10, ey + 2); g.stroke();       // pálpebra inferior
    g.strokeStyle = 'rgba(90,50,35,0.35)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(ex - 10, ey - 7); g.quadraticCurveTo(ex, ey - 13, ex + 11, ey - 6); g.stroke();     // dobra
  }
  // Nariz: sombra lateral e narinas
  g.strokeStyle = 'rgba(110,65,45,0.35)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx - 6, 112); g.quadraticCurveTo(cx - 8, 130, cx - 10, 136); g.stroke();
  for (const s of [-1, 1]) ell(cx + s * 6, 138, 3.2, 2, 'rgba(70,35,25,0.55)');
  // Boca: lábio superior mais escuro, inferior cheio e avermelhado
  const lipTop = kind === 'woman' ? '#a24a44' : kind === 'youth' ? '#a8504a' : '#83483a';
  const lipBot = kind === 'woman' ? '#c0645a' : kind === 'youth' ? '#c46a60' : '#9a5a4a';
  g.fillStyle = lipTop;
  g.beginPath(); g.moveTo(cx - 14, 153); g.quadraticCurveTo(cx - 6, 146, cx, 149); g.quadraticCurveTo(cx + 6, 146, cx + 14, 153); g.quadraticCurveTo(cx, 154, cx - 14, 153); g.fill();
  g.fillStyle = lipBot;
  g.beginPath(); g.moveTo(cx - 13, 153.5); g.quadraticCurveTo(cx, 164, cx + 13, 153.5); g.quadraticCurveTo(cx, 155, cx - 13, 153.5); g.fill();
  ell(cx - 2, 157, 4, 1.5, 'rgba(255,230,220,0.35)');
  g.strokeStyle = 'rgba(60,25,20,0.7)'; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(cx - 14, 153); g.quadraticCurveTo(cx, 155.5, cx + 14, 153); g.stroke();
  // Barba (homens e anciãos), cheia como era costume entre judeus do séc. I
  if (kind === 'man' || kind === 'elder') {
    g.fillStyle = hair;
    g.beginPath();
    g.moveTo(cx - 62, 110); g.quadraticCurveTo(cx - 58, 150, cx - 30, 178);
    g.quadraticCurveTo(cx, 200, cx + 30, 178); g.quadraticCurveTo(cx + 58, 150, cx + 62, 110);
    g.lineTo(cx + 46, 112); g.quadraticCurveTo(cx + 40, 140, cx + 20, 146);
    g.lineTo(cx - 20, 146); g.quadraticCurveTo(cx - 40, 140, cx - 46, 112); g.closePath(); g.fill();
    ell(cx, 145, 20, 5, hair);
    g.fillStyle = lipBot; g.beginPath(); g.ellipse(cx, 156, 9, 3, 0, 0, Math.PI * 2); g.fill();
  } else if (kind === 'youth' || kind === 'roman') {
    // Sombra leve de barba feita
    g.fillStyle = 'rgba(60,40,30,0.08)';
    g.beginPath(); g.ellipse(cx, 160, 40, 26, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  faceCache[kind] = t;
  return t;
}
export function skinMaterial(color, kind = 'man') {
  return new THREE.MeshStandardMaterial({ color, map: faceTexture(kind), roughness: 0.65 });
}

export function figure({ robe = 0xd8ccb0, skin = 0x9e6b47, hood = null, scale = 1, glow = false, armor = false, face = 'man' } = {}) {
  if (armor && face === 'man') face = 'roman';
  const g = new THREE.Group();
  const robeMat = glow ? materials().glow(robe, 0.6) : materials().cloth(robe);
  const body = mesh(FIGURE_GEO.robe, robeMat);
  g.add(body);
  const head = mesh(FIGURE_GEO.head, skinMaterial(skin, face));
  g.add(head);
  if (hood !== null) { const hm = materials().cloth(hood); hm.side = THREE.DoubleSide; g.add(mesh(FIGURE_GEO.hood, hm)); }
  if (armor) {
    // Legionário: lorica segmentata, galea com crista, scutum e pilum
    const lor = mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.55, 12), materials().iron, 0, 1.1, 0);
    g.add(lor);
    const helm = mesh(new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), materials().iron, 0, 1.71, 0);
    g.add(helm);
    const crest = mesh(new THREE.BoxGeometry(0.05, 0.15, 0.35), materials().cloth(0x9c2b1b), 0, 1.9, 0);
    g.add(crest);
    const shield = mesh(new THREE.BoxGeometry(0.7, 1.0, 0.08), materials().cloth(0x8a2418), -0.4, 0.95, 0.15);
    shield.rotation.y = 0.3;
    g.add(shield);
    const spear = mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 5), materials().darkWood, 0.38, 1.1, 0.1);
    g.add(spear);
  }
  g.scale.setScalar(scale);
  return g;
}

export function randomFigure(seed, opts = {}) {
  const r = rng(seed);
  return figure({
    robe: PIGMENTS[Math.floor(r() * PIGMENTS.length)],
    skin: SKIN_TONES[Math.floor(r() * SKIN_TONES.length)],
    hood: r() < 0.6 ? PIGMENTS[Math.floor(r() * PIGMENTS.length)] : null,
    scale: 0.92 + r() * 0.14,
    face: r() < 0.4 ? 'woman' : r() < 0.25 ? 'youth' : r() < 0.15 ? 'elder' : 'man',
    ...opts,
  });
}

// Silhueta luminosa usada para Jesus e para seres celestiais: presença sem rosto detalhado,
// respeitando a tradição de representação reverente.
export function radiantFigure(world, x, z, { color = 0xfff4e0, y, light = true } = {}) {
  const f = figure({ robe: color, skin: 0xc29470, hood: 0xefe6d2, glow: true, scale: 1.05 });
  const base = y ?? world.heightAt(x, z);
  f.position.set(x, base, z);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.12, depthWrite: false }));
  halo.position.y = 1.2;
  f.add(halo);
  if (light) {
    const l = new THREE.PointLight(0xffe2a0, 8, 12, 2);
    l.position.y = 2;
    f.add(l);
  }
  world.add(f);
  world.addCircleCollider(x, z, 0.5);
  world.onUpdate((dt, t) => { halo.scale.setScalar(1 + Math.sin(t * 1.5) * 0.06); });
  return f;
}

export function npc(world, x, z, opts = {}, rot) {
  const f = opts.seed !== undefined ? randomFigure(opts.seed, opts) : figure(opts);
  f.position.set(x, opts.y ?? world.heightAt(x, z), z);
  f.rotation.y = rot ?? 0;
  world.add(f);
  world.addCircleCollider(x, z, 0.45);
  return f;
}

// ---------------------------------------------------------------- Grama ao vento
// Lâminas instanciadas (milhares numa só chamada de desenho); o vento é aplicado no
// vertex shader usando a posição de cada instância, então não custa nada na CPU.
const grassShared = { time: { value: 0 } };
export function grass(world, count, area, { seed = 5, color = 0x6f7f3a, tip = 0xb8b060, height = 0.55, avoid, minH = 0.4 } = {}) {
  // Tufo de 5 lâminas finas; normais para cima para serem iluminadas como o solo
  const parts = [];
  const rb = rng(seed + 99);
  for (let k = 0; k < 5; k++) {
    const b = new THREE.PlaneGeometry(0.05, 1, 1, 3);
    b.translate(0, 0.5, 0);
    const bp = b.attributes.position;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - y * 0.9)); bp.setZ(i, (rb() - 0.5) * 0.05 * y); }
    b.scale(1, 0.6 + rb() * 0.6, 1);
    b.rotateZ((rb() - 0.5) * 0.5);
    b.rotateY(rb() * Math.PI);
    b.translate((rb() - 0.5) * 0.45, 0, (rb() - 0.5) * 0.45);
    parts.push(b);
  }
  const blade = mergeGeometries(parts);
  const pos = blade.attributes.position;
  const nrm = blade.attributes.normal;
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
  const cols = new Float32Array(pos.count * 3);
  const c0 = new THREE.Color(color).multiplyScalar(1.6), c1 = new THREE.Color(tip).multiplyScalar(1.25), cc = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { cc.copy(c0).lerp(c1, Math.min(1, pos.getY(i))); cols.set([cc.r, cc.g, cc.b], i * 3); }
  blade.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = grassShared.time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        float w = sin(uTime * 1.7 + ip.x * 0.35 + ip.z * 0.2) * 0.6 + sin(uTime * 3.1 + ip.x * 1.3) * 0.25;
        float bend = position.y * position.y;
        transformed.x += w * bend * 0.35;
        transformed.z += w * bend * 0.18;`);
  };
  count = Math.floor(count * (world.grassScale ?? 1));
  const inst = new THREE.InstancedMesh(blade, mat, Math.max(1, count));
  const r = rng(seed);
  const d = new THREE.Object3D();
  let n = 0;
  const water = world.water?.level ?? -999;
  for (let i = 0; i < count * 2 && n < count; i++) {
    const x = area.x + (r() - 0.5) * area.w, z = area.z + (r() - 0.5) * area.d;
    const y = world.heightAt(x, z);
    if (y < water + minH || (avoid && avoid(x, z))) continue;
    // evita encostas íngremes
    if (Math.abs(world.heightAt(x + 1, z) - y) > 0.9 || Math.abs(world.heightAt(x, z + 1) - y) > 0.9) continue;
    d.position.set(x, y - 0.02, z);
    d.rotation.set(0, r() * Math.PI, (r() - 0.5) * 0.3);
    const s = height * (0.5 + r());
    d.scale.set(1 + r(), s, 1);
    d.updateMatrix();
    inst.setMatrixAt(n++, d.matrix);
  }
  inst.count = n;
  inst.receiveShadow = true;
  world.add(inst);
  if (!world._grassHook) { world._grassHook = true; world.onUpdate(dt => { grassShared.time.value += dt; }); }
  return inst;
}
