import * as THREE from 'three';
let base = null;
export function clothMaterial({ robe = 0xd8ccb0, hood = 0xd8ccb0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, vertexColors: true, name: 'Tecido' });
  const u = m.userData.tint = { robe: { value: new THREE.Color(robe) }, hood: { value: new THREE.Color(hood) } };
  m.onBeforeCompile = sh => {
    sh.uniforms.uRobe = u.robe; sh.uniforms.uHood = u.hood;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nvarying float vSlot; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlot = uv1.x; vRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRobe; uniform vec3 uHood; varying float vSlot; varying vec3 vRest;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vSlot > .5 && vSlot < 1.5) { vec3 c = uRobe; float b = step(abs(vRest.y - .5), .012); c *= mix(1., .5, b * .7); diffuseColor.rgb *= c; } else if (vSlot > 1.5 && vSlot < 2.5) diffuseColor.rgb *= uHood;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (vSlot > 3.5) { metalnessFactor = .85; roughnessFactor = .38; }');
  };
  m.customProgramCacheKey = () => 'tecido';
  return m;
}
