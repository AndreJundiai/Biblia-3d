// KAIROS: prólogo, dados de estudo, celular, memória dos moradores. node tests/kairos.js
const run = require('./navegador.js');
run('kairos', `
  const { ESTUDO, CAMPANHA, TEMPO } = await import('./js/data/estudo.js'), { STORY } = await import('./js/sandbox/content.js'), { profile } = await import('./js/sandbox/people.js'), $ = s => document.querySelector(s);
  const campos = ['titulo', 'ref', 'historico', 'imediato', 'palavras', 'interpretacao', 'cruzadas', 'aplicacao', 'arqueologia', 'certeza', 'biblico', 'historicoProvavel', 'teologico', 'ficcao', 'diferencas'];
  ok(STORY.every(s => campos.every(c => ESTUDO[s.id]?.[c]?.length)), 'todo capítulo tem o Modo Exegeta completo', STORY.filter(s => !campos.every(c => ESTUDO[s.id]?.[c]?.length)).map(s => s.id));
  ok(STORY.every(s => s.motivo && s.porque.length > 1 && s.diario && s.ano), 'todo capítulo tem motivo e diário');
  ok(CAMPANHA.length === 16 && CAMPANHA.every(c => c.estado === 'pronto' || c.falta || !c.regiao), 'a campanha diz o que falta');
  ok(!('patmos' in ESTUDO && ESTUDO.patmos.visoes === undefined) && Object.keys(ESTUDO.visao.visoes).length === 5, 'quatro leituras do Apocalipse e a adotada');
  const abre = async k => { G.input.pressed.add(k); await wait(150); };
  await abre('k'); ok(!$('#kairos').classList.contains('hidden'), 'K abre o celular');
  let vazias = []; for (const b of document.querySelectorAll('.k-nav button[data-tab]')) { b.click(); if ($('.k-body').textContent.length < 30) vazias.push(b.dataset.tab); } ok(!vazias.length, 'todas as abas têm conteúdo', vazias);
  $('.k-nav [data-tab=busca]').click(); const i = $('.k-body input'); i.value = 'katalyma'; i.dispatchEvent(new Event('input')); ok(document.querySelectorAll('.k-body article').length >= 1, 'a busca acha palavra grega sem acento');
  i.value = 'zzzz'; i.dispatchEvent(new Event('input')); ok(!document.querySelectorAll('.k-body article').length, 'busca sem resultado');
  $('#kairos .close').click(); await wait(100); await abre('b'); ok($('.k-body select') && $('.k-body').textContent.includes('Está na Bíblia'), 'B abre o Modo Exegeta'); $('#kairos .close').click(); await wait(100);
  // moradores
  const c = S.crowds.find(c => c.town === 'jerusalem'), n = [...Array(c.count).keys()].find(i => c.kind[i] === 0); go(c.px[n] + 1, c.pz[n]); c.asleep = false;
  const ids = new Set([...Array(c.count).keys()].map(i => JSON.stringify(profile('jerusalem', i, c.looks[i].face)))); ok(ids.size === c.count && JSON.stringify(profile('jerusalem', 3, 'man')) === JSON.stringify(profile('jerusalem', 3, 'man')), 'cada morador é uma pessoa fixa', ids.size);
  await abre('k'); $('#kairos .close').click(); const w = profile('jerusalem', n, c.looks[n].face); ok(S.save.people[w.id]?.medo === 1, 'quem viu o celular se assusta e lembra', w.nome);
  const { speak } = await import('./js/sandbox/people.js'), m = S.save.people[w.id]; ok(/pedra que brilha/.test(speak(w, m, 'x')), 'e fala disso depois'); ok(speak(w, m, 'x').length > 5 && speak(w, {}, 'x').includes(w.nome), 'na primeira conversa diz o nome');
`);
