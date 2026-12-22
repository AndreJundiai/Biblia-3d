// Uma gravação da versão antiga (antes do mundo aberto) continua funcionando.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }); let bad = 0;
  const ok = (c, n, x = '') => { if (!c) bad++; console.log(c ? 'ok   ' : 'FALHA', n, x); }; p.on('pageerror', e => { bad++; console.log('ERRO', e.stack); });
  await p.addInitScript(k => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem(k, JSON.stringify({ region: 'galileia', unlocked: ['belem', 'galileia'], completed: { belem_pastores: true, belem_gruta: true }, codex: ['belem'], letters: [], delivered: [], virtues: { fe: 2, esperanca: 1, amor: 1 }, choices: {}, playTime: 300 })); } }, 'testemunha-nt-save-v1');
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game && !document.getElementById("loading").textContent', null, { timeout: 60000 });
  await p.evaluate(() => { const r = __game.renderer; r.compile = r.render = () => {}; __game.env.updateEnvMap = () => {}; document.getElementById('btn-continue').click(); });
  await p.waitForFunction('!__game.ctx.busy() && __game.state.data.region && document.getElementById("title-screen").classList.contains("hidden")', null, { timeout: 40000 });
  const a = await p.evaluate(() => ({ r: __game.state.data.region, v: __game.state.data.virtues.fe, c: __game.state.isDone('belem_gruta') })); ok(a.v === 2 && a.c, 'progresso antigo mantido', JSON.stringify(a));
  await p.evaluate(() => __game.start('terra')); await p.waitForFunction('__game.ctx.sandbox && !__game.ctx.busy()', null, { timeout: 40000 });
  const o = await p.evaluate(() => document.getElementById('objective').textContent); ok(/fuga na noite/.test(o), 'a história continua de onde parou', o);
  await b.close(); process.exitCode = bad ? 1 : 0;
})();
