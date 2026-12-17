// ATO III — A Visão: a sala do trono e os sete selos. Apocalipse 4–8.
// Estética simbólica: mar de vidro, arco-íris de esmeralda, fogo, luz volumétrica e bloom intenso.
import * as THREE from 'three';
import { figure } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { emitter, cometTrail, lightBeam } from '../vfx/Particles.js';
import { wait } from './common.js';

const THRONE = new THREE.Vector3(0, 0, -55);
const R = 85;

function height(x, z) {
  const r = Math.hypot(x, z + 20);
  if (r > R) return -40;
  // Degraus suaves que sobem em direção ao trono
  const dz = Math.hypot(x - THRONE.x, z - THRONE.z);
  if (dz < 18) return 1.2;
  if (dz < 24) return 0.6;
  return 0;
}

const SEALS = [
  { name: 'Primeiro selo', color: 0xffffff, ref: 'Ap 6:1-2', text: 'Um cavalo branco. O seu cavaleiro tinha um arco; foi-lhe dada uma coroa, e ele saiu vencendo e para vencer.' },
  { name: 'Segundo selo', color: 0xff3020, ref: 'Ap 6:3-4', text: 'Saiu outro cavalo, vermelho. Ao seu cavaleiro foi dado tirar a paz da terra, e foi-lhe dada uma grande espada.' },
  { name: 'Terceiro selo', color: 0x5a3aa0, ref: 'Ap 6:5-6', text: 'Um cavalo preto. O cavaleiro tinha uma balança na mão. "Um quilo de trigo por um denário… mas não danifique o azeite e o vinho."' },
  { name: 'Quarto selo', color: 0x9fe0a0, ref: 'Ap 6:7-8', text: 'Um cavalo amarelo-esverdeado, pálido. O seu cavaleiro chamava-se Morte, e o Hades o seguia.' },
  { name: 'Quinto selo', color: 0xfff4d0, ref: 'Ap 6:9-11', text: 'Vi debaixo do altar as almas dos que tinham sido mortos por causa da palavra de Deus. A cada um deles foi dada uma veste branca.' },
  { name: 'Sexto selo', color: 0xff7030, ref: 'Ap 6:12-14', text: 'Houve um grande terremoto. O sol ficou negro como pano de saco, a lua toda como sangue, e as estrelas do céu caíram sobre a terra.' },
  { name: 'Sétimo selo', color: 0xffd700, ref: 'Ap 8:1-2', text: 'Quando o Cordeiro abriu o sétimo selo, houve silêncio no céu por cerca de meia hora. E vi os sete anjos que estão diante de Deus; a eles foram dadas sete trombetas.' },
];

