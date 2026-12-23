// Opções: teclas trocáveis, tremor, correr ligado/desligado, legendas de som, dicas e pulo tolerante.
require('./navegador')('opcoes', `
  const O = (await import(new URL('js/core/Opcoes.js', location.href).href)), op = O.opcoes, $ = s => document.querySelector(s);
  const tecla = (k, t = 'keydown') => dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
  G.input.usa('teclado');
  // teclas
  ok(O.logica('E') === 'e' && O.nomeTecla(' ') === 'Espaço', 'padrão intacto');
  ok(O.trocaTecla('e', 'g') && O.logica('g') === 'e' && O.logica('e') === '', 'interagir passa para G; E fica livre');
  ok(O.trocaTecla('f', 'g') && O.logica('g') === 'f' && O.logica('f') === 'e', 'tecla ocupada: as duas ações trocam entre si');
  ok(new Set(O.ACOES.map(a => O.fisica(a[0]))).size === O.ACOES.length, 'nenhuma tecla repetida');
  ok(!O.trocaTecla('e', 'Escape') && !O.trocaTecla('e', 'F5'), 'teclas reservadas são recusadas');
  O.trocaTecla('w', 'i'); tecla('i'); ok(G.input.moveVector().y === 1, 'andar com I'); tecla('i', 'keyup'); ok(G.input.moveVector().y === 0, 'soltar I para');
  ok(G.input.nome('f') === 'G' && G.input.nome('wasd').startsWith('I'), 'os avisos mostram a tecla nova', G.input.nome('wasd'));
  ok(JSON.parse(localStorage.getItem('kairos-opcoes')).teclas.w === 'i', 'fica guardado');
  // painel
  $('#pause [data-action=opcoes]').click(); ok(!$('#opcoes').classList.contains('hidden'), 'painel abre'); const B = [...$('#opcoes').querySelectorAll('.o-grade button')], acha = t => [...$('#opcoes').querySelectorAll('.o-grade button')].find(b => b.textContent.startsWith(t));
  ok(B.length === O.LISTA.length + O.ACOES.length + 2, 'todas as opções no painel', B.length);
  acha('Teclas').click(); ok(O.logica('w') === 'w' && O.logica('e') === 'e', 'voltar ao padrão');
  acha('Mapa').click(); tecla('n'); ok(O.logica('n') === 'm' && acha('Mapa').textContent.endsWith('N'), 'troca pelo painel'); acha('Mapa').click(); tecla('Escape'); ok(O.logica('n') === 'm' && !$('#opcoes').classList.contains('hidden'), 'Esc cancela a captura sem fechar'); acha('Teclas').click();
  acha('Tamanho do texto').click(); ok(getComputedStyle(document.documentElement).fontSize === '19px', 'texto grande'); acha('Tamanho do texto').click(); acha('Tamanho do texto').click(); ok(getComputedStyle(document.documentElement).fontSize === '16px', 'texto normal de volta');
  $('#opcoes .close').click(); ok(!$('#pause').classList.contains('hidden'), 'fechar volta à pausa'); $('#pause .close').click();
  // tremor
  P.shake = 1; op.tremor = 2; P.updateCamera(0.001, true); const a = P.camera.position.clone(); ok(a.distanceTo(P.camPos) < 1e-6, 'tremor nenhum: câmera firme'); op.tremor = 0; P.shake = 1; P.updateCamera(0.001, true); ok(P.camera.position.distanceTo(P.camPos) > 0, 'tremor normal continua'); P.shake = 0;
  // correr ligado e desligado
  op.corre = 1; key('w'); G.input.pressed.add('shift'); G.input.update(0.016); ok(G.input.running(), 'um toque liga a corrida'); key('w', false); G.input.update(0.016); ok(!G.input.running(), 'parar desliga'); op.corre = 0; G.input.pressed.clear();
  // legendas de som
  G.ctx.audio.sfx('alert'); ok($('#sons').classList.contains('hidden'), 'legenda desligada por padrão'); op.sons = 1; G.ctx.audio.sfx('alert'); ok(/alarme/.test($('#sons').textContent) && !$('#sons').classList.contains('hidden'), 'legenda de som aparece', $('#sons').textContent); op.sons = 0;
  // pulo logo antes do chão
  go(P.pos.x, P.pos.z); await sim(0.3); P.air = true; P.vy = -1; P.pos.y += 0.05; P.pulo = 0.12; P.beira = 0; await sim(0.1); ok(P.vy > 0 || P.pos.y > W.heightAt(P.pos.x, P.pos.z) + 0.1, 'pulo apertado pouco antes do chão vale'); await sim(1.5); ok(!P.air, 'e volta ao chão');
  // dicas
  const D = G.ctx.dicas; D.zera(); S.health = 20; D.update(3); ok(D.atual === 'saude' && !$('#dica').classList.contains('hidden'), 'dica de saúde na hora'); S.health = 100; D.fecha(); D.update(3); ok(D.atual !== 'saude', 'não se repete');
  op.dicas = 1; S.save.tip = 0; D.update(1); await sim(0.2); ok($('#dica').classList.contains('hidden') && $('#tip').classList.contains('hidden'), 'dicas desligadas somem');
`);
