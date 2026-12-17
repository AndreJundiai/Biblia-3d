// Utilitários compartilhados pelas regiões.
import * as THREE from 'three';
import { LETTERS } from '../data/codex.js';

export const wait = ms => new Promise(r => setTimeout(r, ms));

// Manuscrito coletável (carta/epístola) — sistema de envio e entrega de cartas do Ato II.
export function scrollPickup(ctx, id, x, z, y) {
  const { world, state } = ctx;
  if (state.data.letters.includes(id)) return null;
  const g = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0xe6d3a3, roughness: 0.8, emissive: 0x3a2a10, emissiveIntensity: 0.5 }));
  roll.rotation.z = Math.PI / 2;
  g.add(roll);
  const seal = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshStandardMaterial({ color: 0x9c2b1b }));
  seal.position.z = 0.09;
  g.add(seal);
  const light = new THREE.PointLight(0xffd27a, 2, 4);
  g.add(light);
  const baseY = y ?? world.heightAt(x, z);
  g.position.set(x, baseY + 0.9, z);
  world.add(g);
  world.onUpdate((dt, t) => { g.rotation.y += dt; g.position.y = baseY + 0.9 + Math.sin(t * 2 + x) * 0.08; });
  const it = world.interact({
    id: `letter-${id}`, pos: [x, baseY, z], radius: 2, label: `Pegar manuscrito: ${LETTERS[id]}`, marker: false,
    enabled: () => !state.data.letters.includes(id),
    action: () => {
      state.addLetter(id);
      state.unlockCodex(id);
      g.visible = false;
      ctx.toast(`Manuscrito obtido: ${LETTERS[id]}`);
      ctx.audio.chord([0, 7, 12], 0.2);
    },
  });
  return it;
}

export function sheep(world, x, z) {
  const g = new THREE.Group();
  const wool = new THREE.MeshStandardMaterial({ color: 0xe9e2d0, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), wool);
  body.scale.set(1.4, 0.9, 0.9);
  body.position.y = 0.6;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a3026 }));
  head.position.set(0.65, 0.75, 0);
  g.add(body, head);
  for (const [lx, lz] of [[-0.35, -0.2], [-0.35, 0.2], [0.35, -0.2], [0.35, 0.2]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 5), head.material);
    leg.position.set(lx, 0.2, lz);
    g.add(leg);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x, world.heightAt(x, z), z);
  g.rotation.y = Math.random() * 6;
  world.add(g);
  const ph = Math.random() * 10;
  world.onUpdate((dt, t) => {
    g.rotation.y += Math.sin(t * 0.3 + ph) * dt * 0.3;
    head.position.y = 0.75 - Math.max(0, Math.sin(t * 0.5 + ph)) * 0.35;
  });
  return g;
}

export function campfire(ctx, x, z) {
  const { world } = ctx;
  const y = world.heightAt(x, z);
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 5), new THREE.MeshStandardMaterial({ color: 0x3a2a1a }));
    log.rotation.set(Math.PI / 2, 0, i * Math.PI / 3);
    log.position.y = 0.1;
    g.add(log);
  }
  const light = new THREE.PointLight(0xff8a30, 10, 16, 2);
  light.position.y = 0.8;
  g.add(light);
  g.position.set(x, y, z);
  world.add(g);
  const fire = ctx.vfx({ count: 90, box: [0.5, 0.2, 0.5], center: [x, y + 0.2, z], vel: [0, 1.4, 0], spread: 0.4, colors: [0xff7a20, 0xffb040, 0xff4010], size: 0.9, life: 1.2 });
  world.onUpdate((dt, t) => { light.intensity = 9 + Math.sin(t * 17) * 1.5 + Math.random() * 1.5; });
  world.addCircleCollider(x, z, 0.6);
  return fire;
}

// Marcador de destino (coluna de luz suave) para objetivos de navegação.
export function beacon(ctx, x, z, color = 0xffd27a) {
  const b = ctx.beam(color, { radius: 1.2, height: 25, opacity: 0.25 });
  b.position.set(x, ctx.world.heightAt(x, z), z);
  return b;
}
