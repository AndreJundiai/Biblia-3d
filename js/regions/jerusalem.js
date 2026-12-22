// ATO I — Jerusalém. Mateus 21–28 · Marcos 11–16 · João 12–20.
// Monte das Oliveiras (leste) → Porta → Templo de Herodes (norte) → Gólgota (oeste, fora dos muros) → Túmulo.
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { fbm, smoothstep } from '../core/Noise.js';
import { house, oliveTree, rocks, npc, radiantFigure, herodTemple, wall, cross, tomb, marketStall, cypress, grass } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { Crowd } from '../crowd/Crowd.js';
import { wait } from './common.js';

const TEMPLE = { x: 10, z: -50 };
const CITY_Y = 8;
const GOLGOTHA = { x: -120, z: 10 };
const TOMB = { x: -128, z: 45 };
const GATE = { x: 70, z: -10 };

function height(x, z) {
  let h = (fbm(x * 0.015, z * 0.015, 4, 31) - 0.5) * 8;
  // Platô da cidade
  const inCity = smoothstep(95, 70, Math.abs(x + 5)) * smoothstep(115, 90, Math.abs(z + 20));
  h = h * (1 - inCity) + CITY_Y * inCity;
  // Vale do Cedrom e Monte das Oliveiras a leste
  h -= smoothstep(70, 95, x) * smoothstep(130, 100, x) * 6;
  h += smoothstep(105, 170, x) * 22;
  // Colina do Gólgota
  const dg = Math.hypot(x - GOLGOTHA.x, z - GOLGOTHA.z);
  h += Math.max(0, 1 - dg / 16) * 5;
  return h + 2;
}

