// ATO II — A estrada para Damasco. Atos 9:1-19.
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { fbm, smoothstep } from '../core/Noise.js';
import { house, palmTree, rocks, npc, wall, figure, grass } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { Crowd } from '../crowd/Crowd.js';
import { wait } from './common.js';

const ROAD_Z = 0;
const CITY_X = 120;
const EVENT_X = 10;

function height(x, z) {
  let h = fbm(x * 0.01 + 7, z * 0.01, 4, 41) * 14 - 3;
  // Estrada romana aplainada
  h = h * smoothstep(5, 18, Math.abs(z - ROAD_Z)) + 2 * (1 - smoothstep(5, 18, Math.abs(z - ROAD_Z)));
  // Oásis de Damasco (rio Barada) plano
  h = h * smoothstep(90, 70, x) + 2 * smoothstep(70, 90, x);
  return h;
}

export default {
  id: 'damasco', act: 'Ato II — Atos dos Apóstolos', title: 'A estrada para Damasco', ref: 'Atos 9:1-19', era: 'c. 34–36 d.C.',
  mapPos: [0.775, 0.43],
  env: { fixedTime: true, time: 0.47, fog: 0.0028, fogColor: 0xe8d4a8, exposure: 1.15 },
  mood: { root: 155.56, scale: 'phrygian', density: 0.4, wind: 0.5, crowd: 0, waves: 0 },
  spawn: { x: -150, z: 3, heading: Math.PI / 2 },

  build(ctx) {
    const { world, state, player, env } = ctx;
    world.setTerrain(height);
    world.add(buildTerrain({ size: 400, segments: 200, height, color: palettes.desert }));

    // Via romana: pavimento de lajes com marcos miliários
    const road = new THREE.Mesh(new THREE.PlaneGeometry(380, 5, 1, 1), materials().road.clone());
    road.material.map = materials().road.map.clone(); road.material.map.needsUpdate = true;
    road.material.map.repeat.set(60, 1);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 2.06, ROAD_Z);
    road.receiveShadow = true;
    world.rua(road, 0, ROAD_Z, 380, 5);
    for (let x = -170; x < 80; x += 40) {
      const mile = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 1.8, 10), materials().limestone);
      mile.position.set(x, 2.9, ROAD_Z + 3.6);
      mile.castShadow = true;
      world.add(mile);
      world.addCircleCollider(x, ROAD_Z + 3.6, 0.4);
    }
    rocks(world, 140, { x: 0, z: 0, w: 380, d: 380 }, 41, { avoid: (x, z) => Math.abs(z - ROAD_Z) < 8 || x > 75 });

    grass(world, 12000, { x: -40, z: 0, w: 300, d: 380 }, { seed: 42, color: 0x8a7a40, tip: 0xd8c47a, height: 0.35, avoid: (x, z) => Math.abs(z - ROAD_Z) < 5 || x > 85 });
    grass(world, 5000, { x: 82, z: 0, w: 14, d: 200 }, { seed: 43, color: 0x4a6a2a, tip: 0x9ab050 });

    // Damasco: muralha, porta e a "rua chamada Direita" (At 9:11)
    wall(world, 90, -100, 90, -6, { h: 10, crenels: true, base: 1.5 });
    wall(world, 90, 6, 90, 100, { h: 10, crenels: true, base: 1.5 });
    for (let x = 100; x < 180; x += 11) {
      house(world, x, -12, { w: 8, d: 7, h: 4, mat: materials().plaster, stairs: false });
      house(world, x, 12, { w: 8, d: 7, h: 4.5, mat: materials().plaster, stairs: false, rot: Math.PI });
    }
    for (let i = 0; i < 12; i++) palmTree(world, 75 + Math.random() * 12, -60 + i * 10 + (Math.abs(-60 + i * 10) < 8 ? 15 : 0), 200 + i);
    const city = new Crowd(world, { count: 70, area: { x: 140, z: 0, w: 70, d: 10 }, seed: 51 });

    // Comitiva de Saulo
    const saulo = figure({ robe: 0x2f3e66, skin: 0xa87452, hood: 0xd8ccb0 });
    world.add(saulo);
    const escort = [];
    for (let i = 0; i < 4; i++) { const f = figure({ robe: 0x8a2418, skin: 0xb58560, armor: i < 2 }); world.add(f); escort.push(f); }
    let sauloX = -140, fallen = false, sightless = false;
    const placeParty = () => {
      saulo.position.set(sauloX, height(sauloX, ROAD_Z - 1), ROAD_Z - 1);
      saulo.rotation.set(0, Math.PI / 2, fallen ? Math.PI / 2 : 0);
      if (fallen) saulo.position.y += 0.3;
      escort.forEach((f, i) => { const ex = sauloX - 2 - i * 1.6; f.position.set(ex, height(ex, ROAD_Z + (i % 2 ? 1.2 : -2)), ROAD_Z + (i % 2 ? 1.2 : -2)); f.rotation.y = Math.PI / 2; });
    };
    const evDone = () => state.isDone('dam_luz');
    if (evDone()) { sauloX = CITY_X + 30; saulo.visible = false; escort.forEach(e => e.visible = false); }
    placeParty();

    const beam = ctx.beam(0xffffff, { radius: 8, height: 220, opacity: 0 });
    beam.position.set(EVENT_X, 2, ROAD_Z);

    world.onUpdate((dt) => {
      if (evDone() || fallen) return;
      // Saulo caminha à frente do jogador, mantendo distância
      const ahead = player.pos.x > EVENT_X - 15 ? EVENT_X : player.pos.x + 6;
      if (sauloX < Math.min(ahead, EVENT_X)) sauloX = Math.min(EVENT_X, sauloX + dt * (2.4 + Math.max(0, ahead - sauloX) * 0.6));
      placeParty();
      if (!ctx.busy() && player.pos.x > EVENT_X - 12 && sauloX >= EVENT_X - 0.5) triggerLight();
    });

    async function triggerLight() {
      fallen = true;
      player.frozen = true;
      ctx.audio.rumble(3);
      for (let i = 0; i <= 30; i++) { beam.material.uniforms.uOpacity.value = i / 30 * 0.9; await wait(25); }
      await ctx.flash('white', 900);
      placeParty();
      await ctx.say([
        { s: 'Narrador', t: 'De repente, uma luz do céu brilhou ao redor de Saulo. Ele caiu por terra.', r: 'At 9:3-4', codex: 'conversao' },
        { s: 'Voz', t: 'Saulo, Saulo, por que você me persegue?', r: 'At 9:4' },
        { s: 'Saulo', t: 'Quem és tu, Senhor?', r: 'At 9:5' },
        { s: 'Voz', t: 'Eu sou Jesus, a quem você persegue. Levante-se, entre na cidade, e lhe será dito o que você deve fazer.', r: 'At 9:5-6' },
        { s: 'Soldado da escolta', t: 'Você ouviu a voz? Eu não vi ninguém… Ele está cego! Ajude-me a guiá-lo pela mão.', f: 1, r: 'At 9:7-8' },
        { s: 'Você', t: 'Saulo tremia. Este é o homem que arrastava os discípulos para a prisão.', choices: [
          { t: 'Segurar a mão dele e guiá-lo até Damasco.', v: { amor: 2 }, set: ['saulo', 'guiou'] },
          { t: 'Caminhar ao lado, desconfiado, mas sem abandoná-lo.', v: { esperanca: 1 } },
        ] },
      ]);
      for (let i = 30; i >= 0; i--) { beam.material.uniforms.uOpacity.value = i / 30 * 0.9; await wait(30); }
      ctx.complete('dam_luz');
      saulo.visible = false;
      escort.forEach(e => e.visible = false);
      player.frozen = false;
      sightless = true;
      ctx.toast('Leve Saulo até a casa de Judas, na rua Direita');
    }

    // Ananias na casa de Judas
    const ananias = npc(world, 150, -6, { robe: 0xd8ccb0, skin: 0x8d5a3b, hood: 0x5d6b8a, face: 'elder' }, 0);
    world.interact({
      id: 'ananias', pos: ananias.position.clone(), radius: 4, label: 'Falar com Ananias',
      enabled: () => evDone() && !state.isDone('dam_ananias'),
      action: async () => {
        await ctx.say([
          { s: 'Ananias', t: 'O Senhor me disse numa visão: "Vá à rua chamada Direita e procure, na casa de Judas, um homem de Tarso chamado Saulo."', f: 1, r: 'At 9:10-11', codex: 'damasco' },
          { s: 'Ananias', t: 'Eu respondi: "Senhor, tenho ouvido falar do mal que esse homem fez aos teus santos!" Mas o Senhor disse: "Vá, pois ele é instrumento que escolhi."', f: 1, r: 'At 9:13-15' },
          { s: 'Ananias', t: 'Irmão Saulo, o Senhor Jesus me enviou para que você volte a ver.', r: 'At 9:17' },
          { s: 'Narrador', t: 'Imediatamente caiu dos olhos de Saulo algo como escamas, e ele voltou a ver. Foi batizado, e logo começou a anunciar nas sinagogas que Jesus é o Filho de Deus.', r: 'At 9:18-20', codex: 'paulo' },
          { s: 'Ananias', t: 'Anos se passarão. Ele viajará por todo o mar — Antioquia, Galácia, Macedônia, Acaia — e escreverá cartas às igrejas.', f: 1, r: 'At 13–19' },
        ]);
        ctx.complete('dam_ananias');
        state.unlockRegion('antioquia');
        ctx.travel('antioquia');
      },
    });
  },

  objective(state) {
    if (!state.isDone('dam_luz')) return 'Siga a comitiva de Saulo pela via romana rumo a Damasco';
    if (!state.isDone('dam_ananias')) return 'Entre em Damasco e encontre Ananias na rua Direita';
    return 'Siga para Éfeso';
  },
};
