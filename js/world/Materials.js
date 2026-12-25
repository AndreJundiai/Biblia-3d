// Biblioteca de materiais PBR com texturas procedurais (canvas) — calcário herodiano,
// basalto galileu, reboco, madeira, linho tingido com pigmentos naturais, ouro e mármore.
import * as THREE from 'three';

let _tex = null;
let _mats = null;

// ------------------------------------------------------------------ Texturas PBR do Blender (assets/textures)
// Cor, relevo e oclusão/rugosidade. Entram quando terminam de carregar; até lá (ou sem elas) valem as de canvas.
const TEX = new URL('../../assets/textures/', import.meta.url).href;
const loaded = {};
export const pbrReady = { n: 0, total: 0 };
export const wet = { value: 0 };       // chuva: escurece e alisa o que está ao ar livre
export let anisotropy = { value: 4 };
const filtro = () => anisotropy.value > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearMipmapNearestFilter;      // no nível baixo, um tamanho de textura por ponto em vez de dois misturados
function load(name, kind) {
  return loaded[name + kind] ||= new Promise(ok => {
    pbrReady.total++;
    new THREE.TextureLoader().load(`${TEX}${name}_${kind}.webp`, t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy.value; t.flipY = true;
      if (kind === 'cor') t.colorSpace = THREE.SRGBColorSpace; t.minFilter = filtro();
      pbrReady.n++; ok(t);
    }, undefined, () => ok(null));
  });
}
// Relevo e rugosidade só a partir do nível médio; no baixo nem são baixados.
const ligados = [];
function vestir(e) {
  const rico = anisotropy.value > 1, name = e.name; if (e.liga === rico) return; e.liga = rico;
  Promise.all((rico ? ['cor', 'nrm', 'orm'] : ['cor']).map(k => load(e.name, k))).then(([c, n, o]) => {
    if (!c || e.liga !== rico || e.name !== name) return; const { m } = e;
    m.map = c; if (e.color !== undefined) m.color.set(e.color);
    if (rico) { e.antes ??= m.roughness; if (n) { m.normalMap = n; m.normalScale.set(e.normal, e.normal); } if (o) { m.roughnessMap = m.aoMap = o; m.roughness = 1; m.aoMapIntensity = 0.9; } }
    else if (m.normalMap || m.roughnessMap) { m.normalMap = m.roughnessMap = m.aoMap = null; m.roughness = e.antes; }
    m.needsUpdate = true;
  });
}
// Troca o conjunto de texturas de um material que já passou por pbr()
export function retexture(m, name) { const e = ligados.find(q => q.m === m); if (e && e.name !== name) { e.name = name; e.liga = null; vestir(e); } }
export const texture = load;
// Chamada ao trocar de nível: liga ou desliga os mapas sem precisar recarregar o jogo
export function refreshTextures() {
  for (const k in loaded) loaded[k].then(t => { if (t && t.anisotropy !== anisotropy.value) { t.anisotropy = anisotropy.value; t.minFilter = filtro(); t.needsUpdate = true; } });
  ligados.forEach(vestir);
}
// glb: UV de arquivo glTF (V para baixo); as texturas repetem, então basta espelhar o relevo
export function pbr(m, name, { normal = 1, color, outdoor = true } = {}) {
  const e = { m, name, normal, color, liga: null }; ligados.push(e); vestir(e);
  if (outdoor) soak(m);
  return m;
}
// Faz o material responder à chuva
export function soak(m) {
  if (m.userData.soak) return m; m.userData.soak = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r); sh.uniforms.uWetG = wet;
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uWetG;\nvoid main() {')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, roughnessFactor * .42, uWetG); diffuseColor.rgb *= 1. - .34 * uWetG;');
  };
  const key = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => 'chuva' + (prev ? prev.toString().length : '') + (key ? '' : '');
  return m;
}

