// Pessoas com corpo inteiro (pernas, braços, joelhos, cotovelos, rosto esculpido) animadas no
// vertex shader. Uma única geometria/material atende o jogador, os NPCs e as multidões: cada
// instância escolhe cores, rosto, véu/turbante/elmo, armadura, cajado, lança e pose.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const POSE = { NORMAL: 0, KNEEL: 1, RIDE: 2, STRIKE: 3, TALK: 4, PRAISE: 6, SIT: 10, DRIVE: 11, DRIVE_STAND: 12, READ: 13, WORK: 14, SIT_GROUND: 15, ROW: 16, POINT: 17, WAVE: 18, LOOK: 19, LIE: 20, STARTLE: 21 };
// A figura instanciada só conhece as posturas até 6: as outras viram a mais parecida
const NEAR_POSE = { 10: 2, 11: 2, 12: 4, 13: 4, 14: 1, 15: 1, 16: 2, 17: 4, 18: 4, 19: 0, 20: 0, 21: 6 };
export const figures = new Set();   // figuras avulsas vivas (o elenco de People.js as veste com modelos completos)
export const FACES = ['man', 'woman', 'roman', 'youth', 'elder'];
export const COVER = { NONE: 0, VEIL: 1, TURBAN: 2, HELMET: 3 };
export const HAND = { NONE: 0, STAFF: 1, SPEAR: 2 };
export const humanTime = { value: 0 };

// Partes: 0 corpo · 1/2 pernas · 3/4 braços · 5 saia · 6 objeto da mão direita · 7 escudo
// Cores:  0 túnica · 1 pele · 2 manto/véu · 3 couro · 4 cabelo · 5 metal · 6 rosto · 7 carmim · 8 madeira
// Requisito: 0 sempre · 1 véu · 2 turbante · 3 elmo/armadura · 5 barba · 7 túnica longa · 8 túnica curta · 9 cajado · 10 lança · 12 manto
const HIP = 0.92, SHO = 1.41;
const PIECES = [];
let Q = 1; // fator de detalhe: multidões usam malha mais leve
const S = n => Math.max(Q < 0.3 ? 3 : 4, Math.round(n * Q));
function put(geo, part, slot, req = 0) {
  if (Q < 0.3) { geo.computeBoundingSphere(); if (geo.boundingSphere.radius < 0.06) return; }   // de longe, nariz, orelhas e tiras não aparecem
  geo.computeVertexNormals();
  const n = geo.attributes.position.count, m = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) m.set([part, slot, req], i * 3);
  geo.setAttribute('aMeta', new THREE.BufferAttribute(m, 3));
  PIECES.push(geo);
}
const lathe = (pts, seg = 14, zs = 0.7) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), S(seg)).scale(1, 1, zs);
const cyl = (r1, r2, y1, y2, x = 0, z = 0, seg = 8, h = 3) => new THREE.CylinderGeometry(r1, r2, y1 - y2, S(seg), Q < 1 ? Math.min(h, 2) : h).translate(x, (y1 + y2) / 2, z);
const ball = (rx, ry, rz, x, y, z, a = 10, b = 8) => new THREE.SphereGeometry(1, S(a), S(b)).scale(rx, ry, rz).translate(x, y, z);
function sculpt(geo, fn) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  return geo;
}

