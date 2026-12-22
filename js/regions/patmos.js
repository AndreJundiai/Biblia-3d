// ATO III — Ilha de Patmos. Apocalipse 1:9-20. Realismo cru antes da transição para a visão.
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { Water } from '../world/Water.js';
import { fbm, smoothstep } from '../core/Noise.js';
import { rocks, npc, house, lamp, oliveTree, grass } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { campfire, wait } from './common.js';

const CAVE = { x: -20, z: -40 };

function height(x, z) {
  // Ilha irregular, montanhosa, cercada pelo Egeu
  const r = Math.hypot(x * 0.9, z * 1.2);
  const island = smoothstep(150, 60, r + (fbm(x * 0.02, z * 0.02, 3, 91) - 0.5) * 60);
  let h = island * (8 + fbm(x * 0.03, z * 0.03, 4, 92) * 24) - 9 * (1 - island);
  // Terraço diante da gruta
  const dc = Math.hypot(x - CAVE.x, z - (CAVE.z + 8));
  const s = smoothstep(6, 16, dc);
  h = h * s + 18 * (1 - s);
  return h;
}

export default {
  id: 'patmos', act: 'Ato III — Apocalipse', title: 'Ilha de Patmos', ref: 'Apocalipse 1', era: 'c. 95 d.C.',
  mapPos: [0.555, 0.42],
  env: { fixedTime: true, time: 0.7, fog: 0.003, fogColor: 0xd99a70, exposure: 1.5 },
  mood: { root: 110, scale: 'dorian', density: 0.3, wind: 0.6, crowd: 0, waves: 0.9 },
  spawn: { x: 40, z: 70, heading: Math.PI },

  build(ctx) {
    const { world, state, player } = ctx;
    world.setTerrain(height);
    world.add(buildTerrain({ size: 400, segments: 220, height, color: palettes.island }));
    const water = new Water({ size: 420, level: 0, color: 0x1f4a66 });
    water.uniforms.uAmp.value = 0.6;
    world.water = water;
    world.add(water.mesh);

    // Porto de Skala: algumas casas e barcos
    for (let i = 0; i < 6; i++) house(world, 30 + i * 9, 84 - (i % 2) * 8, { w: 6, d: 6, h: 3, mat: materials().plaster, stairs: false });
    for (let i = 0; i < 8; i++) oliveTree(world, -40 + Math.random() * 80, 20 + Math.random() * 40, 700 + i);
    rocks(world, 160, { x: 0, z: 0, w: 260, d: 220 }, 93, { mat: materials().darkRock, min: 0.5, max: 2.5, avoid: (x, z) => height(x, z) < 0.5 || Math.hypot(x - CAVE.x, z - CAVE.z) < 18 });

    grass(world, 22000, { x: 0, z: 0, w: 240, d: 200 }, { seed: 94, color: 0x4a5028, tip: 0xa89a5a, height: 0.45, minH: 1.2, avoid: (x, z) => Math.hypot(x - CAVE.x, z - CAVE.z) < 12 });

    // Gruta do Apocalipse
    const ch = height(CAVE.x, CAVE.z + 8);
    const cave = new THREE.Group();
    const rockMat = materials().darkRock.clone();
    rockMat.side = THREE.DoubleSide;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), rockMat);
    shell.scale.set(1.2, 0.6, 1);
    shell.castShadow = shell.receiveShadow = true;
    cave.add(shell);
    const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(12, 1), materials().darkRock);
    crag.position.set(0, 4, -8);
    crag.scale.set(1.4, 0.9, 1);
    crag.castShadow = true;
    cave.add(crag);
    cave.position.set(CAVE.x, ch - 0.3, CAVE.z);
    world.add(cave);
    world.addBoxCollider(CAVE.x - 8, CAVE.z + 1, 4, 10, 0);
    world.addBoxCollider(CAVE.x + 8, CAVE.z + 1, 4, 10, 0);
    world.addBoxCollider(CAVE.x, CAVE.z - 8, 20, 6, 0);
    lamp(world, CAVE.x + 2, ch + 0.4, CAVE.z - 2, { intensity: 5 });
    // Pedra que a tradição aponta como "travesseiro" do vidente
    const stone = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.9), materials().rock);
    stone.position.set(CAVE.x - 2, ch + 0.25, CAVE.z - 2);
    world.add(stone);

    const john = npc(world, CAVE.x + 1.5, CAVE.z + 9, { robe: 0xd8ccb0, skin: 0x9e6b47, hood: 0x8a6a48, scale: 0.96, face: 'elder' }, Math.PI * 0.85);
    campfire(ctx, CAVE.x + 4, CAVE.z + 11);

    world.interact({
      id: 'joao', pos: john.position.clone(), radius: 4, label: 'Falar com o ancião João',
      enabled: () => !state.isDone('pat_joao'),
      action: async () => {
        await ctx.say([
          { s: 'João', t: 'Eu, João, irmão e companheiro de vocês no sofrimento, no Reino e na perseverança em Jesus, estou nesta ilha por causa da palavra de Deus.', r: 'Ap 1:9', codex: 'joao' },
          { s: 'João', t: 'Já sou velho. Vi o Senhor junto ao mar, na Galileia. Vi o túmulo vazio. Dos Doze, dizem que só eu cheguei a esta idade.', f: 1, r: 'Jo 21:20-24' },
          { s: 'João', t: 'Era o dia do Senhor. Ouvi atrás de mim uma voz forte, como de trombeta.', r: 'Ap 1:10', sfx: 'shofar', codex: 'patmos' },
          { s: 'João', t: '"Escreva num livro o que você vê e envie às sete igrejas: Éfeso, Esmirna, Pérgamo, Tiatira, Sardes, Filadélfia e Laodiceia."', r: 'Ap 1:11' },
          { s: 'João', t: 'Venha. Entre na gruta comigo. O que vou lhe mostrar não pode ser dito com palavras comuns — só com imagens.', choices: [
            { t: 'Entrar com ele, sem medo.', v: { fe: 1 } },
            { t: 'Segurar o braço do ancião para ajudá-lo a subir.', v: { amor: 1 } },
          ] },
        ]);
        ctx.complete('pat_joao');
      },
    });

    world.interact({
      id: 'gruta', pos: [CAVE.x, ch, CAVE.z - 1], radius: 3.5, label: 'Ajoelhar-se na gruta',
      enabled: () => state.isDone('pat_joao') && !state.isDone('pat_visao'),
      action: async () => {
        ctx.audio.shofar();
        await ctx.say([
          { s: 'Narrador', t: 'Voltei-me para ver quem falava, e vi sete candelabros de ouro, e no meio deles alguém semelhante a um filho de homem.', r: 'Ap 1:12-13' },
          { s: 'Voz', t: 'Não tenha medo. Eu sou o Primeiro e o Último, e Aquele que vive. Estive morto, mas eis que estou vivo para todo o sempre.', r: 'Ap 1:17-18' },
          { s: 'Narrador', t: 'Depois disso olhei, e diante de mim estava uma porta aberta no céu.', r: 'Ap 4:1' },
        ]);
        ctx.complete('pat_visao');
        state.unlockRegion('igrejas');
        ctx.travel('igrejas', { white: true });
      },
    });
  },

  objective(state) {
    if (!state.isDone('pat_joao')) return 'Suba a encosta até a gruta e fale com o ancião João';
    if (!state.isDone('pat_visao')) return 'Entre na gruta';
    return 'Atravesse a porta aberta no céu';
  },
};
