// Mede o que não depende da placa de vídeo: chamadas de desenho, triângulos, memória e tempo de CPU da lógica e do envio do quadro.
//   node tests/desempenho.js [baixa|media|alta|ultra]
// O FPS só vale numa máquina com GPU: no jogo, abra o console e rode __game.medir() em cada nível.
const { chromium } = require('playwright');
(async () => {
  const q = process.argv[2] || 'media', b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 160, height: 90 } }); p.on('pageerror', e => { console.log('ERRO', e.stack); process.exitCode = 1; });
  await p.addInitScript(q => { localStorage.setItem('testemunha-quality', q); localStorage.setItem('testemunha-resolucao', 'fixa'); }, q);
  const t0 = Date.now(); await p.goto(process.env.JOGO || 'http://localhost:8123/index.html?prologo=0');
  await p.waitForFunction('window.__game && !document.getElementById("loading").textContent && window.__game.cast.ready', null, { timeout: 80000 });
  await p.evaluate(() => { const r = __game.renderer; r.compile = () => {}; r.__render = r.render; r.render = () => {}; document.getElementById('btn-new').click(); });
  await p.waitForFunction('window.__game.ctx.sandbox && !window.__game.ctx.busy()', null, { timeout: 60000 });
  const r = await p.evaluate(async () => {
    const G = __game, r = G.renderer, W = G.world, P = G.player, S = G.ctx.sandbox, out = [], wait = ms => new Promise(q => setTimeout(q, ms));
    for (const [n, x, z, yaw] of [['Belém', 20, 470, 3], ['Jerusalém, praça', 20, 346, .3], ['Cafarnaum', 176, -500, 0], ['Cesareia', -474, -40, 3.1], ['campo aberto', 0, 0, 1]]) {
      P.pos.set(x, W.heightAt(x, z), z); P.yaw = yaw; W.focus.copy(P.pos); const o = W.update, L = []; let k = 45; W.update = function (...a) { const t = performance.now(); o.apply(this, a); L.push(performance.now() - t); if (--k <= 0) G.turbo(0); }; G.turbo(1); while (k > 0) await wait(30); W.update = o; await wait(60);
      let calls = 0, tris = 0; const rb = r.renderBufferDirect; r.info.autoReset = false; r.info.reset(); r.render = r.__render; const cam = P.camera ?? G.ctx.camera, sc = G.ctx.scene ?? W.scene; r.render(sc, cam); calls = r.info.render.calls; tris = r.info.render.triangles; const near = [...S.crowds].reduce((s, c) => s + (c.actors?.filter(Boolean).length ?? 0), 0); r.render = () => {}; r.info.autoReset = true;
      L.sort((a, b) => a - b); out.push({ lugar: n, chamadas: calls, 'mil tri': Math.round(tris / 1000), 'pessoas detalhadas': near, 'lógica ms (mediana)': +L[L.length >> 1].toFixed(2), 'lógica ms (pior)': +L.at(-1).toFixed(1) });
    }
    return { out, mem: performance.memory.usedJSHeapSize / 1e6 | 0, geo: r.info.memory.geometries, tex: r.info.memory.textures, prog: r.info.programs.length };
  });
  console.log(q, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`, 'heap', r.mem, 'MB · geometrias', r.geo, '· texturas', r.tex, '· programas', r.prog); console.table(r.out); await b.close();
})();
