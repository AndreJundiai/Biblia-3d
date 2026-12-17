// ATO III — A Nova Jerusalém. Apocalipse 21–22.
// Cidade quadrada (Ap 21:16), muro de jaspe, 12 portas de pérola (3 por lado, Ap 21:13),
// rua de ouro transparente, rio da água da vida e a árvore da vida dos dois lados (Ap 22:1-2).
import * as THREE from 'three';
import { materials } from '../world/Materials.js';
import { figure } from '../world/Builders.js';
import { emitter, lightBeam } from '../vfx/Particles.js';

const HALF = 70;          // meia-largura da cidade (escala simbólica)
const WALL_H = 24;

function height(x, z) {
  const inside = Math.abs(x) < HALF + 40 && Math.abs(z) < HALF + 60;
  if (!inside) return -30;
  // Leve elevação em direção ao centro (trono)
  return Math.max(0, 1 - Math.hypot(x, z) / 60) * 2;
}

export default {
  id: 'novajerusalem', act: 'Ato III — Apocalipse', title: 'A Nova Jerusalém', ref: 'Apocalipse 21–22', era: 'Novo céu e nova terra',
  mapPos: [0.74, 0.53],
  env: { fixedTime: true, time: 0.5, vision: { background: 0xf3e2b8, fogColor: 0xf0dcb0, fog: 0.0025, exposure: 0.42, stars: false, sun: 2.4, sunColor: 0xfff6e0, hemi: 0.9 } },
  mood: { root: 130.81, scale: 'lydian', density: 0.7, wind: 0.1, crowd: 0.2, waves: 0.25 },
  spawn: { x: 0, z: HALF + 30, heading: Math.PI },
  bloom: 0.45,

  build(ctx) {
    const { world, state, player } = ctx;
    world.setTerrain(height);
    world.bounds = HALF + 55;

    // Chão exterior de luz
    const outer = new THREE.Mesh(new THREE.PlaneGeometry((HALF + 40) * 2, (HALF + 60) * 2), new THREE.MeshStandardMaterial({ color: 0xf4ead0, roughness: 0.6, emissive: 0x3a3020, emissiveIntensity: 0.3 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.02;
    outer.receiveShadow = true;
    world.add(outer);
    // Rua de ouro puro, como vidro transparente (Ap 21:21)
    const goldStreet = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2, 60, 60), new THREE.MeshPhysicalMaterial({ color: 0xffd36a, metalness: 0.9, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.92, emissive: 0x4a3000, emissiveIntensity: 0.5 }));
    goldStreet.geometry.rotateX(-Math.PI / 2);
    const gp = goldStreet.geometry.attributes.position;
    for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)) + 0.03);
    goldStreet.geometry.computeVertexNormals();
    goldStreet.receiveShadow = true;
    world.add(goldStreet);

    // Muro de jaspe com 12 fundamentos de pedras preciosas (Ap 21:18-20)
    const stones = [0x8fd6b0, 0x2050c0, 0xc0d0e0, 0x20a060, 0xd08070, 0xc02020, 0xe0d040, 0x40c0a0, 0xc0e060, 0x90c040, 0x5050d0, 0x9040c0];
    const gateW = 6;
    const sides = [
      { axis: 'x', fixed: -HALF, dir: 1 }, { axis: 'x', fixed: HALF, dir: 1 },
      { axis: 'z', fixed: -HALF, dir: 1 }, { axis: 'z', fixed: HALF, dir: 1 },
    ];
    const gatePositions = [-HALF / 2, 0, HALF / 2];
    sides.forEach((side, si) => {
      // Segmentos entre as portas
      const cuts = [-HALF, ...gatePositions.flatMap(g => [g - gateW / 2, g + gateW / 2]), HALF];
      for (let k = 0; k < cuts.length; k += 2) {
        const a = cuts[k], b = cuts[k + 1];
        const len = b - a, mid = (a + b) / 2;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(side.axis === 'z' ? len : 2.5, WALL_H, side.axis === 'z' ? 2.5 : len), materials().jasper);
        const pos = side.axis === 'z' ? [mid, WALL_H / 2, side.fixed] : [side.fixed, WALL_H / 2, mid];
        seg.position.set(...pos);
        world.add(seg);
        if (side.axis === 'z') world.addBoxCollider(mid, side.fixed, len, 2.5, 0);
        else world.addBoxCollider(side.fixed, mid, 2.5, len, 0);
        // Fundamentos coloridos
        const found = new THREE.Mesh(new THREE.BoxGeometry(side.axis === 'z' ? len : 3.2, 2, side.axis === 'z' ? 3.2 : len), materials().glow(stones[(k / 2 + si * 3) % 12], 0.9));
        found.position.set(pos[0], 1, pos[2]);
        world.add(found);
      }
      // Portas de pérola, cada uma de uma única pérola (Ap 21:21), sempre abertas (Ap 21:25)
      gatePositions.forEach((g) => {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(gateW / 2 + 1, 1.1, 16, 32, Math.PI), materials().pearl);
        const p = side.axis === 'z' ? [g, WALL_H - 9, side.fixed] : [side.fixed, WALL_H - 9, g];
        arch.position.set(...p);
        if (side.axis === 'x') arch.rotation.y = Math.PI / 2;
        world.add(arch);
        for (const off of [-1, 1]) {
          const pil = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, WALL_H - 9, 16), materials().pearl);
          const q = side.axis === 'z' ? [g + off * (gateW / 2 + 1), (WALL_H - 9) / 2, side.fixed] : [side.fixed, (WALL_H - 9) / 2, g + off * (gateW / 2 + 1)];
          pil.position.set(...q);
          world.add(pil);
        }
        // Anjo guardião em cada porta (Ap 21:12)
        const ang = figure({ robe: 0xffffff, glow: true, skin: 0xc29470, hood: 0xffffff, scale: 1.6 });
        const ap = side.axis === 'z' ? [g + gateW / 2 + 3, 0, side.fixed + Math.sign(side.fixed) * 3] : [side.fixed + Math.sign(side.fixed) * 3, 0, g + gateW / 2 + 3];
        ang.position.set(...ap);
        ang.rotation.y = side.axis === 'z' ? (side.fixed > 0 ? 0 : Math.PI) : (side.fixed > 0 ? Math.PI / 2 : -Math.PI / 2);
        world.add(ang);
      });
    });

    // Trono de Deus e do Cordeiro no centro — fonte de toda a luz (Ap 21:23; 22:5)
    const center = new THREE.Group();
    world.add(center);
    const core = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    core.position.set(0, 14, -HALF + 18);
    center.add(core);
    const cl = new THREE.PointLight(0xfff4d8, 120, 160, 1.6);
    cl.position.copy(core.position);
    center.add(cl);
    const beam = lightBeam(0xffffff, { radius: 16, height: 400, opacity: 0.18 });
    beam.position.set(0, 0, -HALF + 18);
    center.add(beam);
    world.addCircleCollider(0, -HALF + 18, 6);
    world.onUpdate((dt, t) => { beam.update(dt); core.scale.setScalar(1 + Math.sin(t) * 0.04); });

    // Rio da água da vida, claro como cristal, saindo do trono (Ap 22:1)
    const riverLen = HALF * 2 - 18;
    const river = new THREE.Mesh(new THREE.PlaneGeometry(6, riverLen, 4, 80), new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; uniform float uTime; void main(){ vUv = uv; vec3 p = position; p.z += sin(uv.y * 40.0 - uTime * 3.0) * 0.05; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime;
        void main(){ float w = sin(vUv.y * 120.0 + uTime * 6.0 + sin(vUv.x * 12.0) * 2.0) * 0.5 + 0.5;
        float edge = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        vec3 c = mix(vec3(0.55, 0.85, 1.0), vec3(1.0), w * 0.6);
        gl_FragColor = vec4(c * 1.4, 0.75 * edge); }`,
    }));
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 2.1, -HALF + 18 + riverLen / 2);
    world.add(river);
    world.onUpdate((dt) => { river.material.uniforms.uTime.value += dt; });
    // O rio segue a elevação: ajusta altura de forma simples
    const rp = river.geometry.attributes.position;
    for (let i = 0; i < rp.count; i++) { const zz = -rp.getY(i) + river.position.z; rp.setZ(i, height(0, zz) - 2.0 + 0.08); }
    rp.needsUpdate = true;
    river.position.y = 2;

    // Árvore da vida, dos dois lados do rio, com doze frutos (Ap 22:2)
    const fruitColors = [0xff5050, 0xffa030, 0xffe040, 0x80ff60, 0x40e0ff, 0x8060ff, 0xff60c0, 0xffffff, 0xffc0a0, 0xa0ffd0, 0xd0a0ff, 0xffd0e0];
    const treePositions = [];
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) treePositions.push([s * 8, -HALF + 40 + i * 16]);
    treePositions.forEach(([x, z], idx) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 5, 10), new THREE.MeshStandardMaterial({ color: 0x8a6a48, emissive: 0x2a1a0a, emissiveIntensity: 0.4 }));
      trunk.position.y = 2.5;
      g.add(trunk);
      for (let k = 0; k < 6; k++) {
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8 + Math.random(), 1), new THREE.MeshStandardMaterial({ color: 0x60c070, emissive: 0x1a5a20, emissiveIntensity: 0.6, roughness: 0.6 }));
        leaf.position.set((Math.random() - 0.5) * 3, 5.5 + Math.random() * 2, (Math.random() - 0.5) * 3);
        g.add(leaf);
      }
      for (let k = 0; k < 12; k++) {
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), materials().glow(fruitColors[k], 1.5));
        const a = k / 12 * Math.PI * 2;
        fr.position.set(Math.cos(a) * 2.2, 4.8 + Math.sin(k * 1.7) * 1.2, Math.sin(a) * 2.2);
        g.add(fr);
      }
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      g.position.set(x, height(x, z), z);
      world.add(g);
      world.addCircleCollider(x, z, 0.8);
    });

    // As nações caminham à sua luz (Ap 21:24) — multidão de luz
    ctx.vfx({ count: 1200, box: [HALF * 2, 30, HALF * 2], center: [0, 15, 0], vel: [0, 0.5, 0], spread: 0.4, colors: [0xffffff, 0xffe8a0, 0xbfefff], size: 0.7, life: 10 });

    // Pessoas de todas as nações (Ap 7:9)
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 40;
      const f = figure({ robe: 0xffffff, skin: [0x8d5a3b, 0x6a432c, 0xc29470, 0xb58560, 0x4a2c1c, 0xe0b890][i % 6], hood: null });
      const x = Math.sin(a) * r, z = Math.cos(a) * r * 0.9;
      if (Math.abs(x) < 12) continue;
      f.position.set(x, height(x, z), z);
      f.rotation.y = Math.atan2(-x, -HALF + 18 - z);
      world.add(f);
      world.addCircleCollider(x, z, 0.45);
    }

    world.interact({
      id: 'arvore', pos: [8, null, -HALF + 40 + 5 * 16 - 6], radius: 6, label: 'Aproximar-se da árvore da vida',
      enabled: () => !state.isDone('nj_fim'),
      action: async () => {
        ctx.audio.chord([0, 4, 7, 11, 14, 18, 21], 0.25);
        await ctx.say([
          { s: 'Voz do trono', t: 'Eis o tabernáculo de Deus com os homens. Ele habitará com eles, e eles serão o seu povo.', r: 'Ap 21:3', codex: 'novaJerusalem' },
          { s: 'Voz do trono', t: 'Ele enxugará dos seus olhos toda lágrima. Não haverá mais morte, nem pranto, nem clamor, nem dor.', r: 'Ap 21:4' },
          { s: 'Voz do trono', t: 'Eis que faço novas todas as coisas.', r: 'Ap 21:5' },
          { s: 'Narrador', t: 'No meio da praça e dos dois lados do rio está a árvore da vida, que dá doze frutos, um a cada mês; e as folhas da árvore servem para a cura das nações.', r: 'Ap 22:2' },
          { s: 'Voz', t: 'Sim, venho em breve.', r: 'Ap 22:20' },
          { s: 'Você', t: 'De Belém até aqui…', choices: [
            { t: '"Amém. Vem, Senhor Jesus!"', v: { esperanca: 1 } },
            { t: 'Lembrar dos pastores, dos pescadores, de Priscila, de João.', v: { amor: 1 } },
            { t: 'Permanecer em silêncio, em paz.', v: { fe: 1 } },
          ] },
        ]);
        ctx.complete('nj_fim');
        ctx.ending();
      },
    });
  },

  objective(state) {
    if (!state.isDone('nj_fim')) return 'Entre pela porta de pérola e siga o rio até a árvore da vida';
    return 'Fim da jornada';
  },
};
