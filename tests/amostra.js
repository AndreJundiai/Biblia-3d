// Imagem nova: vale em todo o mundo aberto, cada cidade com o seu material, e desliga por completo.
require('./navegador.js')('amostra', `
  const mm = await import('/js/world/Materials.js'), m = mm.modelMaterial('Parede', 'pedra', true), b = document.querySelector('#pause [data-action=amostra]'), src = () => m.map?.image?.src ?? ''; G.env.timeSpeed = 0;
  go(28, 345); await wait(1500); ok(G.env.look > .95, 'luz nova na praça', G.env.look.toFixed(2)); ok(m.defines.AMOSTRA !== undefined && /pedra_cor/.test(src()), 'pedra nova', src().split('/').pop());
  b.click(); await wait(1500); ok(G.env.look < .05, 'desligar volta à luz antiga', G.env.look.toFixed(2)); ok(m.defines.AMOSTRA === undefined && /calcario_cor/.test(src()), 'e à pedra antiga', src().split('/').pop());
  b.click(); await wait(1500); ok(G.env.look > .95 && /pedra_cor/.test(src()), 'liga de novo'); go(20, 520); await wait(800); ok(G.env.look > .95, 'vale fora de Jerusalém');
  for (const [v, t] of [['negra', 'negra'], ['barro', 'barro'], ['reboco', 'reboco']]) { const q = mm.modelMaterial('Parede', v, true); ok(q.defines.AMOSTRA !== undefined && new RegExp(t + '_cor').test(q.map?.image?.src), 'material ' + v); }
  const antes = localStorage.getItem('testemunha-amostra'); ok(antes === '1', 'escolha guardada'); await G.loadRegion('belem'); await wait(300); ok(!G.env.look, 'capítulos não mudam', G.env.look);
`);