function buildGeometry(q = 1) {
  PIECES.length = 0;
  Q = q;
  // Tronco e pescoço
  put(lathe([[0.155, 0.9], [0.158, 1.02], [0.18, 1.18], [0.198, 1.3], [0.19, 1.37], [0.16, 1.425], [0.095, 1.465], [0.055, 1.48]]), 0, 0);
  put(cyl(0.048, 0.058, 1.56, 1.45, 0, -0.005, 10, 1), 0, 1);
  // Cinto
  put(new THREE.TorusGeometry(0.16, 0.018, S(6), S(18)).rotateX(Math.PI / 2).scale(1, 1.6, 0.72).translate(0, 1.02, 0), 0, 3);
  // Saias com pregas
  const pleat = (len) => (v) => { const k = Math.max(0, (1.02 - v.y) / len), a = Math.atan2(v.z, v.x); const f = 1 + Math.cos(a * 9) * 0.055 * k; v.x *= f; v.z *= f; };
  put(sculpt(lathe([[0.215, 0.43], [0.225, 0.44], [0.205, 0.68], [0.185, 0.86], [0.16, 1.02]], 30, 0.78), pleat(0.6)), 5, 0, 8);
  put(sculpt(lathe([[0.245, 0.06], [0.255, 0.07], [0.235, 0.3], [0.21, 0.56], [0.19, 0.84], [0.16, 1.02]], 30, 0.8), pleat(0.95)), 5, 0, 7);
  for (const s of [1, -1]) {
    const leg = s === 1 ? 1 : 2, arm = s === 1 ? 3 : 4, x = s * 0.085, ax = s * 0.215;
    put(cyl(0.078, 0.052, HIP, 0.5, x, 0, 9, 3), leg, 1);
    put(cyl(0.052, 0.034, 0.52, 0.07, x, 0, 9, 4), leg, 1);
    put(ball(0.05, 0.075, 0.05, x, 0.36, -0.018), leg, 1);                      // panturrilha
    put(ball(0.042, 0.035, 0.105, x, 0.04, 0.05), leg, 1);
    put(new THREE.BoxGeometry(0.088, 0.018, 0.23).translate(x, 0.009, 0.05), leg, 3); // sandália
    put(new THREE.TorusGeometry(0.041, 0.007, S(4), S(10)).rotateX(Math.PI / 2).translate(x, 0.12, 0), leg, 3);
    put(ball(0.062, 0.058, 0.064, ax * 0.9, SHO - 0.022, 0, 12, 10), arm, 0);
    put(cyl(0.055, 0.074, SHO - 0.01, 1.1, ax, 0, 12, 4), arm, 0);                      // manga
    put(cyl(0.042, 0.029, 1.17, 0.88, ax, 0, 8, 3), arm, 1);
    put(ball(0.026, 0.05, 0.036, ax, 0.845, 0.005), arm, 1);
    put(ball(0.012, 0.03, 0.014, ax - s * 0.02, 0.855, 0.032, 6, 5), arm, 1);
  }
  // Cabeça esculpida: mandíbula, órbitas, têmporas e queixo
  put(sculpt(new THREE.SphereGeometry(1, S(32), S(24)), v => {
    const { x, y, z } = v;
    let sx = 0.076, sz = 0.094;
    if (y < 0) sx *= 1 - 0.3 * y * y;
    if (z < 0) sz *= 1.04;
    const px = x * sx, py = y * 0.118; let pz = z * sz;
    if (z > 0) {
      for (const s of [-1, 1]) pz -= 0.009 * Math.exp(-((px - s * 0.031) ** 2 / 0.00022 + (py - 0.014) ** 2 / 0.00012));
      pz += 0.008 * Math.exp(-(px ** 2 / 0.0005 + (py + 0.088) ** 2 / 0.0005));
      pz += 0.005 * Math.exp(-(px ** 2 / 0.0004 + (py + 0.052) ** 2 / 0.0001));
    }
    v.set(px, 1.635 + py, pz + 0.008);
  }), 0, 6);
  // Nariz
  put(sculpt(new THREE.SphereGeometry(1, S(8), S(8)), v => {
    const k = (1 - v.y) / 2;
    v.set(v.x * (0.007 + 0.011 * k * k), 1.628 + v.y * 0.026, 0.096 + v.z * (0.006 + 0.014 * k));
  }), 0, 1);
  for (const s of [1, -1]) put(ball(0.011, 0.028, 0.018, s * 0.077, 1.635, 0.0, 8, 6), 0, 1);
  // Cabelo (recua para dentro da cabeça na região do rosto)
  put(sculpt(new THREE.SphereGeometry(1, S(20), S(14)), v => {
    const face = v.z > 0.12 && v.y < 0.52;
    const k = face ? 0.8 : v.y < -0.45 ? 0.85 : 1.09 + 0.02 * Math.sin(v.x * 14 + v.y * 9);
    v.set(v.x * 0.078 * k, 1.642 + v.y * 0.118 * k, v.z * 0.098 * k + 0.002);
  }), 0, 4);
  // Barba
  put(sculpt(new THREE.SphereGeometry(1, S(16), S(12)), v => {
    const inside = v.y > 0.62 && v.z > 0.2 && Math.abs(v.x) < 0.75;
    const k = inside ? 0.72 : 1;
    v.set(v.x * 0.07 * k * (v.y < 0 ? 1 + v.y * 0.35 : 1), 1.557 + v.y * 0.062, 0.035 + v.z * 0.067 * k);
  }), 0, 4, 5);
  // Véu até os ombros
  put(sculpt(new THREE.SphereGeometry(1, S(24), S(16)), v => {
    let y = v.y, w = 0.094;
    if (y < 0) w = 0.094 + 0.085 * -y;
    let z = v.z * (y < 0 ? 0.11 + 0.02 * -y : 0.113);
    const px = v.x * w * (y < -0.7 ? 1.6 : 1);
    if (y < 0.66) z = Math.min(z, 0.03 + 0.02 * Math.max(0, y));
    v.set(px, y > 0 ? 1.648 + y * 0.134 : 1.648 + y * 0.25, z - 0.004);
  }), 0, 2, 1);
  // Turbante com faixa
  put(new THREE.TorusGeometry(0.082, 0.026, S(8), S(20)).rotateX(Math.PI / 2 - 0.16).scale(0.98, 1, 1.16).translate(0, 1.705, 0.002), 0, 2, 2);
  put(new THREE.TorusGeometry(0.07, 0.026, S(8), S(20)).rotateX(Math.PI / 2 + 0.1).scale(1, 1, 1.15).translate(0, 1.735, -0.002), 0, 2, 2);
  put(ball(0.076, 0.055, 0.088, 0, 1.74, -0.002, 14, 8), 0, 2, 2);
  put(new THREE.PlaneGeometry(0.13, 0.26, 3, 3).rotateX(0.12).translate(0, 1.58, -0.112), 0, 2, 2);
  // Manto cruzado no peito
  put(new THREE.TorusGeometry(0.208, 0.02, S(8), S(26)).scale(1, 1.25, 4.2).rotateX(Math.PI / 2).rotateZ(-0.72).scale(1, 0.95, 0.6).translate(0, 1.2, 0), 0, 2, 12);
  // Lorica segmentata, elmo com crista, escudo e lança
  put(lathe([[0.176, 0.98], [0.186, 1.06], [0.18, 1.07], [0.2, 1.15], [0.193, 1.16], [0.216, 1.25], [0.208, 1.26], [0.222, 1.35], [0.205, 1.41], [0.11, 1.475]], 18, 0.76), 0, 5, 3);
  put(sculpt(new THREE.SphereGeometry(1, S(20), S(12)), v => { const f = v.y < 0.3 && v.z > 0.1 ? 0.8 : 1.16; v.set(v.x * 0.079 * f, 1.65 + v.y * 0.118 * (v.y < -0.3 ? 0.7 : 1.12), v.z * 0.1 * f); }), 0, 5, 3);
  put(new THREE.TorusGeometry(0.135, 0.026, S(5), S(14), Math.PI).rotateY(Math.PI / 2).translate(0, 1.665, 0), 0, 7, 3);
  put(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 12, 1, true, -0.8, 1.6).translate(0.225, 0.95, -0.26), 7, 7, 10);
  put(ball(0.075, 0.075, 0.05, 0.225, 0.95, 0.165), 7, 5, 10);
  put(cyl(0.012, 0.014, 2.15, 0.05, -0.225, 0.02, 6, 1), 6, 8, 10);
  put(new THREE.ConeGeometry(0.028, 0.2, 6).translate(-0.225, 2.24, 0.02), 6, 5, 10);
  // Cajado de pastor
  put(cyl(0.016, 0.019, 1.62, 0.0, -0.225, 0.02, 7, 1), 6, 8, 9);
  put(new THREE.TorusGeometry(0.075, 0.015, S(6), S(12), Math.PI * 1.25).rotateY(Math.PI / 2).translate(-0.225, 1.62, 0.095), 6, 8, 9);
  return mergeGeometries(PIECES);
}

