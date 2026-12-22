// Base dos testes no navegador: abre o jogo, começa uma jornada e avança a lógica sem desenhar.
//   node tests/<teste>.js      (precisa do Playwright e de um servidor em http://localhost:8123)
const { chromium } = require('playwright');
module.exports = async function run(nome, corpo, { quality = 'baixa', touch = false, save = null } = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 }, hasTouch: touch }); let bad = 0;
  p.on('pageerror', e => { bad++; console.log('ERRO', e.stack); });
  p.on('console', m => { if (m.type() === 'error') { bad++; console.log('ERRO', m.text().slice(0, 600)); } });
  await p.addInitScript(([q, s]) => { localStorage.setItem('testemunha-quality', q); if (s) localStorage.setItem('testemunha-save', s); }, [quality, save]);
  await p.goto(process.env.JOGO || 'http://localhost:8123/index.html?prologo=0');
  await p.waitForFunction('window.__game && !document.getElementById("loading").textContent && window.__game.cast.ready', null, { timeout: 60000 });
  // só lógica: sem desenhar nem compilar shaders (as fotos ficam para tools/validation)
  await p.evaluate(() => { const r = __game.renderer; r.compile = r.render = () => {}; __game.env.updateEnvMap = () => {}; });
  await p.evaluate(() => { document.getElementById(document.getElementById('btn-continue').disabled ? 'btn-new' : 'btn-continue').click(); });
  await p.waitForFunction('window.__game.ctx.sandbox && !window.__game.ctx.busy()', null, { timeout: 60000 });
  const r = await p.evaluate(async src => {
    const G = window.__game, P = G.player, W = G.world, S = G.ctx.sandbox, T = S.traffic, out = [];
    const ok = (c, n, x = '') => out.push([!!c, n, String(x)]), wait = ms => new Promise(q => setTimeout(q, ms));
    // avança s segundos de jogo o mais rápido que der
    const sim = async (s, each) => { let n = Math.round(s * 30); const o = W.update; W.update = function (...a) { n--; o.apply(this, a); each?.(); if (n <= 0) G.turbo(0); }; G.turbo(12); while (n > 0) await wait(8); W.update = o; };
    const go = (x, z) => { P.pos.set(x, W.heightAt(x, z), z); W.focus.copy(P.pos); P.vel.set(0, 0, 0); };
    const key = (k, on = true) => on ? G.input.keys.add(k) : G.input.keys.delete(k);
    try { await eval('(async()=>{' + src + '})()'); } catch (e) { ok(false, 'exceção', e.stack); }
    return out;
  }, corpo);
  for (const [c, n, x] of r) { if (!c) bad++; console.log(`${c ? 'ok   ' : 'FALHA'} ${n} ${x}`); }
  await b.close(); console.log(`${nome}: ${bad ? bad + ' falha(s)' : 'tudo certo'}`); process.exitCode = bad ? 1 : 0;
};