// Materiais dos modelos do Blender, pelo nome que têm no arquivo
const named = {};
// batch: versão com cor por vértice (true para os lotes, 'pele' para os carros: um material por tipo de malha)
export function modelMaterial(name, variant = '', batch = false) {
  return named[name + variant + batch] ||= (() => {
    const S = o => new THREE.MeshStandardMaterial(o), W = c => pbr(S({ map: textures().wood, color: c, roughness: 0.8 }), 'madeira', { color: c });
    const make = {
      Madeira: () => W(0xffffff), MadeiraEscura: () => W(0x9a8068), Ferro: () => S({ color: 0x6a6c70, metalness: 0.85, roughness: 0.48 }), Bronze: () => S({ color: 0xb98a4a, metalness: 0.95, roughness: 0.34 }),
      Couro: () => S({ color: 0x5a3420, roughness: 0.58 }), Pano: () => S({ map: textures().cloth, color: variant || (batch ? 0xffffff : 0xd6c8a4), roughness: 0.95 }), Palha: () => pbr(S({ color: 0xc8a860, roughness: 0.95 }), 'palha', { color: 0xffffff }),
      Tinta: () => Object.assign(new THREE.MeshPhysicalMaterial({ color: variant || 0x8c2a1c, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.32, side: THREE.DoubleSide }), {}),
      Barro: () => S({ color: 0xb06a40, roughness: 0.86 }), Terra: () => pbr(S({ map: textures().plaster, color: 0xb59670 }), 'barro', { color: 0xffffff }), Telha: () => pbr(S({ color: 0xa85a38 }), 'telha', { color: 0xffffff }), Pedra: () => pbr(S({ map: textures().limestone, color: 0xe6dccb }), 'calcario', { color: 0xf4ead6 }),
      Rocha: () => pbr(S({ map: textures().plaster, color: 0xa39a8a, roughness: 0.92 }), 'reboco', { color: 0xa39a8a }),
      Parede: () => pbr(S({ map: textures().limestone }), { pedra: 'calcario', negra: 'basalto' }[variant] ?? (variant || 'calcario')), Escuro: () => S({ color: 0x0a0705, roughness: 1 }), Janela: () => S({ color: 0x2a1a0c, roughness: 1 }),
      Chama: () => S({ color: 0x3a2410, emissive: 0xffa040, emissiveIntensity: 1.4 }), Fruta: () => S({ vertexColors: true, roughness: 0.55 }), Corda: () => S({ color: 0xa08a5c, roughness: 1 }), Grao: () => S({ color: 0xc89c44, roughness: 1 }),
    };
    const m = (make[name] ?? (() => S({ color: 0xff00ff })))(); m.name = name; m.userData.shared = true; if (batch) m.vertexColors = true;
    if (!m.userData.soak && name !== 'Chama') soak(m);
    return m;
  })();
}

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
    basalt: canvasTex(512, (g, s) => ashlar(g, s, '#6a635b', '#8d8471', 7, 0.09)),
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
    limestone: pbr(std({ map: t.limestone, color: 0xffffff, roughness: 0.85 }), 'calcario'),
    limestoneWarm: pbr(std({ map: t.limestone, color: 0xf3dcb0, roughness: 0.85 }), 'calcario'),
    basalt: pbr(std({ map: t.basalt, color: 0xffffff, roughness: 0.95 }), 'basalto'),
    plaster: pbr(std({ map: t.plaster, color: 0xffffff, roughness: 0.9 }), 'reboco'),
    mud: pbr(std({ map: t.plaster, color: 0xb59670, roughness: 1 }), 'barro', { color: 0xf0e2cc }),
    wood: pbr(std({ map: t.wood, color: 0xffffff, roughness: 0.8 }), 'madeira'),
    darkWood: pbr(std({ map: t.wood, color: 0x6e5a48, roughness: 0.8 }), 'madeira', { color: 0x8a7058 }),
    marble: pbr(std({ map: t.marble, color: 0xffffff, roughness: 0.35 }), 'marmore'),
    road: pbr(std({ map: t.road, color: 0xffffff, roughness: 0.95 }), 'calcada'),
    gold: std({ color: 0xffc95a, metalness: 1, roughness: 0.25, emissive: 0x3a2400, emissiveIntensity: 0.4 }),
    bronze: std({ color: 0xa86b32, metalness: 0.9, roughness: 0.4 }),
    iron: std({ color: 0x777b80, metalness: 0.85, roughness: 0.45 }),
    leaf: std({ color: 0x5f6f45, roughness: 0.9 }),
    olive: std({ color: 0x7d8a67, roughness: 0.9 }),
    bark: std({ color: 0x80694f, roughness: 1 }),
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
