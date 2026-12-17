// ATO II — Éfeso. Atos 18–19 · 1 Coríntios 16:8. Furtividade durante o tumulto dos ourives.
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { Water } from '../world/Water.js';
import { fbm, smoothstep, lerp } from '../core/Noise.js';
import { house, colonnade, theater, palmTree, cypress, rocks, npc, marketStall, column } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { Crowd, STATE } from '../crowd/Crowd.js';
import { scrollPickup, wait } from './common.js';

const THEATER = { x: -40, z: -70 };
const PRISCILA = { x: 70, z: 40 };
const HARBOR_X = 150;
const LETTERS_HERE = [
  ['ep_corintios', -55, 25],
  ['ep_galatas', 25, -44],
  ['ep_tessalonicenses', -13, 56],
  ['ep_romanos', 100, -31],
];

function height(x, z) {
  let h = (fbm(x * 0.012, z * 0.012, 4, 61) - 0.5) * 6 + 3;
  // Monte Pion atrás do teatro
  h += smoothstep(-40, -130, z) * 26 * smoothstep(120, 30, Math.abs(x - THEATER.x));
  // Porto (a baía já assoreava no séc. I)
  h = lerp(h, -8, smoothstep(HARBOR_X - 10, HARBOR_X + 15, x));
  // Cidade aplainada
  const city = smoothstep(130, 100, Math.abs(x - 10)) * smoothstep(100, 80, Math.abs(z));
  h = lerp(h, 3, city * smoothstep(-45, -30, z));
  return h;
}

