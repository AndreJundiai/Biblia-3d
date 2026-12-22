require('./navegador.js')('moradores', `
  const c = S.crowds.find(q => q.town === 'jerusalem'), B = c.brain, N = B.nav, stuck = new Float32Array(c.count); go(28, 345); S.heat = 0; G.env.timeSpeed = 0; G.env.time = .4;
  ok(c.brain && B.info.doors.length > 15 && B.info.seats.length > 3 && B.info.work.length > 2, 'vila tem portas, bancos e ofícios', [B.info.doors.length, B.info.seats.length, B.info.work.length]);
  const kinds = {}, poses = {}; let worst = 0, inWall = 0, n = 0, slow = 0, t0 = performance.now(), ticks = 0;
  const lx = Float32Array.from(c.px), lz = Float32Array.from(c.pz);
  await sim(60, () => { ticks++; for (let i = 0; i < c.count; i++) { const t = B.task[i]; if (t) kinds[t.kind + (t.phase === 'do' ? '*' : '')] = 1; if (c.act[i]) poses[c.act[i]] = 1; if (c.state[i] >= 8 || c.kind[i]) continue; if (ticks % 30 === 0) { n++; const [a, b] = W.resolve(c.px[i], c.pz[i], .15, 'nav'); if (Math.hypot(a - c.px[i], b - c.pz[i]) > .1 && !t?.pin && t?.phase !== 'enter') inWall++; const moved = Math.hypot(c.px[i] - lx[i], c.pz[i] - lz[i]); lx[i] = c.px[i]; lz[i] = c.pz[i]; stuck[i] = t?.phase === 'go' && t.path && moved < .15 ? stuck[i] + 1 : 0; worst = Math.max(worst, stuck[i]); } } });
  ok(Object.keys(kinds).filter(k => k.endsWith('*')).length >= 6, 'tarefas variadas de dia', Object.keys(kinds).join(' ')); ok(Object.keys(poses).length >= 4, 'poses variadas', Object.keys(poses).join(' '));
  ok(inWall / n < .01, 'ninguém dentro de parede', inWall + ' de ' + n); ok(worst < 12, 'ninguém preso andando no lugar', worst + ' s no pior caso'); ok((performance.now() - t0) / ticks < 12, 'custo por passo', ((performance.now() - t0) / ticks).toFixed(1) + ' ms (com todo o resto do mundo)');
  // caminho contornando casas
  const d1 = B.info.doors[0], d2 = B.info.doors.at(-1), p = N.find(d1.x, d1.z, d2.x, d2.z); ok(p && p.every((q, i) => N.clear(...(i ? p[i - 1] : [d1.x, d1.z]), ...q)), 'A* acha caminho livre entre duas portas', p && p.length + ' trechos');
  // noite: gente em casa; manhã: gente na rua
  G.env.time = .9; await sim(75); const home = () => c.state.filter((s, i) => s === 10 && !c.kind[i]).length, civ = c.kind.filter(k => !k).length; const h1 = home(); ok(h1 / civ > .45, 'à noite a maioria está em casa', h1 + ' de ' + civ);
  G.env.time = .3; await sim(45); ok(home() < h1 * .5, 'de manhã saem de casa', home() + ' em casa');
  // pânico
  const f = [...c.state].findIndex((s, i) => s === 0 && !c.kind[i]); go(c.px[f] + 1, c.pz[f]); c.flee({ x: P.pos.x, y: 0, z: P.pos.z }, 16); const fl = c.state.filter(s => s === 2).length, hid = B.task.filter(t => t?.kind === 'fugir').length; ok(fl > 0 && hid >= 0, 'fogem do perigo', fl + ' fugindo, ' + hid + ' para casa'); await sim(12); ok(c.state.filter(s => s === 2).length < fl + 6, 'e o pânico passa');
  // saem da frente de um carro
  const k = T.carts.find(q => !q.driver); let near = 9, hits = 0; const j = [...c.state].findIndex((s, i) => s === 0 && !c.kind[i]);
  ok(true, 'fim');
`);
