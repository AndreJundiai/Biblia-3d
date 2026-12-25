// Bancada de desempenho: quanto um quadro custa ao processador, quanto vai à placa e quanto lixo o jogo gera.
//   node tests/bancada.js [nível=baixa] [lugares=praca,campo] [segundos=5]        (JOGO=http://… mede outra cópia do jogo)
// Chamadas e triângulos são médias: na Baixa, as sombras entram em metade dos quadros. Cada desenho é reduzido a um triângulo, para a placa simulada do servidor não disputar com o jogo. Serve para comparar antes e depois
// na MESMA máquina; não diz o FPS de um celular. FPS de verdade: ?medidor no endereço do jogo, no próprio aparelho.
const { chromium } = require('playwright');
const [nivel = 'baixa', lugares = 'praca,campo', seg = '5'] = process.argv.slice(2), url = process.env.JOGO || 'http://localhost:8123/index.html?prologo=0';
const LUGAR = { praca: ['terra', 28, 345, 3.6], cafarnaum: ['terra', 167, -513, 3.45], cesareia: ['terra', -503, -107, 3.45], campo: ['terra', -60, -15, 2.2], chegada: ['terra', 20, 470, 3], sicar: ['terra', 7, 46, 3.45], jerico: ['terra', 247, 332, 3.45] };
function espia(q) {
  localStorage.setItem('testemunha-quality', q); localStorage.setItem('testemunha-resolucao', 'fixa');
  const C = window.__C = { calls: 0, tris: 0, T: [] }, get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, a) {
    const g = get.call(this, t, a); if (!/webgl/.test(t) || !g || g.__p) return g; g.__p = 1;
    const tri = (m, n, k = 1) => { C.calls++; if (m === 4) C.tris += n / 3 * k; }, um = new Int32Array([3]);
    const w = (o, n, f, m) => { const v = o[n]; if (v) o[n] = function (...x) { f(...x); return v.apply(o, m(x)); }; };
    w(g, 'drawArrays', (m, _, n) => tri(m, n), x => [x[0], x[1], Math.min(3, x[2])]); w(g, 'drawElements', (m, n) => tri(m, n), x => [x[0], Math.min(3, x[1]), x[2], x[3]]);
    w(g, 'drawArraysInstanced', (m, _, n, k) => tri(m, n, k), x => [x[0], x[1], Math.min(3, x[2]), Math.min(1, x[3])]); w(g, 'drawElementsInstanced', (m, n, _, __, k) => tri(m, n, k), x => [x[0], Math.min(3, x[1]), x[2], x[3], Math.min(1, x[4])]);
    const ge = g.getExtension.bind(g), cache = {}; g.getExtension = n => {
      if (n in cache) return cache[n]; const e = cache[n] = ge(n); if (n !== 'WEBGL_multi_draw' || !e) return e;
      const soma = (m, cs, o, k) => { let t = 0; for (let i = 0; i < k; i++) t += cs[o + i]; tri(m, t); };
      w(e, 'multiDrawElementsWEBGL', (m, cs, o, _, __, ___, k) => soma(m, cs, o, k), x => [x[0], um, 0, x[3], x[4], x[5], Math.min(1, x[6])]); w(e, 'multiDrawArraysWEBGL', (m, _, __, cs, o, k) => soma(m, cs, o, k), x => [x[0], x[1], x[2], um, 0, Math.min(1, x[5])]); return e;
    };
    return g;
  };
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { const a = performance.now(); f(t); if (C.rec) C.T.push([performance.now() - a, C.calls, C.tris]); C.calls = C.tris = 0; });
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] }), p = await b.newPage({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true }), s = await p.context().newCDPSession(p);   // como celular: com mouse, a captura do ponteiro num navegador sem tela distorce tudo
  p.on('pageerror', e => console.log('ERRO', e.message)); await p.addInitScript(espia, nivel); await s.send('Performance.enable', { timeDomain: 'threadTicks' });
  const pronto = () => p.waitForFunction(() => __game.dialogue?.active || !__game.ctx.busy(), null, { timeout: 60000 }), metrica = async () => Object.fromEntries((await s.send('Performance.getMetrics')).metrics.map(q => [q.name, q.value]));
  let t0 = Date.now(); await p.goto(url); await p.waitForFunction('window.__game && !document.getElementById("loading").textContent', null, { timeout: 60000 }); const abre = (Date.now() - t0) / 1000; let atual = null, entra = '';
  for (const n of lugares.split(',')) {
    const [id, x, z, yaw] = LUGAR[n] ?? [n];
    if (atual !== id) { t0 = Date.now(); await p.evaluate(id => { __game.start(id); }, id); await p.waitForTimeout(300); await pronto(); entra += ` ${id} ${((Date.now() - t0) / 1000).toFixed(1)} s`; atual = id; }
    const poe = () => x !== undefined && p.evaluate(([x, z, y]) => { const G = __game, P = G.player; P.pos.set(x, G.world.heightAt(x, z), z); P.yaw = y; P.pitch = 0.12; }, [x, z, yaw]); await poe(); await p.waitForTimeout(2500); await poe(); await p.waitForTimeout(500);
    const a = await metrica(), h = await p.evaluate(() => { __C.T = []; __C.rec = true; let u = performance.memory.usedJSHeapSize, soma = 0; __C.h = setInterval(() => { const v = performance.memory.usedJSHeapSize; if (v > u) soma += v - u; u = v; __C.lixo = soma; }, 50); return 0; }); void h;
    // um dedo arrasta a câmera durante a medida (DEDO=0 desliga)
    const toque = (type, x) => s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 150 }] }), fim = Date.now() + seg * 1000;
    if (process.env.DEDO !== '0') { await toque('touchStart', 560); for (let i = 0; Date.now() < fim; i++) { await toque('touchMove', 560 + Math.sin(i / 8) * 60); await p.waitForTimeout(16); } await toque('touchEnd'); } else await p.waitForTimeout(seg * 1000);
    const f = await metrica(), { T, lixo } = await p.evaluate(() => { __C.rec = false; clearInterval(__C.h); return { T: __C.T, lixo: __C.lixo }; });
    const media = i => T.reduce((a, q) => a + q[i], 0) / T.length, js = T.map(q => q[0]).sort((a, b) => a - b), k = T.length, principal = (f.TaskDuration - a.TaskDuration) * 1000 / k;
    console.log(`${nivel} ${n.padEnd(10)} JavaScript ${js[k >> 1].toFixed(1)} ms (5% piores ${js[Math.floor(k * 0.95)].toFixed(1)}, pior ${js[k - 1].toFixed(0)}) · processador da linha principal ${principal.toFixed(1)} ms · ${Math.round(media(1))} chamadas · ${Math.round(media(2) / 1000)} mil triângulos · lixo de JavaScript ${(lixo / k / 1024).toFixed(0)} KB por quadro · ${k} quadros`);
  }
  console.log(`${nivel} · abre em ${abre.toFixed(1)} s · entra:${entra}`); await b.close();
})().catch(e => { console.log('FALHOU', e.message.slice(0, 300)); process.exit(1); });
