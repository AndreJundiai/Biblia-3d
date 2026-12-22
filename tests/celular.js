const run=require('./navegador.js');
run('celular', `
  const btn = k => document.querySelector('#touch [data-key="' + k + '"]'), tap = e => { for (const t of ['touchstart', 'pointerdown']) e.dispatchEvent(new (t[0] === 't' ? TouchEvent : PointerEvent)(t, { bubbles: true, cancelable: true })); }, seen = e => getComputedStyle(e).display !== 'none';
  ok(G.input.isTouch && !document.getElementById('touch').classList.contains('hidden'), 'botões na tela'); ok(!seen(btn('v')), 'câmera escondida a pé');
  const c = T.add('carroca', 0, 0, 0, { owner: 'eu' }); go(1.9, c.seat(P._t.clone()).z); await sim(.2); tap(btn('f')); await sim(.3); ok(P.cart === c, 'botão Montar sobe no carro'); ok(seen(btn('v')), 'aparece o botão Câmera'); tap(btn('v')); await sim(.2); ok(P.inside, 'e muda a câmera');
`, { touch: true });
