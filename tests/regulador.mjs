// Regulador de resolução e escolha do nível, com aparelhos simulados. node tests/regulador.mjs
import { Regulador, detectar } from '../js/core/Desempenho.js';
let bad = 0; const ok = (c, n, x = '') => { if (!c) bad++; console.log(c ? 'ok   ' : 'FALHA', n, x); };
// aparelho: tempo de GPU em resolução cheia (ms), de CPU (ms) e taxa da tela
const roda = (R, { gpu, cpu = 4, hz = 60 }, s = 120) => { let t = 0, trocas = 0, nivel = 0; while (t < s) { const g = (typeof gpu === 'function' ? gpu(t) : gpu) * R.escala ** 2, ms = Math.max(g, cpu), q = 1000 / hz, dt = Math.ceil(ms / q - 1e-6) * q / 1000; t += dt; const a = R.quadro(dt); if (a?.escala) trocas++; if (a?.nivel) nivel++; } return { trocas, nivel, escala: R.escala, fps: R.fps }; };
let r = roda(new Regulador(), { gpu: 10 }); ok(r.trocas === 0 && r.escala === 1, 'aparelho com folga: nada muda', JSON.stringify(r));
r = roda(new Regulador(), { gpu: 25 }); ok(r.fps > 55 && r.escala <= 0.85 && !r.nivel, 'placa um pouco lenta: baixa a resolução e chega a 60', JSON.stringify(r));
r = roda(new Regulador(), { gpu: 25 }, 600); ok(r.trocas < 16, 'e não fica trocando toda hora em 10 minutos', r.trocas);
r = roda(new Regulador(), { gpu: 10, cpu: 25 }); ok(r.escala === 1 && r.trocas <= 6 && !r.nivel, 'gargalo no processador: devolve a resolução', JSON.stringify(r));
r = roda(new Regulador(), { gpu: 5, hz: 30 }, 300); ok(r.escala === 1 && !r.nivel, 'tela travada em 30: não estraga a imagem', JSON.stringify(r));
r = roda(new Regulador(), { gpu: 200 }, 60); ok(r.nivel > 0, 'muito lento: pede para baixar o nível', JSON.stringify(r));
r = roda(new Regulador({ piso: 0.7 }), { gpu: 200 }, 60); ok(r.escala >= 0.7, 'respeita o piso', r.escala);
r = roda(new Regulador({ inicio: 0.7 }), { gpu: 8 }, 60); ok(r.escala === 1, 'começa em 70% e sobe se houver folga', JSON.stringify(r));
r = roda(new Regulador(), { gpu: t => t < 60 ? 28 : 8 }, 200); ok(r.escala === 1, 'cena pesada passou: volta à resolução cheia', JSON.stringify(r));
for (const [a, e] of [
  [{ gpu: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))' }, 'baixa'], [{ gpu: 'Adreno (TM) 610', toque: true, memoria: 4 }, 'baixa'], [{ gpu: 'Adreno (TM) 740', toque: true, memoria: 8 }, 'media'],
  [{ gpu: 'Mali-G57 MC2', toque: true, memoria: 4 }, 'baixa'], [{ gpu: 'Mali-G710', toque: true, memoria: 8 }, 'media'], [{ gpu: 'Apple GPU', toque: true }, 'baixa'],
  [{ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', memoria: 8, nucleos: 12 }, 'alta'], [{ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce GT 710 Direct3D11)', memoria: 8 }, 'media'], [{ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11)', memoria: 8 }, 'alta'],
  [{ gpu: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', memoria: 8, nucleos: 8 }, 'media'], [{ gpu: 'ANGLE (Intel, Intel(R) HD Graphics)', memoria: 2, nucleos: 2 }, 'baixa'], [{ gpu: 'ANGLE (Apple, Apple M1, OpenGL 4.1)', memoria: 8 }, 'alta'], [{}, 'alta'],
]) ok(detectar(a) === e, 'nível para ' + (a.gpu || 'placa desconhecida'), detectar(a));
console.log(bad ? bad + ' falha(s)' : 'regulador: tudo certo'); process.exitCode = bad ? 1 : 0;
