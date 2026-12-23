// Correções da pausa, dos botões de toque e das texturas ao trocar de nível.
const run = require('./navegador.js');
run('toque', `
  const mm = (await import('/js/world/Materials.js')).materials(), dedo = e => e.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true })), $ = s => document.querySelector(s), seen = e => getComputedStyle(e).display !== 'none';
  while (G.ctx.busy()) { G.dialogue.advance(); if (G.dialogue.current?.choices) G.dialogue.choose(G.dialogue.current.choices[0]); await wait(20); }
  dedo($('#touch-crouch')); ok(G.input.crouching(), 'botão Agachar'); dedo($('#touch-crouch')); ok(!G.input.crouching(), 'e levanta');
  ok(!seen($('#touch-quit')), 'Desistir escondido sem trabalho'); S.startJob({ id: 'x', title: 'Teste', update() {} }); ok(seen($('#touch-quit')), 'aparece com trabalho'); S.endJob(false); ok(!seen($('#touch-quit')), 'e some');
  ok(!mm.limestone.normalMap, 'nível baixo sem relevo');
  let n = 0; G.renderer.render = () => { n++; }; $('#hud-buttons [data-action=pause]').click(); await wait(300); n = 0; await wait(500); ok(n === 0, 'pausa não desenha', n);
  let falou = 0; G.ctx.say([{ s: 'x', t: 'teste' }]).then(() => { falou = 1; }); await wait(300); ok(!G.dialogue.active, 'fala espera a pausa');
  const q = $('#pause [data-action=quality]'); q.click(); await wait(1500); ok(!!mm.limestone.normalMap, 'subir de nível liga o relevo'); q.click(); q.click(); q.click(); await wait(400); ok(!mm.limestone.normalMap, 'voltar ao baixo desliga'); n = 0;
  $('#pause [data-action=resume]').click(); await wait(400); ok(n > 0, 'volta a desenhar'); ok(G.dialogue.active, 'e a fala aparece'); G.dialogue.advance(); G.dialogue.advance(); await wait(50); ok(falou, 'a conversa termina');
  G.medidor.alterna(true); await wait(1500); ok(/FPS/.test($('#medidor').textContent), 'medidor', $('#medidor').textContent.replace(/\\n/g, ' | ')); G.medidor.alterna(false);
`, { touch: true });
