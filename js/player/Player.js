// Controlador do jogador (a "Testemunha"): terceira pessoa, câmera orbital com colisão de
// solo, degraus/rampas, bloqueio de desníveis, agachar (furtividade) e modo barco.
import * as THREE from 'three';
import { figure } from '../world/Builders.js';
import { clamp } from '../core/Noise.js';

const STEP = 0.75;     // desnível máximo escalável por passo
const RADIUS = 0.4;

export class Player {
  constructor(scene, camera, input) {
    this.scene = scene;
    this.camera = camera;
    this.input = input;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.yaw = Math.PI;
    this.pitch = 0.35;
    this.dist = 7;
    this.vy = 0;
    this.boat = null;
    this.boatSpeed = 0;
    this.frozen = false;
    this.walkPhase = 0;
    this.shake = 0;
    this.speedMul = 1;

    // A Testemunha: rosto jovem, sem barba, pele morena clara
    this.model = figure({ robe: 0x8a6a48, skin: 0xc4906a, hood: 0x5d6b8a, face: 'youth' });
    // Cajado de viajante
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.9, 6), new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 0.9 }));
    staff.position.set(0.38, 0.95, 0.1);
    staff.castShadow = true;
    this.model.add(staff);
    scene.add(this.model);
    this.camTarget = new THREE.Vector3();
    this.camPos = new THREE.Vector3();
  }

  spawn(world, x, z, heading = 0) {
    this.world = world;
    this.boat = null;
    this.pos.set(x, world.heightAt(x, z), z);
    this.heading = heading;
    this.yaw = heading + Math.PI;
    this.model.visible = true;
    this.snapCamera();
  }

  snapCamera() {
    this.updateCamera(1, true);
  }

  enterBoat(boatObj) {
    this.boat = boatObj;
    this.boatSpeed = 0;
    this.pos.copy(boatObj.position);
    this.heading = boatObj.rotation.y + Math.PI / 2;
    this.dist = 13;
  }

  exitBoat(x, z) {
    this.boat = null;
    this.pos.set(x, this.world.heightAt(x, z), z);
    this.dist = 7;
  }

  update(dt, t) {
    const inp = this.input;
    // Câmera orbital
    this.yaw -= inp.mouseDX * 0.005;
    this.pitch = clamp(this.pitch + inp.mouseDY * 0.004, -0.15, 1.2);
    this.dist = clamp(this.dist + inp.wheel * 0.8, 3, this.boat ? 24 : 16);

    if (this.boat) this.updateBoat(dt, t);
    else if (!this.frozen) this.updateWalk(dt, t);
    else this.model.position.copy(this.pos);

    this.updateCamera(dt, false, t);
  }

  updateWalk(dt, t) {
    const inp = this.input, w = this.world;
    const mv = inp.moveVector();
    const crouch = inp.crouching();
    const run = inp.running() && !crouch;
    const speed = (crouch ? 1.6 : run ? 6.2 : 3.2) * this.speedMul;
    // Direção relativa à câmera
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = -fz, rz = fx;
    let dx = (fx * mv.y + rx * mv.x) * speed, dz = (fz * mv.y + rz * mv.x) * speed;
    this.vel.x += (dx - this.vel.x) * Math.min(1, dt * 10);
    this.vel.z += (dz - this.vel.z) * Math.min(1, dt * 10);

    const curH = this.pos.y;
    let nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    [nx, nz] = w.resolve(nx, nz, RADIUS);
    let g = w.groundAt(nx, nz);
    // Bloqueia desníveis altos (borda de plataformas) e água profunda
    if (g.h - curH > STEP || g.deep) {
      // Tenta deslizar em cada eixo
      const gx = w.groundAt(nx, this.pos.z), gz = w.groundAt(this.pos.x, nz);
      if (!(gx.h - curH > STEP || gx.deep)) { nz = this.pos.z; g = gx; }
      else if (!(gz.h - curH > STEP || gz.deep)) { nx = this.pos.x; g = gz; }
      else { nx = this.pos.x; nz = this.pos.z; g = w.groundAt(nx, nz); }
    }
    this.pos.x = nx; this.pos.z = nz;
    // Gravidade simples para descer de bordas
    if (g.h < this.pos.y - 0.05) {
      this.vy -= 22 * dt;
      this.pos.y = Math.max(g.h, this.pos.y + this.vy * dt);
    } else { this.vy = 0; this.pos.y += (g.h - this.pos.y) * Math.min(1, dt * 18); }

    const hv = Math.hypot(this.vel.x, this.vel.z);
    if (hv > 0.2) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let diff = target - this.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.heading += diff * Math.min(1, dt * 12);
    }
    this.walkPhase += hv * dt * 2.2;
    const bob = Math.abs(Math.sin(this.walkPhase * Math.PI)) * 0.06 * Math.min(1, hv / 3);
    this.model.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.model.rotation.set(Math.min(0.12, hv * 0.015), this.heading, Math.sin(this.walkPhase * Math.PI) * 0.03);
    this.model.scale.set(1, crouch ? 0.72 : 1, 1);
    this.crouching = crouch;
    this.moving = hv > 0.3;
  }

  updateBoat(dt, t) {
    const inp = this.input, b = this.boat, w = this.world;
    const mv = inp.moveVector();
    this.boatSpeed += (mv.y * (inp.running() ? 9 : 5.5) - this.boatSpeed) * Math.min(1, dt * 0.8);
    this.heading -= mv.x * dt * 0.8 * (0.3 + Math.min(1, Math.abs(this.boatSpeed) / 3));
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let nx = b.position.x + fx * this.boatSpeed * dt, nz = b.position.z + fz * this.boatSpeed * dt;
    // Barco só navega em água com profundidade
    if (w.heightAt(nx, nz) > w.water.level - 0.8) { this.boatSpeed *= -0.3; nx = b.position.x; nz = b.position.z; }
    const B = w.bounds - 5;
    nx = clamp(nx, -B, B); nz = clamp(nz, -B, B);
    const y = w.water.heightAt(nx, nz);
    const yF = w.water.heightAt(nx + fx * 3, nz + fz * 3), yB = w.water.heightAt(nx - fx * 3, nz - fz * 3);
    const yL = w.water.heightAt(nx + fz * 1.2, nz - fx * 1.2), yR = w.water.heightAt(nx - fz * 1.2, nz + fx * 1.2);
    b.position.set(nx, y - 0.3, nz);
    b.rotation.set(0, 0, 0);
    b.rotateY(this.heading - Math.PI / 2);
    b.rotateZ(Math.atan2(yF - yB, 6));
    b.rotateX(Math.atan2(yR - yL, 2.4));
    this.pos.set(nx, y, nz);
    this.model.position.set(nx - fx * 2.2, y + 0.25, nz - fz * 2.2);
    this.model.rotation.set(0, this.heading, 0);
    this.model.scale.set(1, 1, 1);
    if (b.userData.sail) b.userData.sail.scale.x = 1 + Math.sin(t * 3) * 0.05;
  }

  updateCamera(dt, snap = false, t = 0) {
    const look = this.camTarget;
    const desiredTarget = new THREE.Vector3(this.pos.x, this.pos.y + (this.boat ? 2 : 1.6), this.pos.z);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const desired = new THREE.Vector3(
      desiredTarget.x + Math.sin(this.yaw) * cp * this.dist,
      desiredTarget.y + sp * this.dist,
      desiredTarget.z + Math.cos(this.yaw) * cp * this.dist,
    );
    if (this.world) {
      const gh = this.world.heightAt(desired.x, desired.z);
      if (desired.y < gh + 0.6) desired.y = gh + 0.6;
      if (this.world.water && desired.y < this.world.water.level + 0.8) desired.y = this.world.water.level + 0.8;
    }
    if (snap) { look.copy(desiredTarget); this.camPos.copy(desired); }
    else {
      look.lerp(desiredTarget, Math.min(1, dt * 10));
      this.camPos.lerp(desired, Math.min(1, dt * 8));
    }
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const s = Math.min(1, this.shake) * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(look);
  }
}
