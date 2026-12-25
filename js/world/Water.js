// Água com ondas de Gerstner no vertex shader (sobre MeshStandardMaterial, mantendo PBR e névoa).
// A mesma soma de ondas roda na CPU para a flutuação do barco.
import * as THREE from 'three';

const WAVES = [
  // dirX, dirZ, steepness, wavelength
  [1.0, 0.3, 0.22, 18],
  [-0.4, 1.0, 0.18, 11],
  [0.7, -0.7, 0.15, 7],
  [-0.9, -0.2, 0.1, 4.2],
];

// Quadro de vértices por lado, por nível de qualidade (1 = o pedido por quem cria)
export const malha = { fator: 1 };
function plano(size, n, follow) {
  const geo = new THREE.PlaneGeometry(size, size, n, n); geo.rotateX(-Math.PI / 2);
  // Mar aberto: malha densa perto de quem olha e larga ao longe; anda junto com a câmera (as ondas são calculadas no mundo)
  if (follow) { const p = geo.attributes.position, h = size / 2, f = v => Math.sign(v) * h * (0.02 * Math.abs(v / h) + 0.98 * Math.abs(v / h) ** 3); for (let i = 0; i < p.count; i++) { p.setX(i, f(p.getX(i))); p.setZ(i, f(p.getZ(i))); } }
  return geo;
}

export class Water {
  // distancia(x, z): quão longe está a água mais próxima. As ondas morrem a 150 m; dali em diante basta uma malha lisa, com 28 vezes menos triângulos
  constructor({ size = 600, level = 0, color = 0x2a5560, segments = 180, follow = false, distancia = null }) {
    this.level = level;
    this.uniforms = { uTime: { value: 0 }, uAmp: { value: 0.35 } };
    const geo = this.fina = plano(size, Math.round(segments * malha.fator), follow); this.follow = follow; this.distancia = distancia; if (distancia) this.lisa = plano(size, 24, follow);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.92 });
    mat.onBeforeCompile = shader => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.uniforms.uAmp = this.uniforms.uAmp;
      const waveDecl = WAVES.map(w => `vec4(${w.map(v => v.toFixed(3)).join(',')})`).join(',');
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uTime; uniform float uAmp;
          varying float vCrest;
          const vec4 WAVES[4] = vec4[4](${waveDecl});
          void gerstner(vec4 w, vec2 p, inout vec3 disp, inout vec3 tangent, inout vec3 binormal) {
            vec2 d = normalize(w.xy);
            float k = 6.28318 / w.w;
            float c = sqrt(9.8 / k);
            float steep = w.z * uAmp;
            float a = steep / k;
            float f = k * (dot(d, p) - c * uTime);
            float cf = cos(f), sf = sin(f);
            disp += vec3(d.x * a * cf, a * sf, d.y * a * cf);
            tangent += vec3(-d.x * d.x * steep * sf, d.x * steep * cf, -d.x * d.y * steep * sf);
            binormal += vec3(-d.x * d.y * steep * sf, d.y * steep * cf, -d.y * d.y * steep * sf);
          }`)
        .replace('#include <beginnormal_vertex>', `
          vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 disp = vec3(0.0); vec3 tng = vec3(1.0, 0.0, 0.0); vec3 bin = vec3(0.0, 0.0, 1.0);
          for (int i = 0; i < 4; i++) gerstner(WAVES[i], wp.xz, disp, tng, bin);
          ${follow ? 'float calm = 1. - smoothstep(35., 150., length(position.xz)); disp *= calm; tng = mix(vec3(1., 0., 0.), tng, calm); bin = mix(vec3(0., 0., 1.), bin, calm);' : ''}
          vec3 objectNormal = normalize(cross(bin, tng));
          vCrest = disp.y;
          #ifdef USE_TANGENT
            vec3 objectTangent = vec3(tng);
          #endif`)
        .replace('#include <begin_vertex>', `vec3 transformed = position + disp;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vCrest;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.75, vec3(0.85, 0.92, 0.95), smoothstep(0.35, 1.2, vCrest));`);
    };
    mat.customProgramCacheKey = () => 'agua' + follow;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.y = level;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'water';
  }

  // Altura aproximada da superfície em (x, z) — usada pelo barco e pelo jogador nadando.
  heightAt(x, z) {
    const t = this.uniforms.uTime.value, amp = this.uniforms.uAmp.value;
    let y = 0;
    for (const [dx, dz, s, L] of WAVES) {
      const len = Math.hypot(dx, dz), nx = dx / len, nz = dz / len;
      const k = 6.28318 / L, c = Math.sqrt(9.8 / k);
      const a = (s * amp) / k;
      y += a * Math.sin(k * (nx * x + nz * z - c * t));
    }
    return this.level + y;
  }

  update(dt, focus) { this.uniforms.uTime.value += dt; if (this.follow && focus) { this.mesh.position.x = Math.round(focus.x / 4) * 4; this.mesh.position.z = Math.round(focus.z / 4) * 4; if (this.lisa) this.mesh.geometry = this.distancia(focus.x, focus.z) > 165 ? this.lisa : this.fina; } }
}
