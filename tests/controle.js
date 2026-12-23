// Controle (simulado), troca de aparelho de entrada, modo automático e queda da placa de vídeo.
const run = require('./navegador.js');
run('controle', `
  const $ = s => document.querySelector(s), seen = e => !!e && e.getClientRects().length > 0, P0 = { id: 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  let on = true; navigator.getGamepads = () => on ? [null, P0] : [];
  const seg = async (i, ms = 120) => { P0.buttons[i] = { pressed: true, value: 1 }; await wait(ms); P0.buttons[i] = { pressed: false, value: 0 }; await wait(80); };
  while (G.ctx.busy()) { G.dialogue.advance(); if (G.dialogue.current?.choices) G.dialogue.choose(G.dialogue.current.choices[0]); await wait(20); }
  P0.axes[0] = 0.1; await wait(150); ok(G.input.device === 'teclado', 'folga do analógico não conta'); P0.axes[0] = 0;
  const a = P.pos.clone(); P0.axes[1] = -1; await wait(900); ok(G.input.device === 'controle', 'aparelho passa a ser o controle'); ok(P.pos.distanceTo(a) > 0.8, 'analógico anda', P.pos.distanceTo(a).toFixed(2)); P0.axes[1] = 0; await wait(300); ok(G.input.moveVector().y === 0, 'e para');
  const y = P.yaw; P0.axes[2] = 1; await wait(300); P0.axes[2] = 0; ok(Math.abs(P.yaw - y) > 0.1, 'câmera gira', (P.yaw - y).toFixed(2));
  await seg(1); ok(G.input.crouching(), 'B agacha'); await seg(1); ok(!G.input.crouching(), 'B levanta');
  P0.buttons[7] = { pressed: true, value: 1 }; await wait(80); ok(G.input.running(), 'gatilho corre'); P0.buttons[7] = { pressed: false, value: 0 };
  ok(G.input.nome('e') === 'X', 'nome no Xbox'); P0.id = 'DualSense (Vendor: 054c)'; await seg(16); ok(G.input.nome('e') === '□', 'nome no PlayStation');
  await seg(9); ok(seen($('#pause')), 'Menu abre a pausa'); const f0 = document.activeElement; ok($('#pause').contains(f0) && f0.dataset.action === 'resume', 'foco em Retomar');
  await seg(13); ok(document.activeElement !== f0 && $('#pause').contains(document.activeElement), 'direcional move o foco', document.activeElement.textContent);
  await seg(1); ok(!seen($('#pause')), 'B fecha'); await wait(200); ok(!G.input.crouching(), 'sem agachar ao fechar');
  await seg(8); ok(seen($('#map')), 'View abre o mapa'); P0.axes[0] = 1; await wait(500); P0.axes[0] = 0; ok(!$('#mira').classList.contains('hidden'), 'mira no mapa'); const w0 = S.waypoint; await seg(0); ok(S.waypoint && S.waypoint !== w0, 'marca o destino', JSON.stringify(S.waypoint)); await seg(1);
  let r = null; const fala = G.ctx.say([{ s: 'x', t: 'um' }, { s: 'x', t: 'dois', choices: [{ t: 'A', set: ['tst', 1] }, { t: 'B', set: ['tst', 2] }] }]).then(() => { r = 1; }); await wait(200); await seg(0); await wait(300); if (!G.dialogue.current?.choices) await seg(0); await wait(400); await seg(13); await seg(0); await wait(200); ok(r && G.state.data.choices.tst === 2, 'escolhe a segunda resposta', G.state.data.choices.tst);
  dispatchEvent(Object.assign(new Event('gamepaddisconnected'))); on = false; await wait(200); ok(seen($('#pause')) && G.input.device === 'teclado', 'desligar o controle pausa'); $('#pause .close').click(); await wait(100);
  dispatchEvent(new TouchEvent('touchstart')); ok(G.input.isTouch && seen($('#touch')), 'tocar mostra os botões'); dispatchEvent(new KeyboardEvent('keydown', { key: 'w' })); ok(!seen($('#touch')), 'teclar esconde'); dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }));
  const q = $('#pause [data-action=quality]'), lab = () => $('#quality-label').textContent; for (let i = 0; i < 5 && !/Auto/.test(lab()); i++) q.click(); ok(/Automática \\(Baixa\\)/.test(lab()), 'automático escolhe Baixa sem placa de vídeo', lab() + ' ' + G.nivel().placa.slice(0, 40)); q.click();
  const esc = G.regulador.escala; G.regulador.i = G.regulador.passos.length - 1; const c = $('#game'), L0 = c.width; dispatchEvent(new Event('resize')); ok(c.width < L0, 'resolução baixa', L0 + ' → ' + c.width); $('#pause [data-action=resolucao]').click(); ok(c.width === L0, 'fixa volta à cheia', $('#resolucao-label').textContent);
  localStorage.removeItem('testemunha-nt-save-v1'); G.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); await wait(300); ok(seen($('#aviso button')) && localStorage.getItem('testemunha-nt-save-v1'), 'queda da placa: grava e oferece recarregar', $('#aviso')?.textContent);
`);
