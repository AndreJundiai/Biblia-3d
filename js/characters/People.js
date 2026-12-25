// Pessoas feitas no Blender (assets/characters) com animações de esqueleto (assets/animations).
//
//   Actor   uma pessoa em cena: esqueleto, mistura de animações, pés no chão, mãos, olhar, cajado
//   Cast    carrega os arquivos e decide quem, entre todos por perto, aparece com modelo completo
//
// Quem está longe continua sendo a figura instanciada de Humanoid.js (milhares numa só chamada de desenho). Se os
// arquivos não carregarem, o jogo segue inteiro com as figuras instanciadas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { textures } from '../world/Materials.js';
import { POSE, HAND, figures } from './Humanoid.js';
import { liso } from '../world/Lotes.js';
import { junta } from '../core/Juncao.js';
import { soSombra, sombras } from '../core/Sombra.js';

const BASE = new URL('../../assets/', import.meta.url).href;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp, step01 = THREE.MathUtils.smoothstep;
const B = n => 'mixamorig' + n;

export function clothMaterial({ robe = 0xd8ccb0, hood = 0xd8ccb0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, vertexColors: true, name: 'Tecido', side: THREE.DoubleSide });
  const u = m.userData.tint = { robe: { value: new THREE.Color(robe) }, hood: { value: new THREE.Color(hood) }, wet: wetness, weave: { value: textures().cloth } };
  m.onBeforeCompile = sh => {
    sh.uniforms.uRobe = u.robe; sh.uniforms.uHood = u.hood; sh.uniforms.uWet = u.wet; sh.uniforms.uWeave = u.weave;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nvarying float vSlot; varying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlot = uv1.x; vRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRobe; uniform vec3 uHood; uniform float uWet; uniform sampler2D uWeave; varying float vSlot; varying vec3 vRest;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vSlot > .5 && vSlot < 2.5) {
          bool robe = vSlot < 1.5; vec3 c = robe ? uRobe : uHood;
          c *= .86 + .14 * texture2D(uWeave, vec2(vRest.x + vRest.z, vRest.y) * 9.).rgb;
          if (robe) c *= mix(1., .55, step(abs(vRest.y - .5), .012) * .7);
          c *= .82 + .18 * smoothstep(.05, .7, vRest.y);
          c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .58) * 1.1 + .014;             // corante natural: nada de cor pura
          diffuseColor.rgb *= c * (1. - .4 * uWet);
        }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (vSlot > 3.5) { metalnessFactor = .85; roughnessFactor = .38; }\nroughnessFactor = mix(roughnessFactor, .55, uWet * .6);');
  };
  m.customProgramCacheKey = () => 'tecido';
  return m;
}
export const wetness = { value: 0 };   // 0 seco · 1 encharcado (chuva)

// ------------------------------------------------------------------ Quem usa qual modelo
export function modelFor(look, i = 0) {
  if (look.model) return look.model;
  if (look.armor) return 'soldado';
  const k = Math.abs(Math.floor(i));
  if (look.face === 'woman') return ['mulher_a', 'mulher_b', 'mulher_a', 'mulher_c'][k % 4];
  if (look.face === 'elder') return 'anciao';
  if (look.face === 'youth') return look.long ? 'homem_d' : k % 2 ? 'jovem' : 'homem_a';
  if (look.long) return look.hood != null || look.mantle ? 'homem_b' : 'homem_d';
  return look.hood != null && look.cover !== 0 ? 'homem_c' : 'homem_a';
}

// Postura do jogo -> clipe
const CLIP = {
  [POSE.KNEEL]: 'pray', [POSE.RIDE]: 'ride', [POSE.TALK]: 'talk', [POSE.PRAISE]: 'praise', [POSE.SIT]: 'sit', [POSE.DRIVE]: 'drive', [POSE.DRIVE_STAND]: 'drive_stand',
  [POSE.READ]: 'read', [POSE.WORK]: 'work', [POSE.SIT_GROUND]: 'sit_ground', [POSE.ROW]: 'row', [POSE.POINT]: 'point', [POSE.WAVE]: 'wave', [POSE.LOOK]: 'look', [POSE.LIE]: 'lie', [POSE.STARTLE]: 'startle',
};
const ONCE = new Set(['jump', 'land', 'knockdown', 'getup', 'hit', 'startle', 'strike', 'strike_alto', 'mount', 'dismount', 'sit_down', 'kneel_down', 'point', 'wave', 'turn_left', 'turn_right']);
const UPPER = /Spine1|Spine2|Neck|Head|Shoulder|Arm|Hand/;
const FAST = new Set(['strike', 'strike_alto', 'hit', 'knockdown', 'jump', 'startle']);

