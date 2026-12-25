// Céu físico (Rayleigh/Mie), ciclo dia/noite pela latitude de Jerusalém (~31,8° N),
// sol direcional com sombras em cascata simples que acompanham o jogador, e névoa atmosférica.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { clamp, lerp, smoothstep } from '../core/Noise.js';
import { coresDoCeu } from '../core/Luz.js';
import { nuvens } from './Ruido.js';

const NIGHT = new THREE.Color(0x0d1220), DUSK = new THREE.Color(0xd98a55), STORM = new THREE.Color(0x3a3a40), HAZE = new THREE.Color(0xc3cbd0), BOUNCE = new THREE.Color(0x6b5a3f), BOUNCE2 = new THREE.Color(0xa88d66), MOON = new THREE.Vector3(-40, 80, 30).normalize(), LUAR = new THREE.Color(0x9fb4e0), CLARAO = new THREE.Color(0xd8e4ff);
const LATITUDE = 31.8 * Math.PI / 180, VIRADA = 0.16;      // fração do dia em que a lâmpada passa de sol a lua

export class Environment {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.time = 0.35;          // fração do dia (0 = meia-noite, 0.5 = meio-dia)
    this.timeSpeed = 1 / 600;  // 10 minutos reais = 1 dia
    this.fixedTime = false;
    this.overcast = 0;         // 0..1 (escurecimento, tempestade)
    this.darkness = 0;         // trevas ao meio-dia (Mt 27:45)
    this.sombra = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 0, 1), C: null };      // eixos e centro da área com sombra, para quem escolhe o que entra nela
    this.sunDir = new THREE.Vector3(); this.sunColor = new THREE.Color(); this._haze = new THREE.Color(); this.look = 0;

    this.sky = new Sky();
    this.sky.scale.setScalar(4500); this.sky.renderOrder = 10;      // por último: só pinta onde não há nada na frente
    const u = this.sky.material.uniforms;
    u.turbidity.value = 6;
    u.rayleigh.value = 1.4;
    u.mieCoefficient.value = 0.006;
    u.mieDirectionalG.value = 0.85;
    // uLook: céu menos estourado e mais azul (0 = céu original)
    u.uLook = { value: 0 };
    this.sky.material.fragmentShader = this.sky.material.fragmentShader.replace('void main() {', 'uniform float uLook;\nvoid main() {').replace('gl_FragColor = vec4( retColor, 1.0 );', `float cimo = smoothstep(-.02, .55, direction.y); retColor *= mix(vec3(1.), mix(vec3(.62, .68, .74), vec3(.26, .42, .70), cimo), uLook); gl_FragColor = vec4( retColor, 1.0 );`);
    scene.add(this.sky);

    // Reflexos: mapa de ambiente (PMREM) gerado a partir do próprio céu, recalculado
    // conforme o sol se move — água, mármore e ouro refletem o céu do momento.
    this.pmrem = new THREE.PMREMGenerator(renderer); const tam = this.pmrem._setSize; this.pmrem._setSize = function () { tam.call(this, 128); };      // o céu é liso: metade do tamanho, um quarto do custo
    this.envScene = new THREE.Scene();
    this.envSky = new Sky();
    this.envSky.material = this.sky.material;
    this.envSky.scale.setScalar(50);
    this.envScene.add(this.envSky);
    this.envRT = null;
    this.envTime = -1;
    this.envTimer = 0;
    scene.environmentIntensity = 0.55;

    // Camada de nuvens procedurais (FBM no shader), tingida pela cor do sol
    this.clouds = this.makeClouds();
    scene.add(this.clouds);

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

    this.raio = 0;             // clarão de relâmpago, 0..1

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

  makeClouds() {
    const geo = new THREE.SphereGeometry(2800, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
      uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Color(1, 1, 1) }, uDay: { value: 1 }, uCover: { value: 0.45 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uNuvem: { value: nuvens() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir; uniform float uTime; uniform vec3 uSun; uniform float uDay; uniform float uCover; uniform vec3 uSunDir;
        uniform sampler2D uNuvem; float fbm(vec2 p){ return texture2D(uNuvem, p * .0625).r; }          // cinco camadas de ruído já somadas numa textura que se repete
        void main(){
          if (vDir.y < 0.02) discard;
          vec2 uv = vDir.xz / (vDir.y + 0.15) * 1.6 + vec2(uTime * 0.012, uTime * 0.004);
          float c = fbm(uv);
          float d = smoothstep(1.0 - uCover, 1.0 - uCover + 0.35, c);
          float shade = fbm(uv + vec2(0.08, 0.05));
          float lit = clamp(0.55 + (c - shade) * 3.0, 0.3, 1.2);
          float sunGlow = pow(max(dot(normalize(vDir), uSunDir), 0.0), 8.0);
          vec3 col = mix(vec3(0.16, 0.18, 0.24), vec3(1.0), uDay) * lit * mix(vec3(1.0), uSun, 0.6) + uSun * sunGlow * 0.6 * uDay;
          float horizon = smoothstep(0.02, 0.25, vDir.y);
          gl_FragColor = vec4(col, d * horizon * 0.92);
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = -1;
    m.frustumCulled = false;
    return m;
  }

  updateEnvMap(force = false) {
    if (this.vision) {
      if (!force) return;
      const s = new THREE.Scene();
      s.background = new THREE.Color(this.vision.fogColor ?? this.vision.background);
      this.trocaMapa(this.pmrem.fromScene(s, 0.04)); coresDoCeu(null, s.background);
      return;
    }
    if (!force && Math.abs(this.time - this.envTime) < (this.poupa ? 0.045 : 0.02)) return;
    this.envTime = this.time; coresDoCeu(this.sky.material.uniforms);
    this.trocaMapa(this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100));
  }
  // Troca só a textura por dentro. Com um objeto novo, o three refaria a conta do programa de todos os materiais, um engasgo a cada troca
  trocaMapa(novo) {
    const P = this.renderer.properties; if (!this.envRT) { this.envRT = novo; this.scene.environment = novo.texture; return; }
    const a = P.get(this.envRT.texture), b = P.get(novo.texture), t = a.__webglTexture; a.__webglTexture = b.__webglTexture; b.__webglTexture = t; novo.dispose(); this.scene.environment = this.envRT.texture;
  }

  configure(cfg = {}) {
    this.look = 0; this.lookAmb = cfg.ambiente ?? 0.36;
    this.fixedTime = cfg.fixedTime ?? false;
    if (cfg.time !== undefined) this.time = cfg.time;
    this.baseFog = cfg.fog ?? 0.004;
    this.timeSpeed = cfg.timeSpeed ?? 1 / 600;
    this.exposure = cfg.exposure ?? 1;
    this.raioSombra = cfg.shadowRange ?? 45; this.areaSombra();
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
    this.clouds.visible = !this.vision;
    this.baseCover = cfg.clouds ?? 0.42;
    this.clouds.material.uniforms.uCover.value = this.baseCover;
    this.envTime = -1;
    this.pendingEnv = true;
  }

  // Metade do lado da área com sombra. O nível baixo usa uma área menor, com o mesmo mapa: menos objetos e sombra mais nítida
  areaSombra(teto = this.tetoSombra ?? Infinity) {
    this.tetoSombra = teto; const R = this.R = Math.min(this.raioSombra ?? 45, teto), sc = this.sun.shadow.camera;
    if (sc.right !== R) { sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.updateProjectionMatrix(); }
  }
  // Centro da área: à frente de quem olha, e sempre num ponto inteiro do mapa, para a borda da sombra não tremer quando se anda
  centroSombra(foco, d, out) {
    this.sombra.X.set(d.z, 0, -d.x).normalize(); this.sombra.Y.crossVectors(d, this.sombra.X);
    const R = this.R, e = this.camera?.matrixWorld.elements; out.copy(foco); if (e) { const l = Math.hypot(e[8], e[10]) || 1, a = R * 0.5; out.x -= e[8] / l * a; out.z -= e[10] / l * a; }
    const { X, Y } = this.sombra, t = 2 * R / this.sun.shadow.mapSize.x, a = out.dot(X), b = out.dot(Y);
    return out.addScaledVector(X, Math.round(a / t) * t - a).addScaledVector(Y, Math.round(b / t) * t - b);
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
    const day = this.day = smoothstep(-0.12, 0.25, Math.sin(alt));
    const dusk = smoothstep(0.35, 0.0, Math.abs(Math.sin(alt))) * smoothstep(-0.2, 0.05, Math.sin(alt));
    const dark = clamp(this.overcast * 0.7 + this.darkness, 0, 1);

    const L = this.vision ? 0 : this.look ?? 0;                      // luz da amostra (js/world/Amostra.js), 0 fora dela
    if (Math.abs(L - (this.lookEnv ?? 0)) > 0.3) { this.lookEnv = L; this.envTime = -1; }
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir);
    u.rayleigh.value = lerp(lerp(1.4, 2.1, L), 4, this.overcast) * (1 - this.darkness * 0.9);
    u.turbidity.value = lerp(lerp(6, 2.6, L), 18, this.overcast); u.mieCoefficient.value = lerp(0.006, 0.0035, L); u.uLook.value = L * day * (1 - this.overcast);
    this.renderer.toneMappingExposure = this.exposure * lerp(0.42, lerp(0.55, 0.6, L), day) * (1 - dark * 0.75) + (this.vision ? 0.4 : 0);

    // Sol segue o jogador para manter a resolução de sombra
    // Uma lâmpada só faz o sol e, depois do crepúsculo, a lua. São duas luzes a menos em cada pixel, e a sombra nunca liga nem desliga:
    // isso obrigaria a refazer todos os shaders no meio do jogo. Na virada as duas estão fracas, e a luz do céu cobre a diferença.
    const night = 1 - day, sol = lerp(2.6, 3.5, L) * day * (1 - dark * 0.85), lua = night * 2.6, dia = day > VIRADA, forca = dia ? sol * smoothstep(VIRADA, 0.5, day) : lua * smoothstep(VIRADA, 0.04, day);
    const d = dia ? this.sunDir : MOON, c0 = this.centroSombra(focus, d, this.sun.target.position); this.sun.position.copy(c0).addScaledVector(d, 120);
    this.sun.intensity = forca; this.sun.shadow.intensity = dia ? 1 : 0.55;
    this.sunColor.setRGB(1, lerp(0.55, 0.95, day - dusk * 0.5), lerp(0.3, 0.85, day - dusk * 0.6)); this.sun.color.copy(dia ? this.sunColor : LUAR);

    this.hemi.groundColor.copy(BOUNCE).lerp(BOUNCE2, L * day);
    this.hemi.intensity = lerp(0.95, lerp(0.75, 1.3, L), day) * (1 - dark * 0.6) + Math.max(0, sol + lua - forca) * 0.32;
    this.hemi.color.setRGB(lerp(0.35, 0.8, day), lerp(0.42, 0.88, day), lerp(0.7, 1.0, day));
    if (this.raio) { this.hemi.color.lerp(CLARAO, this.raio); this.hemi.intensity += this.raio * 4; }

    this.stars.visible = !this.vision ? night > 0.2 : !!this.vision.stars;
    this.stars.material.opacity = this.vision ? 1 : night;
    this.stars.position.copy(focus);
    const cu = this.clouds.material.uniforms;
    cu.uTime.value += dt;
    cu.uSun.value.copy(this.sunColor);
    cu.uDay.value = day * (1 - dark * 0.7);
    cu.uSunDir.value.copy(this.sunDir);
    cu.uCover.value += ((this.baseCover ?? 0.42) + this.overcast * 0.5 - cu.uCover.value) * Math.min(1, dt * 0.5);
    this.clouds.position.copy(focus);
    this.scene.environmentIntensity = (this.vision ? 0.15 : lerp(0.22, this.lookAmb, L)) * (1 - dark * 0.8) * (0.35 + 0.65 * day);
    this.envTimer -= dt;
    if (!this.quiet && (this.pendingEnv || this.envTimer <= 0)) { this.updateEnvMap(this.pendingEnv); this.pendingEnv = false; this.envTimer = 1.5; }

    if (this.vision) {
      this.scene.fog.color.set(this.vision.fogColor ?? this.vision.background);
      this.scene.fog.density = this.vision.fog ?? 0.006;
      this.renderer.toneMappingExposure = this.vision.exposure ?? 0.7;
      this.sun.intensity = this.vision.sun ?? 2;
      this.sun.color.set(this.vision.sunColor ?? 0xffffff);
      this.hemi.intensity = this.vision.hemi ?? 0.8;
      this.sun.shadow.intensity = 1;
      return;
    }
    const c = this.scene.fog.color.copy(NIGHT).lerp(this._haze.copy(this.fogTint).lerp(HAZE, L * 0.6), day).lerp(DUSK, dusk * 0.5);
    c.lerp(STORM, this.overcast * 0.6).multiplyScalar(1 - this.darkness * 0.85);
    this.scene.fog.density = this.baseFog * (1 + this.overcast * 2.5 + this.darkness * 2);
  }
}
