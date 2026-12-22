// Patrulhas, recarga no meio do capítulo e gravações antigas. node tests/patrulha.js
const run = require('./navegador.js');
run('patrulha', `
  const { nextStory, STORY } = await import('./js/sandbox/content.js'), st = G.state, reg = id => G.REGIONS.find(r => r.id === id), pronto = async () => { for (let i = 0; i < 80; i++) { if (!G.ctx.busy()) return; if (!document.getElementById('dialogue').classList.contains('hidden')) G.input.pressed.add('e'); await wait(60); } };
  const ate = (id, n) => { reg(id).passos().passos.slice(0, n).forEach(p => st.complete(id + '_' + p.id)); };
  for (const [id, n] of [['herodes', 3], ['paixao', 3]]) {
    ate(id, n); await G.loadRegion(id); await wait(1800); await pronto(); const w = G.world, C = G.ctx.cena, s = reg(id).passos().passos[n], ini = s.volta ?? s.ir;
    ok(C.guardas.length === s.patrulha.length && Math.hypot(P.pos.x - s.ir[0], P.pos.z - s.ir[1]) < 3, id + ': patrulhas de pé e jogador no início', P.pos.x.toFixed(0) + ',' + P.pos.z.toFixed(0));
    // visto de frente: volta ao começo
    const g = C.guardas[0].f, a = g.rotation.y; P.pos.set(g.position.x + Math.sin(a) * 4, g.position.y, g.position.z + Math.cos(a) * 4); await wait(2600);
    ok(Math.hypot(P.pos.x - ini[0], P.pos.z - ini[1]) < 3, id + ': quem é visto volta ao começo');
    // existe rota agachada? busca no espaço e no tempo, sem contar com paredes para tapar a visão
    const seg = s.patrulha.map(([A, B]) => ({ A, B, L: Math.hypot(B[0] - A[0], B[1] - A[1]) })), V = 1.7, onde = (q, t) => { let d = (V * t) % (2 * q.L), v = d > q.L; if (v) d = 2 * q.L - d; const u = [(q.B[0] - q.A[0]) / q.L, (q.B[1] - q.A[1]) / q.L], z = v ? -1 : 1; return [q.A[0] + u[0] * d, q.A[1] + u[1] * d, u[0] * z, u[1] * z]; };
    const visto = (x, z, t) => seg.some(q => { const [a, b, u, v] = onde(q, t), dx = x - a, dz = z - b, d = Math.hypot(dx, dz); return d < 6.5 && (d < 2.5 || (dx * u + dz * v) / d > 0.4) && w.clearance(a, w.heightAt(a, b) + 1.6, b, dx / d, -0.4 / d, dz / d, d) >= d - 0.8; });
    const cache = new Map(), livre = (x, z) => { const k = x + ',' + z; if (!cache.has(k)) { const [a, b] = w.resolve(x, z, 0.35, 'nav'); cache.set(k, Math.hypot(a - x, b - z) < 0.2); } return cache.get(k); };
    let frente = new Map([[ini.slice(0, 2).join(), ini]]), t = 0, achou = 0; for (; t < 150 && !achou; t++) { const nova = new Map(); for (const [, [x, z]] of frente) for (const [c, d] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) { const X = x + c, Z = z + d, k = X + ',' + Z; if (nova.has(k) || Math.abs(X - ini[0]) > 90 || Math.abs(Z - ini[1]) > 90 || !livre(X, Z) || visto(X, Z, t + 1)) continue; nova.set(k, [X, Z]); if (Math.hypot(X - s.x, Z - s.z) < (s.r ?? 3.4)) achou = t; } frente = nova; }
    ok(achou, id + ': dá para passar agachado sem ser visto', achou + ' s');
  }
  // seguir: o guia espera quem ficou para trás e chega
  ate('cafarnaum', 2); await G.loadRegion('cafarnaum'); await wait(1800); await pronto(); const C = G.ctx.cena; P.pos.set(-60, 2.2, 0); const x0 = C.lider.f.position.x; await wait(1200); ok(Math.abs(C.lider.f.position.x - x0) < 0.3, 'o guia espera por quem ficou longe'); G.turbo(4); for (let i = 0; i < 90 && !C.lider.chegou; i++) { P.pos.set(C.lider.f.position.x + 2, 2.2, C.lider.f.position.z + 2); await wait(80); } G.turbo(0); ok(C.lider.chegou, 'e chega ao destino', C.lider.f.position.x.toFixed(1));
  // fechar o jogo na fala final de um passo de visitas não trava
  ate('jordao', 1); st.setChoice('jordao_povo_v', [0, 1, 2]); await G.loadRegion('jordao'); for (let i = 0; i < 120 && !st.isDone('jordao_povo'); i++) { await pronto(); await wait(100); } ok(st.isDone('jordao_povo'), 'recarregar depois da última visita conclui o passo');
  // apertar E sem parar durante o terremoto não conclui duas vezes nem volta passo
  ate('filipos', 2); await G.loadRegion('filipos'); await wait(1800); await pronto(); let vezes = 0; const comp = G.ctx.complete; G.ctx.complete = (...a) => { if (a[0] === 'filipos_prisao') vezes++; return comp.apply(G.ctx, a); }; for (let i = 0; i < 90 && !st.isDone('filipos_carcereiro'); i++) { const it = G.world.interactables.find(q => q.enabled()); if (it) P.pos.set(it.pos.x + 0.3, it.pos.y, it.pos.z + 0.3); G.input.pressed.add('e'); await wait(120); } await pronto(); G.ctx.complete = comp;
  ok(vezes === 1 && st.isDone('filipos_carcereiro') && G.world.interactables.filter(q => q.enabled()).map(q => q.id).join() === 'filipos_fim', 'E repetido não conclui o passo duas vezes', vezes);
  // gravação antiga, de quando só havia 11 regiões
  const falso = feitos => ({ isDone: k => feitos.includes(k) });
  ok(nextStory(falso(['belem_gruta', 'gal_tempestade', 'jer_templo', 'jer_tumulo', 'dam_ananias'])).id === 'antioquia', 'quem parou em Damasco segue para Antioquia'); ok(nextStory(falso(STORY.map(s => s.done).filter(d => !/_fim$/.test(d) || d === 'nj_fim'))).id === 'herodes', 'quem já zerou ganha os capítulos novos, do primeiro ao último'); ok(!nextStory(falso(STORY.map(s => s.done))), 'e depois acaba');
`);
