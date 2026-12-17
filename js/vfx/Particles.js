// NT_ApocalypseVFX — sistemas de partículas na GPU (equivalente ao Niagara): emissores
// com shader aditivo, trilhas de cometas para os cavaleiros, estrelas cadentes, chamas e luz.
import * as THREE from 'three';

const vert = `
  attribute float aSize; attribute float aSeed; attribute vec3 aVel; attribute vec3 aColor;
  uniform float uTime; uniform float uSpeed; uniform float uLife; uniform float uScale; uniform float uGravity;
  varying vec3 vColor; varying float vAlpha;
  void main() {
    float life = mod(uTime * uSpeed + aSeed * uLife, uLife);
    float t = life / uLife;
    vec3 p = position + aVel * life + vec3(0.0, -0.5 * uGravity * life * life, 0.0);
    p.x += sin(uTime * 0.7 + aSeed * 30.0) * 0.3;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale * (300.0 / -mv.z) * (1.0 - t * 0.6);
    vColor = aColor;
    vAlpha = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.7, 1.0, t));
  }`;
const frag = `
  uniform float uOpacity; varying vec3 vColor; varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor * (1.0 + a), a * a * vAlpha * uOpacity);
  }`;

export function emitter({ count = 500, box = [10, 10, 10], center = [0, 0, 0], vel = [0, 1, 0], spread = 0.5, colors = [0xffffff], size = 1, life = 4, speed = 1, gravity = 0, opacity = 1, blending = THREE.AdditiveBlending } = {}) {
  const pos = new Float32Array(count * 3), v = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const sz = new Float32Array(count), seed = new Float32Array(count);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    pos[i * 3] = center[0] + (Math.random() - 0.5) * box[0];
    pos[i * 3 + 1] = center[1] + (Math.random() - 0.5) * box[1];
    pos[i * 3 + 2] = center[2] + (Math.random() - 0.5) * box[2];
    v[i * 3] = vel[0] + (Math.random() - 0.5) * spread;
    v[i * 3 + 1] = vel[1] + (Math.random() - 0.5) * spread;
    v[i * 3 + 2] = vel[2] + (Math.random() - 0.5) * spread;
    c.set(colors[Math.floor(Math.random() * colors.length)]);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    sz[i] = size * (0.5 + Math.random());
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aVel', new THREE.BufferAttribute(v, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending,
    uniforms: { uTime: { value: 0 }, uSpeed: { value: speed }, uLife: { value: life }, uScale: { value: 1 }, uGravity: { value: gravity }, uOpacity: { value: opacity } },
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.update = dt => { m.uniforms.uTime.value += dt; };
  return pts;
}

// Trilha de cometa (cavaleiros do Apocalipse, luz de Damasco): segue uma curva.
export function cometTrail(color, { length = 120, size = 3 } = {}) {
  const pos = new Float32Array(length * 3), alpha = new Float32Array(length);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uSize: { value: size } },
    vertexShader: `attribute float aAlpha; uniform float uSize; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * (0.3 + aAlpha) * (300.0 / -mv.z); vA = aAlpha; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(uColor * (1.5 + a), a * vA); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  const hist = [];
  pts.push = p => {
    hist.unshift(p.clone());
    if (hist.length > length) hist.pop();
    for (let i = 0; i < length; i++) {
      const h = hist[Math.min(i, hist.length - 1)] || p;
      pos[i * 3] = h.x + (Math.random() - 0.5) * 0.4 * (i / length) * 6;
      pos[i * 3 + 1] = h.y + (Math.random() - 0.5) * 0.4 * (i / length) * 6;
      pos[i * 3 + 2] = h.z;
      alpha[i] = i < hist.length ? 1 - i / length : 0;
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  };
  return pts;
}

// Coluna/feixe de luz volumétrica (cone aditivo com fresnel).
export function lightBeam(color = 0xfff2c0, { radius = 3, height = 60, opacity = 0.35 } = {}) {
  const geo = new THREE.CylinderGeometry(radius * 0.4, radius, height, 32, 1, true);
  geo.translate(0, height / 2, 0);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal);
      vV = normalize(-(viewMatrix * wp).xyz); vY = uv.y; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = pow(abs(dot(vN, vV)), 1.5); float flick = 0.85 + 0.15 * sin(uTime * 3.0 + vY * 10.0);
      gl_FragColor = vec4(uColor, f * uOpacity * (1.0 - vY) * flick); }`,
  });
  const mesh = new THREE.Mesh(geo, m);
  mesh.update = dt => { m.uniforms.uTime.value += dt; };
  return mesh;
}
