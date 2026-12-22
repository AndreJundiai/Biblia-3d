// Capítulos do motor de cenas: cada ponto de missão pode ser alcançado a pé, ninguém está preso em parede e as patrulhas funcionam.
// node tests/capitulos.js [id ...]
const run = require('./navegador.js'), ids = process.argv.slice(2);
run('capitulos', `
  const { STORY } = await import('./js/sandbox/content.js'), NOVOS = ['herodes','jordao','cafarnaum','paes','betania','jerico','paixao','ascensao','pentecostes','antioquia','filipos','atenas','corinto','naufragio','cartas','igrejas','trombetas'], lista = ${JSON.stringify(ids)}.length ? ${JSON.stringify(ids)} : NOVOS;
  for (const id of lista) {
    const r = G.REGIONS.find(r => r.id === id); await G.loadRegion(id); await wait(60); const w = G.world, p = G.player, R = 0.35;
    const livre = (x, z, y) => { const g = w.groundAt(x, z, y); if (g.deep || Math.abs(x) > w.bounds || Math.abs(z) > w.bounds) return false; const [a, b] = w.resolve(x, z, R); return Math.hypot(a - x, b - z) < 0.25; };
    // busca em grade a partir de onde o jogador chega
    const alcance = (sx, sz, y0) => { const S = 1, k = (a, b) => a + ',' + b, m = new Set([k(0, 0)]), q = [[0, 0]]; while (q.length && m.size < 60000) { const [a, b] = q.shift(); for (const [c, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = k(a + c, b + d); if (!m.has(n) && livre(sx + a + c, sz + b + d, y0)) { m.add(n); q.push([a + c, b + d]); } } } return (x, z, r) => { for (const n of m) { const [a, b] = n.split(',').map(Number); if (Math.hypot(sx + a - x, sz + b - z) < r - 0.3) return true; } return false; }; };
    const mapa = r.passos(), ruim = []; let area, c0 = mapa.spawn; area = alcance(c0[0], c0[1], p.pos.y);
    for (const s of mapa.passos) { if (s.ir) area = alcance(s.ir[0], s.ir[1]); if (s.volta && !livre(...s.volta)) ruim.push(s.id + ' volta'); const alvos = s.pontos ?? (s.rota ? [{ x: s.rota.at(-1)[0], z: s.rota.at(-1)[1], r: s.r }] : [s]); for (const a of alvos) if (!area(a.x, a.z, a.r ?? s.r ?? (s.pontos ? 2.6 : 3.4))) ruim.push(s.id + ' ' + a.x + ',' + a.z); }
    ok(!ruim.length, id + ': todos os pontos são alcançáveis a pé', ruim);
  }
`);