// ------------------------------------------------------------------ Uma pessoa
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _q = Q(), _q2 = Q(), _q3 = Q(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

export class Actor {
  constructor(cast, name, look = {}) {
    const src = cast.models[name];
    Object.assign(this, { cast, name, src, look });
    this.root = cloneSkinned(src.scene);
    this.root.userData.actor = this;
    this.bones = {}; this.lods = [[], []];
    let sk = null;
    this.cloth = clothMaterial(look);
    this.root.traverse(o => {
      if (o.isBone) this.bones[o.name.replace('mixamorig', '')] = o;
      if (!o.isSkinnedMesh) return;
      sk ||= o.skeleton; o.skeleton = sk;                       // um esqueleto só para pele, roupa e níveis de detalhe
      o.boundingSphere = src.sphere;
      o.receiveShadow = true;
      const lod = +(/LOD(\d)/.exec(o.name) || /LOD(\d)/.exec(o.parent.name) || [0, 0])[1];
      this.lods[lod].push(o);
      if (o.material.name === 'Tecido') o.material = this.cloth;
      else o.material = cast.skin(name, look.tone ?? 1);
    });
    const l1 = this.lods[1].length ? this.lods[1] : this.lods[0]; src.sombra ||= junta(l1.map(o => ({ g: o.geometry })), { osso: true, so: true });   // pele e roupa, malha leve, um desenho só na sombra
    this.sombra = new THREE.SkinnedMesh(src.sombra, liso('pele')); this.sombra.bind(sk, l1[0].bindMatrix); this.sombra.boundingSphere = src.sphere; l1[0].parent.add(soSombra(this.sombra));
    this.hip = src.hip;
    this.mixer = new THREE.AnimationMixer(this.root);
    this.actions = {}; this.w = {}; this.want = {};
    this.phase = Math.random(); this.v = 0; this.seed = Math.random();
    this.once = null; this.onceT = 0; this.last = ''; this.idleClip = 'idle'; this.idleT = 3 + Math.random() * 9;
    this.lookYaw = this.lookPitch = 0; this.lookAt = null; this.staffK = 0; this.foot = [0, 0]; this.drop = 0;
    this.setLod(0);
    this.setGear(look);
    this.setLook(look);
  }
  setLook(look) {
    this.look = look;
    this.cloth.userData.tint.robe.value.set(look.armor ? 0x8a2418 : look.robe ?? 0xd8ccb0);
    this.cloth.userData.tint.hood.value.set(look.hood ?? look.robe ?? 0xd8ccb0);
  }
  setLod(k) { if (this.lod === k) return; this.lod = k; this.lods.forEach((l, i) => l.forEach(m => { m.visible = i === k || !this.lods[k].length; })); }
  setGear(look) {
    const kind = look.armor ? HAND.SPEAR : look.hand ?? 0;
    if (kind) { this.staff = gear(kind); this.staff.matrixAutoUpdate = false; this.root.add(this.staff); }
    this.staffKind = kind;
    if (look.armor) { this.shield = gear('escudo'); this.bones.LeftForeArm.add(this.shield); }
    if (look.jar) this.setJar(true);
  }
  setJar(on) { if (on && !this.jar) { this.jar = gear('cantaro'); this.root.add(this.jar); } if (this.jar) this.jar.visible = on; }
  setScroll(on) { if (on && !this.scroll) { this.scroll = gear('rolo'); this.root.add(this.scroll); } if (this.scroll) this.scroll.visible = on; }

  action(n) {
    let a = this.actions[n];
    if (a) return a;
    const c = this.cast.clip(this.name, n);
    if (!c) return null;
    a = this.actions[n] = this.mixer.clipAction(c);
    a.setEffectiveWeight(0);
    if (ONCE.has(n)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
    this.w[n] = 0;
    return a;
  }
  // Toca um clipe de uma vez só (golpe, queda, montar…). hold: segura o último quadro.
  play(n, { speed = 1, hold = false, upper = false } = {}) {
    const a = this.action(n);
    if (!a) return 0;
    a.reset(); a.timeScale = speed; a.play(); a.setEffectiveWeight(this.w[n]);
    const len = a.getClip().duration / speed;
    if (upper) { this.over = n; this.overT = len; } else { this.once = n; this.onceT = hold ? Infinity : len; }
    return len;
  }
  stopOnce() { this.once = null; }

  // s: { v, dir (1 frente, -1 trás), pose, air, vy, crouch, down, turn (rad/s), carry, flee, old }
  update(dt, s) {
    const want = this.want;
    for (const k in want) want[k] = 0;
    const size = this.hip * (s.size ?? 1), ch = this.cast.meta;
    this.v += (s.v - this.v) * Math.min(1, dt * 12);
    const v = this.v;
    // queda e volta
    if (s.down && !this.isDown) { this.isDown = true; this.play('knockdown', { hold: true }); }
    else if (!s.down && this.isDown) { this.isDown = false; this.play('getup', { speed: 1.25 }); }
    // pulo, queda livre e pouso
    if (s.air && !this.inAir) { this.inAir = true; if (s.vy > 2) this.play('jump', { speed: 1.5 }); else this.once = null; }
    else if (!s.air && this.inAir) { this.inAir = false; if (v < 3.5) this.play('land', { speed: v > 1 ? 1.7 : 1.1 }); }
    if (this.once) { this.onceT -= dt; if (this.onceT <= 0) this.once = null; else if (v > 1.2 && this.once === 'land') this.once = null; }

    const clip = CLIP[s.pose];
    if (this.once) want[this.once] = 1;
    else if (s.air) want.fall = 1;
    else if (clip && (v < 0.35 || s.pose === POSE.RIDE || s.pose === POSE.DRIVE || s.pose === POSE.DRIVE_STAND || s.pose === POSE.ROW)) {
      if (s.pose === POSE.RIDE && s.gallop > 0) { want.gallop = Math.min(1, s.gallop); want.ride = 1 - want.gallop; } else want[s.pose === POSE.TALK && this.seed > 0.5 ? 'talk2' : clip] = 1;
    } else this.locomotion(dt, v, s, size, want, ch);
    if (this.over) { this.overT -= dt; if (this.overT <= 0) this.over = null; else want[this.over] = 12; } // só o tronco, por cima do resto

    // pesos: sobem e descem na mesma velocidade, então a soma fica perto de 1
    for (const n in want) {
      if (!want[n] && !this.w[n]) continue;
      const a = this.action(n); if (!a) continue;
      const rate = FAST.has(n) || FAST.has(this.once) ? 14 : n === this.over ? 10 : 6;
      if (want[n] > 0 && this.w[n] <= 0.001 && !this.loco?.has(n) && !ONCE.has(n)) { a.reset(); a.time = this.seed * a.getClip().duration; }
      const goal = want[n], big = Math.max(1, goal, this.w[n] > 1.5 ? 12 : 1);
      this.w[n] += clamp(goal - this.w[n], -rate * big * dt, rate * big * dt);
      if (this.fresh) this.w[n] = goal;
      if (this.w[n] > 0.001) { a.enabled = true; a.setEffectiveWeight(this.w[n]); if (!a.isRunning() && !(a.paused && ONCE.has(n))) a.play(); } else { this.w[n] = 0; a.setEffectiveWeight(0); a.stop(); }
    }
    this.fresh = false;
    if (s.beat != null) for (const n of ['ride', 'gallop']) if (this.w[n] > 0) { const a = this.actions[n]; a.time = ((s.beat / (Math.PI * 2)) % 1 + 1) % 1 * a.getClip().duration; }
    this.mixer.update(dt);
  }

  // Parado, andando, correndo: a fase do passo avança pelo comprimento da passada, então o pé não escorrega
  locomotion(dt, v, s, size, want, meta) {
    this.loco ||= new Set(['walk', 'walk_old', 'walk_woman', 'walk_back', 'run', 'sprint', 'flee', 'crouch_walk', 'carry']);
    const walk = s.crouch ? 'crouch_walk' : s.dir < 0 ? 'walk_back' : s.carry ? 'carry' : this.name === 'anciao' || this.name === 'mulher_c' ? 'walk_old' : this.src.woman ? 'walk_woman' : 'walk';
    const seq = s.crouch || s.dir < 0 ? [walk] : s.flee ? [walk, 'flee'] : [walk, 'run', 'sprint'];
    const speed = n => (meta[n]?.v || 1) * size, dur = n => meta[n]?.dur || 1;
    const go = step01(v, 0.12, 0.55);
    let i = 0; while (i < seq.length - 1 && v > speed(seq[i + 1])) i++;
    let a = seq[i], b = seq[i + 1] ?? a, t = a === b ? 0 : clamp((v - speed(a)) / (speed(b) - speed(a)), 0, 1);
    if (i === 0 && a !== b) t = step01(t, 0.18, 0.72);                    // entre passo e trote não há meio-termo longo
    want[a] = (want[a] ?? 0) + go * (1 - t); if (b !== a) want[b] = (want[b] ?? 0) + go * t;
    const stride = (speed(a) * dur(a)) * (1 - t) + (speed(b) * dur(b)) * t;
    this.phase = (this.phase + dt * v / Math.max(0.2, stride)) % 1;
    for (const n of this.loco) if (this.w[n] > 0 || want[n] > 0) { const q = this.action(n); if (q) { q.timeScale = 0; q.time = this.phase * q.getClip().duration; } }
    if (go < 1) {
      const turn = Math.abs(s.turn ?? 0) > 1.4 && v < 0.3;
      if (turn) want[s.turn > 0 ? 'turn_left' : 'turn_right'] = 1 - go;
      else {
        this.idleT -= dt;
        if (this.idleT < 0) { this.idleT = 6 + Math.random() * 12; const r = Math.random(); this.idleClip = this.staffKind ? (r < 0.7 ? 'idle' : 'look') : r < 0.45 ? 'idle' : r < 0.65 ? 'idle_hip' : r < 0.85 ? 'idle_arms' : 'look'; }
        want[s.idle ?? this.idleClip] = 1 - go;
      }
    }
  }

  // Depois da animação: pés no terreno, olhar, cajado na mão. near: faz os ajustes finos
  late(dt, { ground = null, near = true, swing = 0, reins = null } = {}) {
    const bn = this.bones;
    if (near && this.lookAt) {
      this.root.updateWorldMatrix(true, false);
      _a.copy(this.lookAt); this.root.worldToLocal(_a); _a.y -= this.hip * 1.62;
      const yaw = Math.atan2(_a.x, _a.z), ok = Math.abs(yaw) < 1.9;
      this.aim(ok ? clamp(yaw, -1.15, 1.15) : 0, ok ? clamp(-Math.atan2(_a.y, Math.hypot(_a.x, _a.z)), -0.4, 0.5) : 0, dt);
    } else this.aim(0, 0, dt);
    if (Math.abs(this.lookYaw) + Math.abs(this.lookPitch) > 0.01) {
      _q.setFromEuler(_eu.set(this.lookPitch * 0.4, this.lookYaw * 0.4, 0, 'YXZ')); bn.Neck.quaternion.premultiply(_q);
      _q.setFromEuler(_eu.set(this.lookPitch * 0.6, this.lookYaw * 0.6, 0, 'YXZ')); bn.Head.quaternion.premultiply(_q);
    }
    if (near && ground) this.plant(dt, ground);
    if (this.staff) this.holdStaff(dt, swing);
    if (reins) { this.reach('Left', reins[0]); this.reach('Right', reins[1]); }
    if (this.scroll?.visible) { this.root.updateMatrixWorld(true); this.root.worldToLocal(bn.RightHand.getWorldPosition(_a)); this.root.worldToLocal(bn.LeftHand.getWorldPosition(_b)); this.scroll.position.addVectors(_a, _b).multiplyScalar(0.5).add(_c.set(0, 0.05, 0.05)); this.scroll.scale.x = clamp(Math.abs(_a.x - _b.x) / 0.34, 0.6, 1.5); }
    if (this.jar?.visible) { this.root.updateMatrixWorld(true); this.jar.position.copy(this.root.worldToLocal(bn.RightHand.getWorldPosition(_a))).add(_b.set(0.03, 0.02, 0)); }
  }
  aim(y, p, dt) { const k = Math.min(1, dt * 5); this.lookYaw += (y - this.lookYaw) * k; this.lookPitch += (p - this.lookPitch) * k; }

  // Pés sobre degraus e encostas: baixa o quadril até o pé mais baixo alcançar e dobra o outro joelho
  plant(dt, ground) {
    const bn = this.bones, root = this.root, k = Math.min(1, dt * 14), feet = ['Left', 'Right'];
    root.updateMatrixWorld(true);
    const y0 = _e.setFromMatrixPosition(root.matrixWorld).y;
    let low = 0;
    feet.forEach((l, i) => {
      const f = bn[l + 'Foot'].getWorldPosition(_a), g = clamp(ground(f.x, f.z) - y0, -0.45, 0.45);
      this.foot[i] += (g - this.foot[i]) * k; low = Math.min(low, this.foot[i]);
    });
    this.drop += (low - this.drop) * k;
    if (Math.abs(this.drop) + Math.abs(this.foot[0]) + Math.abs(this.foot[1]) < 0.012) return;
    const s = root.matrixWorld.getMaxScaleOnAxis();
    const at = feet.map(l => bn[l + 'Foot'].getWorldPosition(V()));
    bn.Hips.position.y += this.drop / s; bn.Hips.updateMatrixWorld(true);
    feet.forEach((l, i) => { at[i].y += this.foot[i]; this.ik(l + 'UpLeg', l + 'Leg', l + 'Foot', at[i], null, true); });
  }
  reach(side, p) { this.root.updateMatrixWorld(true); this.ik(side + 'Arm', side + 'ForeArm', side + 'Hand', p, _d.set(side === 'Left' ? 0.6 : -0.6, -1, -0.5)); }

  // Dois ossos até um ponto do mundo. Preserva o plano em que o membro já dobra (ou usa `pole`, no espaço da pessoa).
  ik(a, b, c, target, pole = null, keepFoot = false) {
    const A = this.bones[a], Bn = this.bones[b], C = this.bones[c];
    const pa = A.getWorldPosition(_a), pb = Bn.getWorldPosition(_b), pc = C.getWorldPosition(_c);
    const fq = keepFoot ? C.getWorldQuaternion(_q3) : null;
    const l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc), T = target;
    const dir = _x.subVectors(T, pa), L = clamp(dir.length(), 0.05, (l1 + l2) * 0.999); dir.normalize();
    const side = _y;
    if (pole) side.copy(pole).applyQuaternion(this.root.getWorldQuaternion(_q));
    else {
      _z.subVectors(pc, pa).normalize(); side.subVectors(pb, pa); side.addScaledVector(_z, -side.dot(_z));
      if (side.lengthSq() < 1e-6) side.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q));
    }
    side.addScaledVector(dir, -side.dot(dir)).normalize();
    const cs = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sn = Math.sqrt(1 - cs * cs);
    const knee = _k.copy(pa).addScaledVector(dir, cs * l1).addScaledVector(side, sn * l1), end = _n.copy(pa).addScaledVector(dir, L);
    turn(A, _y2.subVectors(pb, pa), _z.subVectors(knee, pa)); A.updateMatrixWorld(true);
    Bn.getWorldPosition(_b); C.getWorldPosition(_c);
    turn(Bn, _y2.subVectors(_c, _b), _z.subVectors(end, _b)); Bn.updateMatrixWorld(true);
    if (fq) { C.parent.getWorldQuaternion(_q2).invert(); C.quaternion.copy(_q2.multiply(fq)); C.updateMatrixWorld(true); }
  }

  // Cajado/lança: na mão direita, quase na vertical; no golpe acompanha o antebraço
  holdStaff(dt, swing) {
    const bn = this.bones, root = this.root, busy = this.once || this.w.ride > 0.5 || this.w.gallop > 0.5 || this.w.drive > 0.5 || this.w.drive_stand > 0.5 || this.w.pray > 0.5;
    this.staffK += ((busy || swing ? 0 : 1) - this.staffK) * Math.min(1, dt * 9);
    root.updateMatrixWorld(true);
    if (this.staffK > 0.02) {
      const h = this.hip, sw = this.v > 0.3 ? Math.sin(this.phase * Math.PI * 2) * 0.10 * Math.min(1, this.v / 1.4) : 0, run = step01(this.v, 2.2, 4);
      const p = root.localToWorld(_t.set(-0.33 * h, (1.08 + 0.03 * run) * h, (0.24 + sw + run * 0.06) * h)), now = bn.RightHand.getWorldPosition(_t2);
      this.ik('RightArm', 'RightForeArm', 'RightHand', now.lerp(p, this.staffK), _d.set(-0.5, -1, -0.6));
    }
    // palma da mão
    const hand = bn.RightHand; hand.updateWorldMatrix(true, false);
    _m.copy(root.matrixWorld).invert().multiply(hand.matrixWorld);
    _t.set(-0.05, -0.055, 0.02).applyMatrix4(_m);
    const arm = _q.setFromRotationMatrix(_m).multiply(_q2.setFromAxisAngle(_z.set(1, 0, 0), 1.45));
    const up = _q3.setFromEuler(_eu.set(0.05 + step01(this.v, 2.2, 5) * 0.75, 0, -0.05));
    up.slerp(arm, swing ? 1 : clamp(1 - this.staffK, 0, 1) * (this.w.ride > 0.5 || this.w.gallop > .5 ? 0.25 : 1));
    this.staff.matrix.compose(_t, up, _one); this.staff.matrixWorldNeedsUpdate = true;
  }
  dispose() { sombras.delete(this.sombra); this.mixer.stopAllAction(); this.root.removeFromParent(); this.cloth.dispose(); this.lods[0][0]?.skeleton.dispose(); }
}
const _eu = new THREE.Euler(), _x = V(), _y = V(), _y2 = V(), _z = V(), _k = V(), _n = V(), _t = V(), _t2 = V(), _one = new THREE.Vector3(1, 1, 1);
// Gira o osso no mundo de modo que a direção `from` vire `to`
function turn(bone, from, to) {
  _q.setFromUnitVectors(from.normalize(), to.normalize());
  bone.parent.getWorldQuaternion(_q2);
  bone.quaternion.premultiply(_q2.clone().invert().multiply(_q).multiply(_q2));
}

