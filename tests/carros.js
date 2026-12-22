require('./navegador.js')('carros', `
  ok(T.carts.length >= 9, 'carros no mundo', T.carts.length + ' carros, ' + T.drivers.length + ' com condutor');
  ok(T.carts.every(c => c.driver || !c.collide(c.pos.x, c.pos.z, c.heading)), 'nenhum carro estacionado dentro de parede');
  // condutores: seguem a estrada
  const q = T.drivers[0]; q.s = q.road.total * .45; const L = T.lane(q, q.s); go(L[0] + 14, L[1] + 14); T.onRoad(q); const s0 = q.s; let off = 0;
  const c = q.cart; await sim(12, () => { off = Math.max(off, Math.abs(q.stuck)); });
  ok(Math.abs(q.s - s0) > 15, 'condutor percorre a estrada', (q.s - s0).toFixed(0) + ' m em 12 s, ' + c.kind);
  const lane = T.lane(q, q.s); ok(Math.hypot(lane[0] - c.pos.x, lane[1] - c.pos.z) < 2.2, 'e fica na sua faixa', Math.hypot(lane[0] - c.pos.x, lane[1] - c.pos.z).toFixed(2) + ' m');
  // para diante de alguém
  const h = c.heading, F = c.d.hitch[0][2]; go(c.pos.x + Math.sin(h) * (F + 11), c.pos.z + Math.cos(h) * (F + 11)); const px = P.pos.x, pz = P.pos.z; let min = 99;
  await sim(6, () => { min = Math.min(min, Math.hypot(c.pos.x + Math.sin(c.heading) * F - P.pos.x, c.pos.z + Math.cos(c.heading) * F - P.pos.z)); });
  ok(c.body.v < .3 && min > .8, 'para diante de quem está na estrada', 'v ' + c.body.v.toFixed(2) + ', distância ' + min.toFixed(2));
  ok(Math.hypot(P.pos.x - px, P.pos.z - pz) < 1, 'sem atropelar o jogador');
  // tomar as rédeas
  const s = c.seat(P._t.clone()); go(s.x + Math.cos(h) * 1.8, s.z - Math.sin(h) * 1.8); S.toggleMount(); await sim(.3); ok(P.cart === c && !c.driver && T.leaving.length, 'F toma o carro e o condutor desce assustado');
  await sim(1); key('w'); await sim(5); ok(P.cart.body.v > 1, 'jogador conduz', P.cart.body.v.toFixed(2) + ' m/s'); key('w', false); key(' '); await sim(4); key(' ', false);
  ok(Math.abs(P.cart.body.v) < .05, 'freio de mão para o carro'); S.toggleMount(); await sim(.8); ok(!P.cart && Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z) > 1, 'F desce ao lado');
  // carro próprio: compra, dano, conserto, gravação
  S.save.money = 100; const own = T.buy('carroca'); ok(own && T.own === own && S.save.cart.kind === 'carroca', 'comprar entrega o carro'); const so = own.seat(P._t.clone()); go(so.x + 1.5, so.z); S.toggleMount(); ok(P.cart === own, 'e dá para subir nele');
  own.body.damage = .7; own.wear(); own.body.damage = 1; own.wear(); await sim(.6); ok(own.parts.filter(p => p[0].userData.gone).length === 3 && own.lost, 'dano solta peças e a roda'); S.toggleMount(); await sim(1);
  go(own.pos.x + 1.9, own.pos.z); const e = S.extra(); ok(e && /Consertar/.test(e.label), 'E oferece o conserto', e && e.label); S.repair(own); G.turbo(1); for (let i = 0; i < 80 && S.fixing; i++) await wait(100); G.turbo(0); ok(own.body.damage === 0 && !own.lost, 'conserto devolve a roda', own.body.damage + ' ' + S.fixing);
  // ladeira de verdade: Descida para Jericó, carro solto e freado
  const R = T.drivers.length && S.travel[0].road; let best = [0]; for (let x = -200; x < 200; x += 5) for (let z = -200; z < 200; z += 5) { const g = W.heightAt(x, z), k = (W.heightAt(x, z + 3) - W.heightAt(x, z - 3)) / 6; if (g > 3 && k > .12 && k < .25 && k > best[0] && T.freeAt('carroca', x, z, 0)) best = [k, x, z]; }
  const [k, x, z] = best; own.place(x, z, 0); go(x + 2, z); await sim(3); ok(Math.hypot(own.pos.x - x, own.pos.z - z) < .05, 'estacionado na ladeira de ' + Math.round(k * 100) + '% não escorre');
  P.drive(own); own.body.parked = false; await sim(4); const dz = own.pos.z - z; ok(dz < -.3, 'sem comando, desce de costas pela gravidade', dz.toFixed(2) + ' m'); ok(Math.abs(own.pos.y - W.heightAt(own.pos.x, own.pos.z)) < .35, 'e continua no chão');
  key('w'); await sim(6); ok(own.body.v > .4, 'sobe a ladeira com os animais puxando', own.body.v.toFixed(2)); key('w', false); P.dismount(); await sim(1);
  S.persist(); ok(S.save.cart.kind === 'carroca' && Number.isFinite(S.save.cart.x), 'o carro fica gravado');
`);
