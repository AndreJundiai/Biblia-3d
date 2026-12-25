// Ponto de entrada: renderer, pós-processamento, loop principal, carregamento de regiões
// (streaming), HUD/UI e o "contexto" de jogo exposto aos scripts de cada região.
import * as THREE from 'three';
import './core/Motor.js';
import { ligaSombras } from './core/Sombra.js';
import { MapaSombra, ligaMapa } from './core/Luz.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { Rain } from './world/Rain.js';
import { malha } from './world/Water.js';
import { anisotropy, refreshTextures } from './world/Materials.js';
import { GameState } from './core/GameState.js';
import { Input } from './core/Input.js';
import { Environment } from './world/Environment.js';
import { World } from './world/World.js';
import { Player } from './player/Player.js';
import { Dialogue } from './dialogue/Dialogue.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { humanTime, Povo } from './characters/Humanoid.js';
import { Rebanho } from './characters/Animals.js';
import { olho } from './core/Fila.js';
import { models } from './world/Models.js';
import { cast, AMOUNT } from './characters/People.js';
import { emitter, lightBeam } from './vfx/Particles.js';
import { CODEX, LETTERS } from './data/codex.js';
import { drawMap, mapHitTest, GEO } from './ui/MapView.js';

import terra from './regions/terra.js';
import { LEGEND, drawIcon } from './sandbox/HUD.js';
import { TRY } from './sandbox/content.js';
import { HALF, SIZE, preparo } from './sandbox/geography.js';
import { naFolga } from './core/Folga.js';
import jundiai from './regions/jundiai.js';
import { Kairos } from './ui/Kairos.js';
import { amostra, ligaAmostra, refrescaLajes, ambiente, zeraPlacas } from './world/Amostra.js';
import { vesteMateriais, plantaCapitulo } from './world/Cenario.js';
import { aplicaOpcoes, painelOpcoes, opcoes, logica } from './core/Opcoes.js';
import { Dicas, legendaSom } from './ui/Dicas.js';
import { Medidor } from './ui/Medidor.js';
import { NIVEIS as LEVELS, Regulador, detectar } from './core/Desempenho.js';
import { STORY, nextStory } from './sandbox/content.js';
import belem from './regions/belem.js';
import galileia from './regions/galileia.js';
import jerusalem from './regions/jerusalem.js';
import damasco from './regions/damasco.js';
import efeso from './regions/efeso.js';
import roma from './regions/roma.js';
import { herodes, jordao, cafarnaum, paes, betania, jerico, paixao, golgota, ascensao } from './regions/capitulos/evangelhos.js';
import { pentecostes, antioquia, filipos, atenas, corinto, naufragio, cartas } from './regions/capitulos/atos.js';
import { igrejas, trombetas } from './regions/capitulos/apocalipse.js';
import patmos from './regions/patmos.js';
import visao from './regions/visao.js';
import novajerusalem from './regions/novajerusalem.js';

export const REGIONS = [terra, jundiai, belem, herodes, jordao, galileia, cafarnaum, paes, betania, jerico, jerusalem, paixao, golgota, ascensao, pentecostes, damasco, antioquia, filipos, atenas, corinto, efeso, naufragio, roma, cartas, patmos, igrejas, visao, trombetas, novajerusalem];
// Capítulos encadeados não voltam ao mundo aberto entre si
const CHAIN = ['herodes', 'golgota', 'atenas', 'corinto', 'igrejas', 'visao', 'trombetas', 'novajerusalem'];
const REGION_BY_ID = Object.fromEntries(REGIONS.map(r => [r.id, r]));

