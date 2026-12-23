// ATO II — Roma. Atos 28:16-31 · Epístolas da prisão · Romanos 16:3-5.
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { fbm, smoothstep } from '../core/Noise.js';
import { house, colonnade, column, cypress, rocks, npc } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { Crowd } from '../crowd/Crowd.js';
import { scrollPickup } from './common.js';

const PAUL = { x: 40, z: 60 };
const CHURCH = { x: -60, z: 70 };
const PRISON_LETTERS = ['ep_efesios', 'ep_filipenses', 'ep_colossenses', 'ep_filemom'];
const SCATTERED = [
  ['ep_hebreus', -12, -38],
  ['ep_tiago', 75, -20],
  ['ep_pedro', -95, 20],
  ['ep_joao', 10, 95],
  ['ep_judas', 110, 34],
  ['ep_pastorais', -40, 30],
];

function height(x, z) {
  // Nivela o Fórum junto à Via Sacra: o calçamento é plano e não pode cobrir os pés
  let h = (fbm(x * 0.01, z * 0.01, 3, 81) - 0.5) * 4 * smoothstep(5, 16, Math.abs(z)) + 2;
  // Capitólio (oeste) e Palatino (sul)
  h += smoothstep(-110, -160, x) * 18;
  h += smoothstep(110, 150, z) * 14;
  return h;
}

function romanTemple(world, x, z, { w = 14, d = 22, h = 10, rot = 0 } = {}) {
  const g = new THREE.Group();
  const m = materials();
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), m.limestone);
  podium.position.y = 1.5;
  const cella = new THREE.Mesh(new THREE.BoxGeometry(w - 3, h, d * 0.6), m.marble);
  cella.position.set(0, 3 + h / 2, -d * 0.18);
  const pediment = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1, d + 0.4), m.marble);
  pediment.position.y = 3 + h + 0.5;
  [podium, cella, pediment].forEach(o => { o.castShadow = o.receiveShadow = true; g.add(o); });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, h, 12), m.marble);
    c.position.set(-w / 2 + 1 + i * (w - 2) / 5, 3 + h / 2, d / 2 - 1.2);
    c.castShadow = true;
    g.add(c);
  }
  const gable = new THREE.Mesh(new THREE.ConeGeometry(w * 0.62, 3, 4, 1), m.marble);
  gable.rotation.y = Math.PI / 4;
  gable.scale.set(1, 1, d / w);
  gable.position.y = 3 + h + 2.5;
  gable.castShadow = true;
  g.add(gable);
  g.position.set(x, world.heightAt(x, z) - 0.2, z);
  g.rotation.y = rot;
  world.add(g);
  world.addBoxCollider(x, z, w, d, rot);
  return g;
}

