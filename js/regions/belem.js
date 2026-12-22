// ATO I — Belém. Mateus 2 · Lucas 2. Noite, colinas de calcário da Judeia.
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { fbm, smoothstep } from '../core/Noise.js';
import { house, oliveTree, rocks, npc, lamp, cypress, grass } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { sheep, campfire, wait } from './common.js';

const CAVE = { x: 0, z: -30 };

function height(x, z) {
  let h = fbm(x * 0.012 + 3, z * 0.012, 4, 11) * 22 - 6;
  // Colina da aldeia ao norte, campo dos pastores mais baixo ao sul
  h += smoothstep(40, -60, z) * 10;
  // Plataforma suave diante da gruta
  const d = Math.hypot(x - CAVE.x, z - (CAVE.z + 6));
  const s = smoothstep(9, 20, d);
  h = h * s + (1 - s) * 11;
  return h;
}

export default {
  id: 'belem', act: 'Ato I — Os Evangelhos', title: 'Belém de Judá', ref: 'Mateus 2 · Lucas 2', era: 'c. 6–4 a.C.',
  mapPos: [0.735, 0.57],
  env: { fixedTime: true, time: 0.04, fog: 0.006, fogColor: 0x1a2030, exposure: 1.9 },
  mood: { root: 130.81, scale: 'dorian', density: 0.35, wind: 0.25, crowd: 0, waves: 0 },
  spawn: { x: 5, z: 60, heading: Math.PI },

  build(ctx) {
    const { world, state } = ctx;
    world.setTerrain(height);
    world.add(buildTerrain({ size: 400, segments: 200, height, color: palettes.judean }));

    // Aldeia de Belém sobre a colina
    const r = [[-18, -40], [-26, -28], [16, -42], [24, -30], [-10, -55], [8, -58], [30, -48], [-34, -46], [0, -70], [-20, -66], [20, -68]];
    r.forEach(([x, z], i) => house(ctx.world, x, z, { w: 5 + (i % 3), d: 5 + ((i + 1) % 3), h: 3 + (i % 2) * 0.8, mat: materials().limestone, rot: (i * 0.7) % 1.2 - 0.6 }));

    // Gruta-estábulo escavada na rocha (tradição registrada por Justino Mártir, séc. II)
    const ch = world.heightAt(CAVE.x, CAVE.z + 6);
    const cave = new THREE.Group();
    const rockMat = materials().rock;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), rockMat);
    shell.material = rockMat.clone(); shell.material.side = THREE.DoubleSide;
    shell.scale.set(1.3, 0.75, 1);
    shell.castShadow = shell.receiveShadow = true;
    cave.add(shell);
    cave.position.set(CAVE.x, ch - 0.2, CAVE.z);
    world.add(cave);
    // Abertura frontal: colisores laterais e fundo
    world.addBoxCollider(CAVE.x - 6.5, CAVE.z + 2, 4, 6, 0);
    world.addBoxCollider(CAVE.x + 6.5, CAVE.z + 2, 4, 6, 0);
    world.addBoxCollider(CAVE.x, CAVE.z - 6.5, 16, 2, 0);
    // Cobrir a frente parcialmente com rocha (arco)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3, 1.4, 8, 16, Math.PI), rockMat);
    arch.position.set(CAVE.x, ch - 0.2, CAVE.z + 6.6);
    arch.castShadow = true;
    world.add(arch);
    // Manjedoura de pedra com feno
    const manger = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 0.8), materials().limestone);
    manger.position.set(CAVE.x, ch + 0.35, CAVE.z - 1);
    manger.castShadow = true;
    world.add(manger);
    const hay = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.6), new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 1 }));
    hay.position.set(CAVE.x, ch + 0.75, CAVE.z - 1);
    world.add(hay);
    world.addBoxCollider(CAVE.x, CAVE.z - 1, 1.8, 1, 0);
    // Luz suave que emana da manjedoura (presença, sem representação direta)
    const glow = new THREE.PointLight(0xffe6b0, 14, 14, 2);
    glow.position.set(CAVE.x, ch + 1.3, CAVE.z - 1);
    world.add(glow);
    world.onUpdate((dt, t) => { glow.intensity = 13 + Math.sin(t * 1.3) * 1.5; });
    lamp(world, CAVE.x - 3, ch + 1.2, CAVE.z - 2);
    // Maria e José
    npc(world, CAVE.x - 1.4, CAVE.z - 0.6, { robe: 0x2f3e66, skin: 0x9e6b47, hood: 0x5d6b8a, face: 'woman' }, 0.9);
    npc(world, CAVE.x + 1.5, CAVE.z - 0.2, { robe: 0x8a6a48, skin: 0x8d5a3b, hood: 0xb59a72 }, -0.9);
    // Boi e jumento (tradição de Is 1:3)
    const ox = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.9), new THREE.MeshStandardMaterial({ color: 0x5a3a2a }));
    ox.position.set(CAVE.x + 3.5, ch + 0.8, CAVE.z - 3); ox.rotation.y = 0.3; ox.castShadow = true;
    world.add(ox);
    world.addCircleCollider(CAVE.x + 3.5, CAVE.z - 3, 1);

    // A estrela (Mt 2:9) com feixe de luz sobre a gruta
    const star = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
    star.position.set(CAVE.x, 180, CAVE.z);
    world.add(star);
    const starHalo = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.15, fog: false, depthWrite: false }));
    starHalo.position.copy(star.position);
    world.add(starHalo);
    const beam = ctx.beam(0xfff2c8, { radius: 4, height: 175, opacity: 0.12 });
    beam.position.set(CAVE.x, ch, CAVE.z);
    world.onUpdate((dt, t) => starHalo.scale.setScalar(1 + Math.sin(t * 2) * 0.15));

    // Campo dos pastores (Beit Sahour) ao sul
    const fireX = 0, fireZ = 70;
    campfire(ctx, fireX, fireZ);
    const shepherds = [[-2.2, 68.5, 0.8], [2.4, 69, -0.7], [0.5, 72.5, Math.PI]];
    shepherds.forEach(([x, z, rot], i) => npc(world, x, z, { seed: 40 + i, hood: 0x8a6a48, face: i === 0 ? 'elder' : 'man' }, rot));
    for (let i = 0; i < 26; i++) sheep(world, -25 + Math.random() * 50, 78 + Math.random() * 30);
    for (let i = 0; i < 18; i++) oliveTree(world, -80 + Math.random() * 160, 20 + Math.random() * 40, i + 3);
    for (let i = 0; i < 8; i++) cypress(world, -40 + i * 11, -80 - (i % 2) * 6);
    rocks(world, 90, { x: 0, z: 0, w: 360, d: 360 }, 5, { avoid: (x, z) => Math.hypot(x - CAVE.x, z - CAVE.z) < 16 || Math.hypot(x - fireX, z - fireZ) < 8 });

    grass(world, 26000, { x: 0, z: 70, w: 200, d: 120 }, { seed: 7, color: 0x4a5a2a, tip: 0x9a9a5a, avoid: (x, z) => Math.hypot(x - fireX, z - fireZ) < 5 });
    grass(world, 9000, { x: 0, z: -40, w: 200, d: 100 }, { seed: 8, color: 0x5a5a32, tip: 0xa8a070, height: 0.4, avoid: (x, z) => Math.hypot(x - CAVE.x, z - CAVE.z) < 14 || (Math.abs(x) < 40 && z < -20 && z > -75) });

    // Interações
    world.interact({
      id: 'pastores', pos: [0, null, 69], radius: 4, label: 'Falar com os pastores',
      enabled: () => !state.isDone('belem_pastores'),
      action: async () => {
        await ctx.say([
          { s: 'Pastor idoso', t: 'Você também viu? Estávamos vigiando o rebanho quando a noite inteira se acendeu.', f: 1, r: 'Lc 2:8-9' },
          { s: 'Pastor jovem', t: 'Um anjo disse: "Não tenham medo. Trago boas-novas de grande alegria para todo o povo: hoje, na cidade de Davi, nasceu o Salvador."', r: 'Lc 2:10-11', codex: 'natividade' },
          { s: 'Pastor idoso', t: '"Este será o sinal: um recém-nascido envolto em faixas, deitado numa manjedoura." Numa manjedoura!', f: 1, r: 'Lc 2:12', codex: 'pastores' },
          { s: 'Pastor jovem', t: 'E então uma multidão do exército celestial: "Glória a Deus nas alturas, e paz na terra." Vamos até Belém ver o que aconteceu!', r: 'Lc 2:13-15' },
          { s: 'Você', t: 'O que fazer?', choices: [
            { t: 'Levar um cordeiro como presente.', v: { amor: 1 }, set: ['belem_presente', 'cordeiro'] },
            { t: 'Ir correndo na frente para ver o sinal.', v: { esperanca: 1 }, set: ['belem_presente', 'pressa'] },
            { t: 'Acreditar na palavra dos pastores e seguir em silêncio.', v: { fe: 1 }, set: ['belem_presente', 'silencio'] },
          ] },
        ]);
        ctx.complete('belem_pastores');
      },
    });
    world.interact({
      id: 'manjedoura', pos: [CAVE.x, ch, CAVE.z + 1.2], radius: 3, label: 'Aproximar-se da manjedoura',
      enabled: () => state.isDone('belem_pastores') && !state.isDone('belem_gruta'),
      action: async () => {
        ctx.audio.chord([0, 4, 7, 11, 14], 0.22);
        await ctx.say([
          { s: 'José', t: 'Shalom. Não havia lugar para nós na sala de hóspedes; a gruta dos animais foi o que restou.', f: 1, r: 'Lc 2:7' },
          { s: 'Maria', t: 'Os pastores contaram o que ouviram do anjo. Eu guardo todas essas coisas no coração.', f: 1, r: 'Lc 2:19' },
          { s: 'Narrador', t: 'Mais tarde, magos do Oriente virão, guiados por uma estrela, trazendo ouro, incenso e mirra.', r: 'Mt 2:1-11', codex: 'magos' },
          { s: 'Narrador', t: 'Belém era pequena entre as cidades de Judá — e ainda assim dela sairia o que governaria o povo.', r: 'Mq 5:2 · Mt 2:6', codex: 'belem' },
        ]);
        ctx.complete('belem_gruta');
        state.unlockRegion('galileia');
        await wait(600);
        await ctx.say([{ s: 'Narrador', t: 'Cerca de trinta anos depois, às margens do Mar da Galileia…', r: 'Lc 3:23' }]);
        ctx.travel('galileia');
      },
    });
  },

  objective(state) {
    if (!state.isDone('belem_pastores')) return 'Encontre os pastores junto à fogueira no campo';
    if (!state.isDone('belem_gruta')) return 'Vá até Belém e procure a criança na manjedoura';
    return 'Siga para a Galileia';
  },
};
