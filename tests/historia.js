// A história de ponta a ponta. node tests/historia.js [região inicial] [região em que para]
// Partida automatizada: teleporta para interativos, responde diálogos e atravessa o jogo.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message + '\n' + e.stack));
  const startAt = process.argv[2] === '-' ? '' : process.argv[2], stopAt = process.argv[3]; let fim = false;
  await page.goto('http://localhost:8123/index.html' + (startAt ? '?regiao=' + startAt : ''));
  await page.waitForFunction('window.__game && !document.getElementById("loading").textContent', null, { timeout: 60000 });
  await page.evaluate(()=>{const r=__game.renderer;r.compile=r.render=()=>{};__game.env.updateEnvMap=()=>{}});
  if (!startAt) await page.click('#btn-new');
  await page.waitForTimeout(4000); await page.evaluate(()=>__game.turbo(3));
  // começando no meio, os capítulos anteriores contam como feitos
  if (startAt) await page.evaluate(async id => { const { STORY } = await import('./js/sandbox/content.js'), C = { belem: ['belem_pastores'], galileia: ['gal_pedro', 'gal_sermao'], jerusalem: ['jer_entrada'], golgota: ['jer_golgota'], damasco: ['dam_luz'], efeso: ['efe_priscila'], roma: ['rom_paulo'], patmos: ['pat_joao'], visao: ['vis_trono'] }; for (const c of STORY) { if (c.id === id) break; for (const k of [...C[c.id] ?? [], c.done]) __game.state.complete(k); } }, startAt);
  let lastRegion = '';
  const t0 = Date.now();
  while (Date.now() - t0 < (+process.env.LIMITE || 85000)) {
    const st = await page.evaluate(() => {
      const g = window.__game;
      const dlg = !document.getElementById('dialogue').classList.contains('hidden');
      const choices = document.querySelectorAll('#dialogue .choices button').length;
      const its = g.world.interactables.filter(i => i.enabled() && !i.id.startsWith('jun_janela') && (g.state.data.region !== 'terra' || i.id === 'historia'));
      return { region: g.state.data.region, dlg, choices, its: its.map(i => i.id), boat: !!g.player.boat, obj: document.getElementById('objective').textContent, busy: g.ctx.busy(), ending: !document.getElementById('title-screen').classList.contains('hidden') };
    });
    if (st.region !== lastRegion) { console.log('==> REGION', st.region, '|', st.obj, '| t=', ((Date.now()-t0)/1000).toFixed(0)); lastRegion = st.region; }
    if (stopAt && st.region === stopAt) { fim = true; console.log('chegou em', stopAt); break; }
    if (st.ending && st.region === 'novajerusalem') { fim = true; console.log('fim da história'); break; }
    if (st.dlg) {
      if (st.choices) await page.click('#dialogue .choices button');
      else await page.keyboard.press('e');
      await page.waitForTimeout(120);
      continue;
    }
    if (await page.evaluate(() => { const k = document.getElementById('kairos'); if (k.classList.contains('hidden')) return false; window.__reg = (window.__reg ?? 0) + 1; k.querySelector('.close').click(); return true; })) { console.log('  registro do capítulo'); continue; }
    if (st.busy) { await page.waitForTimeout(300); continue; }
    // Ações especiais
    const special = await page.evaluate(() => {
      const g = window.__game, p = g.player, r = g.state.data.region;
      if (r === 'galileia' && p.boat) {
        // empurra o barco para leste
        const b = p.boat; b.position.x = Math.min(b.position.x + 6, 166); p.pos.x = b.position.x;
        return 'boat ' + b.position.x.toFixed(0);
      }
      if (r === 'damasco' && !g.state.isDone('dam_luz')) { p.pos.set(0, 2, 0); p.model.position.copy(p.pos); return 'walk-damasco'; }
      return null;
    });
    if (special && !st.its.length) { await page.waitForTimeout(400); continue; }
    const guia = st.its.find(i => i.endsWith('_guia'));
    if (guia) { await page.evaluate(id => { const g = window.__game, it = g.world.interactables.find(i => i.id === id); g.player.pos.set(it.pos.x + 1, it.pos.y, it.pos.z + 1); }, guia); await page.waitForTimeout(300); continue; }
    if (st.its.length) {
      const id = st.its.find(i => !i.startsWith('desembarcar')) && !st.boat ? st.its[0] : st.its[0];
      await page.evaluate(id => {
        const g = window.__game, it = g.world.interactables.find(i => i.id === id);
        if (!g.player.boat) { g.player.pos.set(it.pos.x + 0.3, it.pos.y, it.pos.z + 0.3); g.player.model.position.copy(g.player.pos); }
      }, id);
      await page.waitForTimeout(250);
      await page.keyboard.press('e');
      console.log('  interact', id);
      await page.waitForTimeout(500);
      continue;
    }
    await page.waitForTimeout(500);
  }
  const final = await page.evaluate(() => JSON.stringify(window.__game.state.data));
  console.log(final);
  console.log(errors.slice(0, 20).join('\n'));
  if (!fim || errors.length) { console.log('FALHA: não chegou ao fim'); process.exitCode = 1; }
  await browser.close();
})();
