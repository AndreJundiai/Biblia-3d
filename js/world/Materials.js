// Biblioteca de materiais PBR com texturas procedurais (canvas) — calcário herodiano,
// basalto galileu, reboco, madeira, linho tingido com pigmentos naturais, ouro e mármore.
import * as THREE from 'three';

let _tex = null;
let _mats = null;

function canvasTex(size, draw, repeat = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function speckle(g, s, base, var_, count, alpha = 0.15) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < count; i++) {
    const v = Math.floor(Math.random() * var_ * 2 - var_);
    g.fillStyle = `rgba(${128 + v},${128 + v},${128 + v},${alpha})`;
    const r = Math.random() * 3 + 0.5;
    g.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}

function ashlar(g, s, base, mortar, rows, jitter) {
  g.fillStyle = mortar; g.fillRect(0, 0, s, s);
  const h = s / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * h * 0.9 - h;
    while (x < s) {
      const w = h * (1.4 + Math.random() * 1.2);
      const l = jitter * (Math.random() - 0.5);
      g.fillStyle = shade(base, l);
      g.fillRect(x + 1.5, r * h + 1.5, w - 3, h - 3);
      // margem herodiana (borda rebaixada)
      g.strokeStyle = shade(base, l - 0.12);
      g.lineWidth = 2;
      g.strokeRect(x + 5, r * h + 5, w - 10, h - 10);
      x += w;
    }
  }
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
    g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
}

export function textures() {
  if (_tex) return _tex;
  _tex = {
    ground: canvasTex(512, (g, s) => {
      speckle(g, s, '#e8e4dc', 70, 9000, 0.3);
      // manchas de terra e pedrisco
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * s, y = Math.random() * s, r = 6 + Math.random() * 22;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const dark = Math.random() < 0.5;
        gr.addColorStop(0, dark ? 'rgba(90,70,50,0.25)' : 'rgba(255,250,235,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }, 40),
    limestone: canvasTex(512, (g, s) => ashlar(g, s, '#d9c9a3', '#a99a78', 6, 0.08)),
    basalt: canvasTex(512, (g, s) => {
      g.fillStyle = '#2a2826'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) {
        const x = Math.random() * s, y = Math.random() * s, r = 14 + Math.random() * 26;
        g.fillStyle = shade('#3b3835', (Math.random() - 0.5) * 0.12);
        g.beginPath(); g.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, Math.PI * 2); g.fill();
      }
    }),
    plaster: canvasTex(256, (g, s) => speckle(g, s, '#e6dcc6', 40, 3000, 0.12)),
    wood: canvasTex(256, (g, s) => {
      g.fillStyle = '#6b4a2c'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        g.fillStyle = `rgba(30,15,5,${0.1 + Math.random() * 0.2})`;
        g.fillRect(0, y + Math.sin(y * 0.2) * 2, s, 1);
      }
    }),
    cloth: canvasTex(128, (g, s) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < s; i += 2) {
        g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(i, 0, 1, s); g.fillRect(0, i, s, 1);
      }
    }, 4),
    marble: canvasTex(512, (g, s) => {
      g.fillStyle = '#f1ece2'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(120,110,100,0.25)';
      for (let i = 0; i < 40; i++) {
        g.lineWidth = Math.random() * 2;
        g.beginPath();
        let x = Math.random() * s, y = 0;
        g.moveTo(x, y);
        while (y < s) { x += (Math.random() - 0.5) * 30; y += 20; g.lineTo(x, y); }
        g.stroke();
      }
    }),
    road: canvasTex(512, (g, s) => {
      g.fillStyle = '#5c5246'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        const x = Math.random() * s, y = Math.random() * s, r = 12 + Math.random() * 20;
        g.fillStyle = shade('#8a7d6a', (Math.random() - 0.5) * 0.15);
        g.beginPath();
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.random() * 0.4; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        g.fill();
      }
    }),
  };
  return _tex;
}

export function materials() {
  if (_mats) return _mats;
  const t = textures();
  const std = (o) => new THREE.MeshStandardMaterial(o);
  _mats = {
    limestone: std({ map: t.limestone, color: 0xffffff, roughness: 0.85 }),
    limestoneWarm: std({ map: t.limestone, color: 0xf3dcb0, roughness: 0.85 }),
    basalt: std({ map: t.basalt, color: 0xffffff, roughness: 0.95 }),
    plaster: std({ map: t.plaster, color: 0xffffff, roughness: 0.9 }),
    mud: std({ map: t.plaster, color: 0xb59670, roughness: 1 }),
    wood: std({ map: t.wood, color: 0xffffff, roughness: 0.8 }),
    darkWood: std({ map: t.wood, color: 0x6e5a48, roughness: 0.8 }),
    marble: std({ map: t.marble, color: 0xffffff, roughness: 0.35 }),
    road: std({ map: t.road, color: 0xffffff, roughness: 0.95 }),
    gold: std({ color: 0xffc95a, metalness: 1, roughness: 0.25, emissive: 0x3a2400, emissiveIntensity: 0.4 }),
    bronze: std({ color: 0xa86b32, metalness: 0.9, roughness: 0.4 }),
    iron: std({ color: 0x777b80, metalness: 0.85, roughness: 0.45 }),
    leaf: std({ color: 0x5f6f45, roughness: 0.9 }),
    olive: std({ color: 0x7d8a67, roughness: 0.9 }),
    bark: std({ color: 0x5a4a3a, roughness: 1 }),
    palm: std({ color: 0x4f6b2f, roughness: 0.85, side: THREE.DoubleSide }),
    rock: std({ color: 0x8e8270, roughness: 1 }),
    darkRock: std({ color: 0x4a4540, roughness: 1 }),
    cloth: (color) => std({ map: t.cloth, color, roughness: 0.95 }),
    skin: (color) => std({ color, roughness: 0.7 }),
    glow: (color, intensity = 2) => std({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.5 }),
    crystal: std({ color: 0xbfeaff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.55, emissive: 0x2a6a8a, emissiveIntensity: 0.6 }),
    pearl: std({ color: 0xf6f1ea, metalness: 0.3, roughness: 0.15, emissive: 0x332f2a, emissiveIntensity: 0.4 }),
    jasper: std({ color: 0x8fd6b0, metalness: 0.2, roughness: 0.2, emissive: 0x1a5a3a, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 }),
  };
  return _mats;
}

// Pigmentos naturais do século I (índigo, garança, açafrão, lã crua, púrpura de Tiro…)
export const PIGMENTS = [0xe8dfc8, 0xd8ccb0, 0xb59a72, 0x8a6a48, 0x5d6b8a, 0x2f3e66, 0x9c3b2b, 0xb8743a, 0xc9a24a, 0x6b5a7a, 0x7a8456, 0x5a3a2a];
export const SKIN_TONES = [0x8d5a3b, 0x9e6b47, 0xa87452, 0x7a4d33, 0xb58560, 0x6a432c, 0xc29470];
