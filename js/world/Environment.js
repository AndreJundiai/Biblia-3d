// Céu físico (Rayleigh/Mie), ciclo dia/noite pela latitude de Jerusalém (~31,8° N),
// sol direcional com sombras em cascata simples que acompanham o jogador, e névoa atmosférica.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { clamp, lerp, smoothstep } from '../core/Noise.js';

const LATITUDE = 31.8 * Math.PI / 180;

export class Environment {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.time = 0.35;          // fração do dia (0 = meia-noite, 0.5 = meio-dia)
    this.timeSpeed = 1 / 600;  // 10 minutos reais = 1 dia
    this.fixedTime = false;
    this.overcast = 0;         // 0..1 (escurecimento, tempestade)
    this.darkness = 0;         // trevas ao meio-dia (Mt 27:45)
    this.sunDir = new THREE.Vector3();

    this.sky = new Sky();
    this.sky.scale.setScalar(4500);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 6;
    u.rayleigh.value = 1.4;
    u.mieCoefficient.value = 0.006;
    u.mieDirectionalG.value = 0.85;
    scene.add(this.sky);

    this.stars = this.makeStars();
    scene.add(this.stars);

    this.hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b5a3f, 0.6);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target);

    this.moon = new THREE.DirectionalLight(0x9fb4e0, 0);
    scene.add(this.moon, this.moon.target);

    scene.fog = new THREE.FogExp2(0xc9b99a, 0.004);
    this.baseFog = 0.004;
    this.fogTint = new THREE.Color(0xd9c7a2);
    this.vision = null; // modo "visão" (Apocalipse) substitui o céu
  }

  makeStars() {
    const n = 2500, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random(), v = Math.random() * 0.95;
      const th = u * Math.PI * 2, ph = Math.acos(1 - v);
      const r = 3000;
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const w = 0.7 + Math.random() * 0.3;
      col[i * 3] = w; col[i * 3 + 1] = w; col[i * 3 + 2] = w + Math.random() * 0.2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false });
    return new THREE.Points(g, m);
  }

  configure(cfg = {}) {
    this.fixedTime = cfg.fixedTime ?? false;
    if (cfg.time !== undefined) this.time = cfg.time;
    this.baseFog = cfg.fog ?? 0.004;
    this.fogTint.set(cfg.fogColor ?? 0xd9c7a2);
    this.overcast = cfg.overcast ?? 0;
    this.darkness = 0;
    this.vision = cfg.vision ?? null;
    this.sky.visible = !this.vision;
    if (this.vision) {
      this.scene.background = new THREE.Color(this.vision.background);
      this.stars.visible = !!this.vision.stars;
    } else {
      this.scene.background = null;
    }
  }

  // Direção solar aproximada para a latitude do Levante (equinócio deslocado para a primavera).
  computeSun(t) {
    const hourAngle = (t - 0.5) * Math.PI * 2;
    const decl = 8 * Math.PI / 180;
    const alt = Math.asin(Math.sin(LATITUDE) * Math.sin(decl) + Math.cos(LATITUDE) * Math.cos(decl) * Math.cos(hourAngle));
    const az = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(LATITUDE) - Math.tan(decl) * Math.cos(LATITUDE));
    this.sunDir.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt));
    return alt;
  }

  update(dt, focus) {
    if (!this.fixedTime) this.time = (this.time + dt * this.timeSpeed) % 1;
    const alt = this.computeSun(this.time);
    const day = smoothstep(-0.12, 0.25, Math.sin(alt));
    const dusk = smoothstep(0.35, 0.0, Math.abs(Math.sin(alt))) * smoothstep(-0.2, 0.05, Math.sin(alt));
    const dark = clamp(this.overcast * 0.7 + this.darkness, 0, 1);

    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir);
    u.rayleigh.value = lerp(1.4, 4, this.overcast) * (1 - this.darkness * 0.9);
    u.turbidity.value = lerp(6, 18, this.overcast);
    this.renderer.toneMappingExposure = lerp(0.42, 0.55, day) * (1 - dark * 0.75) + (this.vision ? 0.4 : 0);

    // Sol segue o jogador para manter a resolução de sombra
    this.sun.position.copy(focus).addScaledVector(this.sunDir, 120);
    this.sun.target.position.copy(focus);
    this.sun.intensity = 2.6 * day * (1 - dark * 0.85);
    this.sun.color.setRGB(1, lerp(0.55, 0.95, day - dusk * 0.5), lerp(0.3, 0.85, day - dusk * 0.6));
    this.sun.castShadow = day > 0.05;

    const night = 1 - day;
    this.moon.position.copy(focus).add(new THREE.Vector3(-40, 80, 30));
    this.moon.target.position.copy(focus);
    this.moon.intensity = night * 1.4;
    this.hemi.intensity = lerp(0.45, 0.75, day) * (1 - dark * 0.6);
    this.hemi.color.setRGB(lerp(0.35, 0.8, day), lerp(0.42, 0.88, day), lerp(0.7, 1.0, day));

    this.stars.visible = !this.vision ? night > 0.2 : !!this.vision.stars;
    this.stars.material.opacity = this.vision ? 1 : night;
    this.stars.position.copy(focus);

    if (this.vision) {
      this.scene.fog.color.set(this.vision.fogColor ?? this.vision.background);
      this.scene.fog.density = this.vision.fog ?? 0.006;
      this.renderer.toneMappingExposure = this.vision.exposure ?? 0.7;
      this.sun.intensity = this.vision.sun ?? 2;
      this.sun.color.set(this.vision.sunColor ?? 0xffffff);
      this.hemi.intensity = this.vision.hemi ?? 0.8;
      this.sun.castShadow = true;
      return;
    }
    const fogDay = this.fogTint.clone();
    const fogNight = new THREE.Color(0x0d1220);
    const fogDusk = new THREE.Color(0xd98a55);
    const c = fogNight.clone().lerp(fogDay, day).lerp(fogDusk, dusk * 0.5);
    c.lerp(new THREE.Color(0x3a3a40), this.overcast * 0.6).multiplyScalar(1 - this.darkness * 0.85);
    this.scene.fog.color.copy(c);
    this.scene.fog.density = this.baseFog * (1 + this.overcast * 2.5 + this.darkness * 2);
  }
}
