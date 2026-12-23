// Tipos de passo. Cada um devolve { alvos(), passo(dt), conta() } e chama M.conclui() ou M.tropeca().
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const perto = (M, q, r) => dist(q, M.ctx.player.pos) < r;

const falta = (M, p) => { const pl = M.ctx.player; if (p.carro && !pl.cart) return 'Vá de carro: suba no banco do condutor.'; if (p.aPe && (pl.mount || pl.cart)) return 'Desça e vá a pé.'; return (M.segue ?? []).some(k => !M.gente[k] || dist(M.gente[k].pos, pl.pos) > 12) ? 'Espere quem vem com você.' : ''; };

export const TIPOS = {
  // Chegar a um lugar; com carro, montaria, prazo, guardas ou gente atrás, conforme os campos do passo
  ir(M, p) {
    const q = M.ponto(p.em); M.farol(q); 
    return { alvos: () => [q, ...(p.carro && M.carro && M.ctx.player.cart !== M.carro ? [M.carro.pos] : [])], conta: () => p.fragil ? `${M.inteiros} de ${p.fragil}` : '', passo: () => { if (!perto(M, q, p.r ?? 7)) return; const f = falta(M, p); if (f) M.avisa(f); else M.conclui(); } };
  },
  // Conversar com alguém da missão
  falar(M, p) {
    const o = M.quem(p.com), q = o ? o.pos : M.ponto(p.em); M.farol(q);
    M.toque({ id: 'm-falar', pos: [q.x, M.alt(q), q.z], radius: p.r ?? 2.9, markerHeight: 2.35, label: p.rotulo ?? `Falar com ${M.nome(p.com)}`, action: async () => { if (M.fecha || M.entrando) return; const f = falta(M, p); if (f) return M.avisa(f, 1); const v = M.vez; await M.conversa(p.falas); if (v === M.vez) M.conclui(); } });
    return { alvos: () => [q] };
  },
  // Recolher, ouvir ou examinar vários pontos. "errado" engana; "ordem" exige a sequência; com carro, ele tem de estar perto
  pegar(M, p, est) {
    const k = '_' + p.id, feito = est[k] ??= [], certos = p.itens.map((q, i) => i).filter(i => !p.itens[i].errado), n = p.n ?? certos.length; let pronto = false;
    const pos = p.itens.map((q, i) => { const a = M.ponto(q.em), ja = feito.includes(i); let o = null, pes = null; if (q.obj && !(ja && !p.fica)) o = M.coisa(q.obj, a, q.rot ?? i); if (q.traje) { pes = M.pessoa(q, q.em); M.soltos.push({ fim: () => M.tira(pes.f) }); }
      M.toque({ id: `m-${p.id}-${i}`, pos: [a.x, M.alt(a), a.z], radius: q.r ?? 2.4, markerHeight: q.traje ? 2.35 : q.obj === 'porta' ? 2.5 : 1.2, label: q.nome, enabled: () => !M.entrando && !M.fecha && !feito.includes(i) && !pronto, action: async () => {
        const v = M.vez, pl = M.ctx.player; if (p.carro && !(pl.cart ?? (M.carro && dist(M.carro.pos, pl.pos) < 16))) return M.avisa('Traga a carroça para perto primeiro.', 1);
        if (p.ordem && i !== certos[feito.length]) { M.ctx.audio.sfx?.('hurt'); return M.sb.hud.say('', q.antesDaHora ?? p.dica ?? 'Ainda não: outra coisa vem antes.', 5000); }
        if (q.errado) { M.ctx.audio.sfx?.('jar'); if (q.falas) await M.conversa(q.falas); else M.sb.hud.say('', q.errado, 5000); if (p.castigo && v === M.vez) M.tropeca(p.castigo); return; }
        feito.push(i); M.ctx.audio.sfx?.('pick'); if (o && !p.fica) o.visible = false; if (q.falas) await M.conversa(q.falas); else if (q.texto) M.sb.hud.say('', q.texto, 5000); if (v !== M.vez) return;
        M.ctx.state.save(); M.ctx.refresh(); if (feito.length >= n) { pronto = true; M.conclui(); }
      } });
      return a; });
    if (feito.length >= n) queueMicrotask(() => setTimeout(() => M.conclui(), 60)); else if (!p.procura) M.farol(pos[certos.find(i => !feito.includes(i))]);
    return { alvos: () => p.procura ? [pos[certos[0]]].map(() => M.ponto(p.procura)) : p.itens.map((q, i) => i).filter(i => !feito.includes(i) && (p.ordem ? i === certos[feito.length] : !p.mostraErrados && !p.itens[i].errado || p.mostraErrados)).map(i => pos[i]), conta: () => n > 1 ? `${Math.min(n, feito.length)}/${n}` : '' };
  },
  // Pergunta com uma resposta certa; errar dá uma pista e deixa tentar de novo
  enigma(M, p) {
    const o = p.com && M.quem(p.com), q = o ? o.pos : M.ponto(p.em); M.farol(q);
    M.toque({ id: 'm-enigma', pos: [q.x, M.alt(q), q.z], radius: 3, markerHeight: 2.35, label: p.rotulo ?? 'Pensar', action: async () => { if (M.fecha || M.entrando) return; const v = M.vez; let r = null; await M.ctx.say([...(p.falas ?? []).map(f => M.linha(f, M.est, M.atual)), { s: 'André', t: p.pergunta, choices: p.opcoes.map(c => ({ t: c.t, then: [() => { r = c; }] })) }]); if (v !== M.vez) return; if (r?.certa) M.conclui(); else M.sb.hud.say('', r?.dica ?? 'Não parece ser isso. Olhe de novo.', 6000); } });
    return { alvos: () => [q] };
  },
  // Acompanhar alguém sem ser notado nem perder de vista
  seguir(M, p) {
    const o = M.gente[p.quem], rota = M.rota(p.rota); let k = 0, notou = 0, sumiu = 0, para = 2; o.pos.set(rota[0].x, M.alt(rota[0]), rota[0].z);
    return { alvos: () => [o.pos], conta: () => notou > 0.4 ? 'perto demais' : sumiu > 1 ? 'longe demais' : '', passo: dt => {
      const d = dist(o.pos, M.ctx.player.pos), f = o.f, dx = M.ctx.player.pos.x - o.pos.x, dz = M.ctx.player.pos.z - o.pos.z, vira = para > 0 ? 1 : (dx * Math.sin(f.rotation.y) + dz * Math.cos(f.rotation.y)) / (d || 1);
      if (d < (M.ctx.player.crouching ? 2.5 : p.perto ?? 5) && (vira > -0.2 || d < 2)) notou += dt; else notou = Math.max(0, notou - dt); if (notou > 1.1) return M.tropeca('Ele percebeu você. Fique mais longe.');
      if (d > (p.longe ?? 30)) sumiu += dt; else sumiu = Math.max(0, sumiu - dt * 2); if (sumiu > 5) return M.tropeca('Você o perdeu de vista.');
      if (sumiu > 1.5) M.avisa('Ele está se afastando!'); if ((para -= dt) > 0) return; if (M.caminha(f, rota[k], (p.v ?? 1.9) * dt) && ++k >= rota.length) return M.conclui(); if (para < -14) para = 1.6;
    } };
  },
  // Alcançar quem foge; ele se cansa, então sempre dá
  perseguir(M, p) {
    const o = M.gente[p.quem], rota = p.rota.map(v => M.ponto(v)); let k = 1, t = 0, longe = 0; o.pos.set(rota[0].x, M.alt(rota[0]), rota[0].z); const a = o.a, cav = p.cavaleiro && M.gente[p.cavaleiro]; let h = Math.atan2(rota[1].x - rota[0].x, rota[1].z - rota[0].z);
    if (cav) { cav.f.userData.human.auto = false; cav.f.userData.human.pose = 2; }
    return { alvos: () => [o.pos], passo: dt => {
      t += dt; const d = dist(o.pos, M.ctx.player.pos), q = rota[k % rota.length], v = d > 55 ? 3 : Math.max(2.2, (p.v ?? 8) - t * (p.cansa ?? 0.07) - M.quedas), alvo = Math.atan2(q.x - o.pos.x, q.z - o.pos.z); let g = alvo - h; g = Math.atan2(Math.sin(g), Math.cos(g)); h += Math.max(-2 * dt, Math.min(2 * dt, g));
      if (a) { const [x, z] = M.world.resolve(o.pos.x + Math.sin(h) * v * dt, o.pos.z + Math.cos(h) * v * dt, 0.6); a.pos.set(x, M.world.heightAt(x, z), z); a.heading = h; a.speed = v; a.place(dt); if (cav) M.sb.seat(a, cav.f); } else M.caminha(o.f, q, v * dt);
      if (dist(o.pos, q) < 7) k++; if (d > 110) longe += dt; else longe = 0; if (longe > 6) return M.tropeca('Ele fugiu. Volte às últimas pegadas.'); if (d < 4.2) { if (a) a.speed = 0; M.conclui(); }
    } };
  },
  // Acertar o tempo na barra (puxar a corda, tirar do forno)
  ritmo(M, p) {
    const q = M.ponto(p.em), el = document.getElementById('mini'), zo = el.querySelector('.zone'), ma = el.querySelector('.mark'), out = el.querySelector('.res'); let on = false, n = 0, erro = 0, t = 0, esp = 0, w, a; const nova = () => { w = Math.max(0.16, 0.3 - n * 0.02) + erro * 0.03; a = 0.12 + Math.random() * (0.76 - w); zo.style.left = a * 100 + '%'; zo.style.width = w * 100 + '%'; };
    M.farol(q); M.toque({ id: 'm-ritmo', pos: [q.x, M.alt(q), q.z], radius: 3.4, markerHeight: 2, label: p.rotulo, enabled: () => !on && !M.entrando && !M.fecha, action: () => { const pl = M.ctx.player; if (pl.mount || pl.cart) pl.dismount(); on = true; esp = 0.5; M.sb.job.block = true; el.classList.remove('hidden'); out.textContent = p.comeca ?? 'Agora!'; nova(); } });
    return { alvos: () => [q], conta: () => `${n}/${p.vezes}`, passo: dt => { if (!on) return; const i = M.ctx.input; M.ctx.player.vel.set(0, 0, 0); if ((esp -= dt) > 0) return; t += dt * (0.75 + n * 0.08); const x = 0.5 - 0.5 * Math.cos(t * Math.PI * 1.35); ma.style.left = x * 100 + '%';
      if (i.hit('e') || i.hit(' ') || i.hit('attack')) { esp = 0.6; if (x > a && x < a + w) { n++; out.textContent = p.certo ?? 'Isso!'; M.ctx.audio.sfx?.('pick'); } else { erro++; out.textContent = p.erra ?? 'Fora do tempo'; M.ctx.audio.sfx?.('swing'); } M.ctx.refresh(); if (n >= p.vezes) { el.classList.add('hidden'); M.sb.job.block = false; M.est.erros = erro; M.conclui(); } else nova(); } } };
  },
  // Ficar perto por alguns segundos
  esperar(M, p) { const q = M.ponto(p.em); let t = p.s; M.farol(q); return { alvos: () => [q], conta: () => `${Math.ceil(t)} s`, passo: dt => { if (perto(M, q, p.r ?? 8)) { const a = Math.ceil(t); t -= dt; if (Math.ceil(t) !== a) M.ctx.refresh(); if (t <= 0) M.conclui(); } } }; },
};
