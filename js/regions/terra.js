// Mundo aberto: monta o terreno, as vilas, a natureza e liga as regras do Sandbox.
import { buildTerrainMesh, terraHeight, HALF, aguaPerto } from '../sandbox/geography.js';
import { buildTowns, buildNature } from '../sandbox/towns.js';
import { Sandbox } from '../sandbox/Sandbox.js';
import { TUNE } from '../sandbox/config.js';
import { STORY } from '../sandbox/content.js';
import { Water } from '../world/Water.js';
import { fishingBoat } from '../world/Builders.js';

export default {
  id: 'terra',
  title: 'A Terra',
  act: 'Mundo aberto',
  ref: 'Dos montes ao mar',
  era: 'c. 30 d.C.',
  env: { time: 0.34, fog: 0.00165, fogColor: 0xd5c8ac, clouds: 0.4, timeSpeed: TUNE.timeSpeed, shadowRange: 62, ambiente: 0.62, exposure: 1.55 },
  mood: { root: 146.83, scale: 'dorian', density: 0.45, wind: 0.4, crowd: 0, waves: 0 },
  spawn: { x: 22, z: 470, heading: 0 },
  objective: (state, ctx) => ctx.sandbox?.objective() ?? '',
  // Onde nascer: posição salva, ou perto do marcador do capítulo recém-concluído
  start(state, from) {
    const s = state.data.sandbox?.pos, c = STORY.find(q => q.id === from);
    if (c) return c.x < -500 ? { x: c.x + 5, z: c.z, heading: Math.PI / 2 } : { x: c.x - 5, z: c.z + 2, heading: Math.PI };
    return s && Number.isFinite(s[0]) ? { x: s[0], z: s[1], heading: s[2] } : this.spawn;
  },
  build(ctx) {
    const { world } = ctx;
    world.bounds = HALF - 62; world.lookSensitivity = 1;
    world.setTerrain(terraHeight);
    buildTerrainMesh(world);
    const water = new Water({ size: 5200, level: 0, color: 0x2b6470, segments: 128, follow: true, distancia: aguaPerto });
    water.uniforms.uAmp.value = 0.16;
    world.water = water; world.add(water.mesh);
    buildTowns(world);
    buildNature(world, world.grassScale > 0.6 ? 1 : 0.6);
    // Barcos no lago e no porto
    [[262, -500, 0.4], [286, -455, 1.9], [252, -438, 2.6], [-612, -128, 0.1], [-600, -172, 3]].forEach(([x, z, r], i) => {
      const b = fishingBoat(i > 2 ? 0x4a3020 : 0x6b4a2c); if (i > 2) b.scale.setScalar(1.8);
      b.rotation.y = r; world.add(b);
      world.onUpdate((dt, t) => { const f = world.focus; if (f && !(b.visible = Math.abs(f.x - x) + Math.abs(f.z - z) < 460)) return; b.position.set(x, water.heightAt(x, z) - 0.25, z); b.rotation.z = Math.sin(t * 0.8 + i) * 0.04; b.rotation.x = Math.sin(t * 0.6 + i * 2) * 0.04; });
    });
    ctx.sandbox = new Sandbox(ctx);
  },
};