// ------------------------------------------------------------------ Objetos de mão
const gearCache = {}, TINTA = (c, u, v = 0) => ({ cor: new THREE.Color(c), u, v });
const COISA = { madeira: TINTA(0x4a3222, 0.8), ferro: TINTA(0x8a8d90, 0.4, 0.85), barro: TINTA(0xa8643c, 0.85), couro: TINTA(0x7a1c14, 0.6), latao: TINTA(0xb08a3c, 0.35, 0.9), papel: TINTA(0xe2cf9e, 0.9) };
// Cada objeto é uma malha só
function gear(kind) {
  const c = gearCache[kind] ||= (() => {
    const pecas = [], add = (g, t, dobra = false, m = undefined) => pecas.push({ g, tinta: COISA[t], dobra, m });
    if (kind === HAND.STAFF) {
      const p = []; for (let i = 0; i <= 10; i++) p.push(new THREE.Vector3(Math.sin(i * 1.7) * 0.008, -1.08 + i * 0.165, Math.cos(i * 1.3) * 0.008));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 20, 0.0165, 7), 'madeira'); add(new THREE.SphereGeometry(0.028, 8, 6).translate(p[10].x, 0.575, p[10].z), 'madeira');
    } else if (kind === HAND.SPEAR) { add(new THREE.CylinderGeometry(0.014, 0.016, 2.1, 7), 'madeira'); add(new THREE.ConeGeometry(0.03, 0.26, 4).scale(1, 1, 0.35).translate(0, 1.18, 0), 'ferro'); add(new THREE.CylinderGeometry(0.02, 0.012, 0.12, 6).translate(0, 1.03, 0), 'ferro'); }
    else if (kind === 'rolo') { add(new THREE.PlaneGeometry(0.3, 0.24, 1, 1).rotateX(-0.7), 'papel', true); for (const q of [-1, 1]) { add(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 8).rotateX(Math.PI / 2 - 0.7).translate(q * 0.15, 0.012, 0), 'papel'); add(new THREE.CylinderGeometry(0.008, 0.008, 0.33, 6).rotateX(Math.PI / 2 - 0.7).translate(q * 0.15, 0.012, 0), 'madeira'); } }
    else if (kind === 'escudo') { // scutum preso ao antebraço esquerdo
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 1.25, 0.72, 'ZYX')).setPosition(0.15, -0.12, 0.06);
      add(new THREE.CylinderGeometry(0.52, 0.52, 1.02, 14, 1, true, -0.62, 1.24).translate(0, 0, -0.36), 'couro', true, m); add(new THREE.SphereGeometry(0.085, 10, 8).scale(1, 1, 0.6).translate(0, 0, 0.17), 'latao', false, m); add(new THREE.BoxGeometry(0.03, 0.9, 0.012).translate(0, 0, 0.165), 'latao', false, m);
    } else if (kind === 'cantaro') add(new THREE.LatheGeometry([[0.001, 0], [0.09, 0.01], [0.15, 0.12], [0.16, 0.22], [0.12, 0.34], [0.06, 0.4], [0.06, 0.46], [0.085, 0.49]].map(q => new THREE.Vector2(...q)), 14), 'barro');
    const o = new THREE.Mesh(junta(pecas), liso()); o.castShadow = o.receiveShadow = true; return o;
  })();
  return c.clone();
}

