// Testes da física dos carros: node tests/fisica.mjs
import { readFileSync } from 'node:fs';
import { CartBody } from '../js/vehicles/physics.js';
const D = JSON.parse(readFileSync(new URL('../assets/vehicles/lista.json', import.meta.url)));
const M = { cavalo: 420, jumento: 180, boi: 550 };
let bad = 0;
const ok = (c, n, extra = '') => { console.log(`${c ? 'ok   ' : 'FALHA'} ${n} ${extra}`); if (!c) bad++; };
const ramp = p => (x, z) => z * p, flat = () => 0;
const make = (k, g = flat) => { const b = new CartBody(D[k], { animalMass: M[D[k].especie] }); b.place(0, 0, 0, g); b.parked = false; return b; };
const run = (b, s, g, f, col) => { for (let i = 0; i < s * 60; i++) { f?.(b, i / 60); b.update(1 / 60, g, col); } return b; };

for (const k in D) {
  const b = make(k), n = D[k].nome;
  b.throttle = 1; run(b, 2, flat); const v2 = b.v; run(b, 28, flat);
  ok(v2 > 0.5 && v2 < b.v * 0.98 && b.v < D[k].vmax * 0.66, `${n}: acelera aos poucos no plano`, `2 s: ${v2.toFixed(2)} m/s, final ${b.v.toFixed(2)}`);
  b.whip = 1; run(b, 15, flat); const top = b.v; ok(top > D[k].vmax * 0.66, `${n}: apressar os animais aumenta a velocidade`, `${top.toFixed(2)} m/s`);
  b.throttle = 0; b.brake = 1; const x0 = b.z; run(b, 6, flat); ok(b.v === 0 && b.z - x0 < 26, `${n}: freia e para`, `${(b.z - x0).toFixed(1)} m`);
  b.brake = 0; b.whip = 0; b.throttle = -1; run(b, 4, flat); ok(b.v < -0.4 && b.v > -1.7, `${n}: anda para trás devagar`, b.v.toFixed(2));

  const up = make(k, ramp(0.10)); up.throttle = 1; run(up, 12, ramp(0.10)); ok(up.v > 0.3 && up.v < top, `${n}: sobe ladeira de 10%`, `${up.v.toFixed(2)} m/s`);
  const steep = make(k, ramp(0.55)); steep.throttle = 1; run(steep, 6, ramp(0.55)); ok(steep.v < 0.3, `${n}: não sobe uma rampa de 55%`, steep.v.toFixed(2));
  const st = make(k, ramp(0.12)); run(st, 4, ramp(0.12)); ok(st.z < -0.5 && st.v < 0, `${n}: solto na ladeira, desce sozinho`, `${st.z.toFixed(2)} m`);
  const hold = make(k, ramp(0.2)); hold.brake = 1; run(hold, 10, ramp(0.2)); ok(Math.abs(hold.z) < 0.02 && hold.v === 0, `${n}: freado na ladeira de 20%, fica parado`, hold.z.toFixed(3));
  const pk = make(k, ramp(0.2)); pk.parked = true; run(pk, 10, ramp(0.2)); ok(Math.abs(pk.z) < 0.02, `${n}: estacionado não escorre`);
  const down = make(k, ramp(-0.15)); run(down, 5, ramp(-0.15)); ok(down.v > 0.5, `${n}: desce de frente pela gravidade`, `${down.v.toFixed(2)} m/s`);

  // terreno ondulado: rodas no chão, sem saltos nem afundar
  const g = (x, z) => Math.sin(z * 0.16) * 1.1 + Math.sin(x * 0.2 + z * 0.05) * 0.5, w = make(k, g); w.throttle = 1; let gap = 0, jump = 0, py = w.y, air = 0;
  run(w, 25, g, b2 => { const s = b2.support(g); gap = Math.max(gap, Math.abs(b2.y - s.y)); jump = Math.max(jump, Math.abs(b2.y - py)); py = b2.y; air += b2.air; });
  ok(gap < 0.03 && jump < 0.16 && !air && w.z > 25, `${n}: acompanha o relevo sem saltar nem afundar`, `folga ${gap.toFixed(3)} m, maior passo ${jump.toFixed(3)} m, andou ${w.z.toFixed(0)} m`);
  ok(Math.abs(w.pitch - w.gp) < 0.12 && Math.abs(w.heave) <= 0.1, `${n}: molas estáveis`);

  const c = make(k); c.throttle = 1; run(c, 8, flat); c.turn = 0.6; run(c, 6, flat); ok(Math.abs(c.heading) > 0.5 && c.slip < 0.2, `${n}: faz curva normal sem derrapar`, `giro ${c.heading.toFixed(2)} rad`);
  const wall = make(k), col = (x, z) => (z > 20 ? [x, 20] : null); wall.throttle = 1; wall.whip = 1; let hit = 0; run(wall, 25, flat, b2 => { hit = Math.max(hit, b2.hit); }, col);
  ok(wall.z <= 20.001 && hit > 1 && (D[k].vmax < 4 || wall.damage > 0), `${n}: bate, para e se danifica`, `impacto ${hit.toFixed(1)} m/s, dano ${(wall.damage * 100).toFixed(0)}%`);
}
{ const b = make('biga'); b.throttle = 1; b.whip = 1; run(b, 14, flat); b.turn = 1; b.brake = 1; let s = 0; run(b, 1.6, flat, q => { s = Math.max(s, q.slip); }); ok(s > 0.25, 'Biga: freio de mão na curva rápida faz derrapar', s.toFixed(2)); }
{ const b = make('raeda'), g = (x, z) => (z > 10 ? -3 : 0); b.throttle = 1; run(b, 10, g); ok(!b.air && Math.abs(b.y + 3) < 0.2, 'Raeda: cai de um degrau e volta a rodar', `y ${b.y.toFixed(2)}, dano ${(b.damage * 100).toFixed(0)}%`); }
{ const a = make('carroca'), b = make('carroca'); a.throttle = b.throttle = 1; for (let i = 0; i < 300; i++) a.update(1 / 30, flat); for (let i = 0; i < 1440; i++) b.update(1 / 144, flat); ok(Math.abs(a.z - b.z) < 0.4, 'mesmo resultado a 30 e a 144 quadros por segundo', `${a.z.toFixed(2)} e ${b.z.toFixed(2)} m`); }
{ const b = make('carroca'); b.damage = 1; b.throttle = 1; run(b, 6, flat); ok(b.v < 0.1, 'roda quebrada não anda'); }
console.log(bad ? `${bad} falha(s)` : 'tudo certo'); process.exit(bad ? 1 : 0);
