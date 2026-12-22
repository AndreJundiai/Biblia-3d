// ATO I — Cafarnaum e o Mar da Galileia. Mateus 4–8 · Marcos 4 · Lucas 5.
import * as THREE from 'three';
import { buildTerrain, palettes } from '../world/Terrain.js';
import { Water } from '../world/Water.js';
import { fbm, smoothstep, lerp } from '../core/Noise.js';
import { house, oliveTree, palmTree, rocks, npc, radiantFigure, fishingBoat, figure, grass } from '../world/Builders.js';
import { materials } from '../world/Materials.js';
import { Crowd } from '../crowd/Crowd.js';
import { wait, beacon } from './common.js';

const MOUNT = { x: -70, z: -60 };
const DEST = { x: 176, z: 10 };

function shore(z) { return 12 + Math.sin(z * 0.045) * 6; }

function height(x, z) {
  const s = shore(z);
  let h = (fbm(x * 0.02, z * 0.02, 4, 21) - 0.5) * 5 + 2.2;
  h += Math.max(0, -x) * 0.06;
  const dm = Math.hypot(x - MOUNT.x, z - MOUNT.z);
  h += Math.max(0, 1 - dm / 55) ** 1.5 * 22;
  const lake = smoothstep(s - 2, s + 22, x) * smoothstep(178, 160, x);
  h = lerp(h, -10, lake);
  return h;
}

