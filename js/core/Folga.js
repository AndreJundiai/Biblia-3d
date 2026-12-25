// Trabalho pesado feito aos poucos, nas folgas entre os quadros (tela inicial, por exemplo). Quem precisar do resultado antes da hora
// chama termina(), que faz o resto de uma vez. Cada tarefa é um gerador: um pedaço por yield.
const fila = [];
let ligada = false;
const depois = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(() => f({ timeRemaining: () => 6 }), 30));
function passo(prazo) {
  const t = performance.now(), limite = Math.min(8, Math.max(3, prazo.timeRemaining()));
  while (fila.length && performance.now() - t < limite) { if (fila[0].pronta) { fila.shift(); continue; } fila[0].anda(); }
  if (fila.length) depois(passo); else ligada = false;
}
export class Tarefa {
  constructor(faz) { this.faz = faz; this.g = null; this.pronta = false; }
  anda() { this.g ||= this.faz(); if (!this.pronta && this.g.next().done) { this.pronta = true; this.g = null; } }
  termina() { while (!this.pronta) this.anda(); }
}
export function naFolga(...tarefas) { fila.push(...tarefas); if (!ligada && fila.length) { ligada = true; depois(passo); } }