// ---------------------------------------------------------------- Rostos (atlas com transparência)
function drawFaces() {
  const W = 1024, H = 512, cv = document.createElement('canvas');
  cv.width = W; cv.height = H * FACES.length;
  const g = cv.getContext('2d');
  FACES.forEach((kind, idx) => {
    // índice 0 fica na base da textura (v = 0)
    g.save(); g.translate(0, (FACES.length - 1 - idx) * H); g.scale(2, 2);
    const cx = 128, hair = kind === 'elder' ? '#cfc8bc' : '#1c120b';
    const soft = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const s of [-1, 1]) { soft(cx + s * 31, 120, 24, '70,36,24', 0.42); soft(cx + s * 38, 146, 24, '190,80,60', kind === 'woman' ? 0.28 : 0.14); }
    soft(cx, 178, 20, '70,36,24', 0.2);
    for (const s of [-1, 1]) {
      const ex = cx + s * 31, ey = 121;
      g.fillStyle = '#eee7dc'; g.beginPath(); g.moveTo(ex - 13, ey + 1); g.quadraticCurveTo(ex, ey - 9, ex + 13, ey); g.quadraticCurveTo(ex, ey + 8, ex - 13, ey + 1); g.fill();
      g.save(); g.clip();
      g.fillStyle = '#3d2413'; g.beginPath(); g.arc(ex, ey - 0.5, 5.6, 0, 7); g.fill();
      g.fillStyle = '#050302'; g.beginPath(); g.arc(ex, ey - 0.5, 2.6, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + 1.8, ey - 2.4, 1.2, 0, 7); g.fill();
      g.restore();
      g.lineCap = 'round'; g.strokeStyle = '#140b06'; g.lineWidth = kind === 'woman' ? 2.8 : 2;
      g.beginPath(); g.moveTo(ex - 13.5, ey + 1); g.quadraticCurveTo(ex, ey - 10, ex + 13.5, ey); g.stroke();
      g.strokeStyle = 'rgba(60,28,18,.55)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(ex - 11, ey + 4); g.quadraticCurveTo(ex, ey + 10, ex + 12, ey + 3); g.stroke();
      g.beginPath(); g.moveTo(ex - 12, ey - 6); g.quadraticCurveTo(ex, ey - 14, ex + 13, ey - 6); g.stroke();
      // sobrancelha
      g.strokeStyle = kind === 'elder' ? '#a39a8c' : '#1a100a'; g.lineWidth = { youth: 5.6, woman: 3, man: 5 }[kind] ?? 4.4;
      g.beginPath(); g.moveTo(cx + s * 15, 109); g.quadraticCurveTo(cx + s * 30, 99, cx + s * 47, 108); g.stroke();
    }
    for (const s of [-1, 1]) { g.fillStyle = 'rgba(50,20,14,.6)'; g.beginPath(); g.ellipse(cx + s * 6, 147, 3.4, 2, 0, 0, 7); g.fill(); }
    // boca
    const red = kind === 'woman' ? '#a8463f' : kind === 'youth' ? '#a4544a' : '#8a4c3e';
    g.fillStyle = red; g.beginPath(); g.moveTo(cx - 17, 163); g.quadraticCurveTo(cx - 6, 156, cx, 159); g.quadraticCurveTo(cx + 6, 156, cx + 17, 163); g.quadraticCurveTo(cx, 175, cx - 17, 163); g.fill();
    g.strokeStyle = 'rgba(50,16,12,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 17, 163); g.quadraticCurveTo(cx, 166, cx + 17, 163); g.stroke();
    if (kind === 'man' || kind === 'elder') {
      g.fillStyle = hair; g.globalAlpha = 0.92;                       // bigode e costeletas
      g.beginPath(); g.moveTo(cx - 26, 168); g.quadraticCurveTo(cx - 12, 150, cx, 154); g.quadraticCurveTo(cx + 12, 150, cx + 26, 168); g.quadraticCurveTo(cx + 10, 159, cx, 160); g.quadraticCurveTo(cx - 10, 159, cx - 26, 168); g.fill();
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 64, 118); g.quadraticCurveTo(cx + s * 58, 150, cx + s * 24, 172); g.lineTo(cx + s * 30, 210); g.lineTo(cx + s * 84, 170); g.lineTo(cx + s * 78, 112); g.fill(); }
      g.globalAlpha = 1;
    } else if (kind !== 'woman') soft(cx, 178, 44, '40,30,28', 0.2);
    if (kind === 'elder') { g.strokeStyle = 'rgba(70,36,24,.35)'; g.lineWidth = 1.2; for (const y of [84, 91]) { g.beginPath(); g.moveTo(cx - 28, y); g.quadraticCurveTo(cx, y - 4, cx + 28, y); g.stroke(); } }
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- Shader
const DEFORM = `
  attribute vec3 aMeta; attribute vec3 aRobe; attribute vec3 aSkin; attribute vec3 aHood;
  attribute vec4 aGear; attribute vec4 aLook; attribute vec4 aAnim;
  uniform float uHTime;
  void hRot(inout vec3 p, inout vec3 n, float a, float py, float pz) {
    float c = cos(a), s = sin(a); p.yz -= vec2(py, pz);
    p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c) + vec2(py, pz);
    n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
  }
  float hWorn(float r) {
    if (r < .5) return 1.;
    if (r < 2.5) return abs(aGear.x - r) < .5 ? 1. : 0.;
    if (r < 3.5) return aGear.x > 2.5 ? 1. : 0.;
    if (r < 5.5) return (aLook.x < .5 || aLook.x > 3.5) ? 1. : 0.;
    if (r < 7.5) return aGear.y > .5 ? 1. : 0.;
    if (r < 8.5) return aGear.y < .5 ? 1. : 0.;
    if (r < 9.5) return abs(aGear.z - 1.) < .5 ? 1. : 0.;
    if (r < 10.5) return aGear.z > 1.5 ? 1. : 0.;
    return aLook.y;
  }
  void hDeform(inout vec3 p, inout vec3 n) {
    float part = aMeta.x, ph = aAnim.x, amp = aAnim.y, pose = aAnim.z, k = aAnim.w;
    float sn = sin(ph), cs = cos(ph);
    float idle = sin(uHTime * 1.6 + aLook.w * 6.3);
    bool kneel = abs(pose - 1.) < .5, ride = abs(pose - 2.) < .5, strike = abs(pose - 3.) < .5, talk = abs(pose - 4.) < .5, praise = pose > 5.5;
    float drop = kneel ? .43 : 0.;
    if (part > .5 && part < 2.5) {
      float sg = part < 1.5 ? 1. : -1.;
      float sw = sg * sn * .6 * amp, kn = (.08 + .95 * max(0., sg * cs)) * amp;
      if (kneel) { sw = 0.; kn = 1.5; }
      if (ride) { sw = 1.15; kn = 1.15; }
      if (p.y < .51) hRot(p, n, kn, .5, 0.);
      hRot(p, n, -sw, ${HIP}, 0.);
      if (ride) p.x += sg * .17 * clamp((${HIP} - p.y) * 3. + .4, 0., 1.);
    } else if (part > 2.5 && (part < 4.5 || part > 5.5)) {
      bool left = part < 3.5 || part > 6.5;
      float sg = left ? 1. : -1.;
      float sw = -sg * sn * .5 * amp + idle * .025, el = .22 + .55 * amp;
      if (kneel) { sw = .55; el = 1.55; }
      if (ride) { sw = .55 + sn * .08; el = .75; }
      if (talk) { sw = .35 + .3 * sin(uHTime * 2.3 + sg * 1.4); el = 1.15 + .4 * sin(uHTime * 3.1 + sg); }
      if (praise) { sw = 2.55 + .25 * sin(uHTime * 3.5 + sg + aLook.w * 6.); el = .35; }
      if (aGear.z > .5 && !left && !praise && !kneel) { sw = mix(sw * .4 + .32, sw, ride ? 1. : 0.); el = .75; }
      if (aGear.z > 1.5 && left) { sw = sw * .3 + .25; el = 1.1; }
      if (strike) {
        if (!left) { sw = k < .35 ? mix(.3, 2.7, k / .35) : mix(2.7, .55, smoothstep(.35, .6, k)); el = k < .35 ? .9 : .25; }
        else { sw = .7; el = 1.; }
      }
      if (part > 5.5) {
        // objeto acompanha a mão e fica quase na vertical
        vec3 hand = vec3(0., .845, 0.), hn = vec3(0.);
        hRot(hand, hn, -el, 1.13, 0.); hRot(hand, hn, -sw, ${SHO}, 0.);
        float tilt = strike && !left ? -(sw - 1.1) * 1.1 : (ride ? -.35 : 0.);
        hRot(p, n, tilt, .845, 0.);
        p.yz += hand.yz - vec2(.845, 0.);
      } else {
        if (p.y < 1.14) hRot(p, n, -el, 1.13, 0.);
        hRot(p, n, -sw, ${SHO}, 0.);
        float t = clamp((${SHO} - p.y) * 2., 0., 1.); p.x += sg * (praise ? .06 : .035) * t;
      }
    } else if (part > 4.5 && part < 5.5) {
      float w = clamp((1.02 - p.y) / .6, 0., 1.6);
      p.z += sign(p.x) * sn * .13 * amp * w * smoothstep(0., .08, abs(p.x));
      p.z += sin(uHTime * 2. + p.x * 9. + aLook.w * 9.) * .012 * w;
      if (ride) { float f = clamp((1. - p.y) / .5, 0., 1.); p.y = mix(p.y, .84 + (1. - f) * .1, .75 * f); p.z = p.z * .9 + f * .26 * step(0., p.z); p.x *= 1. + .55 * f; }
    } else {
      float up = smoothstep(.95, 1.4, p.y);
      p.z += up * idle * .004; p.y += up * idle * .003;
      if (strike) p.z += up * .1 * smoothstep(.35, .6, k);
    }
    p.y -= drop; if (kneel) p.y = max(p.y, .02);
    p.y += abs(cs) * amp * .035;
    p *= hWorn(aMeta.z);
  }`;