export default {
  id: 'galileia', act: 'Ato I — Os Evangelhos', title: 'Cafarnaum, Mar da Galileia', ref: 'Mateus 4–8 · Marcos 4 · Lucas 5', era: 'c. 28–30 d.C.',
  mapPos: [0.745, 0.46],
  env: { fixedTime: false, time: 0.32, fog: 0.0035, fogColor: 0xcfd8d8, exposure: 1.35 },
  mood: { root: 146.83, scale: 'dorian', density: 0.6, wind: 0.2, crowd: 0.4, waves: 0.6 },
  spawn: { x: -14, z: 8, heading: Math.PI / 2 },

  build(ctx) {
    const { world, state, player, env } = ctx;
    world.setTerrain(height);
    world.add(buildTerrain({ size: 400, segments: 220, height, color: palettes.galilee }));
    const water = new Water({ size: 400, level: 0, color: 0x2a5a62 });
    world.water = water;
    world.add(water.mesh);

    // Vila de Cafarnaum — casas de basalto em ínsulas ao redor de pátios
    const blocks = [[-24, -18], [-24, 0], [-24, 18], [-8, -26], [-8, 26], [-40, -8], [-40, 12], [-6, -10], [-6, 12]];
    blocks.forEach(([bx, bz], i) => {
      house(world, bx, bz, { w: 6, d: 5, h: 3, rot: 0, stairs: i % 2 === 0 });
      house(world, bx + 7, bz + 1, { w: 5, d: 6, h: 2.8, rot: 0, stairs: false });
    });
    // Sinagoga (fundação de basalto do séc. I sob a sinagoga de calcário posterior)
    const syn = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 12), materials().basalt);
    base.position.y = 0.6;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(16, 7, 10), materials().limestone);
    hall.position.y = 4.7;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 9.5, 2.5, 4, 1), materials().mud);
    roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.65); roof.position.y = 9.4;
    [base, hall, roof].forEach(m => { m.castShadow = m.receiveShadow = true; syn.add(m); });
    syn.position.set(-30, world.heightAt(-30, 34) - 0.2, 34);
    world.add(syn);
    world.addBoxCollider(-30, 34, 18, 12, 0);

    // Barcos na praia e no lago
    const shoreZ = 2;
    const boat = fishingBoat();
    const boatX = shore(shoreZ) + 9;
    boat.position.set(boatX, -0.3, shoreZ);
    world.add(boat);
    const moored = [];
    for (let i = 0; i < 4; i++) {
      const b = fishingBoat(i % 2 ? 0x5a3f28 : 0x7a5a3a);
      b.position.set(shore(-30 + i * 22) + 7, -0.3, -30 + i * 22 + (i > 1 ? 18 : 0));
      b.rotation.y = 0.3 * i;
      world.add(b);
      moored.push(b);
    }
    world.onUpdate((dt) => {
      for (const b of moored) b.position.y = water.heightAt(b.position.x, b.position.z) - 0.35;
      if (player.boat !== boat) { boat.position.y = water.heightAt(boat.position.x, boat.position.z) - 0.35; }
    });
    // Redes de pesca secando
    for (let i = 0; i < 3; i++) {
      const net = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6, 6, 3), new THREE.MeshStandardMaterial({ color: 0x9a8a6a, wireframe: true }));
      net.position.set(shore(-12 + i * 5) - 3, world.heightAt(shore(-12 + i * 5) - 3, -12 + i * 5) + 1, -12 + i * 5);
      net.rotation.y = Math.PI / 2;
      world.add(net);
    }

    // Vegetação
    for (let i = 0; i < 30; i++) {
      const x = -150 + Math.random() * 150, z = -170 + Math.random() * 340;
      if (x > -50 && x < 8 && z > -35 && z < 45) continue;
      if (height(x, z) < 0.8) continue;
      if (i % 3 === 0) palmTree(world, x, z, i); else oliveTree(world, x, z, i);
    }
    // Margem leste (Gadara)
    for (let i = 0; i < 10; i++) oliveTree(world, 182 + Math.random() * 6, -40 + i * 9, 80 + i);
    rocks(world, 120, { x: -60, z: 0, w: 260, d: 380 }, 8, { mat: materials().darkRock, avoid: (x, z) => height(x, z) < 0.5 || (x > -50 && x < 10 && z > -35 && z < 45) });

    grass(world, 45000, { x: -80, z: 0, w: 220, d: 380 }, { seed: 13, color: 0x3f5a22, tip: 0x9aa84a, avoid: (x, z) => x > -50 && x < 10 && z > -35 && z < 45 });
    grass(world, 3000, { x: 186, z: 0, w: 16, d: 200 }, { seed: 14 });

    // Pedro junto ao barco
    const pedro = npc(world, boatX - 7, shoreZ - 1.5, { robe: 0x7a8456, skin: 0x8d5a3b, hood: 0xb59a72 }, Math.PI / 2);
    npc(world, boatX - 8, shoreZ + 1.8, { robe: 0xb8743a, skin: 0x9e6b47, hood: null }, Math.PI / 2 + 0.4); // André

    // Multidão da vila
    const crowd = new Crowd(world, { count: 160, area: { x: -20, z: 4, w: 60, d: 70 }, seed: 12, guards: 4 });

    // Mestre no monte (Sermão) — surge após o chamado de Pedro
    const mountTop = new THREE.Vector3(MOUNT.x + 18, 0, MOUNT.z + 14);
    mountTop.y = world.heightAt(mountTop.x, mountTop.z);
    let teacher = null;
    const sermonReady = () => state.isDone('gal_pedro');
    const ensureTeacher = () => {
      if (teacher || !sermonReady() || state.isDone('gal_sermao')) return;
      teacher = radiantFigure(world, mountTop.x, mountTop.z);
      teacher.rotation.y = Math.atan2(-60 - mountTop.x, 40 - mountTop.z);
      crowd.area = { x: mountTop.x + 10, z: mountTop.z + 10, w: 30, d: 30 };
      crowd.gather(mountTop, { minR: 4, maxR: 20, fraction: 0.85, arc: Math.PI * 1.3, facing: Math.atan2(20, 20) });
    };
    ensureTeacher();

    // Mestre dormindo na popa do barco durante a travessia (Mc 4:38)
    const sleeper = figure({ robe: 0xfff4e0, glow: true, skin: 0xc29470, hood: 0xefe6d2 });
    sleeper.rotation.z = Math.PI / 2;
    sleeper.position.set(-2.8, 0.75, 0);
    sleeper.visible = state.isDone('gal_sermao');
    boat.add(sleeper);

    world.interact({
      id: 'pedro', pos: pedro.position.clone(), radius: 3.2, label: 'Falar com Simão',
      enabled: () => !state.isDone('gal_pedro'),
      action: async () => {
        await ctx.say([
          { s: 'Simão', t: 'Passamos a noite inteira no lago e não pegamos nada. Nada! E então o Mestre pediu para lançarmos as redes de novo, em pleno dia.', f: 1, r: 'Lc 5:5' },
          { s: 'André', t: 'As redes quase arrebentaram. Tivemos de chamar Tiago e João com o outro barco.', f: 1, r: 'Lc 5:6-7', codex: 'pedro' },
          { s: 'Simão', t: 'Ele disse: "Venham comigo, e eu os farei pescadores de gente." Vamos deixar as redes. Ele está subindo o monte — todos estão indo ouvi-lo.', f: 1, r: 'Mt 4:19-20 · Mt 5:1' },
          { s: 'Simão', t: 'Repare nas casas: basalto, telhado de barro. Outro dia uns homens abriram o telhado de uma delas para descer um paralítico!', f: 1, r: 'Mc 2:4', codex: 'casas' },
          { s: 'Você', t: 'Como responder?', choices: [
            { t: '"Deixar tudo? Eu também iria."', v: { fe: 1 } },
            { t: '"Posso ajudar a guardar as redes de vocês."', v: { amor: 1 } },
            { t: '"Quero ver para onde isso vai dar."', v: { esperanca: 1 } },
          ] },
        ]);
        ctx.complete('gal_pedro');
        ensureTeacher();
        ctx.audio.setMood({ crowd: 0.7 });
      },
    });

    world.interact({
      id: 'sermao', pos: mountTop.clone(), radius: 7, label: 'Sentar-se e ouvir', markerHeight: 3.2,
      enabled: () => sermonReady() && !state.isDone('gal_sermao'),
      action: async () => {
        crowd.kneel();
        ctx.audio.setMood({ crowd: 0.15, density: 0.25 });
        await ctx.say([
          { s: 'O Mestre', t: 'Bem-aventurados os pobres em espírito, porque deles é o Reino dos céus.', r: 'Mt 5:3', codex: 'sermao' },
          { s: 'O Mestre', t: 'Bem-aventurados os que choram, porque serão consolados. Bem-aventurados os mansos, porque herdarão a terra.', r: 'Mt 5:4-5' },
          { s: 'O Mestre', t: 'Bem-aventurados os misericordiosos… os puros de coração… os que promovem a paz.', r: 'Mt 5:7-9' },
          { s: 'O Mestre', t: 'Vocês são o sal da terra. Vocês são a luz do mundo. Não se acende uma lamparina para escondê-la debaixo de um cesto.', r: 'Mt 5:13-15' },
          { s: 'O Mestre', t: 'Amem os seus inimigos e orem pelos que os perseguem.', r: 'Mt 5:44', choices: [
            { t: 'Pensar no legionário romano que você viu na vila.', v: { amor: 2 }, set: ['inimigo', 'romano'] },
            { t: 'Perguntar-se se isso é possível.', v: { esperanca: 1 } },
          ] },
          { s: 'O Mestre', t: 'Portanto, não se preocupem com o amanhã. Busquem primeiro o Reino de Deus.', r: 'Mt 6:33-34' },
          { s: 'Simão', t: 'Ao entardecer ele quer atravessar para o outro lado do lago. Venha conosco no barco!', f: 1, r: 'Mc 4:35' },
        ]);
        ctx.complete('gal_sermao');
        crowd.wander();
        crowd.area = { x: -20, z: 4, w: 60, d: 70 };
        if (teacher) teacher.visible = false;
        sleeper.visible = true;
        ctx.audio.setMood({ crowd: 0.4, density: 0.6 });
      },
    });

    // Travessia com tempestade (Mc 4:35-41)
    let storm = 0, stormT = 0, calmed = false;
    let destBeacon = null;
    world.interact({
      id: 'barco', pos: new THREE.Vector3(boatX - 4.5, 0.5, shoreZ), radius: 4, label: 'Embarcar e atravessar o lago',
      enabled: () => state.isDone('gal_sermao') && !state.isDone('gal_tempestade') && !player.boat,
      action: async () => {
        player.enterBoat(boat);
        destBeacon ||= beacon(ctx, DEST.x, DEST.z);
        ctx.toast('W/S remar · A/D virar · Shift vela cheia');
        env.time = 0.72; // entardecer
      },
    });
    world.interact({
      id: 'desembarcar', pos: new THREE.Vector3(DEST.x - 10, 0, DEST.z), radius: 14, label: 'Desembarcar na margem leste', marker: false,
      enabled: () => player.boat === boat && calmed,
      action: async () => {
        player.exitBoat(DEST.x, DEST.z);
        boat.position.set(DEST.x - 14, -0.3, DEST.z);
        ctx.complete('gal_tempestade');
        await ctx.say([
          { s: 'Narrador', t: 'Eles se perguntavam uns aos outros: "Quem é este, que até o vento e o mar lhe obedecem?"', r: 'Mc 4:41' },
          { s: 'Narrador', t: 'Meses depois, a caminho da Páscoa, todos sobem para Jerusalém…', r: 'Lc 9:51' },
        ]);
        state.unlockRegion('jerusalem');
        ctx.travel('jerusalem');
      },
    });

    world.onUpdate((dt, t) => {
      if (player.boat === boat && !calmed) {
        if (boat.position.x > 55) { stormT += dt; storm = Math.min(1, storm + dt * 0.15); }
        if (stormT > 14 && !ctx.busy()) {
          calmed = true;
          (async () => {
            player.boatSpeed = 0;
            await ctx.say([
              { s: 'Discípulos', t: 'Mestre! Não te importas que morramos?!', r: 'Mc 4:38', codex: 'tempestade' },
              { s: 'O Mestre', t: 'Silêncio! Aquieta-te!', r: 'Mc 4:39' },
              { s: 'Narrador', t: 'O vento cessou, e houve grande calmaria.', r: 'Mc 4:39' },
              { s: 'O Mestre', t: 'Por que vocês têm tanto medo? Ainda não têm fé?', r: 'Mc 4:40', choices: [
                { t: 'Baixar os olhos, envergonhado.', v: { fe: 1 } },
                { t: 'Agradecer por estar vivo.', v: { esperanca: 1 } },
              ] },
            ]);
            ctx.toast('Siga a luz até a margem leste');
          })();
        }
      }
      if (calmed) storm = Math.max(0, storm - dt * 0.6);
      water.uniforms.uAmp.value = 0.35 + storm * 1.6;
      env.overcast = storm;
      ctx.audio.setMoodImmediate({ wind: 0.2 + storm * 0.9, waves: 0.6 + storm });
      ctx.rain(storm);
      if (storm > 0.6 && Math.random() < dt * 0.4) ctx.lightning();
    });
  },

  objective(state, ctx) {
    if (!state.isDone('gal_pedro')) return 'Encontre Simão Pedro junto aos barcos na praia';
    if (!state.isDone('gal_sermao')) return 'Suba o monte a noroeste e ouça o Mestre';
    if (!state.isDone('gal_tempestade')) return ctx?.player.boat ? 'Atravesse o lago para leste' : 'Embarque no barco de Pedro na praia';
    return 'Siga para Jerusalém';
  },
};