export default {
  id: 'roma', act: 'Ato II — Atos e Epístolas', title: 'Roma', ref: 'Atos 28 · Romanos a Judas', era: 'c. 60–62 d.C.',
  mapPos: [0.33, 0.27],
  env: { fixedTime: false, time: 0.62, fog: 0.0028, fogColor: 0xe0d2b8, exposure: 1.3 },
  mood: { root: 174.61, scale: 'lydian', density: 0.55, wind: 0.1, crowd: 0.6, waves: 0 },
  spawn: { x: 160, z: 0, heading: -Math.PI / 2 },

  build(ctx) {
    const { world, state } = ctx;
    world.setTerrain(height);
    world.add(buildTerrain({ size: 400, segments: 200, height, color: palettes.urban }));

    // Via Sacra pelo Fórum
    const via = new THREE.Mesh(new THREE.PlaneGeometry(330, 8), materials().road.clone());
    via.material.map = materials().road.map.clone(); via.material.map.needsUpdate = true; via.material.map.repeat.set(50, 1);
    via.rotation.x = -Math.PI / 2;
    via.position.set(10, 0, 0);
    via.position.y = 2.04;
    via.receiveShadow = true;
    world.rua(via, 10, 0, 330, 8);

    // Templos do Fórum: Saturno, Castor e Pólux, Divino Júlio, Concórdia
    romanTemple(world, -70, -26, { rot: 0 });
    romanTemple(world, -20, 28, { rot: Math.PI, h: 12 });
    romanTemple(world, 40, -28, { rot: 0, w: 12, d: 18 });
    romanTemple(world, -110, 0, { rot: Math.PI / 2, w: 18, d: 26, h: 11 });
    // Basílica Júlia (colunata dupla)
    colonnade(world, 10, 18, 70, 18, { count: 12, h: 8 });
    colonnade(world, 10, 26, 70, 26, { count: 12, h: 8 });
    // Cúria
    const curia = new THREE.Mesh(new THREE.BoxGeometry(18, 16, 24), materials().plaster);
    curia.position.set(-30, height(-30, -40) + 8, -40);
    curia.castShadow = curia.receiveShadow = true;
    world.add(curia);
    world.addBoxCollider(-30, -40, 18, 24, 0);
    // Colunas honoríficas
    for (let i = 0; i < 5; i++) column(world, -60 + i * 14, 8, { h: 9, r: 0.6 });
    // Cárcere Mamertino (Tullianum) junto ao Capitólio
    const carcer = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 10), materials().basalt);
    carcer.position.set(-95, height(-95, -40) + 3, -40);
    carcer.castShadow = true;
    world.add(carcer);
    world.addBoxCollider(-95, -40, 12, 10, 0);

    // Ínsulas (prédios de apartamentos) e casas
    let k = 0;
    for (let x = -100; x <= 150; x += 15) {
      for (const z of [-60, -75, 45, 85]) {
        if (Math.abs(x - PAUL.x) < 10 && Math.abs(z - PAUL.z) < 15) continue;
        if (Math.abs(x - CHURCH.x) < 10 && Math.abs(z - CHURCH.z) < 15) continue;
        house(world, x, z, { w: 10, d: 9, h: 6 + (k % 3) * 3, mat: k % 2 ? materials().plaster : materials().mud, stairs: false });
        k++;
      }
    }
    for (let i = 0; i < 14; i++) cypress(world, -150 + i * 8, -110 + (i % 3) * 5);
    rocks(world, 40, { x: 0, z: 0, w: 380, d: 380 }, 82, { avoid: (x, z) => Math.abs(z) < 100 && Math.abs(x) < 160 });

    // Casa alugada de Paulo, com guarda (At 28:16, 30)
    house(world, PAUL.x, PAUL.z + 6, { w: 10, d: 8, h: 5, mat: materials().plaster, stairs: false });
    const paul = npc(world, PAUL.x - 1, PAUL.z - 0.5, { robe: 0x2f3e66, skin: 0xa87452, hood: 0xd8ccb0 }, Math.PI);
    npc(world, PAUL.x + 1.4, PAUL.z - 0.3, { robe: 0x8a2418, skin: 0xb58560, armor: true }, Math.PI - 0.3);
    // Corrente entre Paulo e o soldado (Ef 6:20 "embaixador em cadeias")
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 4), materials().iron);
    chain.rotation.z = Math.PI / 2;
    chain.position.set(PAUL.x + 0.2, height(PAUL.x, PAUL.z) + 0.9, PAUL.z - 0.4);
    world.add(chain);
    npc(world, PAUL.x - 3, PAUL.z - 1, { robe: 0xd8ccb0, skin: 0x9e6b47, hood: null }, Math.PI + 0.5); // Timóteo, escrevendo

    // Igreja na casa de Priscila e Áquila (Rm 16:3-5)
    house(world, CHURCH.x, CHURCH.z + 6, { w: 12, d: 9, h: 5, mat: materials().plaster, stairs: false });
    const church = [];
    for (let i = 0; i < 8; i++) church.push(npc(world, CHURCH.x - 5 + (i % 4) * 3, CHURCH.z - 2 - Math.floor(i / 4) * 2.5, { seed: 900 + i }, Math.PI));

    const crowd = new Crowd(world, { count: 200, area: { x: 20, z: 0, w: 260, d: 60 }, seed: 91, guards: 14 });

    SCATTERED.forEach(([id, x, z]) => scrollPickup(ctx, id, x, z));

    world.interact({
      id: 'paulo', pos: paul.position.clone(), radius: 4, label: 'Falar com Paulo',
      enabled: () => !state.isDone('rom_paulo'),
      action: async () => {
        await ctx.say([
          { s: 'Paulo', t: 'Graça e paz! Então foi você quem salvou as cópias em Éfeso? Os irmãos de lá escreveram contando.', f: 1, r: 'At 28:30', codex: 'roma' },
          { s: 'Paulo', t: 'Estou preso por causa da esperança de Israel. Mas a palavra de Deus não está algemada.', f: 1, r: 'At 28:20 · 2Tm 2:9' },
          { s: 'Paulo', t: 'Timóteo está terminando as cartas que ditei: aos Efésios, aos Filipenses, aos Colossenses — e um bilhete ao meu amigo Filemom, sobre Onésimo.', f: 1, r: 'Ef 6:20 · Fp 1:13 · Cl 4:18 · Fm 10' },
          { s: 'Paulo', t: 'Repare no soldado ao meu lado: capacete, couraça, escudo, cinto, espada. Revistam-se de toda a armadura de Deus.', f: 1, r: 'Ef 6:13-17' },
          { s: 'Paulo', t: 'Leve-as à igreja que se reúne na casa de Priscila e Áquila. Viajantes também trouxeram cartas de Tiago, de Pedro e de outros — procure pela cidade.', f: 1, r: 'Rm 16:3-5' },
          { s: 'Você', t: '…', choices: [
            { t: '"Você não tem medo do que César fará?"', v: { esperanca: 1 }, then: [{ s: 'Paulo', t: 'Para mim, o viver é Cristo e o morrer é lucro. Aprendi a estar contente em toda situação.', f: 1, r: 'Fp 1:21 · 4:11' }] },
            { t: '"O que posso fazer por você?"', v: { amor: 1 }, then: [{ s: 'Paulo', t: 'Traga minha capa e os pergaminhos, quando puder. E não se envergonhe das minhas cadeias.', f: 1, r: '2Tm 4:13 · 1:8' }] },
          ] },
        ]);
        PRISON_LETTERS.forEach(id => { state.addLetter(id); state.unlockCodex(id); });
        ctx.toast(`Recebidas ${PRISON_LETTERS.length} cartas da prisão`);
        ctx.complete('rom_paulo');
      },
    });

    world.interact({
      id: 'igreja', pos: [CHURCH.x, null, CHURCH.z - 1], radius: 5, label: 'Entregar as cartas à igreja',
      enabled: () => state.isDone('rom_paulo') && !state.isDone('rom_entrega'),
      action: async () => {
        const found = SCATTERED.filter(([id]) => state.data.letters.includes(id)).length;
        if (found < SCATTERED.length) {
          let now = false;
          await ctx.say([
            { s: 'Priscila', t: `Você trouxe ${state.data.letters.length} cartas. Ainda há ${SCATTERED.length - found} cópias perdidas pela cidade. Quer procurá-las antes de entregarmos?`, choices: [
              { t: 'Procurar as demais cartas.' },
              { t: 'Entregar agora.', set: ['entrega', 'parcial'], then: [() => { now = true; }] },
            ] },
          ]);
          if (!now) return;
        }
        await deliver();
      },
    });

    async function deliver() {
      const delivered = state.deliverLetters();
      const v = ['fe', 'esperanca', 'amor'];
      delivered.forEach((id, i) => state.addVirtue(v[i % 3], 1));
      state.complete('rom_entrega');
      ctx.audio.chord([0, 4, 7, 12, 16], 0.25);
      await ctx.say([
        { s: 'Priscila', t: `${delivered.length} cartas! Cada uma será lida em voz alta e copiada para as igrejas vizinhas.`, r: 'Cl 4:16' },
        { s: 'Áquila', t: 'Assim a mensagem atravessa o Império: de mão em mão, de casa em casa.', choices: [
          { t: 'Ler em voz alta 1 Coríntios 13.', v: { amor: 1 }, then: [{ s: 'Você', t: 'Agora permanecem estas três: a fé, a esperança e o amor. O maior deles, porém, é o amor.', r: '1Co 13:13', codex: 'ep_corintios' }] },
          { t: 'Ler Hebreus 11.', v: { fe: 1 }, then: [{ s: 'Você', t: 'A fé é a certeza daquilo que esperamos e a prova das coisas que não vemos.', r: 'Hb 11:1' }] },
        ] },
        { s: 'Narrador', t: 'Fim do Ato II. Décadas depois, sob o imperador Domiciano, o último apóstolo está exilado numa ilha do Egeu…', r: 'Ap 1:9' },
      ]);
      state.unlockRegion('patmos');
      ctx.travel('cartas');
    }
  },

  objective(state) {
    if (!state.isDone('rom_paulo')) return 'Encontre Paulo em sua casa alugada, ao sul do Fórum';
    if (!state.isDone('rom_entrega')) {
      const n = SCATTERED.filter(([id]) => state.data.letters.includes(id)).length;
      return `Procure cartas pela cidade (${n}/${SCATTERED.length}) e entregue-as na igreja, casa de Priscila (sudoeste)`;
    }
    return 'Siga para Patmos';
  },
};
