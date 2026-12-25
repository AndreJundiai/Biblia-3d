// Luz e sombra mais baratas por pixel, remendadas nos pedaços de shader do three (r170).
// Em todos os níveis: a sombra é comparada pela própria placa (4 leituras no lugar de 16), não é lida em quem está de costas para o sol,
// e as tochas apagadas ou longe demais não entram na conta. No nível leve (a placa marca com SHADOWMAP_TYPE_BASIC): uma leitura só,
// brilho simplificado, e a luz que vem do céu sai de seis cores calculadas aqui, sem textura.
import * as THREE from 'three';

const C = THREE.ShaderChunk, falta = [];
const troca = (nome, de, por) => { const s = C[nome], r = s.replace(de, por); if (r === s) falta.push(nome); C[nome] = r; };
// Seis cores do céu, uma por lado: +x -x +y -y +z -z
export const seisCores = new Float32Array(18);

C.common += '\n#ifdef SHADOWMAP_TYPE_BASIC\n#define LEVE\n#endif\n';
troca('shadowmap_pars_fragment', /uniform sampler2D directionalShadowMap\[\s*NUM_DIR_LIGHT_SHADOWS\s*\];/, 'uniform highp sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];');
troca('shadowmap_pars_fragment', /vec2 cubeToUV\(/, `#if NUM_DIR_LIGHT_SHADOWS > 0
	float getShadow( highp sampler2DShadow mapa, vec2 tam, float forca, float vies, float raio, vec4 q ) {
		vec3 p = q.xyz / q.w; p.z += vies; float b = max( abs( p.x - .5 ), abs( p.y - .5 ) ); if ( b >= .5 || p.z > 1. ) return 1.;
		#ifdef LEVE
			float s = texture( mapa, p );
		#else
			vec2 u = p.xy * tam, o = floor( u + .5 ), f = u + .5 - o; o -= .5;
			vec2 w0 = 3. - 2. * f, w1 = 1. + 2. * f, a = ( o + ( 2. - f ) / w0 - 1. ) / tam, c = ( o + f / w1 + 1. ) / tam;
			float s = ( w0.x * w0.y * texture( mapa, vec3( a, p.z ) ) + w1.x * w0.y * texture( mapa, vec3( c.x, a.y, p.z ) ) + w0.x * w1.y * texture( mapa, vec3( a.x, c.y, p.z ) ) + w1.x * w1.y * texture( mapa, vec3( c, p.z ) ) ) * .0625;
		#endif
		return mix( 1., s, forca * ( 1. - smoothstep( .43, .5, b ) ) );                 // some aos poucos na borda da área com sombra
	}
	#endif
	vec2 cubeToUV(`);
troca('lights_fragment_begin', /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap/, 'directLight.color *= ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap');
troca('lights_fragment_begin', /pointLight = pointLights\[ i \];([\s\S]*?)(RE_Direct\([^;]*;)/, (_, a, b) => `pointLight = pointLights[ i ];\n if ( pointLight.color.r > 0.0 ) {${a} if ( directLight.visible ) { ${b} } }`);

// ---- só no nível leve
troca('envmap_physical_pars_fragment', '#ifdef USE_ENVMAP', `#ifdef USE_ENVMAP
	#ifdef LEVE
		uniform vec3 uCeu6[ 6 ];
		vec3 ceu6( vec3 n ) { vec3 q = n * n; return ( n.x > 0. ? uCeu6[ 0 ] : uCeu6[ 1 ] ) * q.x + ( n.y > 0. ? uCeu6[ 2 ] : uCeu6[ 3 ] ) * q.y + ( n.z > 0. ? uCeu6[ 4 ] : uCeu6[ 5 ] ) * q.z; }
	#endif`);
troca('envmap_physical_pars_fragment', /vec4 envMapColor = textureCubeUV\( envMap, envMapRotation \* worldNormal, 1\.0 \);/, m => `#ifdef LEVE\n return PI * ceu6( worldNormal ) * envMapIntensity;\n #else\n ${m}\n #endif\n #ifndef LEVE`);
troca('envmap_physical_pars_fragment', /return PI \* envMapColor\.rgb \* envMapIntensity;/, m => `${m}\n #endif`);
troca('envmap_physical_pars_fragment', /vec4 envMapColor = textureCubeUV\( envMap, envMapRotation \* reflectVec, roughness \);/, m => `#ifdef LEVE\n if ( roughness > .3 ) return ceu6( reflectVec ) * envMapIntensity;\n #endif\n ${m}`);
troca('lights_physical_pars_fragment', /reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX\([^;]*;/, m => `#ifdef LEVE
		if ( dotNL > 0. ) {
			vec3 h = normalize( directLight.direction + geometryViewDir ); float nh = saturate( dot( geometryNormal, h ) ), r2 = material.roughness * material.roughness, r4 = r2 * r2, d = ( nh * r4 - nh ) * nh + 1.;
			reflectedLight.directSpecular += irradiance * material.specularColor * min( r4 / ( PI * d * d ) * ( .25 + .25 * material.roughness ), 40. );
		}
	#else
		${m}
	#endif`);
if (falta.length) console.error('shader do three mudou: ' + falta.join(', '));
for (const k of ['standard', 'physical']) THREE.ShaderLib[k].uniforms.uCeu6 = { value: seisCores };

// Mapa de sombra: só profundidade. A cor existe porque o three exige um alvo, mas não é escrita
export class MapaSombra extends THREE.WebGLRenderTarget {
  constructor(n, fino) {
    const d = new THREE.DepthTexture(n, n, fino ? THREE.UnsignedIntType : THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    super(n, n, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat }); this.lendo = true; this.novo = true;
  }
  get texture() { return this.lendo ? this.depthTexture : this.textures[0]; }                 // quem ilumina lê a profundidade; quem desenha o mapa vê o alvo
  set texture(v) { this.textures[0] = v; }
  dispose() { this.depthTexture.dispose(); super.dispose(); }
}
// Liga o mapa de sombra ao renderer: durante a passada da sombra a cor fica travada
export function ligaMapa(renderer, luz) {
  const mapa = renderer.shadowMap, faz = mapa.render, cor = renderer.state.buffers.color;
  mapa.render = (luzes, cena, cam) => {
    const m = luz.shadow.map, vale = m instanceof MapaSombra && luzes.includes(luz); if (!vale) return faz.call(mapa, luzes, cena, cam);
    if (m.novo) mapa.needsUpdate = true; if (!mapa.autoUpdate && !mapa.needsUpdate) return faz.call(mapa, luzes, cena, cam);
    m.novo = false; m.lendo = false; cor.setMask(false); cor.setLocked(true);
    try { faz.call(mapa, luzes, cena, cam); } finally { cor.setLocked(false); cor.setMask(true); m.lendo = true; }
  };
}

// ---- Luz do céu em seis cores: a mesma conta do shader do céu (Preetham), somada em direções espalhadas pela esfera
const DIR = Array.from({ length: 64 }, (_, i) => { const y = 1 - (i + 0.5) / 32, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const LADO = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], RAY = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5], MIE = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14], ALTO = [0.26, 0.42, 0.70], BAIXO = [0.62, 0.68, 0.74], PISO = [0, 0.0003, 0.00075];
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, _s = new THREE.Vector3();
export function coresDoCeu(u, chapada = null) {
  if (chapada) { for (let l = 0; l < 6; l++) chapada.toArray(seisCores, l * 3); return; }
  const sol = _s.copy(u.sunPosition.value), sy = sol.y; sol.normalize();
  const E = 1000 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - Math.acos(Math.min(1, Math.max(-1, sol.y)))) / 1.5))), some = 1 - Math.min(1, Math.max(0, 1 - Math.exp(sy / 450000))), k = u.rayleigh.value - (1 - some), g = u.mieDirectionalG.value, look = u.uLook?.value ?? 0;
  const bR = RAY.map(v => v * k), bM = MIE.map(v => 0.434 * 0.2 * u.turbidity.value * 1e-17 * v * u.mieCoefficient.value), exp = 1 / (1.2 + 1.2 * some), poente = Math.min(1, Math.max(0, (1 - sol.y) ** 5)); seisCores.fill(0); const peso = new Float64Array(6);
  for (const d of DIR) {
    const z = Math.acos(Math.max(0, d[1])), inv = 1 / (Math.cos(z) + 0.15 * (93.885 - z * 180 / Math.PI) ** -1.253), ct = d[0] * sol.x + d[1] * sol.y + d[2] * sol.z, fR = 0.05968310365946075 * (1 + (ct * 0.5 + 0.5) ** 2), fM = 0.07957747154594767 * (1 - g * g) / (1 - 2 * g * ct + g * g) ** 1.5, cimo = suave(-0.02, 0.55, d[1]);
    for (let c = 0; c < 3; c++) {
      const F = Math.exp(-(bR[c] * 8400 * inv + bM[c] * 1250 * inv)), q = E * (bR[c] * fR + bM[c] * fM) / (bR[c] + bM[c]); let L = (q * (1 - F)) ** 1.5; L *= 1 + (Math.sqrt(q * F) - 1) * poente;
      const v = ((L + 0.1 * F) * 0.04 + PISO[c]) ** exp * (1 + (BAIXO[c] + (ALTO[c] - BAIXO[c]) * cimo - 1) * look);
      for (let l = 0; l < 6; l++) { const p = d[0] * LADO[l][0] + d[1] * LADO[l][1] + d[2] * LADO[l][2]; if (p > 0) seisCores[l * 3 + c] += v * p; }
    }
    for (let l = 0; l < 6; l++) peso[l] += Math.max(0, d[0] * LADO[l][0] + d[1] * LADO[l][1] + d[2] * LADO[l][2]);
  }
  for (let i = 0; i < 18; i++) seisCores[i] /= peso[Math.floor(i / 3)];
}