// ------------------------------------------------------------------ Renderer
const canvas = document.getElementById('game');
if (window.kairosSemGL) throw new Error('sem WebGL 2');   // js/aviso.js já explicou na tela
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.debug.checkShaderErrors = /[?&]erros/.test(location.search);      // conferir cada shader obriga a página a esperar por ele; só com ?erros=1
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } } };
// Níveis de qualidade. scale: resolução máxima · msaa: amostras · ao: oclusão ambiente · lights: tochas acesas ao mesmo tempo
export const QUALITY = {
  baixa: { label: 'Baixa', scale: 1.4, msaa: 0, shadow: 1024, grass: 0.35, bloom: 0, grain: 0, detail: 0.7, lights: 2, aniso: 1, rain: 1500 },
  media: { label: 'Média', scale: 1.25, msaa: 2, shadow: 2048, grass: 0.65, bloom: 0.15, grain: 0.02, detail: 1, lights: 3, aniso: 4, rain: 3000 },
  alta: { label: 'Alta', scale: 2, msaa: 4, shadow: 4096, grass: 1, bloom: 0.18, grain: 0.03, detail: 1.15, lights: 3, aniso: 8, rain: 5000 },
  ultra: { label: 'Ultra', scale: 2, msaa: 4, shadow: 4096, grass: 1.25, bloom: 0.2, grain: 0.03, detail: 1.6, lights: 5, aniso: 16, rain: 5000, ao: true, smaa: true },
};
// 'auto': o nível vem da placa e da memória do aparelho, e só desce; o que se aprendeu fica guardado para a próxima vez
const placa = (() => { try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) ?? ''); } catch { return ''; } })();
const palpite = () => detectar({ gpu: placa, toque: matchMedia('(pointer: coarse)').matches, memoria: navigator.deviceMemory ?? 0, nucleos: navigator.hardwareConcurrency ?? 0 });
const aprendido = () => { try { const a = JSON.parse(store.get('testemunha-auto')); return a?.placa === placa && QUALITY[a.nivel] ? a.nivel : null; } catch { return null; } };
let modo = store.get('testemunha-quality'); if (!QUALITY[modo]) modo = 'auto';
let quality = modo === 'auto' ? aprendido() ?? palpite() : modo;
let resFixa = store.get('testemunha-resolucao') === 'fixa';
const regulador = new Regulador();
// O nível baixo começa perto de 1 pixel por ponto e só sobe (até 1,4) se o aparelho tiver folga
const escalaInicial = () => quality === 'baixa' && devicePixelRatio >= 1.4 ? 0.7 : 1;
regulador.reinicia(escalaInicial());
// Sem alvo de ponto flutuante, o brilho estoura um pouco, mas o jogo abre
const alvo = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
const amostras = () => Math.min(QUALITY[quality].msaa, renderer.capabilities.maxSamples);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 6000);
const target = new THREE.WebGLRenderTarget(4, 4, { type: alvo, samples: amostras() });
const composer = new EffectComposer(renderer, target);
let ao = null, smaa = null;                    // só no nível ultra
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.2, 0.6, 0.85);
composer.addPass(bloom);
// Gradação de cor cinematográfica: contraste suave, sombras frias/luzes quentes, vinheta e grão de filme
// No mesmo passe, tone mapping e sRGB: um passe de tela cheia a menos em todos os níveis
const grade = new ShaderPass(new THREE.RawShaderMaterial({
  uniforms: { toneMappingExposure: { value: 1 }, tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.9 }, uLook: { value: 0 }, uGrain: { value: 0.035 } },
  vertexShader: `precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    precision highp float;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uVignette; uniform float uGrain; uniform float uLook; varying vec2 vUv;
    void main(){
      vec3 c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(texture2D(tDiffuse, vUv).rgb), 1.0)).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, 1.12);                                 // saturação
      c = c + (c - 0.5) * mix(0.08, 0.05, uLook);                                  // contraste
      c *= mix(vec3(0.96, 0.99, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.15, 0.85, l)); // split-toning
      vec2 d = vUv - 0.5;
      c *= 1.0 - dot(d, d) * uVignette * mix(1.0, 0.5, uLook);
      float g = fract(sin(dot(vUv * (uTime + 1.0), vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
}));
composer.addPass(grade);

function applyQuality() {
  const q = QUALITY[quality];
  renderer.shadowMap.enabled = true;
  const leve = quality === 'baixa', tipo = leve ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;      // o tipo também escolhe a conta de luz leve (js/core/Luz.js)
  if (renderer.shadowMap.type !== tipo) { renderer.shadowMap.type = tipo; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
  env.sun.shadow.mapSize.set(q.shadow, q.shadow); env.poupa = leve; env.areaSombra(leve ? 40 : Infinity); env.sombra.R = env.R;
  malha.fator = leve ? 0.68 : 1; world.grassScale = q.grass; world.detail = q.detail; world.nitidez = { baixa: 1, media: 1.5, alta: 2.6, ultra: 4.5 }[quality]; world.fino = { baixa: 0.7, media: 1.2, alta: 2, ultra: 3 }[quality]; world.lights = q.lights; povo.nivel(quality === 'baixa' ? 'leve' : 'normal'); cast.max = AMOUNT[quality]; anisotropy.value = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy()); refreshTextures(); refrescaLajes();
  grade.uniforms.uGrain.value = q.grain; bloom.enabled = q.bloom > 0;
  for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== amostras()) { t.samples = amostras(); t.dispose(); }
  if (q.ao && !ao) {
    // a profundidade da própria cena serve à oclusão: personagens e animais deformados na GPU ficam certos
    const d = composer.renderTarget2.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); composer.renderTarget2.dispose();
    ao = new GTAOPass(scene, camera, 4, 4); ao.setGBuffer(d, undefined); ao.blendIntensity = 0.85; ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 0.8, scale: 1.1, samples: 12 }); composer.insertPass(ao, 1);
    smaa = new SMAAPass(4, 4); composer.addPass(smaa);
  }
  if (ao) { ao.enabled = !!q.ao; smaa.enabled = !!q.smaa; }
  if (env.sun.shadow.map?.width !== q.shadow) { env.sun.shadow.map?.dispose(); env.sun.shadow.map = new MapaSombra(q.shadow, q.shadow > 2048); }
  document.getElementById('quality-label').textContent = modo === 'auto' ? `Automática (${q.label})` : q.label;
  document.getElementById('resolucao-label').textContent = resFixa ? 'Fixa' : 'Automática';
  resize();
}
let parado = 0;                                // quadros já desenhados com o jogo em pausa
function resize() {
  parado = 0;
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.max(0.5, Math.min(devicePixelRatio, QUALITY[quality].scale) * regulador.escala));
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
const medidor = new Medidor(renderer, () => `${QUALITY[quality].label}${modo === 'auto' ? ' (auto)' : ''} · resolução ${Math.round(regulador.escala * 100)}%`);

// ------------------------------------------------------------------ Sistemas
const state = new GameState();
const input = new Input(canvas);
const env = new Environment(scene, renderer);
const world = new World(scene);
const player = new Player(scene, camera, input);
// Gente e animais: escolhidos e enviados logo antes de desenhar, quando a câmera e as posições do quadro já estão prontas
const povo = new Povo(scene), rebanho = new Rebanho(scene);
ligaSombras(renderer); ligaMapa(renderer, env.sun); env.camera = camera; env.sombra.C = env.sun.target.position; world.sombra = env.sombra;
scene.onBeforeRender = (r, s, cam) => { olho.abre(cam); povo.monta(world); rebanho.monta(world); for (const c of world.canteiros) c.monta(world.focus, world.detail); };
const audio = new AudioEngine();
const dialogue = new Dialogue(state, input, audio);
amostra.on = store.get('testemunha-amostra') !== '0' && new URLSearchParams(location.search).get('amostra') !== '0'; document.getElementById('amostra-label').textContent = amostra.on ? 'Ligada' : 'Desligada';
applyQuality();

// Chuva (tempestade no lago)
const rain = new Rain(scene, QUALITY[quality].rain);

// ------------------------------------------------------------------ UI
const $ = s => document.querySelector(s);
const ui = {
  fade: $('#fade'), title: $('#title-screen'), hud: $('#hud'), region: $('#region-name'), objective: $('#objective'),
  prompt: $('#prompt'), toast: $('#toast'), card: $('#chapter-card'), codex: $('#codex'), kairos: $('#kairos'), map: $('#map'), pause: $('#pause'), opcoes: $('#opcoes'),
  touch: $('#touch'),
};
let toastTimer = 0;
function toast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 3800);
}
dialogue.onToast = toast;

function refreshHUD() {
  const v = state.data.virtues;
  for (const el of document.querySelectorAll('.virtue')) {
    const k = el.dataset.v;
    el.querySelector('b').textContent = k === 'cartas' ? `${state.data.letters.length}/${Object.keys(LETTERS).length}` : v[k];
  }
  if (current) {
    ui.region.textContent = current.title;
    ui.objective.textContent = current.objective(state, ctx);
  }
}
state.on('change', refreshHUD);
state.on('virtue', name => {
  const el = document.querySelector(`.virtue[data-v="${name}"]`);
  if (!el) return;
  el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
  toast({ fe: '+ Discernimento', esperanca: '+ Coragem', amor: '+ Empatia' }[name]);
});
state.on('codex', id => { if (!dialogue.active) toast(`Códice: ${CODEX[id]?.title ?? id}`); });

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function fadeTo(on, white = false, ms = 800) {
  ui.fade.style.transitionDuration = `${ms}ms`;
  ui.fade.classList.toggle('white', white);
  ui.fade.classList.toggle('visible', on);
  await sleep(ms);
}

function showCard(r) {
  ui.card.classList.remove('hidden');
  ui.card.querySelector('.act').textContent = r.act;
  ui.card.querySelector('.title').textContent = r.title;
  ui.card.querySelector('.ref').textContent = `${r.ref} · ${r.era}`;
  ui.card.style.animation = 'none'; void ui.card.offsetWidth; ui.card.style.animation = '';
  setTimeout(() => ui.card.classList.add('hidden'), 4600);
}

// ------------------------------------------------------------------ Contexto para regiões
let current = null;
let loading = false;
let paused = true;
let busyCount = 0;
const ctx = {
  scene, camera, world, state, player, env, audio, input,
  sandbox: null,
  refresh: () => refreshHUD(),
  hitstop: s => { slow = s; },
  banner: (a, b = '') => { const e = $('#banner'); e.querySelector('b').textContent = a; e.querySelector('span').textContent = b; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); },
  enterChapter: id => loadRegion(id),
  busy: () => dialogue.active || loading || busyCount > 0,
  say: async lines => {
    // Uma fala que chega durante a pausa espera o jogador voltar
    if (paused && ui.title.classList.contains('hidden')) { const onde = current; while (paused) await sleep(100); if (current !== onde) return; }
    player.frozen = true;
    if (lines.some(l => l.choices)) input.release();
    busyCount++;
    try { await dialogue.play(lines); } finally { busyCount--; player.frozen = false; refreshHUD(); }
  },
  toast,
  complete: id => { state.complete(id); refreshHUD(); audio.chord([0, 4, 7], 0.18); },
  travel: async (id, opts = {}) => { if (await registro()) return loadRegion(CHAIN.includes(id) ? id : 'terra', opts); },
  wait: sleep,
  fade: async (ms, mid) => { busyCount++; await fadeTo(true, false, ms / 2); await mid?.(); await fadeTo(false, false, ms / 2); busyCount--; },
  flash: async (color = 'white', ms = 800) => { await fadeTo(true, color === 'white', ms / 3); await sleep(ms / 3); await fadeTo(false, color === 'white', ms / 3); },
  vfx: opts => { const e = emitter(opts); world.add(e); world.onUpdate(dt => e.update(dt)); return e; },
  beam: (color, opts) => { const b = lightBeam(color, opts); world.add(b); world.onUpdate(dt => b.update(dt)); return b; },
  rain: amount => { rain.amount = amount; },
  lightning: () => {
    env.raio = 1;
    setTimeout(() => { env.raio = 0; }, 90);
    setTimeout(() => { env.raio = 0.65; }, 180);
    setTimeout(() => { env.raio = 0; audio.rumble(2.5); }, 260);
  },
  ending: async () => {
    if (!await registro()) return;
    await ctx.say([{ s: 'André', t: 'O celular acendeu pela última vez: Jundiaí, 2027. A mesma mesa, a mesma tela, a mesma madrugada.' }, { s: 'André', t: 'Eu pedi para entender. Agora sei o que fazer com o que vi: abrir o livro, e contar.' }]);
    showEnding();
  },
};

// Compila na mesma condição em que a cena será desenhada (alvo do composer); direto na tela, o Three.js faria outra versão de cada shader.
// Onde o navegador compila em paralelo, espera sem travar a página.
let compilando = false;                         // desenhar agora obrigaria a esperar cada shader na hora
// Cidades de casa romana (reboco pintado e telha) e cidades calçadas; nas aldeias o chão é de terra batida
const ROMANAS = new Set(['roma', 'efeso', 'corinto', 'filipos', 'atenas', 'antioquia', 'cartas']), CALCADAS = new Set([...ROMANAS, 'jerusalem', 'golgota', 'pentecostes', 'damasco']);
async function prepararShaders(max = 8000) {
  const antes = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget2);
  const mats = renderer.compile(scene, camera); renderer.setRenderTarget(antes); if (!mats) return;
  const t = performance.now(), falta = () => { for (const m of mats) { const p = renderer.properties.get(m).currentProgram; if (p && !p.isReady()) return true; } return false; };
  compilando = true; while (falta() && performance.now() - t < max) await sleep(30); compilando = false;
}

let slow = 0;
async function loadRegion(id, { white = false } = {}) {
  const r = REGION_BY_ID[id] || terra, from = current?.id;
  loading = true;
  ui.prompt.classList.add('hidden');
  if (white) await fadeTo(true, true, 1600); else { fadeTo(true, false, 500); await sleep(420); }
  if (ctx.sandbox) { ctx.sandbox.destroy(); ctx.sandbox = null; }
  ctx.cena = null; player.boat = null; player.dismount(); player.firstPerson = !!r.firstPerson; kairos.region = r.id;
  $('#loading-tip').textContent = r.id === 'terra' ? 'Preparando a terra…' : '';
  if (r.id === 'terra' && !models.ready) await Promise.race([models.load().catch(() => {}), sleep(12000)]);   // sem os modelos, valem as casas simples
  await sleep(30);
  cast.reset();
  world.clear();
  rain.amount = 0;
  env.configure(r.env);
  if (r.id === 'terra' && state.data.sandbox) env.time = state.data.sandbox.time ?? env.time;
  bloom.strength = r.bloom ?? QUALITY[quality].bloom; bloom.enabled = bloom.strength > 0;
  bloom.threshold = r.bloom ? 0.55 : 0.9;
  audio.setMood(r.mood);
  current = r;
  state.data.region = r.id;
  state.unlockRegion(r.id);
  if (r.id !== 'terra' && r.id !== 'jundiai') state.unlockCodex(r.id === 'novajerusalem' ? 'novaJerusalem' : r.id);
  state.save();
  const at = r.start ? r.start(state, from) : r.spawn;
  world.focus = new THREE.Vector3(at.x, 0, at.z);
  monta(r);
  // Garante ponto de nascimento em terra firme
  let { x, z } = at;
  if (r.id === 'terra') [x, z] = world.resolve(x, z, 0.5);
  for (let k = 0; k < 60 && world.groundAt(x, z).deep; k++) { x *= 0.92; z *= 0.92; }
  player.spawn(world, x, z, at.heading ?? 0);
  if (ctx.sandbox) { const [ox, oz] = world.resolve(x + 3.2, z + 3, 0.8); ctx.sandbox.placeOwn(ox, oz); ctx.sandbox.grass.update(true); }
  document.body.classList.toggle('open-world', !!ctx.sandbox);
  $('#loading-tip').textContent = '';
  env.update(0, player.pos);
  // Compila shaders antes de revelar a cena (evita engasgos)
  await prepararShaders();
  refreshHUD();
  await sleep(150);
  loading = false;
  fadeTo(false, white, white ? 2000 : 1200);
  if (r.id !== 'terra' || !from) showCard(r);
  if (r.id === 'terra' || CHAIN.includes(r.id)) arrive(from);
}
// Fim de capítulo: antes de partir, o KAIROS separa Bíblia, reconstrução, interpretação e ficção. Devolve false se o jogador foi para outro lugar.
async function registro() {
  const from = current?.id, fim = STORY.find(s => s.id === from); if (!fim || !state.isDone(fim.done)) return true;
  busyCount++; try { await sleep(400); openPanel(ui.kairos); kairos.study = from; kairos.show('registro'); while (paused) await sleep(120); } finally { busyCount--; }
  return current?.id === from && !loading;
}
// Chegada ao mundo aberto: por que André segue viagem
async function arrive(from) {
  const c = state.data.choices, fim = STORY.find(s => s.id === from), next = nextStory(state); busyCount++;
  try {
    if (from === 'jundiai' && !c.despertar) {
      state.setChoice('despertar', 1); await sleep(1300);
      await ctx.say([{ s: 'André', t: 'Terra. Estou deitado numa estrada de terra. Cadê o apartamento?' }, { s: 'Pastor de passagem', t: 'Achei que estivesse morto! E que roupas são essas? Ninguém vai deixar você entrar em Belém assim. Tome: túnica, sandálias e cajado. Eram do meu irmão.' }, { s: 'André', t: 'Entendi cada palavra, e não era português. O celular liga, mas sem sinal. Há um aplicativo que eu nunca instalei: KAIROS.', codex: 'kairos' }, { s: 'KAIROS', t: 'Você testemunha. Você não altera. Abra o aparelho com K. Para estudar um acontecimento, use B.' }]);
    }
    if (next && !c['pq_' + next.id] && (ctx.sandbox || current?.id === next.id) && (from === 'jundiai' || (fim && state.isDone(fim.done)))) { state.setChoice('pq_' + next.id, 1); await sleep(250); await ctx.say(next.porque.map(t => ({ s: 'André', t }))); if (ctx.sandbox) ctx.banner(next.title, next.hint); }
  } finally { busyCount--; }
}

// ------------------------------------------------------------------ Painéis
function openPanel(el) {
  input.release();
  if (el === ui.pause) renderDiary();
  for (const p of [ui.codex, ui.map, ui.pause, ui.kairos, ui.opcoes]) p.classList.toggle('hidden', p !== el);
  paused = true;
  input.enabled = false;
}
function closePanels(e) {
  if (!ui.opcoes.classList.contains('hidden') && ui.title.classList.contains('hidden')) return openPanel(ui.pause);   // das opções volta-se à pausa
  for (const p of [ui.codex, ui.map, ui.pause, ui.kairos, ui.opcoes]) p.classList.add('hidden');
  if (ui.title.classList.contains('hidden')) { paused = false; input.enabled = true; if (e?.type === 'click') input.lock(); }
}
document.querySelectorAll('.panel .close').forEach(b => b.addEventListener('click', closePanels));

function renderCodex(selected) {
  const list = ui.codex.querySelector('.codex-list');
  const entry = ui.codex.querySelector('.codex-entry');
  list.innerHTML = '';
  const cats = {};
  for (const id of state.data.codex) { const e = CODEX[id]; if (e) (cats[e.cat] ||= []).push(id); }
  const order = ['Sobre', 'Parábolas', 'Lugares', 'Eventos', 'Pessoas', 'Cultura', 'Epístolas'];
  for (const cat of order) {
    if (!cats[cat]) continue;
    const h = document.createElement('li'); h.className = 'cat'; h.textContent = cat; list.appendChild(h);
    for (const id of cats[cat]) {
      const li = document.createElement('li');
      li.textContent = CODEX[id].title;
      if (id === selected) li.classList.add('active');
      li.addEventListener('click', () => renderCodex(id));
      list.appendChild(li);
    }
  }
  const total = Object.keys(CODEX).length;
  if (selected && CODEX[selected]) {
    const e = CODEX[selected];
    entry.innerHTML = `<h3></h3>${e.ref ? '<p class="ref"></p>' : ''}<p class="body"></p>`;
    entry.querySelector('h3').textContent = e.title;
    if (e.ref) entry.querySelector('.ref').textContent = e.ref;
    entry.querySelector('.body').textContent = e.text;
  } else {
    entry.innerHTML = `<p class="muted">${state.data.codex.length} de ${total} entradas descobertas. Selecione uma entrada.</p>`;
  }
}

const kairos = new Kairos(state, { openMap: () => openMap(), missoes: () => ctx.sandbox?.missoes, fecha: () => closePanels() });
dialogue.where = () => current?.title ?? '';
function openKairos(tab) { if (ctx.busy()) return; if (current?.id === 'jundiai') return toast('O celular está carregando ao lado da cama.'); const seen = ctx.sandbox?.showPhone(); openPanel(ui.kairos); if (tab === 'exegeta') kairos.study = kairos.current(current?.id); kairos.show(tab); return seen; }
const mapCanvas = $('#map-canvas');
let mapMode = 'terra';
function openMap() { openPanel(ui.map); mapMode = ctx.sandbox ? 'terra' : 'mundo'; paintMap(); }
function paintMap() {
  const hub = mapMode === 'terra' && ctx.sandbox;
  ui.map.classList.toggle('square', !!hub);
  $('#map-title').textContent = hub ? 'A Terra' : 'O mundo mediterrâneo no século I';
  $('#map-mode').classList.toggle('hidden', !ctx.sandbox);
  $('#map-mode').textContent = hub ? 'Ver capítulos' : 'Ver a Terra';
  $('#map-hint').textContent = hub ? 'Clique para marcar o destino. Clique de novo perto dele para apagar.' : 'Clique num capítulo já visitado para voltar a ele.';
  const lg = $('#map-legend'); lg.innerHTML = '';
  if (hub) {
    ctx.sandbox.hud.bigMap(mapCanvas);
    for (const [k, n] of LEGEND) { const s = document.createElement('span'), c = document.createElement('canvas'); c.width = c.height = 44; drawIcon(c.getContext('2d'), k, 22, 22, 14); s.append(c, n); lg.append(s); }
  } else { mapCanvas.width = 900; mapCanvas.height = 520; drawMap(mapCanvas, REGIONS.filter(r => GEO[r.id]), state, current); }
}
$('#map-mode').addEventListener('click', () => { mapMode = mapMode === 'terra' ? 'mundo' : 'terra'; paintMap(); });
function renderDiary() {
  const d = $('#diary'); d.classList.toggle('hidden', !ctx.sandbox); if (!ctx.sandbox) return;
  const t = ctx.sandbox.save.tried; d.innerHTML = '';
  const h = document.createElement('h3'); h.textContent = `Diário (${Object.keys(t).length}/${TRY.length})`; d.append(h);
  const ul = document.createElement('ul'); for (const [k, n] of TRY) { const li = document.createElement('li'); li.textContent = n.replace(/\(([A-Z])\)/, (_, c) => `(${input.nome(c.toLowerCase())})`); if (t[k]) li.className = 'ok'; ul.append(li); } d.append(ul);
}
mapCanvas.addEventListener('click', e => {
  const r = mapCanvas.getBoundingClientRect();
  if (mapMode === 'terra' && ctx.sandbox) {
    const x = (e.clientX - r.left) / r.width * SIZE - HALF, z = (e.clientY - r.top) / r.height * SIZE - HALF, w = ctx.sandbox.waypoint;
    ctx.sandbox.waypoint = w && Math.hypot(w.x - x, w.z - z) < 30 ? null : { x, z };
    return paintMap();
  }
  const id = mapHitTest(REGIONS.filter(q => GEO[q.id]), state, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  if (id && id !== current?.id) { closePanels(); loadRegion(id); }
});

document.querySelectorAll('#hud-buttons button').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.action;
  if (a === 'codex') { openPanel(ui.codex); renderCodex(); }
  if (a === 'kairos') openKairos('agora');
  if (a === 'map') openMap();
  if (a === 'pause') openPanel(ui.pause);
}));
ui.pause.querySelectorAll('button[data-action]').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.action;
  if (a === 'resume') { closePanels(); input.lock(); }
  if (a === 'hub') { closePanels(); if (current?.id === 'jundiai') state.complete('jun_sinal'); if (current?.id !== 'terra') loadRegion('terra'); }
  if (a === 'opcoes') { desenhaOpcoes(); openPanel(ui.opcoes); }
  if (a === 'quality') { const M = ['auto', ...LEVELS]; modo = M[(M.indexOf(modo) + 1) % M.length]; store.set('testemunha-quality', modo); if (modo === 'auto') { store.set('testemunha-auto', ''); quality = palpite(); } else quality = modo; regulador.reinicia(escalaInicial()); applyQuality(); bloom.strength = current?.bloom ?? QUALITY[quality].bloom; bloom.enabled = bloom.strength > 0; toast('Qualidade ' + QUALITY[quality].label.toLowerCase() + '. Capim e multidão mudam na próxima vez que você entrar.'); }
  if (a === 'resolucao') { resFixa = !resFixa; store.set('testemunha-resolucao', resFixa ? 'fixa' : 'auto'); regulador.reinicia(escalaInicial()); applyQuality(); }
  if (a === 'amostra') { ligaAmostra(!amostra.on); store.set('testemunha-amostra', amostra.on ? '1' : '0'); $('#amostra-label').textContent = amostra.on ? 'Ligada' : 'Desligada'; parado = 0; }
  if (a === 'medidor') { $('#medidor-label').textContent = medidor.alterna() ? 'Ligado' : 'Desligado'; }
  if (a === 'audio') { $('#audio-label').textContent = audio.toggle() ? 'Ligado' : 'Desligado'; }
  if (a === 'title') { closePanels(); showTitle(); }
  if (a === 'reset') {
    // confirm() é bloqueado em molduras sandbox: confirmação em dois cliques
    if (b.dataset.armed) { state.reset(); delete b.dataset.armed; b.textContent = 'Apagar progresso'; closePanels(); showTitle(); }
    else { b.dataset.armed = '1'; b.textContent = 'Clique de novo para confirmar'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Apagar progresso'; }, 3000); }
  }
}));

// ------------------------------------------------------------------ Opções, dicas e legendas de som
aplicaOpcoes(); const dicas = new Dicas(Object.assign(ctx, { ui }), $('#dica'));
const desenhaOpcoes = painelOpcoes(ui.opcoes, { aviso: toast, reverDicas: () => dicas.zera(), mudou: k => { if (k === 'teclas') { input.keys.clear(); ui.prompt.dizendo = null; } if (k === 'corre' || k === 'agacha') input.correOn = input.agachaOn = false; } });
$('#btn-opcoes').addEventListener('click', () => { desenhaOpcoes(); openPanel(ui.opcoes); });
audio.onSom = (n, a) => legendaSom($('#sons'), n, a);

// ------------------------------------------------------------------ Aparelho de entrada
const mostraToque = () => ui.touch.classList.toggle('hidden', !input.isTouch || !ui.title.classList.contains('hidden'));
const dicaFala = () => { dialogue.hintEl.textContent = input.isTouch ? 'Toque para continuar' : input.device === 'controle' ? `${input.nome(' ')} para continuar` : 'Espaço / clique para continuar'; };
input.onDevice = () => { mostraToque(); dicaFala(); ui.prompt.dizendo = null; if (input.device !== 'teclado') input.release(); };
input.onControle = on => {
  toast(on ? 'Controle conectado' : 'Controle desconectado');
  if (!on && input.device === 'controle') { input.usa(matchMedia('(pointer: coarse)').matches ? 'toque' : 'teclado'); if (!paused && !loading && !dialogue.active) openPanel(ui.pause); }
};
dicaFala();
// O navegador só libera o som depois de um toque ou tecla; o botão do controle não conta
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (audio.ctx?.state === 'suspended' && !document.hidden) audio.ctx.resume(); });

// ------------------------------------------------------------------ Tela título
function showTitle() {
  paused = true;
  input.enabled = false;
  input.release();
  ui.title.classList.remove('hidden');
  ui.hud.classList.add('hidden');
  ui.touch.classList.add('hidden');
  $('#btn-continue').disabled = !state.hasSave();
  $('#chapter-list').classList.add('hidden');
}
function startGame() {
  audio.start();
  ui.title.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  mostraToque();
  paused = false;
  input.enabled = true;
  input.lock();
}
$('#btn-new').addEventListener('click', () => { if (ctx.sandbox) { ctx.sandbox.destroy(); ctx.sandbox = null; } state.reset(); current = null; startGame(); loadRegion(new URLSearchParams(location.search).get('prologo') === '0' ? 'terra' : 'jundiai'); });
$('#btn-continue').addEventListener('click', () => { if (ctx.sandbox) { ctx.sandbox.destroy(); ctx.sandbox = null; } state.load(); current = null; startGame(); loadRegion(state.data.region); });
input.onUnlock = () => { if (!paused && !dialogue.active && !loading) openPanel(ui.pause); };
$('#btn-chapters').addEventListener('click', () => {
  const list = $('#chapter-list');
  list.classList.toggle('hidden');
  list.innerHTML = '';
  if (state.hasSave()) state.load();
  REGIONS.forEach(r => {
    const unlocked = state.data.unlockedRegions.includes(r.id) || new URLSearchParams(location.search).has('todos');
    const b = document.createElement('button');
    b.disabled = !unlocked;
    b.innerHTML = `${r.title}<small>${r.act.split('—')[0].trim()} · ${r.ref}</small>`;
    b.addEventListener('click', () => {
      state.unlockRegion(r.id);
      startGame();
      loadRegion(r.id);
    });
    list.appendChild(b);
  });
});

function showEnding() {
  const v = state.data.virtues;
  const top = Object.entries(v).sort((a, b) => b[1] - a[1])[0][0];
  const words = {
    fe: 'André aprendeu a discernir: a fé é a certeza do que se espera (Hb 11:1).',
    esperanca: 'André aprendeu coragem, que nasce de uma esperança viva (1Pe 1:3).',
    amor: 'André aprendeu empatia: o maior destes é o amor (1Co 13:13).',
  };
  setTimeout(async () => {
    await fadeTo(true, true, 2500);
    ui.card.classList.remove('hidden');
    ui.card.style.animation = 'none';
    ui.card.style.opacity = 1;
    ui.card.style.color = '#3a2a10';
    ui.card.style.textShadow = 'none';
    ui.card.querySelector('.act').textContent = 'Fim';
    ui.card.querySelector('.title').textContent = 'KAIROS';
    ui.card.querySelector('.ref').textContent = `${words[top]}  Discernimento ${v.fe} · Coragem ${v.esperanca} · Empatia ${v.amor} · Cartas ${state.data.letters.length}/${Object.keys(LETTERS).length} · Códice ${state.data.codex.length}/${Object.keys(CODEX).length}`;
    await sleep(9000);
    ui.card.classList.add('hidden');
    ui.card.removeAttribute('style');
    showTitle();
    await fadeTo(false, true, 1500);
  }, 500);
}

// ------------------------------------------------------------------ Loop
const clock = new THREE.Clock();
let elapsed = 0;
// Aparelho lento: primeiro baixa a resolução; no modo automático, se não bastar, também o nível
function autoQuality(raw) {
  const a = regulador.quadro(raw, { resolucao: !resFixa }); if (!a) return;
  if (a.escala) return resize();
  if (modo !== 'auto' || quality === 'baixa') return;
  quality = LEVELS[LEVELS.indexOf(quality) - 1]; store.set('testemunha-auto', JSON.stringify({ placa, nivel: quality })); regulador.reinicia(escalaInicial());
  applyQuality(); bloom.strength = current?.bloom ?? QUALITY[quality].bloom; bloom.enabled = bloom.strength > 0; toast('Qualidade reduzida para o jogo ficar mais fluido');
}
let turbo = 0, shadowTick = 0, meter = null;
// Mede o FPS de verdade nesta máquina: no console, `await __game.medir()` (10 s parado ou andando)
async function medir(s = 10) { meter = []; await new Promise(r => setTimeout(r, s * 1000)); const m = meter.sort((a, b) => a - b); meter = null; const r = { qualidade: quality, fps: +(m.length / m.reduce((a, b) => a + b, 0)).toFixed(1), 'fps nos 5% piores': +(1 / m[Math.floor(m.length * 0.95)]).toFixed(1), resolucao: renderer.getDrawingBufferSize(new THREE.Vector2()).toArray().join('x') }; console.table(r); return r; }
function frame() {
  requestAnimationFrame(frame);
  if (turbo) { for (let i = 0; i < turbo; i++) tick(1 / 30); return; } // testes automáticos: lógica sem desenhar
  tick();
}
function tick(fixed) {
  const raw = fixed ?? clock.getDelta();
  let dt = Math.min(raw, 1 / 20);
  if (!fixed) medidor.inicio(raw);
  input.update(raw);
  if (!fixed) { if (paused || loading) regulador.quebra(); else autoQuality(raw); }
  if (slow > 0) { slow -= dt; dt *= 0.12; } // pausa curta no impacto
  humanTime.value += dt;
  if (!paused) {
    elapsed += dt;
    state.data.playTime += dt;
    // Teclas globais
    if (!dialogue.active) {
      if (input.hit('j')) { openPanel(ui.codex); renderCodex(); }
      else if (input.hit('m')) openMap();
      else if (input.hit('k')) openKairos('agora');
      else if (input.hit('b')) openKairos('exegeta');
      else if (input.hit('escape') || input.hit('p')) openPanel(ui.pause);
    }
    if (!loading) {
      player.update(dt, elapsed);
      (world.focus ||= new THREE.Vector3()).copy(player.pos);
      world.update(dt, elapsed);
      cast.update(dt, world, camera, player);
      dialogue.update(); dicas.update(dt);
      // Interação
      if (!ctx.busy()) {
        const it = world.nearestInteractable(player.pos) || ctx.sandbox?.extra();
        if (it) {
          if (ui.prompt.dizendo !== it.label) { ui.prompt.dizendo = it.label; ui.prompt.innerHTML = `<kbd>${input.nome('e')}</kbd>`; ui.prompt.append(it.label); }
          ui.prompt.classList.remove('hidden');
          if (input.hit('e')) { ui.prompt.classList.add('hidden'); Promise.resolve(it.action()).then(refreshHUD); }
        } else ui.prompt.classList.add('hidden');
      } else ui.prompt.classList.add('hidden');
    }
    env.update(dt, player.pos);
    audio.update();
    // Chuva acompanha a câmera
    rain.update(dt, camera, env.day ?? 1);
    if (Math.floor(elapsed) % 15 === 0 && Math.floor(elapsed - dt) % 15 !== 0) state.save();
  } else if (!ui.title.classList.contains('hidden')) {
    // Tela título: câmera orbitando lentamente a região atual
    elapsed += dt;
    const t = elapsed * 0.05;
    camera.position.set(Math.sin(t) * 60, 30, Math.cos(t) * 60);
    camera.lookAt(0, 8, 0);
    world.update(dt, elapsed); cast.update(dt, world, camera);
    env.update(dt, new THREE.Vector3());
  } else if (!dialogue.active) {
    if (input.pressed.has('escape')) closePanels();
  }
  input.endFrame();
  grade.uniforms.uLook.value = env.look ?? 0; grade.uniforms.uTime.value = elapsed % 100; grade.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
  // Em pausa a imagem não muda: desenha três quadros e para
  parado = paused && !loading && ui.title.classList.contains('hidden') ? parado + 1 : 0;
  if (!fixed && parado <= 3 && !compilando) { medidor.antes(); meter?.push(raw); desenha(quality !== 'baixa' || !!(shadowTick ^= 1), dt); medidor.depois(); }   // no nível baixo, sombras a cada dois quadros
}
// Um quadro na tela. sombra: refaz o mapa de sombras agora (uma vez só, mesmo nos níveis com vários passes)
function desenha(sombra = true, dt = 1 / 60) {
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = sombra;
  composer.writeBuffer = composer.renderTarget1; composer.readBuffer = composer.renderTarget2; composer.render(dt);   // a cena sempre no alvo que tem profundidade
}

// Jogo minimizado ou aba escondida: grava e cala o som
document.addEventListener('visibilitychange', () => {
  if (!audio.ctx) return;
  if (document.hidden) { state.save(); audio.ctx.suspend(); } else audio.ctx.resume();
});

// Escape também fecha painéis quando o input do jogo está desabilitado
addEventListener('keydown', e => {
  const k = logica(e.key);
  const open = [ui.codex, ui.map, ui.pause, ui.kairos, ui.opcoes].some(p => !p.classList.contains('hidden'));
  if (open && (k === 'escape' || (k === 'j' && !ui.codex.classList.contains('hidden')) || (k === 'm' && !ui.map.classList.contains('hidden')) || ((k === 'k' || k === 'b') && !ui.kairos.classList.contains('hidden')))) {
    e.stopPropagation();
    setTimeout(closePanels, 0);
  }
});

// Monta a região. Fora do mundo aberto (que tem a planta das cidades), marca no chão o pé das paredes
function monta(r) {
  vesteMateriais(); zeraPlacas(); world.romano = ROMANAS.has(r.id); r.build(ctx); world.bake();
  if (r.id !== 'terra') plantaCapitulo(world.pes, CALCADAS.has(r.id));
  if (!r.env.vision && r.id !== 'jundiai') ambiente(world, env);
}
// ------------------------------------------------------------------ Boot
const people = cast.load().catch(e => console.warn('Modelos do Blender não carregaram; seguindo com as figuras simples.', e));
(async function boot() {
  // Cena de fundo para a tela título: Galileia ao entardecer
  current = null;
  env.configure({ ...galileia.env, fixedTime: false, time: 0.7 });
  monta(galileia);
  player.spawn(world, -14, 8, 0);
  player.model.visible = false;
  env.update(0, player.pos);                  // o mapa do céu entra antes de compilar; depois, cada shader seria feito duas vezes
  await prepararShaders();
  resize();
  frame();
  $('#loading').textContent = ''; window.kairosPronto?.();
  naFolga(...preparo); setTimeout(() => models.load().catch(() => {}), 600);        // enquanto a tela inicial está aberta: relevo, mapa e modelos do mundo aberto
  $('#btn-continue').disabled = !state.hasSave();
  await fadeTo(false, false, 1500);
  // Atalhos de teste: ?regiao=efeso
  const q = new URLSearchParams(location.search).get('regiao');
  if (q && REGION_BY_ID[q]) { state.load(); state.unlockRegion(q); startGame(); loadRegion(q); }
})();

if (new URLSearchParams(location.search).has('medidor')) { medidor.alterna(true); $('#medidor-label').textContent = 'Ligado'; }

// A placa de vídeo pode cair (memória cheia, motorista de vídeo reiniciado): grava e recomeça mais leve
canvas.addEventListener('webglcontextlost', () => {
  if (!ui.title.classList.contains('hidden')) { /* nada para gravar */ } else state.save();
  if (modo === 'auto' && quality !== 'baixa') store.set('testemunha-auto', JSON.stringify({ placa, nivel: LEVELS[LEVELS.indexOf(quality) - 1] }));
  window.kairosAviso?.('A placa de vídeo parou de responder. Seu progresso está salvo: recarregue e use "Continuar".' + (modo === 'auto' ? '' : ' Se acontecer de novo, baixe a qualidade no menu de pausa.'), true);
});

window.__game = { desenha, regulador, nivel: () => ({ modo, quality, placa }), cast, medir, medidor, turbo: n => { turbo = n; env.quiet = n > 0; }, renderer, input, dialogue, state, world, player, env, ctx, loadRegion, REGIONS, start: id => { startGame(); return loadRegion(id); } };
