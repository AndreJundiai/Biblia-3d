// Dicas na hora em que servem: cada uma aparece uma vez, some quando o jogador faz o que ela ensina e pode ser revista nas opções.
import { opcoes } from '../core/Opcoes.js';
const CHAVE = 'kairos-dicas';
const k = (c, t) => `<kbd>${c.input.nome(t)}</kbd>`;
// quando: aparece; feita: já aprendeu; texto pode usar nomes de tecla do aparelho em uso
const DICAS = {
  andar: { quando: c => !c.sandbox, feita: c => c.player.moving, texto: c => c.input.isTouch ? 'Use o direcional para andar e arraste a tela para olhar' : `${k(c, 'wasd')} andar · ${k(c, 'mouse')} olhar · ${k(c, 'shift')} correr` },
  objetivo: { quando: c => !c.sandbox && c.dicas.viu('andar') && c.player.moving, texto: () => 'O objetivo fica no alto da tela. O losango dourado marca o lugar' },
  agachar: { quando: c => c.cena?.guardas?.length, feita: c => c.player.crouching, texto: c => `Patrulha! Agachado, você só é visto de perto: ${k(c, 'c')}` },
  suspeita: { quando: c => c.sandbox?.stars > 0, texto: () => 'Os soldados estão atrás de você. Saia da vista deles até as marcas apagarem' },
  saude: { quando: c => c.sandbox && c.sandbox.health < 35, texto: () => 'Você está ferido. Procure pão ou uma hospedaria no mapa' },
  carro: { quando: c => c.player.cart, texto: c => `${k(c, 'v')} troca a câmera · ${k(c, 'f')} desce do carro. Batidas quebram as rodas` },
  celular: { quando: c => c.sandbox && c.sandbox.save.tip >= 4 && !c.sandbox.job, feita: c => !c.ui.kairos.classList.contains('hidden'), texto: c => `${k(c, 'k')} abre o celular KAIROS: linha do tempo, capítulos e textos` },
};
export class Dicas {
  constructor(ctx, el) { this.c = ctx; this.el = el; ctx.dicas = this; this.t = 0; this.folga = 0; this.atual = null; try { this.vistas = new Set(JSON.parse(localStorage.getItem(CHAVE)) ?? []); } catch { this.vistas = new Set(); } }
  viu(id) { return this.vistas.has(id); }
  grava() { try { localStorage.setItem(CHAVE, JSON.stringify([...this.vistas])); } catch { /* sem armazenamento */ } }
  zera() { this.vistas.clear(); this.grava(); this.fecha(); this.folga = 0; const s = this.c.sandbox?.save; if (s) { s.tip = 0; this.c.sandbox.tipT = 0; } }
  fecha() { this.atual = null; this.el.classList.add('hidden'); this.el.parentElement.classList.remove('com-dica'); this.folga = 1.5; }
  update(dt) {
    if (opcoes.dicas) { if (this.atual) this.fecha(); return; } const c = this.c;
    if (this.atual) { const d = DICAS[this.atual]; this.t += dt; if ((d.feita?.(c) && this.t > 1.8) || this.t > 9) this.fecha(); return; }
    if ((this.folga -= dt) > 0 || c.busy()) return;
    for (const id in DICAS) if (!this.vistas.has(id) && DICAS[id].quando(c)) { this.atual = id; this.t = 0; this.vistas.add(id); this.grava(); this.el.innerHTML = DICAS[id].texto(c); this.el.classList.remove('hidden'); this.el.parentElement.classList.add('com-dica'); return; }
  }
}
// Legendas de sons, para quem joga sem ouvir
const SOM = { alert: 'alarme dos soldados', baa: 'balido de ovelha', whistle: 'assobio', jar: 'vaso quebrando', hurt: 'golpe em você', splash: 'algo cai na água', estrondo: 'estrondo grave', chifre: 'toque de chifre', batida: 'batida do carro', neigh: a => a === 'camelo' ? 'camelo resmunga' : a === 'jumento' ? 'jumento zurra' : 'cavalo relincha' };
let fim = 0, ultimo = {};
export function legendaSom(el, n, a) {
  if (!opcoes.sons || !SOM[n]) return; const t = performance.now(); if (t - (ultimo[n] ?? -1e9) < 2500) return; ultimo[n] = t;
  el.textContent = `[${typeof SOM[n] === 'function' ? SOM[n](a) : SOM[n]}]`; el.classList.remove('hidden'); clearTimeout(fim); fim = setTimeout(() => el.classList.add('hidden'), 2600);
}
