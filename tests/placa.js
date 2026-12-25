// Custo do desenho na placa simulada: congela o jogo e cronometra a mesma cena várias vezes (fica o menor tempo).
//   node tests/placa.js [nível=baixa] [x=28] [z=345] [direção=3.6]        (JOGO=http://… mede outra cópia; LADO=80x36 quase elimina os pixels)
// Os números só servem para comparar antes e depois na mesma máquina: aqui quem desenha é o processador do servidor.
const { chromium } = require('playwright');
const [nivel = 'baixa', x = '28', z = '345', yaw = '3.6'] = process.argv.slice(2), url = process.env.JOGO || 'http://localhost:8123/index.html?prologo=0', [w, h] = (process.env.LADO || '800x360').split('x').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => console.log('ERRO', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('ERRO', m.text().slice(0, 300)); });
  await p.addInitScript(q => { localStorage.setItem('testemunha-quality', q); localStorage.setItem('testemunha-resolucao', 'fixa'); const raf = window.requestAnimationFrame.bind(window); window.__para = false; window.requestAnimationFrame = f => window.__para ? 0 : raf(f); }, nivel);
  await p.goto(url); await p.waitForFunction('window.__game && !document.getElementById("loading").textContent', null, { timeout: 60000 }); await p.evaluate(() => { __game.start('terra'); }); await p.waitForTimeout(300); await p.waitForFunction(() => __game.dialogue?.active || !__game.ctx.busy(), null, { timeout: 60000 });
  const poe = () => p.evaluate(([x, z, y]) => { const G = __game, P = G.player; P.pos.set(x, G.world.heightAt(x, z), z); P.yaw = y; P.pitch = 0.12; }, [+x, +z, +yaw]); await poe(); await p.waitForTimeout(3000); await poe(); await p.waitForTimeout(800);
  console.log(`${nivel} ${w}x${h} (${x}, ${z}) ` + await p.evaluate(async () => {
    const G = __game, R = G.renderer, gl = R.getContext(), px = new Uint8Array(4), menor = a => Math.min(...a).toFixed(0); __para = true; await new Promise(q => setTimeout(q, 300));
    const f = s => { const t = performance.now(); G.desenha(s); gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    f(true); f(false); const A = [], B = []; for (let i = 0; i < 8; i++) { A.push(f(false)); B.push(f(true)); } return `cena ${menor(A)} ms · cena com a sombra refeita ${menor(B)} ms`;
  })); await b.close();
})().catch(e => { console.log('FALHOU', e.message.slice(0, 300)); process.exit(1); });