export default {
  id: 'jerusalem', act: 'Ato I — Os Evangelhos', title: 'Jerusalém', ref: 'Mateus 21–28 · João 12–20', era: 'Páscoa, c. 30–33 d.C.',
  mapPos: [0.735, 0.545],
  env: { fixedTime: true, time: 0.36, fog: 0.003, fogColor: 0xe0cfa8, exposure: 1.3 },
  mood: { root: 138.59, scale: 'phrygian', density: 0.5, wind: 0.15, crowd: 0.6, waves: 0 },
  spawn: { x: 150, z: -10, heading: -Math.PI / 2 },

  build(ctx) {
    const { world, state, env, player } = ctx;
    world.setTerrain(height);
    world.add(buildTerrain({ size: 400, segments: 220, height, color: palettes.judean }));
    const base = CITY_Y + 2;

    // Muralhas (traçado simplificado do "Primeiro" e "Segundo" muros)
    // Segmentos com aberturas: Porta Leste (z -14..-6) e Porta de Genat a oeste (z 4..16)
    const W = [[-90, -125, 80, -125], [80, -125, 80, -14], [80, -6, 80, 80], [80, 80, -60, 80], [-60, 80, -90, 40], [-90, 40, -90, 16], [-90, 4, -90, -125]];
    for (const [x1, z1, x2, z2] of W) wall(world, x1, z1, x2, z2, { h: 9, t: 2.4, crenels: true, mat: materials().limestoneWarm, base: base - 1 });
    // Torres da porta
    for (const dz of [-16, 0]) {
      const tw = new THREE.Mesh(new THREE.BoxGeometry(6, 14, 6), materials().limestoneWarm);
      tw.position.set(GATE.x + 10, base + 7, GATE.z + dz + 8);
      tw.castShadow = tw.receiveShadow = true;
      world.add(tw);
      world.addBoxCollider(GATE.x + 10, GATE.z + dz + 8, 6, 6, 0);
    }

    // Templo de Herodes
    const temple = herodTemple(world, TEMPLE.x, TEMPLE.z, base - 0.5);
    // Fortaleza Antônia (guarnição romana) no canto noroeste do templo
    const antonia = new THREE.Mesh(new THREE.BoxGeometry(30, 18, 20), materials().limestone);
    antonia.position.set(TEMPLE.x - 70, base + 9, TEMPLE.z - 50);
    antonia.castShadow = antonia.receiveShadow = true;
    world.add(antonia);
    world.addBoxCollider(TEMPLE.x - 70, TEMPLE.z - 50, 30, 20, 0);

    // Cidade baixa: casas de calcário em ruas
    let seed = 1;
    for (let x = -80; x <= 60; x += 13) {
      for (let z = 42; z <= 70; z += 12) {
        if (Math.abs(x - 10) < 8) continue; // rua principal (cardo)
        house(world, x + (seed % 3), z, { w: 7, d: 7, h: 3.5 + (seed % 3), mat: materials().limestone, rot: 0, stairs: seed % 2 === 0 });
        seed++;
      }
    }
    for (let x = -80; x <= -56; x += 12) for (let z = -44; z <= -10; z += 12) house(world, x, z, { w: 6, d: 6, h: 4, mat: materials().plaster, rot: 0, stairs: false });
    // Mercado perto da escadaria sul
    for (let i = 0; i < 7; i++) marketStall(world, -24 + i * 8, 33, 0, i + 1);

    // Monte das Oliveiras — Getsêmani
    for (let i = 0; i < 40; i++) {
      const x = 100 + Math.random() * 80, z = -100 + Math.random() * 200;
      if (Math.abs(z - GATE.z - 4) < 6 && x < 160) continue;
      oliveTree(world, x, z, i + 100);
    }
    for (let i = 0; i < 6; i++) cypress(world, -50 + i * 8, 90);
    rocks(world, 70, { x: 0, z: 0, w: 380, d: 380 }, 31, { avoid: (x, z) => (Math.abs(x + 5) < 95 && Math.abs(z + 20) < 110) || Math.abs(z - GATE.z - 4) < 6 });

    grass(world, 30000, { x: 140, z: 0, w: 100, d: 380 }, { seed: 31, color: 0x55602e, tip: 0xb0a868, height: 0.45, avoid: (x, z) => Math.abs(z - GATE.z) < 5 });
    grass(world, 8000, { x: -140, z: 20, w: 100, d: 200 }, { seed: 32, color: 0x55602e, tip: 0xb0a868, height: 0.4 });

    // ---- Entrada triunfal: multidão com ramos ao longo da estrada até a porta
    const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 6, 40, 1), materials().road.clone());
    road.material.map = materials().road.map.clone(); road.material.map.needsUpdate = true; road.material.map.repeat.set(14, 1);
    road.geometry.rotateX(-Math.PI / 2);
    const rp = road.geometry.attributes.position;
    for (let i = 0; i < rp.count; i++) rp.setY(i, height(rp.getX(i) + 120, rp.getZ(i) + GATE.z) + 0.08);
    road.position.set(120, 0, GATE.z);
    road.receiveShadow = true;
    world.add(road);

    const crowd = new Crowd(world, { count: 220, area: { x: 115, z: GATE.z, w: 60, d: 18 }, seed: 21, palms: true, guards: 0 });
    let entryDone = state.isDone('jer_entrada');
    if (!entryDone) {
      crowd.gather(new THREE.Vector3(118, 0, GATE.z), { minR: 4, maxR: 14, fraction: 1, arc: Math.PI * 2 });
    } else {
      crowd.area = { x: -10, z: 30, w: 120, d: 80 };
      crowd.wander();
    }
    let master = null;
    if (!entryDone) {
      master = radiantFigure(world, 130, GATE.z);
      master.rotation.y = -Math.PI / 2;
      world.onUpdate((dt) => {
        if (!master.visible) return;
        // O Mestre desce lentamente em direção à porta
        if (master.position.x > GATE.x + 18) {
          master.position.x -= dt * 1.1;
          master.position.y = height(master.position.x, GATE.z);
          crowd.gather(new THREE.Vector3(master.position.x - 6, 0, GATE.z), { minR: 3.5, maxR: 12, fraction: 0.02 });
        }
      });
    }

    world.interact({
      id: 'hosana', pos: [GATE.x + 22, null, GATE.z], radius: 6, label: 'Juntar-se à multidão na porta',
      enabled: () => !state.isDone('jer_entrada'),
      action: async () => {
        ctx.audio.setMood({ crowd: 1 });
        await ctx.say([
          { s: 'Multidão', t: 'Hosana ao Filho de Davi! Bendito o que vem em nome do Senhor! Hosana nas alturas!', r: 'Mt 21:9', codex: 'entrada' },
          { s: 'Mulher com ramos', t: 'Ele vem montado num jumentinho, como disse o profeta Zacarias: "Eis que o teu rei vem a ti, humilde."', f: 1, r: 'Zc 9:9 · Mt 21:5' },
          { s: 'Fariseu', t: 'Mestre, repreende os teus discípulos!', r: 'Lc 19:39' },
          { s: 'O Mestre', t: 'Eu lhes digo: se eles se calarem, as pedras clamarão.', r: 'Lc 19:40' },
          { s: 'Você', t: 'Você tem um manto nas costas…', choices: [
            { t: 'Estendê-lo no caminho, como os outros.', v: { amor: 1, fe: 1 } },
            { t: 'Erguer um ramo e gritar "Hosana!".', v: { esperanca: 1 } },
          ] },
        ]);
        ctx.complete('jer_entrada');
        if (master) master.visible = false;
        crowd.area = { x: -10, z: 30, w: 120, d: 80 };
        crowd.wander();
        ctx.audio.setMood({ crowd: 0.6 });
      },
    });

    // ---- Templo
    const priestPos = new THREE.Vector3(TEMPLE.x, temple.innerTop, TEMPLE.z + 18);
    npc(world, priestPos.x, priestPos.z, { robe: 0xf1ece2, skin: 0xa87452, hood: 0x2f3e66, y: temple.innerTop }, Math.PI);
    npc(world, TEMPLE.x + 30, TEMPLE.z + 50, { robe: 0x6b5a7a, skin: 0x9e6b47, hood: 0xc9a24a, y: temple.top }, Math.PI);
    for (let i = 0; i < 6; i++) npc(world, TEMPLE.x - 30 + i * 4, TEMPLE.z + 58, { seed: 300 + i, y: temple.top }, Math.PI);
    world.interact({
      id: 'templo', pos: priestPos, radius: 5, label: 'Conversar no Átrio das Mulheres',
      enabled: () => state.isDone('jer_entrada') && !state.isDone('jer_templo'),
      action: async () => {
        await ctx.say([
          { s: 'Levita', t: 'Quarenta e seis anos já se passaram desde que Herodes começou esta reconstrução, e ainda não terminou.', f: 1, r: 'Jo 2:20', codex: 'jerusalem' },
          { s: 'Levita', t: 'Ontem aquele galileu derrubou as mesas dos cambistas no Pátio dos Gentios. Disse: "A minha casa será chamada casa de oração para todos os povos."', f: 1, r: 'Mc 11:15-17 · Is 56:7' },
          { s: 'Levita', t: 'Aqui se fala aramaico; os peregrinos da diáspora falam grego; os romanos da Fortaleza Antônia, latim; e lemos a Torá em hebraico.', codex: 'idiomas' },
          { s: 'Viúva', t: '(Ela deposita duas pequenas moedas no gazofilácio — tudo o que tinha para viver.)', r: 'Mc 12:41-44', choices: [
            { t: 'Admirar em silêncio a generosidade dela.', v: { amor: 1 } },
            { t: 'Dar também o que você tem.', v: { amor: 1, fe: 1 } },
          ] },
          { s: 'Levita', t: 'Dizem que o Sinédrio quer prendê-lo antes da festa. Que o Eterno tenha misericórdia.', f: 1, r: 'Mc 14:1-2' },
        ]);
        ctx.complete('jer_templo');
      },
    });

    // ---- Gólgota (fora dos muros, Hb 13:12)
    const gy = height(GOLGOTHA.x, GOLGOTHA.z);
    [-3.5, 0, 3.5].forEach(dx => cross(world, GOLGOTHA.x + dx, GOLGOTHA.z - (dx === 0 ? 1 : 0), dx === 0 ? 5 : 4.3));
    const centurion = npc(world, GOLGOTHA.x + 5, GOLGOTHA.z + 5, { robe: 0x8a2418, skin: 0xb58560, armor: true }, Math.PI + 0.6);
    npc(world, GOLGOTHA.x - 6, GOLGOTHA.z + 6, { robe: 0x8a2418, skin: 0xa87452, armor: true }, Math.PI - 0.4);
    npc(world, GOLGOTHA.x - 1.5, GOLGOTHA.z + 9, { robe: 0x2f3e66, skin: 0x9e6b47, hood: 0x2f3e66, face: 'woman' }, Math.PI);   // Maria
    npc(world, GOLGOTHA.x + 1.5, GOLGOTHA.z + 9.5, { robe: 0xb8743a, skin: 0x9e6b47, hood: null }, Math.PI);       // João
    npc(world, GOLGOTHA.x, GOLGOTHA.z + 11, { robe: 0x9c3b2b, skin: 0xa87452, hood: 0x6b5a7a, face: 'woman' }, Math.PI);         // Maria Madalena
    let darknessTarget = 0;
    world.onUpdate((dt) => {
      const near = Math.hypot(player.pos.x - GOLGOTHA.x, player.pos.z - GOLGOTHA.z) < 45;
      const target = state.isDone('jer_templo') && !state.isDone('jer_golgota') && near ? 0.85 : darknessTarget;
      env.darkness += (target - env.darkness) * Math.min(1, dt * 0.6);
    });
    world.interact({
      id: 'golgota', pos: [GOLGOTHA.x + 4, null, GOLGOTHA.z + 7], radius: 5, label: 'Permanecer ao pé da cruz',
      enabled: () => state.isDone('jer_templo') && !state.isDone('jer_golgota'),
      action: async () => {
        ctx.audio.setMood({ density: 0.12, crowd: 0.05, scale: 'phrygian', root: 123.47 });
        await ctx.say([
          { s: 'Narrador', t: 'Desde o meio-dia até as três horas da tarde houve trevas sobre toda a terra.', r: 'Mt 27:45', codex: 'cruz' },
          { s: 'Voz da cruz', t: 'Pai, perdoa-lhes, porque não sabem o que fazem.', r: 'Lc 23:34' },
          { s: 'Voz da cruz', t: 'Está consumado.', r: 'Jo 19:30' },
          () => { ctx.audio.rumble(4); player.shake = 3; },
          { s: 'Narrador', t: 'A terra tremeu e as rochas se partiram. No Templo, o véu do santuário rasgou-se em duas partes, de alto a baixo.', r: 'Mt 27:51' },
          { s: 'Centurião', t: 'Verdadeiramente, este homem era Filho de Deus.', r: 'Mc 15:39', codex: 'centuriao' },
          { s: 'Você', t: '…', choices: [
            { t: 'Ficar ali com as mulheres até o fim.', v: { amor: 2 }, set: ['cruz', 'ficou'] },
            { t: 'Perguntar ao centurião o que ele viu.', v: { fe: 1 }, then: [{ s: 'Centurião', t: 'Já vi muitos morrerem assim. Nenhum morreu desse jeito.', codex: 'legiao' }] },
          ] },
          { s: 'Narrador', t: 'José de Arimateia pediu o corpo a Pilatos e o colocou num túmulo novo, escavado na rocha, num jardim ali perto.', r: 'Jo 19:38-42' },
        ]);
        ctx.complete('jer_golgota');
        darknessTarget = 0;
        await ctx.fade(1400, async () => { env.time = 0.235; });
        ctx.toast('Três dias depois, ao amanhecer…');
        ctx.audio.setMood({ density: 0.5, root: 146.83, scale: 'lydian' });
      },
    });

    // ---- Túmulo no jardim (Jo 19:41)
    const tb = tomb(world, TOMB.x, TOMB.z, 0.4);
    for (let i = 0; i < 10; i++) oliveTree(world, TOMB.x - 15 + Math.random() * 30, TOMB.z + 10 + Math.random() * 15, 500 + i);
    const rolled = () => { tb.stone.position.x = 2.4; tb.stone.rotation.y = 0; };
    if (state.isDone('jer_golgota')) rolled();
    if (state.isDone('jer_golgota')) env.time = 0.235;
    const magdalene = npc(world, TOMB.x + 2, TOMB.z + 8, { robe: 0x9c3b2b, skin: 0xa87452, hood: 0x6b5a7a, face: 'woman' }, 0.4);
    magdalene.visible = false;
    const angelLight = new THREE.PointLight(0xfff0d0, 0, 10, 2);
    angelLight.position.set(TOMB.x + 1, height(TOMB.x, TOMB.z) + 2, TOMB.z + 4);
    world.add(angelLight);
    world.onUpdate((dt, t) => {
      const show = state.isDone('jer_golgota');
      magdalene.visible = show;
      if (show) { rolled(); angelLight.intensity = 6 + Math.sin(t * 2) * 2; }
    });
    world.interact({
      id: 'tumulo', pos: [TOMB.x + 1.5, null, TOMB.z + 6], radius: 4.5, label: 'Olhar dentro do túmulo',
      enabled: () => state.isDone('jer_golgota') && !state.isDone('jer_tumulo'),
      action: async () => {
        ctx.audio.chord([0, 4, 7, 11, 14, 19], 0.25);
        await ctx.say([
          { s: 'Maria Madalena', t: 'A pedra… a pedra foi removida! Eles levaram o Senhor, e não sei onde o puseram!', f: 1, r: 'Jo 20:1-2', codex: 'ressurreicao' },
          { s: 'Narrador', t: 'Dentro, apenas os lençóis de linho dobrados, e o pano da cabeça enrolado à parte.', r: 'Jo 20:6-7' },
          { s: 'Anjo', t: 'Por que vocês buscam entre os mortos aquele que vive? Ele não está aqui; ressuscitou!', r: 'Lc 24:5-6' },
          { s: 'Maria Madalena', t: 'Ele me chamou pelo nome. "Maria." Eu vi o Senhor!', f: 1, r: 'Jo 20:16-18', choices: [
            { t: 'Correr para contar aos outros.', v: { esperanca: 2 } },
            { t: 'Ajoelhar-se no jardim.', v: { fe: 2 } },
          ] },
          { s: 'Narrador', t: 'Fim do Ato I. Cinquenta dias depois, em Pentecostes, o Espírito desce sobre os discípulos em Jerusalém, e a mensagem começa a se espalhar.', r: 'At 2:1-4' },
          { s: 'Narrador', t: 'Entre os perseguidores está um jovem fariseu de Tarso chamado Saulo…', r: 'At 8:1-3' },
        ]);
        ctx.complete('jer_tumulo');
        state.unlockRegion('damasco');
        ctx.travel('damasco');
      },
    });
  },

  objective(state) {
    if (!state.isDone('jer_entrada')) return 'Desça o Monte das Oliveiras com a multidão até a Porta';
    if (!state.isDone('jer_templo')) return 'Suba ao Templo pela escadaria sul e entre no átrio interno';
    if (!state.isDone('jer_golgota')) return 'Vá ao Gólgota, fora dos muros a oeste';
    if (!state.isDone('jer_tumulo')) return 'Vá ao túmulo no jardim, ao sul do Gólgota';
    return 'Siga para Damasco';
  },
};