export default {
  id: 'efeso', act: 'Ato II — Atos dos Apóstolos', title: 'Éfeso, Ásia', ref: 'Atos 19 · 1 Coríntios 16:8', era: 'c. 55 d.C.',
  mapPos: [0.53, 0.36],
  env: { fixedTime: false, time: 0.4, fog: 0.003, fogColor: 0xd8d0c0 },
  mood: { root: 164.81, scale: 'dorian', density: 0.55, wind: 0.2, crowd: 0.5, waves: 0.3 },
  spawn: { x: 135, z: 0, heading: -Math.PI / 2 },

  build(ctx) {
    const { world, state, player } = ctx;
    world.setTerrain(height);
    world.add(buildTerrain({ size: 400, segments: 220, height, color: palettes.urban }));
    const water = new Water({ size: 400, level: 0, color: 0x2a5a70 });
    world.water = water;
    world.add(water.mesh);

    // Via do Porto (Arcadiana) com colunatas, até o teatro
    const street = new THREE.Mesh(new THREE.PlaneGeometry(190, 9), materials().marble.clone());
    street.material.map = materials().marble.map.clone(); street.material.map.needsUpdate = true; street.material.map.repeat.set(20, 1);
    street.rotation.x = -Math.PI / 2;
    street.position.set(45, 3.05, 0);
    street.receiveShadow = true;
    world.add(street);
    colonnade(world, -40, -6, 130, -6, { count: 24, h: 6, roof: false });
    colonnade(world, -40, 6, 130, 6, { count: 24, h: 6, roof: false });
    // Teatro na encosta do monte Pion
    theater(world, THEATER.x, THEATER.z, { radius: 36, rows: 16, rot: 0 });
    // Ágora tetragonal
    for (let i = 0; i < 4; i++) {
      const s = 30;
      const cx = 40, cz = -40;
      const pts = [[cx - s, cz - s], [cx + s, cz - s], [cx + s, cz + s - 16], [cx - s, cz + s - 16]];
      const a = pts[i], b = pts[(i + 1) % 4];
      colonnade(world, a[0], a[1], b[0], b[1], { count: 9, h: 5.5, roof: true });
    }
    for (let i = 0; i < 8; i++) marketStall(world, 18 + (i % 4) * 14, -52 + Math.floor(i / 4) * 16, 0, 60 + i);
    // Bairros residenciais
    let k = 0;
    for (let x = -90; x <= 120; x += 14) {
      for (const z of [18, 32, 48, 64, -22]) {
        if (Math.abs(x - PRISCILA.x) < 8 && Math.abs(z - PRISCILA.z) < 10) continue;
        if (z === -22 && x > 5 && x < 75) continue;
        if (z === -22 && x < -20) continue;
        house(world, x + (k % 3), z, { w: 8, d: 8, h: 4 + (k % 3), mat: k % 2 ? materials().plaster : materials().limestone, stairs: false });
        k++;
      }
    }
    // Templo de Ártemis (Artemísion) visto ao longe, a nordeste
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) column(world, -150 + i * 5, 120 + j * 10, { h: 14, r: 0.9 });
    for (let i = 0; i < 16; i++) { const z = -80 + i * 10; if (Math.abs(z) > 12) palmTree(world, 122 + Math.random() * 14, z, 600 + i); }
    for (let i = 0; i < 10; i++) cypress(world, -120 + i * 8, 90);

    // Casa de Priscila e Áquila (oficina de tendas)
    house(world, PRISCILA.x, PRISCILA.z, { w: 9, d: 8, h: 4, mat: materials().plaster, stairs: true });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.6, 4), materials().cloth(0x6b4a2c));
    tent.position.set(PRISCILA.x - 8, height(PRISCILA.x - 8, PRISCILA.z + 7) + 1.3, PRISCILA.z + 7);
    tent.castShadow = true;
    world.add(tent);
    world.addCircleCollider(PRISCILA.x - 8, PRISCILA.z + 7, 2);
    const priscila = npc(world, PRISCILA.x - 2, PRISCILA.z + 6, { robe: 0x6b5a7a, skin: 0xa87452, hood: 0xc9a24a, face: 'woman' }, 0);
    npc(world, PRISCILA.x + 2, PRISCILA.z + 6.5, { robe: 0x8a6a48, skin: 0x9e6b47, hood: null }, -0.3);

    // Escrivão da cidade, no teatro
    const clerkPos = new THREE.Vector3(THEATER.x, 0, THEATER.z + 4);
    clerkPos.y = height(clerkPos.x, clerkPos.z);
    npc(world, clerkPos.x, clerkPos.z, { robe: 0xf1ece2, skin: 0xb58560, hood: null, face: 'roman' }, 0);

    // Multidão: civis + amotinados (hostis) que patrulham quando o tumulto começa
    const rioting = () => state.isDone('efe_priscila') && !state.isDone('efe_tumulto');
    const crowd = new Crowd(world, { count: 190, area: { x: 40, z: 0, w: 160, d: 80 }, seed: 71, hostile: rioting() ? 26 : 0 });
    if (rioting()) startRiot();
    function startRiot() {
      crowd.gather(new THREE.Vector3(THEATER.x, 0, THEATER.z), { minR: 13, maxR: 30, fraction: 0.6, arc: Math.PI * 1.1, facing: Math.PI });
      ctx.audio.setMood({ crowd: 1, scale: 'phrygian' });
    }
    function becomeHostile(n) {
      const c = new THREE.Color(0xa82a1c);
      for (let i = 0; i < n; i++) { crowd.kind[i] = 2; crowd.state[i] = STATE.PATROL; crowd.hoods.setColorAt(i, c); }
      crowd.hoods.instanceColor.needsUpdate = true;
    }

    world.interact({
      id: 'priscila', pos: priscila.position.clone(), radius: 4, label: 'Falar com Priscila e Áquila',
      enabled: () => !state.isDone('efe_priscila'),
      action: async () => {
        await ctx.say([
          { s: 'Priscila', t: 'A paz esteja com você! Somos fabricantes de tendas, como Paulo. Fomos expulsos de Roma quando Cláudio baniu os judeus.', r: 'At 18:2-3', codex: 'priscila' },
          { s: 'Áquila', t: 'Paulo ensina todos os dias na escola de Tirano. A Palavra tem se espalhado por toda a Ásia.', r: 'At 19:9-10', codex: 'efeso' },
          { s: 'Priscila', t: 'Mas há problemas. Demétrio, o ourives, reuniu os artesãos: se as pessoas param de comprar nichos de Ártemis, o comércio dele acaba.', r: 'At 19:24-27', codex: 'demetrio' },
          { s: 'Áquila', t: 'Escondemos cópias das cartas de Paulo em casas pela cidade. Se o tumulto estourar, elas podem ser destruídas. Você pode recolhê-las?', choices: [
            { t: '"Eu vou. Mostrem-me onde."', v: { fe: 1 } },
            { t: '"Por vocês e pelos irmãos, sim."', v: { amor: 1 } },
          ] },
          { s: 'Priscila', t: 'Cuidado com os homens de capuz vermelho: são os artesãos de Demétrio. Mantenha-se agachado (Ctrl ou C) e fora da linha de visão deles.', r: 'At 19:28' },
        ]);
        ctx.complete('efe_priscila');
        becomeHostile(26);
        startRiot();
        ctx.toast('Grande é a Ártemis dos efésios! — a cidade se enche de confusão');
      },
    });

    // Manuscritos
    LETTERS_HERE.forEach(([id, x, z]) => {
      const it = scrollPickup(ctx, id, x, z);
      if (it) { const en = it.enabled; it.enabled = () => state.isDone('efe_priscila') && en(); }
    });
    const lettersFound = () => LETTERS_HERE.every(([id]) => state.data.letters.includes(id));

    // Detecção pelos amotinados
    let caughtCooldown = 0;
    world.onUpdate((dt) => {
      caughtCooldown -= dt;
      if (!rioting() || ctx.busy() || caughtCooldown > 0) return;
      const i = crowd.detect(player.pos, player.crouching);
      if (i >= 0) {
        crowd.chase(i, player.pos);
        caughtCooldown = 4;
        (async () => {
          player.frozen = true;
          await ctx.say([{ s: 'Artesão de Demétrio', t: 'Ei! Você é um deles! Grande é a Ártemis dos efésios!', r: 'At 19:28-29' }]);
          await ctx.fade(700, () => { player.spawn(world, PRISCILA.x - 2, PRISCILA.z + 10, Math.PI); });
          player.frozen = false;
          ctx.toast('Você escapou de volta para a casa de Priscila. Os manuscritos recolhidos estão seguros.');
        })();
      }
    });

    world.interact({
      id: 'escrivao', pos: clerkPos, radius: 6, label: 'Ouvir o escrivão da cidade',
      enabled: () => state.isDone('efe_priscila') && lettersFound() && !state.isDone('efe_tumulto'),
      action: async () => {
        await ctx.say([
          { s: 'Narrador', t: 'Durante quase duas horas a multidão gritou no teatro. Uns gritavam uma coisa, outros outra; a maioria nem sabia por que estava ali.', r: 'At 19:32-34', codex: 'tumulto' },
          { s: 'Escrivão da cidade', t: 'Efésios! Estes homens não roubaram templos nem blasfemaram contra a nossa deusa. Se Demétrio tem uma queixa, os tribunais estão abertos.', r: 'At 19:35-38' },
          { s: 'Escrivão da cidade', t: 'Corremos o risco de ser acusados de rebelião por causa deste dia. Dispersem-se!', r: 'At 19:40-41' },
          { s: 'Priscila', t: 'Você salvou as cartas! Paulo segue para a Macedônia e depois para Jerusalém… e, como prisioneiro, para Roma. Leve as cópias para a igreja de Roma.', r: 'At 20:1 · At 28:16' },
        ]);
        ctx.complete('efe_tumulto');
        crowd.wander();
        for (let i = 0; i < crowd.count; i++) crowd.kind[i] = 0;
        ctx.audio.setMood({ crowd: 0.5, scale: 'dorian' });
        await ctx.say([{ s: 'Narrador', t: 'Depois de uma tempestade e de um naufrágio em Malta, Paulo chega a Roma pela Via Ápia…', r: 'At 27–28' }]);
        state.unlockRegion('roma');
        ctx.travel('roma');
      },
    });
  },

  objective(state) {
    if (!state.isDone('efe_priscila')) return 'Encontre a casa de Priscila e Áquila (oficina de tendas)';
    const n = LETTERS_HERE.filter(([id]) => state.data.letters.includes(id)).length;
    if (n < LETTERS_HERE.length) return `Recolha os manuscritos escondidos (${n}/${LETTERS_HERE.length}) sem ser visto pelos amotinados`;
    if (!state.isDone('efe_tumulto')) return 'Vá ao teatro e ouça o escrivão da cidade';
    return 'Siga para Roma';
  },
};