// ------------------------------------------------------------------ Elenco
export const AMOUNT = { baixa: 5, media: 10, alta: 18, ultra: 30 };

export class Cast {
  constructor() { this.models = {}; this.ready = false; this.free = []; this.busy = []; this.max = AMOUNT.alta; this.t = 0; this.skins = {}; this.clips = {}; this.frame = 0; this.shown = 0; }

  async load(onProgress) {
    const L = /* <img>: há páginas que bloqueiam fetch de blob: */ new GLTFLoader().register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'imagem' }; }).setMeshoptDecoder(MeshoptDecoder), get = async f => (await fetch(BASE + f)).json();
    const list = await get('characters/lista.json'), names = Object.keys(list); let done = 0;
    const tick = () => onProgress?.(++done / (names.length + 1));
    const own = Promise.all([L.loadAsync(BASE + 'animations/pessoas.glb'), get('animations/pessoas.json')]).then(r => { tick(); return r; });
    // Clipes do Mixamo, se você importou os seus (docs/mixamo.md); indice.json diz se existem
    const idx = await get('animations/indice.json').catch(() => ({}));
    const mix = idx.mixamo ? Promise.all([L.loadAsync(BASE + 'animations/mixamo.glb'), get('animations/mixamo.json')]).catch(() => null) : null;
    await Promise.all(names.map(async n => {
      const g = await L.loadAsync(`${BASE}characters/${n}.glb`), s = g.scene; let hips = null, skin = null;
      s.traverse(o => { if (o.name === B('Hips')) hips = o; if (o.isMesh && o.material.name !== 'Tecido') skin = o.material; if (o.isMesh) { o.geometry.userData.shared = true; } });
      if (!hips) throw new Error(n + ': sem esqueleto');
      this.models[n] = { scene: s, hip: hips.position.y, skin, woman: list[n].mulher, sphere: new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7) };
      skin.userData.shared = true; tick();
    }));
    const [g, meta] = await own; this.meta = meta; this.source = {};
    for (const c of g.animations) this.source[c.name] = c;
    const m = await mix; if (m) { for (const c of m[0].animations) this.source[c.name] = c; Object.assign(this.meta, m[1]); }
    for (const k in this.source) this.source[k].tracks = this.source[k].tracks.filter(t => t.name.endsWith('.quaternion') || t.name === B('Hips.position'));
    // golpe só com o tronco, para bater andando
    const st = this.source.strike; if (st) this.source.strike_alto = new THREE.AnimationClip('strike_alto', st.duration, st.tracks.filter(t => UPPER.test(t.name)));
    this.ready = true;
    return this;
  }
  // Clipe na medida do corpo: só o deslocamento do quadril depende da altura
  clip(model, n) {
    const k = model + n, src = this.source[n]; if (!src) return null;
    return this.clips[k] ||= new THREE.AnimationClip(n, src.duration, src.tracks.map(t => { if (!t.name.endsWith('.position')) return t; const c = t.clone(), h = this.models[model].hip; for (let i = 0; i < c.values.length; i++) c.values[i] *= h; return c; }));
  }
  skin(name, tone) {
    const t = Math.round(tone * 10) / 10;
    return this.skins[name + t] ||= (() => { const m = this.models[name].skin.clone(); m.color.setScalar(t); m.userData.shared = true; return m; })();
  }
  make(name, look) { return new Actor(this, this.models[name] ? name : 'homem_a', look); }

  // Empresta um ator do modelo pedido (reaproveita os que ficaram livres)
  take(name, look) {
    const i = this.free.findIndex(a => a.name === name && a.staffKind === (look.armor ? HAND.SPEAR : look.hand ?? 0));
    const a = i >= 0 ? this.free.splice(i, 1)[0] : this.make(name, look);
    a.setLook(look); a.setJar(!!look.jar); a.setScroll(false); a.fresh = true; a.isDown = a.inAir = false; a.once = a.over = null; a.lookAt = null; a.drop = 0; a.foot[0] = a.foot[1] = 0;
    this.busy.push(a); return a;
  }
  give(a) {
    a.root.removeFromParent(); const i = this.busy.indexOf(a); if (i >= 0) this.busy.splice(i, 1);
    this.free.push(a); if (this.free.length > 14) this.free.shift().dispose();
  }
  reset() { for (const a of [...this.busy]) this.give(a); for (const c of this.crowds ?? []) c.actors?.fill(null); for (const f of figures) { const h = f.userData.human; if (h.solo) continue; h.actor = null; figures.delete(f); } }   // o jogador (solo) fica

  // A cada quarto de segundo escolhe quem merece modelo completo: o mais próximo da câmera primeiro
  update(dt, world, camera, player) {
    if (!this.ready) return;
    this.frame++; this.world = world; this.crowds = world.crowds;
    if ((this.t -= dt) < 0) { this.t = 0.25; this.choose(world, camera); }
    this.fig(dt, world, camera, player);
  }
  choose(world, camera) {
    const cx = camera.position.x, cz = camera.position.z, R = this.max > 12 ? 48 : 30, list = [];
    for (const f of figures) {
      if (!f.parent) { this.release(f); figures.delete(f); continue; }
      const h = f.userData.human; if (h.glow || h.solo) continue;
      f.getWorldPosition(_a); const d = Math.hypot(_a.x - cx, _a.z - cz) - (h.actor ? 3 : 0) - 4;          // personagens com nome têm preferência
      if (d < R && visible(f)) list.push([d, f, -1]); else if (h.actor) this.release(f);
    }
    for (const c of world.crowds) {
      c.actors ||= new Array(c.count).fill(null);
      if (c.asleep) { for (let i = 0; i < c.count; i++) if (c.actors[i]) { this.give(c.actors[i]); c.actors[i] = null; } continue; }
      for (let i = 0; i < c.count; i++) { const d = Math.hypot(c.px[i] - cx, c.pz[i] - cz) - (c.actors[i] ? 3 : 0); if (d < R && c.state[i] < 9) list.push([d, c, i]); else if (c.actors[i]) { this.give(c.actors[i]); c.actors[i] = null; c.on[i] = 1; } }
    }
    list.sort((a, b) => a[0] - b[0]); this.shown = Math.min(list.length, this.max);
    for (let k = this.max; k < list.length; k++) { const [, o, i] = list[k]; if (i < 0) this.release(o); else if (o.actors[i]) { this.give(o.actors[i]); o.actors[i] = null; o.on[i] = 1; } }
    let made = 0;
    for (let k = 0; k < list.length && k < this.max; k++) {
      const [d, o, i] = list[k]; let a = i < 0 ? o.userData.human.actor : o.actors[i];
      if (!a) {
        if (made++ > 3) continue;                                             // no máximo 4 por vez, para não engasgar
        if (i < 0) { const h = o.userData.human; a = h.actor = this.take(modelFor(h.look, h.id), h.look); o.add(a.root); a.root.position.set(0, 0, 0); a.root.rotation.set(0, 0, 0); a.root.scale.setScalar(1); h.vestida = true; }
        else { a = o.actors[i] = this.take(modelFor(o.looks[i], i), o.looks[i]); a.root.rotation.set(0, 0, 0); world.add(a.root); o.on[i] = 0; }
        a.v = 0;
      }
      a.dist = d; a.setLod(d < (this.max > 12 ? 13 : 7) ? 0 : 1);
    }
  }
  release(f) { const h = f.userData.human; if (h.actor) { this.give(h.actor); h.actor = null; } h.vestida = false; }

  // Figuras avulsas (personagens com nome, cavaleiros, condutores)
  fig(dt, world, camera, player) {
    for (const f of figures) {
      const h = f.userData.human, a = h.actor; if (!a) continue;
      f.getWorldPosition(_t); let v = 0;
      if (h.auto) { if (h.lastPos) v = Math.min(7, Math.hypot(_t.x - h.lastPos.x, _t.z - h.lastPos.z) / Math.max(dt, 1e-3)); (h.lastPos ||= V()).copy(_t); } else if (h.v) v = h.v;
      const lying = f.rotation.x < -1; a.root.rotation.x = lying ? -f.rotation.x : 0;
      const st = figState; st.v = v; st.pose = lying ? POSE.LIE : h.pose; st.size = f.scale.x; st.gallop = h.gallop ?? 0; st.beat = h.beat ?? null; st.idle = h.idle; st.carry = h.carry;
      const near = a.dist < 12;
      if (h.pose === POSE.NORMAL && near && player && !lying) { const d = Math.hypot(player.pos.x - _t.x, player.pos.z - _t.z); a.lookAt = d < 5 ? (a.eye ||= V()).set(player.pos.x, player.pos.y + 1.6, player.pos.z) : null; } else a.lookAt = null;
      a.update(dt, st); a.late(dt, { near, reins: h.reins, ground: near && h.pose === POSE.NORMAL && !lying ? this.groundFn(world) : null });
    }
  }
  groundFn(w) { return this._g && this._gw === w ? this._g : (this._gw = w, this._g = (x, z) => w.heightAt(x, z)); }
}
const figState = {};
function visible(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
export const cast = new Cast();