const geoCache = {};
let matCache = null, depthCache = null;
function material() {
  if (matCache) return matCache;
  const face = { value: drawFaces() };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uHTime = humanTime; sh.uniforms.uFace = face;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${DEFORM}
        varying vec3 vTint; varying vec2 vFUv; varying vec4 vKind; varying vec3 vBody;`)
      .replace('#include <beginnormal_vertex>', `
        vec3 hP = position, hN = normal; hDeform(hP, hN); vec3 objectNormal = hN;`)
      .replace('#include <begin_vertex>', `vec3 transformed = hP;
        float sl = aMeta.y; vBody = position;
        vec3 hairC = aLook.x > 3.5 ? vec3(.62,.58,.52) : mix(vec3(.012,.008,.005), vec3(.07,.035,.015), aLook.z);
        vTint = sl < .5 ? aRobe : (sl < 1.5 ? aSkin : (sl < 2.5 ? aHood : (sl < 3.5 ? vec3(.11,.05,.025) : (sl < 4.5 ? hairC : (sl < 5.5 ? vec3(.5,.5,.52) : (sl < 6.5 ? aSkin : (sl < 7.5 ? vec3(.38,.025,.02) : vec3(.17,.09,.045))))))));
        vFUv = vec2(uv.x, (uv.y + aLook.x) / ${FACES.length}.);
        vKind = vec4(abs(sl - 6.) < .1 ? 1. : 0., abs(sl - 5.) < .1 ? 1. : 0., aGear.w, (sl < .5 || (sl > 1.5 && sl < 2.5)) ? 1. : 0.);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uFace; varying vec3 vTint; varying vec2 vFUv; varying vec4 vKind; varying vec3 vBody;`)
      .replace('#include <color_fragment>', `
        vec3 hc = vTint;
        if (vKind.x > .5) { vec4 f = texture2D(uFace, vFUv); hc = mix(hc, f.rgb, f.a); }
        if (vKind.w > .5) {                                             // tecido: trama, barrado e poeira na barra
          float weave = sin(vBody.y * 300.) * sin((vBody.x + vBody.z) * 300.);
          hc *= .95 + .05 * weave;
          hc *= .8 + .2 * smoothstep(.05, .7, vBody.y);
          float band = step(abs(vBody.y - .5), .012) + step(abs(vBody.y - .16), .012);
          hc = mix(hc, hc * .45, band * .8);
        }
        diffuseColor.rgb *= hc;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = vKind.y * .85; roughnessFactor = mix(roughnessFactor, .38, vKind.y); if (vKind.x > .5) roughnessFactor = .6;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vKind.z;`);
  };
  m.userData.shared = true;
  depthCache = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthCache.onBeforeCompile = sh => {
    sh.uniforms.uHTime = humanTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${DEFORM}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 hn_ = vec3(0.); hDeform(transformed, hn_);');
  };
  depthCache.userData.shared = true;
  return matCache = m;
}

const _c = new THREE.Color();
export class HumanoidSet {
  constructor(count, detail = 1) {
    const src = geoCache[detail] ||= buildGeometry(detail);
    const g = new THREE.BufferGeometry();
    g.index = src.index;
    for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    g.userData.keep = Object.keys(src.attributes); // buffers compartilhados: não descartar
    const add = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * s), s); g.setAttribute(n, a); return a; };
    this.robe = add('aRobe', 3); this.skin = add('aSkin', 3); this.hood = add('aHood', 3);
    this.gear = add('aGear', 4); this.look = add('aLook', 4); this.anim = add('aAnim', 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.InstancedMesh(g, material(), count);
    this.mesh.customDepthMaterial = depthCache;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.count = count;
  }
  setLook(i, { robe = 0xd8ccb0, skin = 0x9e6b47, hood = null, face = 'man', cover, long = 0, hand = 0, glow = 0, mantle = 0, armor = false } = {}) {
    const col = (a, c) => { _c.set(c); a.setXYZ(i, _c.r, _c.g, _c.b); a.needsUpdate = true; };
    col(this.robe, robe); col(this.skin, skin); col(this.hood, hood ?? robe);
    if (cover === undefined) cover = armor ? COVER.HELMET : hood === null ? COVER.NONE : face === 'woman' ? COVER.VEIL : COVER.TURBAN;
    this.gear.setXYZW(i, cover, long ? 1 : 0, armor ? HAND.SPEAR : hand, glow); this.gear.needsUpdate = true;
    this.look.setXYZW(i, Math.max(0, FACES.indexOf(face)), mantle ? 1 : 0, Math.random(), Math.random()); this.look.needsUpdate = true;
  }
  setAnim(i, phase, amp, pose = 0, k = 0) { this.anim.setXYZW(i, phase, amp, NEAR_POSE[pose] ?? pose, k); }
  flush() { this.anim.needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = true; }
}

// Multidão: guarda todos, mas só manda desenhar quem aparece, cada um na malha certa para a distância.
// Fila 0 perto · 1 meia distância · 2 longe · 3 longe demais para a sombra
const MALHA = [null, 0.3, 0.16, 0.16], GRANDES = { robe: 3, skin: 3, hood: 3, gear: 4, look: 4, anim: 4 }, _f = new THREE.Sphere(), _z = new THREE.Vector3();
export class CrowdSet {
  constructor(count, detail) {
    this.count = count; this.mesh = new THREE.Group(); this.on = new Uint8Array(count); this.mat = new Float32Array(count * 16);
    for (const k in GRANDES) this['_' + k] = new Float32Array(count * GRANDES[k]);
    this.filas = MALHA.map((q, i) => { const s = new HumanoidSet(count, q ?? detail); s.mesh.frustumCulled = false; s.mesh.castShadow = i < 3; s.mesh.count = 0; s.mesh.visible = false; this.mesh.add(s.mesh); return s; });
    this.molde = new HumanoidSet(1, MALHA[2]);
  }
  setLook(i, o) { const m = this.molde; m.setLook(0, o); for (const k of ['robe', 'skin', 'hood', 'gear', 'look']) this['_' + k].set(m[k].array, i * GRANDES[k]); }
  setAnim(i, phase, amp, pose = 0, k = 0) { const a = this._anim, j = i * 4; a[j] = phase; a[j + 1] = amp; a[j + 2] = NEAR_POSE[pose] ?? pose; a[j + 3] = k; }
  setMatrixAt(i, m) { m.toArray(this.mat, i * 16); this.on[i] = 1; }
  hide(i) { this.on[i] = 0; }
  // view: { frustum, pos } da câmera (World.view); sem ela, desenha todos de perto. k: alcance do nível de qualidade
  flush(view, k = 1) {
    const n = [0, 0, 0, 0], M = this.mat, a = 13 * k, b = 30 * k;
    for (let i = 0; i < this.count; i++) {
      if (!this.on[i]) continue; let f = 0; const j = i * 16;
      if (view) {
        _z.set(M[j + 12], M[j + 13] + 0.95, M[j + 14]); const d = _z.distanceTo(view.pos);
        _f.center.copy(_z); _f.radius = d < 50 ? 4 : 1.3; if (!view.frustum.intersectsSphere(_f)) continue;      // folga: a sombra de quem está logo fora da tela
        f = d < a ? 0 : d < b ? 1 : d < 60 ? 2 : 3;
      }
      const s = this.filas[f], q = n[f]++, mm = s.mesh.instanceMatrix.array; for (let c = 0; c < 16; c++) mm[q * 16 + c] = M[j + c];
      for (const g in GRANDES) { const z = GRANDES[g], from = this['_' + g], to = s[g].array; for (let c = 0; c < z; c++) to[q * z + c] = from[i * z + c]; }
    }
    this.filas.forEach((s, f) => {
      s.mesh.count = n[f]; s.mesh.visible = n[f] > 0; if (!n[f]) return;
      for (const t of [s.mesh.instanceMatrix, s.robe, s.skin, s.hood, s.gear, s.look, s.anim]) { t.clearUpdateRanges(); t.addUpdateRange(0, n[f] * t.itemSize); t.needsUpdate = true; }
    });
  }
}

// Figura individual: um Group comum. Se ninguém controlar a animação, ela caminha sozinha
// quando o grupo se desloca (útil para comitivas e personagens de cena).
export function makeFigure(opts = {}) {
  const g = new THREE.Group(), set = new HumanoidSet(1, opts.detail ?? 1);
  set.setLook(0, opts);
  set.mesh.setMatrixAt(0, new THREE.Matrix4());
  set.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7);
  g.add(set.mesh);
  g.scale.setScalar(opts.scale ?? 1);
  const st = g.userData.human = { set, auto: true, pose: 0, k: 0, phase: Math.random() * 6, amp: 0, look: opts, id: Math.round((opts.robe ?? 0) * 7 + (opts.skin ?? 0)) % 97, glow: opts.glow ?? 0 };
  figures.add(g);
  const last = new THREE.Vector3(NaN), now = new THREE.Vector3();
  let t0 = 0;
  set.mesh.onBeforeRender = () => {
    const t = humanTime.value, dt = t - t0;
    if (dt <= 0) return;
    t0 = t;
    if (st.auto) {
      now.setFromMatrixPosition(g.matrixWorld);
      const v = Number.isNaN(last.x) ? 0 : Math.min(7, Math.hypot(now.x - last.x, now.z - last.z) / dt);
      last.copy(now);
      st.amp += (Math.min(1.15, v / 2.6) - st.amp) * Math.min(1, dt * 8);
      st.phase += dt * (3.2 + v * 1.5) * Math.min(1, v);
    }
    set.setAnim(0, st.phase, st.amp, st.pose, st.k);
    set.anim.needsUpdate = true;
  };
  return g;
}
