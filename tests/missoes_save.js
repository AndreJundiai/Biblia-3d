// Fechar o jogo no meio de uma missão e abrir de novo; e um save de antes das missões. node tests/missoes_save.js meio | fim | antigo
const { chromium } = require('playwright');
(async () => {
  let bad = 0; const ok = (c, n, x = '') => { if (!c) bad++; console.log(`${c ? 'ok   ' : 'FALHA'} ${n} ${x}`); };
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', e => { bad++; console.log('ERRO', e.stack); }); await p.addInitScript(() => localStorage.setItem('testemunha-quality', 'baixa'));
  const abre = async () => { await p.goto(process.env.JOGO || 'http://localhost:8123/index.html?prologo=0'); await p.waitForFunction('window.__game && !document.getElementById("loading").textContent && window.__game.cast.ready', null, { timeout: 60000 });
    await p.evaluate(() => { __game.renderer.compile = __game.renderer.render = () => {}; __game.env.updateEnvMap = () => {}; document.getElementById(document.getElementById('btn-continue').disabled ? 'btn-new' : 'btn-continue').click(); }); await p.waitForFunction('__game.ctx.sandbox && (!__game.ctx.busy() || __game.dialogue.active)', null, { timeout: 60000 }); };
  const parte = process.argv[2] ?? 'meio';
  await abre();
  const antes = await p.evaluate(async () => { const G = __game, S = G.ctx.sandbox, M = S.missoes; for (const k of ['paes_fim', 'herodes_fim']) G.state.data.completed[k] = true; S.save.missoes.dados.poco = { passo: 7, est: { verdade: 'avo' } }; M.comeca(M.acha('poco'), true); await new Promise(r => setTimeout(r, 1500)); S.persist(); G.state.save(); return [M.atual?.id, M.passo.id]; });
  if (parte === 'meio') { await abre();
  const d = await p.evaluate(async () => { await new Promise(r => setTimeout(r, 1500)); const M = __game.ctx.sandbox.missoes, r = [M.atual?.id ?? null, M.dado('poco').passo, M.dado('poco').est.verdade, M.lista().find(q => q.m.id === 'poco').estado]; if (!M.atual) { M.retoma('poco'); await new Promise(r => setTimeout(r, 1500)); } return [...r, M.atual?.id, M.passo?.id]; });
  ok(d[1] === 7 && d[2] === 'avo' && d[4] === antes[0] && d[5] === antes[1], 'fechar e abrir: continua no mesmo passo e com a mesma escolha', JSON.stringify(d));
  }
  // concluir, reabrir, consequência no mundo e vantagem continuam
  if (parte === 'fim') { await p.evaluate(async () => { const G = __game, M = G.ctx.sandbox.missoes, v = setInterval(() => { const D = G.dialogue; if (D.active) { if (D.typing) D.doneTyping(); D.advance(); } }, 5); await new Promise(r => setTimeout(r, 1500)); M.conclui(); await new Promise(r => setTimeout(r, 5000)); clearInterval(v); G.ctx.sandbox.persist(); G.state.save(); });
  await abre(); const f = await p.evaluate(() => { const M = __game.ctx.sandbox.missoes; return [M.dado('poco').fim?.verdade, !!M.tem('agua'), __game.ctx.sandbox.pois.some(q => /Elon/.test(q.it?.label ?? '')), M.save.fama.length]; });
  ok(f[0] === 'avo' && f[1] && f[2] && f[3] === 1, 'missão feita: consequência, vantagem e fama voltam ao reabrir', JSON.stringify(f));
  }
  // save de antes: sem o campo missoes
  if (parte === 'antigo') { const velho = await p.evaluate(() => { const G = __game; delete G.state.data.sandbox.missoes; G.state.data.sandbox.money = 77; G.ctx.sandbox.persist(); G.state.save(); return Object.keys(localStorage).find(k => /save-v1/.test(k)); });
  await p.evaluate(k => { const s = localStorage.getItem(k); window.addEventListener('beforeunload', () => localStorage.setItem(k, s)); }, velho);
  await abre(); const v = await p.evaluate(() => { const S = __game.ctx.sandbox; return [S.save.money, S.missoes.lista().filter(q => q.estado === 'nova').length, S.missoes.lista().some(q => q.d.fim), !!__game.state.isDone('paes_fim')]; });
  ok(v[0] === 77 && v[1] > 0 && !v[2] && v[3], 'save antigo abre com tudo o que tinha e as missões novas', JSON.stringify(v));
  }
  await b.close(); console.log(`missoes_save: ${bad ? bad + ' falha(s)' : 'tudo certo'}`); process.exitCode = bad ? 1 : 0;
})();
