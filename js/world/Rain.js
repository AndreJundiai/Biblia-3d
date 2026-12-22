// Chuva em riscos que acompanham a câmera: tudo no shader, sem mexer em vértices na CPU.
import * as THREE from 'three';

export class Rain {
  constructor(scene, n = 5000) {
    const pos = new Float32Array(n * 6), end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); pos.set([x, y, z, x, y, z], i * 6); end[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.u = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uA: { value: 0 }, uCol: { value: new THREE.Color(0xb8c4d0) }, uWind: { value: new THREE.Vector2(2.2, 0.8) } };
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aEnd; uniform float uT; uniform vec3 uCam; uniform float uA; uniform vec2 uWind; varying float vA;
        void main(){ const vec3 B = vec3(34., 20., 34.); float v = 19. + fract(position.x * 91.7) * 7.; vec3 w = position * B; w.y -= uT * v; w.xz += uWind * uT;
          vec3 c = uCam - B * .5; w = c + mod(w - c, B);                       // a caixa de gotas segue a câmera sem arrastar as gotas
          w -= vec3(uWind.x, -v, uWind.y) * aEnd * -.022; vec4 mv = viewMatrix * vec4(w, 1.); vA = (1. - smoothstep(8., 17., -mv.z)) * smoothstep(.4, 1.6, -mv.z) * step(fract(position.z * 57.3), uA); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ if (vA < .01) discard; gl_FragColor = vec4(uCol, vA * .34); }' }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.amount = 0;
  }
  update(dt, camera, light = 1) {
    this.mesh.visible = this.amount > 0.02; if (!this.mesh.visible) return;
    this.u.uT.value = (this.u.uT.value + dt) % 600; this.u.uA.value = this.amount; this.u.uCam.value.copy(camera.position); this.u.uCol.value.set(0xb8c4d0).multiplyScalar(0.35 + light * 0.65);
  }
}
