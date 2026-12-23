// Navegador sem WebGL 2: explica na tela, sem erro solto. node tests/semgl.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : o.call(this, t, ...a); }; });
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(2500); const t = await p.textContent('#aviso').catch(() => ''); const ok = /WebGL 2/.test(t);
  console.log(ok ? 'ok    mensagem' : 'FALHA sem mensagem', t); await b.close(); process.exitCode = ok ? 0 : 1;
})();
