// Missões de ponta a ponta, jogadas por um robô. node tests/missoes.js [id ...] ; ESC=0,1,2 escolhe a opção das conversas (padrão: todas, uma por vez)
const ids = process.argv.slice(2), ESC = (process.env.ESC ?? '0,1,2').split(',').map(Number);
require('./navegador')('missoes ' + ids.join(' '), `
  const ids = ${JSON.stringify(ids)}, ESC = ${JSON.stringify(ESC)}, { MISSOES } = await import(new URL('js/missoes/Missoes.js', location.href).href), { STORY } = await import(new URL('js/sandbox/content.js', location.href).href), M = S.missoes;
  for (const s of STORY) G.state.data.completed[s.done] = true; for (const m of MISSOES) if (!m.poi) M.poeDono(m);
  // estático: dados puros e lugares aonde se chega
  const semFn = o => typeof o !== 'function' && (typeof o !== 'object' || !o || Object.entries(o).every(([k, v]) => k === 'poi' || semFn(v)));
  if (!ids.length || ids[0] === 'dados') { ok(MISSOES.length === 13 && MISSOES.every(semFn), '13 missões, só dados'); ok(new Set(MISSOES.map(m => m.id)).size === 13, 'sem id repetido'); ok(MISSOES.every(m => m.motivo && m.camadas?.bib && m.camadas.his && m.camadas.teo && m.camadas.fic && m.dif && m.min), 'motivo e camadas (bíblico, histórico, interpretação, ficção) em todas');
    const vistos = new Set(), ver = (v, de) => { if (!v || (typeof v === 'string' && v[0] === '$')) return; const p = M.ponto(v), g = W.groundAt(p.x, p.z), [a, b] = W.resolve(p.x, p.z, 0.4, 'nav'), livre = Math.hypot(a - p.x, b - p.z) < 0.05 && !g.deep; let chega = true, longe = 0; if (typeof v[0] === 'string') { const n = S.navs[v[0]]; chega = !!n.find(...M.praca(v[0], n), p.x, p.z); const t = n && M.praca(v[0], n); longe = 0; } if (!livre || !chega) ok(false, 'lugar ruim em ' + de, JSON.stringify(v) + (livre ? ' sem caminho' : ' dentro de algo')); vistos.add(v.join()); };
    for (const m of MISSOES) { ver(m.em, m.id); for (const g of Object.values(m.gente ?? {})) ver(g.em, m.id); for (const c of m.mundo ?? []) ver(c.em, m.id + ' mundo'); for (const p of m.passos) { ver(p.em, m.id + '.' + p.id); ver(p.leva, m.id); for (const q of p.itens ?? []) ver(q.em, m.id + '.' + p.id); for (const r of [...(p.guardas ?? []), p.rota ?? []]) for (const v of r) ver(v, m.id + ' rota'); for (const v of Object.values(p.poe ?? {})) ver(v, m.id); } } ok(true, 'lugares conferidos', vistos.size); }
  let esc = 0, falas = 0; const conversa = setInterval(() => { const D = G.dialogue; if (!D.active) return; falas++; if (D.typing) D.doneTyping(); if (D.current?.choices) { const c = D.current.choices; D.choose(c[Math.min(c.length - 1, c === ofe ? 0 : esc)]); } else D.advance(); }, 4); let ofe = null;
  G.ctx.fade = async (ms, f) => { await f?.(); };
  const calmo = async (n = 4000) => { const t = Date.now(); while ((M.entrando || M.fecha || G.ctx.busy()) && Date.now() - t < n) await wait(5); }, vai = q => go(q.x + 0.9, q.z + 0.9);
  async function passo() {
    const p = M.passo, pl = P, i = M.dado(M.atual.id).passo, mudou = () => !M.atual || M.dado(M.atual.id).passo !== i;
    if (p.carro && pl.cart !== M.carro) { if (M.carro) pl.drive(M.carro); await sim(0.1); } M.guardas.length = 0;
    const leva = async q => { if (pl.cart) { const c = pl.cart; c.place(q.x + 2, q.z + 2, c.heading); c.body.v = 0; pl.pos.set(q.x + 2, W.heightAt(q.x + 2, q.z + 2), q.z + 2); } else vai(q); M.grupo(0.03); for (const k of M.segue ?? []) if (!pl.cart) M.junto(M.gente[k]); };
    const age = async () => { const it = W.nearestInteractable(pl.pos); if (!it) return false; await it.action(); return it.label; };
    if (p.tipo === 'ir') { await leva(M.ponto(p.em)); await sim(0.2); }
    else if (p.tipo === 'falar' || p.tipo === 'enigma') { const o = p.com ? M.quem(p.com).pos : M.ponto(p.em); await leva(o); await sim(0.1); const t = M.soltos.length, it = W.interactables.filter(q => /^m-/.test(q.id)).at(-1); if (p.tipo === 'enigma') { const e = esc; esc = p.opcoes.findIndex(o => o.certa) === 0 ? 1 : 0; await it.action(); ok(!mudou(), 'enigma: errar não passa'); esc = p.opcoes.findIndex(o => o.certa); await it.action(); esc = e; } else await it.action(); }
    else if (p.tipo === 'pegar') { const its = W.interactables.filter(q => q.id?.startsWith('m-' + p.id + '-')); if (p.ordem) { await its.at(-1).action(); ok(!M.est['_' + p.id].length, 'fora de ordem não conta'); }
      for (const it of its) { if (mudou()) break; if (p.itens[+it.id.split('-').at(-1)].errado || !it.enabled()) continue; await leva(it.pos); if (p.carro && M.carro) M.carro.place(it.pos.x + 3, it.pos.z + 3, 0); await sim(0.05); await it.action(); } }
    else if (p.tipo === 'ritmo') { await leva(M.ponto(p.em)); await sim(0.05); const it = W.interactables.find(q => q.id === 'm-ritmo'); it.action(); const z = $q('.zone'), k = $q('.mark'); for (let n = 0; n < 400 && !mudou(); n++) { const a = parseFloat(z.style.left), w = parseFloat(z.style.width), x = parseFloat(k.style.left); if (x > a + w * 0.3 && x < a + w * 0.7) G.input.pressed.add('e'); M.anda(0.016); G.input.pressed.clear(); await wait(1); } }
    else if (p.tipo === 'seguir') { const o = M.gente[p.quem]; for (let n = 0; n < 700 && !mudou() && M.atual; n++) { const b = o.f.rotation.y + Math.PI; P.pos.set(o.pos.x + Math.sin(b) * 9, o.pos.y, o.pos.z + Math.cos(b) * 9); M.anda(0.12); if (n % 60 === 0) await wait(1); if (M.fecha) break; } }
    else if (p.tipo === 'perseguir') { M.anda(0.05); const o = M.gente[p.quem]; vai(o.pos); M.anda(0.05); }
    else if (p.tipo === 'esperar') { vai(M.ponto(p.em)); for (let n = 0; n < 200 && !mudou(); n++) { M.anda(0.1); await wait(0); } }
    await calmo(); await wait(5); await calmo(); return mudou();
  }
  const $q = s => document.querySelector('#mini ' + s);
  for (const m of MISSOES.filter(m => ids.includes(m.id))) for (const e of ESC) {
    esc = e; delete S.save.missoes.dados[m.id]; M.pontos.clear(); S.save.money = 50; S.heat = 0; S.health = 100; if (P.cart || P.mount) P.dismount(); await sim(0.1); await calmo();
    let trilha = [], n = 0; const est = {}; M.comeca(m); await wait(20); await calmo(); let mal = null;
    // sair e voltar no meio: retoma no mesmo passo
    while (M.atual && n++ < 14) { const p = M.passo; trilha.push(p.id); if (n === 3 && e === 0) { const i = M.dado(m.id).passo; M.para(); await wait(5); await calmo(); ok(!M.atual && !S.job, m.nome + ': guardar'); M.retoma(m.id); await wait(20); await calmo(); ok(M.atual === m && M.dado(m.id).passo === i, m.nome + ': retomar no mesmo passo', p.id); }
      if (n === 2 && e === 0) { const i = M.dado(m.id).passo; M.tropeca('teste'); await wait(20); await calmo(); ok(M.atual === m && M.dado(m.id).passo === i, m.nome + ': falhar volta ao começo do passo'); }
      let foi = false; for (let k = 0; k < 3 && !foi; k++) foi = await passo(); if (!foi) { mal = p.id; console.warn; est.x = JSON.stringify([P.pos.x, P.pos.z, M.ponto(p.em ?? m.em), !!P.mount, !!P.cart, M.fecha, M.entrando, S.job?.name ?? !!S.job, S.health, G.ctx.busy()]); break; } }
    ok(!mal && (M.dado(m.id).vezes === 1) && !!M.dado(m.id).fim && !S.job && !M.carro && !M.bicho && !Object.keys(M.gente).length, m.nome + ' [' + e + '] ' + trilha.join('>'), mal ? 'PAROU EM ' + mal + ' ' + est.x + JSON.stringify(M.dado(m.id)) : Object.entries(M.dado(m.id).fim).filter(q => typeof q[1] === 'string' && !q[0].endsWith('Nome')).join(' '));
    if (mal) M.para(), M.sai(); if (m.repete) { ok(M.aberta(m), 'desafio fica disponível de novo'); } else { await M.fala(m); ok(!M.aberta(m), 'e não se repete'); }
    JSON.parse(JSON.stringify(S.save));
  }
  clearInterval(conversa); ok(!ids.some(i => MISSOES.find(m => m.id === i)?.fama) || S.save.missoes.fama.length, 'fama registrada', S.save.missoes.fama.length);
`, { });