export default {
  id: 'visao', act: 'Ato III — Apocalipse', title: 'A porta aberta no céu', ref: 'Apocalipse 4–8', era: 'Visão',
  mapPos: [0.555, 0.39],
  env: { fixedTime: true, time: 0.5, vision: { background: 0x0a0820, fogColor: 0x150f35, fog: 0.008, exposure: 0.85, stars: true, sun: 1.6, sunColor: 0xfff0d8, hemi: 0.9 } },
  mood: { root: 98, scale: 'lydian', density: 0.25, wind: 0.15, crowd: 0, waves: 0 },
  spawn: { x: 0, z: 40, heading: Math.PI },
  bloom: 1.1,

  build(ctx) {
    const { world, state, player, env } = ctx;
    world.setTerrain(height);
    world.bounds = 95;
    // Mar de vidro, semelhante ao cristal (Ap 4:6)
    const glass = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, metalness: 0.2, roughness: 0.03, transmission: 0.2, transparent: true, opacity: 0.8, emissive: 0x0a2a4a, emissiveIntensity: 0.6, clearcoat: 1 }));
    glass.rotation.x = -Math.PI / 2;
    glass.position.set(0, 0.01, -20);
    glass.receiveShadow = true;
    world.add(glass);
    // Anéis luminosos no vidro
    for (let i = 1; i < 6; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(i * 14, i * 14 + 0.12, 128), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.35 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.03, -20);
      world.add(ring);
    }
    // Degraus de cristal diante do trono
    for (const [r, y] of [[24, 0.6], [18, 1.2]]) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y, 64), materials().crystal);
      s.position.set(THRONE.x, y / 2, THRONE.z);
      world.add(s);
    }

    // O Trono: luz que não se olha diretamente (jaspe e sárdio, Ap 4:3)
    const throneGroup = new THREE.Group();
    throneGroup.position.copy(THRONE).setY(1.2);
    world.add(throneGroup);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 4), materials().glow(0xffe8b0, 3));
    seat.position.y = 3;
    throneGroup.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(6, 12, 1), materials().glow(0xffd890, 2.5));
    back.position.set(0, 6, -2);
    throneGroup.add(back);
    const core = new THREE.Mesh(new THREE.SphereGeometry(4, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    core.position.y = 9;
    throneGroup.add(core);
    const throneLight = new THREE.PointLight(0xfff0d0, 120, 120, 1.6);
    throneLight.position.y = 10;
    throneGroup.add(throneLight);
    world.addBoxCollider(THRONE.x, THRONE.z, 10, 8, 0);
    // Arco-íris semelhante à esmeralda (Ap 4:3)
    const rainbow = new THREE.Mesh(new THREE.TorusGeometry(14, 0.6, 16, 128), materials().glow(0x30ff90, 3));
    rainbow.position.y = 8;
    throneGroup.add(rainbow);
    const rainbow2 = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.25, 12, 128), materials().glow(0x80ffd0, 2));
    rainbow2.position.y = 8;
    throneGroup.add(rainbow2);
    const beam = lightBeam(0xfff0c0, { radius: 12, height: 300, opacity: 0.25 });
    throneGroup.add(beam);
    world.onUpdate((dt, t) => {
      rainbow.rotation.z += dt * 0.1; rainbow2.rotation.z -= dt * 0.07;
      core.scale.setScalar(1 + Math.sin(t * 1.7) * 0.05);
      beam.update(dt);
    });

    // 24 anciãos em tronos, com vestes brancas e coroas de ouro (Ap 4:4)
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI * 0.95 + (i / 23) * Math.PI * 1.9;
      const x = THRONE.x + Math.sin(a) * 34, z = THRONE.z + Math.cos(a) * 34;
      const th = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), materials().gold);
      th.position.set(x, 0.6, z);
      world.add(th);
      const el = figure({ robe: 0xffffff, skin: 0xc29470, hood: 0xffffff, glow: true });
      el.position.set(x, 1.2, z);
      el.rotation.y = Math.atan2(THRONE.x - x, THRONE.z - z);
      el.scale.setScalar(1.15);
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 12), materials().gold);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.85;
      el.add(crown);
      world.add(el);
      world.addCircleCollider(x, z, 1);
    }

    // Quatro seres viventes "cheios de olhos", com seis asas (Ap 4:6-8) — formas abstratas
    const creatures = [];
    const cColors = [0xffb030, 0xd06030, 0x90b0ff, 0xe0e0ff];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), materials().glow(cColors[i], 2));
      g.add(body);
      for (let w = 0; w < 6; w++) {
        const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        wing.geometry.translate(0, 2.8, 0);
        wing.rotation.z = (w / 6) * Math.PI * 2;
        g.add(wing);
      }
      const eyes = emitter({ count: 120, box: [3.6, 3.6, 3.6], center: [0, 0, 0], vel: [0, 0, 0], spread: 0.1, colors: [0xffffff, 0xaee8ff], size: 0.5, life: 6, speed: 1 });
      g.add(eyes);
      g.userData.eyes = eyes;
      const a = i * Math.PI / 2 + Math.PI / 4;
      g.position.set(THRONE.x + Math.sin(a) * 13, 7, THRONE.z + Math.cos(a) * 13);
      world.add(g);
      creatures.push(g);
    }
    world.onUpdate((dt, t) => creatures.forEach((c, i) => {
      c.rotation.y += dt * 0.4; c.position.y = 7 + Math.sin(t + i) * 0.6; c.userData.eyes.update(dt);
      c.children.forEach((w, k) => { if (k > 0 && w.isMesh) w.scale.y = 1 + Math.sin(t * 4 + k) * 0.15; });
    }));

    // Sete lâmpadas de fogo diante do trono (Ap 4:5)
    for (let i = 0; i < 7; i++) {
      const x = THRONE.x - 15 + i * 5, z = THRONE.z + 20;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 3, 8), materials().gold);
      stand.position.set(x, 1.5, z);
      world.add(stand);
      world.addCircleCollider(x, z, 0.5);
      ctx.vfx({ count: 70, box: [0.4, 0.2, 0.4], center: [x, 3.1, z], vel: [0, 1.6, 0], spread: 0.3, colors: [0xff9a30, 0xffd060, 0xff5010], size: 1.0, life: 1.0 });
      const pl = new THREE.PointLight(0xff9040, 6, 10);
      pl.position.set(x, 3.8, z);
      world.add(pl);
    }

    // Poeira estelar ambiente e "milhares de milhares" de vozes (Ap 5:11)
    ctx.vfx({ count: 1500, box: [200, 60, 200], center: [0, 30, -20], vel: [0, 0.3, 0], spread: 0.3, colors: [0x8fd8ff, 0xffffff, 0xffe0a0], size: 0.6, life: 14 });

    // Os sete selos — pedestais em arco
    const sealMeshes = [];
    const opened = () => state.data.choices.selos ?? 0;
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3;
      const x = Math.sin(a) * 22, z = 18 - Math.cos(a) * 6 - 8;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1, 1.4, 16), materials().marble);
      ped.position.set(x, 0.7, z);
      world.add(ped);
      world.addCircleCollider(x, z, 1);
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 24), materials().glow(SEALS[i].color === 0x5a3aa0 ? 0x8060ff : SEALS[i].color, 2));
      seal.rotation.x = Math.PI / 2;
      seal.position.set(x, 2.1, z);
      world.add(seal);
      sealMeshes.push(seal);
      world.interact({
        id: `selo${i}`, pos: [x, 0, z], radius: 2.6, label: `Ver o ${SEALS[i].name.toLowerCase()} ser aberto`, markerHeight: 3.1,
        enabled: () => opened() === i && state.isDone('vis_trono'),
        action: () => openSeal(i),
      });
    }
    world.onUpdate((dt, t) => sealMeshes.forEach((s, i) => {
      const done = i < opened();
      s.visible = !done;
      s.rotation.z += dt * (i === opened() ? 2 : 0.3);
      s.position.y = 2.1 + (i === opened() ? Math.sin(t * 3) * 0.15 : 0);
    }));

    // VFX dos selos
    const effects = [];
    function horseman(color) {
      const trail = cometTrail(color, { length: 140, size: 5 });
      world.add(trail);
      const p = new THREE.Vector3();
      let t0 = 0;
      const head = new THREE.PointLight(color, 40, 60);
      world.add(head);
      const fn = world.onUpdate((dt) => {
        t0 += dt;
        const k = t0 * 0.55;
        p.set(Math.sin(k * 1.3) * 70, 25 + Math.sin(k * 2.1) * 12, -20 + Math.cos(k) * 60);
        trail.push(p);
        head.position.copy(p);
        if (t0 > 14) { world.removeUpdate(fn); trail.visible = false; head.intensity = 0; }
      });
      player.shake = 0.6;
      ctx.audio.rumble(1.5);
    }

    async function openSeal(i) {
      const s = SEALS[i];
      state.setChoice('selos', i + 1);
      ctx.audio.chord([0, 7, 12, 19], 0.25);
      if (i < 4) horseman(s.color);
      if (i === 4) {
        effects.push(ctx.vfx({ count: 600, box: [10, 2, 10], center: [THRONE.x, 1, THRONE.z + 22], vel: [0, 2.2, 0], spread: 0.6, colors: [0xffffff, 0xfff4d0], size: 1.2, life: 7 }));
      }
      if (i === 5) {
        player.shake = 5;
        ctx.audio.rumble(5);
        const sun = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: 0x050505, fog: false }));
        sun.position.set(-120, 120, -260);
        const corona = new THREE.Mesh(new THREE.RingGeometry(20, 26, 48), new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: 0.6, fog: false, side: THREE.DoubleSide }));
        corona.position.copy(sun.position); corona.lookAt(0, 0, 0);
        const moon = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: 0xb01010, fog: false }));
        moon.position.set(140, 90, -240);
        world.add(sun); world.add(corona); world.add(moon);
        effects.push(ctx.vfx({ count: 500, box: [260, 10, 200], center: [0, 120, -40], vel: [0, -10, 0], spread: 4, colors: [0xffffff, 0xffe0a0], size: 1.4, life: 12, gravity: 3 }));
        ctx.scene.background.set(0x200808);
      }
      if (i === 6) {
        await ctx.say([{ s: s.name, t: s.text, r: s.ref, codex: 'selos' }]);
        ctx.audio.silence(9);
        await ctx.fade(1500, async () => { await wait(5000); });
        // Sete trombetas
        for (let k = 0; k < 7; k++) { ctx.audio.shofar(); await wait(700); }
        await ctx.say([
          { s: 'Narrador', t: 'As trombetas soaram, uma após a outra. Então ouvi grandes vozes no céu: "O reino do mundo se tornou de nosso Senhor e do seu Cristo, e ele reinará para todo o sempre."', r: 'Ap 11:15' },
          { s: 'Narrador', t: 'Vi o dragão lançado fora, a Babilônia cair, e o Cavaleiro do cavalo branco chamado Fiel e Verdadeiro.', r: 'Ap 12:9 · 18:2 · 19:11' },
          { s: 'Narrador', t: 'Então vi um novo céu e uma nova terra, pois o primeiro céu e a primeira terra tinham passado, e o mar já não existia.', r: 'Ap 21:1' },
        ]);
        ctx.complete('vis_selos');
        state.unlockRegion('novajerusalem');
        ctx.travel('novajerusalem', { white: true });
        return;
      }
      await ctx.say([{ s: s.name, t: s.text, r: s.ref, codex: i === 0 ? 'selos' : undefined }]);
    }

    // Entrada na sala do trono
    world.interact({
      id: 'trono', pos: [0, 0, 22], radius: 7, label: 'Contemplar o trono',
      enabled: () => !state.isDone('vis_trono'),
      action: async () => {
        await ctx.say([
          { s: 'Narrador', t: 'Imediatamente me vi no Espírito, e diante de mim estava um trono no céu, e alguém sentado nele.', r: 'Ap 4:2', codex: 'trono' },
          { s: 'Narrador', t: 'Ao redor do trono, um arco-íris como esmeralda; vinte e quatro tronos com anciãos vestidos de branco; e diante do trono, um mar de vidro, semelhante ao cristal.', r: 'Ap 4:3-6' },
          { s: 'Seres viventes', t: 'Santo, santo, santo é o Senhor Deus, o Todo-poderoso, que era, que é e que há de vir.', r: 'Ap 4:8' },
          { s: 'Anciãos', t: 'Digno és tu, Senhor e Deus nosso, de receber a glória, a honra e o poder.', r: 'Ap 4:11' },
          { s: 'Narrador', t: 'Vi um livro selado com sete selos. E vi um Cordeiro, de pé, como se tivesse sido morto. Ele recebeu o livro.', r: 'Ap 5:1, 6-7' },
          { s: 'Você', t: 'Diante do trono…', choices: [
            { t: 'Prostrar-se com os anciãos.', v: { fe: 1 } },
            { t: 'Unir sua voz ao cântico: "Digno é o Cordeiro".', v: { esperanca: 1 } },
          ] },
        ]);
        ctx.complete('vis_trono');
      },
    });
  },

  objective(state) {
    if (!state.isDone('vis_trono')) return 'Caminhe sobre o mar de vidro em direção ao trono';
    const n = state.data.choices.selos ?? 0;
    if (n < 7) return `Testemunhe a abertura dos selos (${n}/7) — pedestais diante do trono`;
    return '…';
  },
};
