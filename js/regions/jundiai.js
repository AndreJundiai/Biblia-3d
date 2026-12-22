// Prólogo (ficção): o apartamento de André em Jundiaí, 2027. Em primeira pessoa.
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

export default {
  id: 'jundiai', act: 'Prólogo', title: 'Jundiaí', ref: 'Elemento de ficção', era: 'Uma noite de 2027', firstPerson: true,
  env: { fixedTime: true, time: 0.02, fog: 0.0022, fogColor: 0x0a0f1c, clouds: 0.3, exposure: 2.3, shadowRange: 12 },
  mood: { root: 98, scale: 'dorian', density: 0.2, wind: 0.12, crowd: 0, waves: 0 },
  spawn: { x: 2.6, z: 2.2, heading: -2.5 },

  build(ctx) {
    const { world, state } = ctx, W = 9, D = 7, H = 2.7; world.setTerrain(() => 0);
    const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; world.add(o); return o; };
    const wall = std(0xb9b2a4), wood = std(0x6b4a30), dark = std(0x3a3f47, { roughness: 0.5 }), white = std(0xd9d6cd);
    // Sala: piso, teto e paredes; janela ampla ao norte (-Z)
    box(W, 0.1, D, 0, -0.05, 0, std(0x7a5a3c)); box(W, 0.1, D, 0, H + 0.05, 0, white);
    box(0.15, H, D, -W / 2, H / 2, 0, wall); box(0.15, H, D, W / 2, H / 2, 0, wall); box(W, H, 0.15, 0, H / 2, D / 2, wall);
    box(2.6, H, 0.15, -3.2, H / 2, -D / 2, wall); box(3.2, H, 0.15, 2.9, H / 2, -D / 2, wall); box(3.2, 0.9, 0.15, -0.3, 0.45, -D / 2, wall); box(3.2, 0.35, 0.15, -0.3, H - 0.17, -D / 2, wall);
    for (const x of [-1.9, -0.3, 1.3]) box(0.05, 1.5, 0.08, x, 1.62, -D / 2, dark);
    for (const [x, z, w, d] of [[-W / 2, 0, 0.4, D], [W / 2, 0, 0.4, D], [0, D / 2, W, 0.4], [0, -D / 2, W, 0.4]]) world.addBoxCollider(x, z, w, d);
    // Mesa, computador, cadeira
    box(2, 0.06, 0.8, -3, 0.75, -2.8, wood); for (const x of [-3.9, -2.1]) box(0.06, 0.75, 0.7, x, 0.37, -2.8, dark); world.addBoxCollider(-3, -2.8, 2, 0.9);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    box(1.12, 0.66, 0.04, -3, 1.24, -3.02, dark); const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.585), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.set(-3, 1.24, -2.99); world.add(screen);
    box(0.1, 0.2, 0.1, -3, 0.86, -3.05, dark); box(0.5, 0.02, 0.17, -3, 0.79, -2.65, dark); box(0.5, 0.06, 0.5, -2.7, 0.48, -1.9, dark); box(0.5, 0.65, 0.06, -2.7, 0.85, -1.64, dark); box(0.08, 0.45, 0.08, -2.7, 0.23, -1.9, dark);
    const glow = new THREE.PointLight(0x7fb0ff, 5, 6, 1.6); glow.position.set(-3, 1.4, -2.5); world.add(glow);
    // Cama, criado-mudo com abajur e o caderno
    box(1.6, 0.4, 2.1, 3.5, 0.2, 2.2, wood); box(1.55, 0.2, 2.05, 3.5, 0.48, 2.2, std(0x34506e)); box(1.2, 0.14, 0.4, 3.5, 0.63, 2.95, white); world.addBoxCollider(3.5, 2.2, 1.6, 2.1);
    box(0.5, 0.5, 0.45, 2.3, 0.25, 3.1, wood); box(0.24, 0.02, 0.17, 2.24, 0.51, 3.0, std(0x8a2d25)); const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.2, 16), new THREE.MeshBasicMaterial({ color: 0xffd49a })); shade.position.set(2.42, 0.86, 3.2); world.add(shade); box(0.03, 0.26, 0.03, 2.42, 0.63, 3.2, dark); world.addBoxCollider(2.3, 3.1, 0.6, 0.5);
    const lamp = new THREE.PointLight(0xffb870, 9, 9, 1.7); lamp.position.set(2.3, 1.2, 2.9); world.add(lamp);
    const soft = new THREE.PointLight(0xd8c8b8, 11, 14, 1.4); soft.position.set(0.3, 2.3, 0.2); world.add(soft); // luz do teto, fraca
    // Estante com livros, Bíblia aberta, cozinha, tapete, quadro
    box(0.35, 2, 1.8, 4.2, 1, -1.6, wood); world.addBoxCollider(4.2, -1.6, 0.5, 1.8); const cores = [0x6b2a22, 0x2a4a5a, 0x7a6a3a, 0x3a5a3a, 0x4a3050, 0x8a7a60];
    for (let s = 0; s < 4; s++) for (let i = 0; i < 13; i++) { const h = 0.24 + (i * 7 % 5) * 0.025; box(0.2, h, 0.08 + (i % 3) * 0.015, 4.0, 0.12 + s * 0.48 + h / 2, -2.38 + i * 0.125, std(cores[(i * 5 + s * 3) % 6])); }
    for (let s = 0; s < 4; s++) box(0.36, 0.03, 1.7, 4.18, 0.1 + s * 0.48, -1.6, white);
    box(0.5, 0.75, 0.5, 3.1, 0.37, -2.9, wood); const page = std(0xf1e8d2); for (const q of [-1, 1]) { const p = box(0.19, 0.02, 0.27, 3.1 + q * 0.1, 0.78, -2.9, page); p.rotation.z = q * 0.12; } world.addBoxCollider(3.1, -2.9, 0.55, 0.55);
    box(2.4, 0.9, 0.6, -3.2, 0.45, 3.1, white); box(2.5, 0.05, 0.66, -3.2, 0.92, 3.1, dark); box(0.7, 1.9, 0.65, -1.5, 0.95, 3.1, std(0x9ba1a6, { metalness: 0.5, roughness: 0.35 })); world.addBoxCollider(-2.7, 3.1, 3.4, 0.8);
    box(3, 0.015, 2.2, 0, 0.01, 0.2, std(0x74402f)); 
    // A cidade lá embaixo e a Serra do Japi no horizonte
    const hill = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 5), new THREE.MeshBasicMaterial({ color: 0x0b1420 })); for (let i = 0; i < 12; i++) { const m = hill.clone(); m.scale.set(110, 46 + (i * 37 % 30), 60); m.position.set(-420 + i * 78, -22, -380 - (i % 3) * 30); world.add(m); }
    const n = 170, inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(0x1b2230), n), win = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), n * 14), o = new THREE.Object3D(); let k = 0, seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 420, z = -30 - r() * 250, h = r() < 0.2 ? 24 + r() * 26 : 5 + r() * 12, w = 8 + r() * 7; o.rotation.set(0, 0, 0); o.position.set(x, h / 2 - 34, z); o.scale.set(w, h, w); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); for (let j = 0; j < 14; j++) { o.scale.setScalar(1); o.position.set(x + (r() - 0.5) * w * 0.8, -33 + r() * (h - 3), z + w / 2 + 0.06); o.updateMatrix(); win.setMatrixAt(k++, o.matrix); } }
    win.frustumCulled = inst.frustumCulled = false; world.add(inst); world.add(win);

    // Tela: código, depois a anomalia
    const seen = () => state.data.choices.jun_visto ?? 0; let mode = state.isDone('jun_anomalia') ? 1 : 0, last = -1;
    const paint = t => {
      g.fillStyle = mode ? '#05080f' : '#10151f'; g.fillRect(0, 0, 512, 288); g.textBaseline = 'top';
      if (!mode) { g.font = '15px monospace'; ['# relaciona acontecimentos e textos', 'for evento in novo_testamento:', '    contexto = historia.buscar(evento)', '    ligar(evento, contexto, referencias)', '', 'registros analisados: ' + (7957 - Math.max(0, 40 - Math.floor(t * 3) % 41))].forEach((l, i) => { g.fillStyle = i ? '#a9c7e8' : '#6f8a6a'; g.fillText(l, 24, 26 + i * 30); }); }
      else { g.fillStyle = '#ffd98a'; g.font = '26px Georgia'; g.fillText('πεπλήρωται ὁ καιρός', 30, 34); g.font = '18px monospace'; g.fillStyle = '#9fd8ff'; g.fillText('31.704° N   35.207° E', 30, 88); g.fillText('ἔτος ' + ['—', '6?', '5?', '4?'][Math.floor(t * 2) % 4] + ' a.C.', 30, 118); g.fillStyle = '#e8e2d0'; g.font = '17px Georgia'; if (mode > 1) ['Você conhece as Escrituras.', 'Mas compreenderia aquilo que testemunhasse?'].forEach((l, i) => g.fillText(l, 30, 172 + i * 28)); }
      tex.needsUpdate = true;
    };
    world.onUpdate((dt, t) => { const f = Math.floor(t * 4); if (f !== last) { last = f; paint(t); } glow.intensity = mode ? 7 + Math.sin(t * 23) * 3 * Math.random() : 5; if (mode) glow.color.setHex(0xffd08a); });

    const look = (id, pos, label, lines, radius = 1.6) => world.interact({ id: 'jun_' + id, pos, radius, label, markerHeight: 1.45, markerScale: 0.3, enabled: () => !state.data.choices['jun_' + id], action: async () => { state.setChoice('jun_' + id, 1); state.setChoice('jun_visto', seen() + 1); await ctx.say(lines); } });
    look('janela', [-0.3, 0, -2.9], 'Olhar pela janela', [{ s: 'André', t: 'Jundiaí, duas da manhã. A Serra do Japi está lá atrás, no escuro. A cidade toda dormindo, e eu aqui, discutindo com um programa.' }]);
    look('biblia', [2.9, 0, -2.3], 'Ler a Bíblia aberta', [{ s: 'André', t: 'Marcos, capítulo 1. "O tempo se cumpriu." A palavra grega é kairós: não o tempo do relógio, mas a hora certa.', r: 'Mc 1:15', codex: 'kairos' }, { s: 'André', t: 'Já li isso cem vezes. Saber eu sei. Então por que ainda acordo com medo?' }]);
    look('caderno', [2.2, 0, 2.4], 'Abrir o caderno', [{ s: 'Caderno de André', t: '"Trinta e três anos. Sei programar, sei as datas, sei os argumentos. O que eu faço com tudo isso?"' }, { s: 'Você', t: 'A caneta está em cima da página.', choices: [
      { t: 'Escrever: "Queria ter estado lá."', set: ['jun_nota', 'estar lá'], v: { esperanca: 1 } }, { t: 'Escrever: "Não quero só ter razão. Quero entender."', set: ['jun_nota', 'entender'], v: { fe: 1 } }, { t: 'Fechar o caderno e ligar para a mãe amanhã.', set: ['jun_nota', 'ligar para a mãe'], v: { amor: 1 } }] }]);
    world.interact({ id: 'jun_pc', pos: [-2.7, 0, -2.0], radius: 1.7, label: 'Usar o computador', markerHeight: 1.85, markerScale: 0.3, enabled: () => !state.isDone('jun_sinal'), action: async () => {
      if (!state.isDone('jun_anomalia')) {
        await ctx.say([{ s: 'André', t: 'Só mais um teste. O sistema lê os textos, cruza com a história e aponta o que se liga com o quê.' }, () => { mode = 1; ctx.audio.rumble(1.6); }, { s: 'André', t: 'Que é isso? Eu não escrevi isso. Coordenadas… e grego. "O tempo está cumprido."', r: 'Mc 1:15' }, { s: 'André', t: 'Essas coordenadas são de Belém.' }]);
        ctx.complete('jun_anomalia'); return;
      }
      await ctx.say([{ s: 'Você', t: 'As coordenadas continuam piscando. O programa não responde.', choices: [{ t: 'Procurar de onde vem o sinal.', set: ['jun_reacao', 'investigar'] }, { t: 'Puxar o cabo da tomada.', set: ['jun_reacao', 'desligar'], then: [{ s: 'André', t: 'Está fora da tomada. E a tela continua acesa.' }] }, { t: 'Orar antes de fazer qualquer coisa.', set: ['jun_reacao', 'orar'] }] }, () => { mode = 2; ctx.audio.rumble(2.5); }, { s: 'Mensagem na tela', t: 'Você conhece as Escrituras. Mas compreenderia aquilo que testemunhasse?' }, { s: 'André', t: 'O celular… está quente. Que luz é essa?' }]);
      ctx.complete('jun_sinal'); ctx.travel('terra', { white: true });
    } });
  },
  objective(state) { return state.isDone('jun_anomalia') ? 'Investigue a anomalia no computador' : 'Explore o apartamento e use o computador'; },
};
