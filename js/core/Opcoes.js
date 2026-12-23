// Opções de conforto e acessibilidade, guardadas neste aparelho (não fazem parte do save da história).
const CHAVE = 'kairos-opcoes';
const pede = q => { try { return matchMedia(q).matches; } catch { return false; } };
const PADRAO = { texto: 0, contraste: pede('(prefers-contrast: more)') ? 1 : 0, cores: 0, sons: 0, tremor: pede('(prefers-reduced-motion: reduce)') ? 2 : 0, vibra: 0, olhar: 1, inverte: 0, corre: 0, agacha: 0, dicas: 0, marcador: 0, teclas: {} };
export const opcoes = { ...PADRAO };
try { const v = JSON.parse(localStorage.getItem(CHAVE)); if (v && typeof v === 'object') for (const k in PADRAO) if (typeof v[k] === typeof PADRAO[k]) opcoes[k] = v[k]; if (!opcoes.teclas) opcoes.teclas = {}; } catch { /* sem armazenamento: valem os padrões */ }
const grava = () => { try { localStorage.setItem(CHAVE, JSON.stringify(opcoes)); } catch { /* idem */ } };

export const LISTA = [
  ['texto', 'Tamanho do texto', ['Normal', 'Grande', 'Muito grande']],
  ['contraste', 'Alto contraste', ['Desligado', 'Ligado']],
  ['cores', 'Cores do mapa', ['Padrão', 'Para daltonismo']],
  ['sons', 'Legendas de sons', ['Desligadas', 'Ligadas']],
  ['tremor', 'Tremor da câmera', ['Normal', 'Pouco', 'Nenhum']],
  ['vibra', 'Vibração', ['Ligada', 'Desligada']],
  ['olhar', 'Velocidade do olhar', ['Lenta', 'Normal', 'Rápida', 'Muito rápida']],
  ['inverte', 'Olhar vertical', ['Normal', 'Invertido']],
  ['corre', 'Correr', ['Segurar a tecla', 'Ligar e desligar']],
  ['agacha', 'Agachar', ['Segurar a tecla', 'Ligar e desligar']],
  ['marcador', 'Marcador de missão', ['Ligado', 'Desligado']],
  ['dicas', 'Dicas', ['Ligadas', 'Desligadas']],
];
export const valor = {
  tremor: () => [1, 0.35, 0][opcoes.tremor] ?? 1, olhar: () => [0.55, 1, 1.5, 2.1][opcoes.olhar] ?? 1, vertical: () => opcoes.inverte ? -1 : 1,
};
export function aplicaOpcoes() {
  document.documentElement.style.fontSize = ['', '19px', '22px'][opcoes.texto] ?? ''; document.body.dataset.texto = opcoes.texto; document.body.classList.toggle('contraste', !!opcoes.contraste);
}

// ---------------------------------------------------------------- Teclas: a física que o jogador aperta vira a que o jogo conhece
export const ACOES = [['w', 'Andar para a frente'], ['s', 'Andar para trás'], ['a', 'Ir para a esquerda'], ['d', 'Ir para a direita'], ['e', 'Interagir'], [' ', 'Pular'], ['shift', 'Correr'], ['c', 'Agachar'], ['q', 'Usar o cajado'], ['f', 'Montar'], ['h', 'Assobiar'], ['v', 'Trocar a câmera'], ['x', 'Desistir do trabalho'], ['m', 'Mapa'], ['k', 'Celular'], ['b', 'Modo Exegeta'], ['j', 'Códice'], ['p', 'Pausa']];
const FIXAS = new Set(['escape', 'tab', 'enter', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'meta', 'alt', 'altgraph', 'dead', 'unidentified', 'process', 'contextmenu']), NOME = { ' ': 'Espaço', shift: 'Shift', control: 'Ctrl', backspace: 'Apagar', capslock: 'Caps Lock' };
export const fisica = a => opcoes.teclas[a] ?? a;
export function logica(k) {
  k = k.toLowerCase(); for (const [a] of ACOES) if (fisica(a) === k) return a;
  return ACOES.some(([a]) => a === k) ? '' : k;             // tecla que perdeu a função não faz nada
}
export const nomeTecla = a => { const f = fisica(a); return NOME[f] ?? (f.length === 1 ? f.toUpperCase() : f[0].toUpperCase() + f.slice(1)); };
// Troca a tecla; se já era de outra ação, as duas trocam entre si, e nenhuma fica sem tecla
export function trocaTecla(a, k) {
  k = k.toLowerCase(); if (FIXAS.has(k) || /^f\d+$/.test(k)) return false; const velha = fisica(a), dona = ACOES.find(([q]) => q !== a && fisica(q) === k)?.[0];
  const poe = (q, f) => { if (f === q) delete opcoes.teclas[q]; else opcoes.teclas[q] = f; }; if (dona) poe(dona, velha); poe(a, k); grava(); return true;
}

// ---------------------------------------------------------------- Painel
export function painelOpcoes(raiz, { mudou, reverDicas, aviso }) {
  const corpo = raiz.querySelector('.o-corpo'); let espera = null;
  const botao = (rotulo, texto, fn) => { const b = document.createElement('button'), s = document.createElement('span'), t = document.createElement('b'); s.textContent = rotulo; t.textContent = texto; b.append(s, t); b.addEventListener('click', () => fn(b, t)); return b; };
  const titulo = t => { const h = document.createElement('h3'); h.textContent = t; return h; }, grade = c => { const d = document.createElement('div'); d.className = 'o-grade ' + c; return d; };
  function desenha() {
    espera = null; corpo.innerHTML = ''; const g = grade('');
    for (const [k, r, v] of LISTA) g.append(botao(r, v[opcoes[k]] ?? v[0], (b, t) => { opcoes[k] = (opcoes[k] + 1) % v.length; t.textContent = v[opcoes[k]]; grava(); aplicaOpcoes(); mudou?.(k); }));
    g.append(botao('Tutorial', 'Rever desde o começo', () => { opcoes.dicas = 0; grava(); reverDicas(); desenha(); }));
    const q = grade('teclas');
    for (const [a, r] of ACOES) q.append(botao(r, nomeTecla(a), (b, t) => { if (espera) espera[1].textContent = nomeTecla(espera[0]); espera = [a, t]; t.textContent = 'Aperte uma tecla'; }));
    q.append(botao('Teclas', 'Voltar ao padrão', () => { opcoes.teclas = {}; grava(); mudou?.('teclas'); desenha(); }));
    corpo.append(titulo('Imagem, som e controle'), g, titulo('Teclas do teclado'), q);
  }
  // Na captura: a tecla escolhida não chega ao jogo nem fecha o painel
  addEventListener('keydown', e => {
    if (!espera || raiz.classList.contains('hidden')) return; e.preventDefault(); e.stopImmediatePropagation(); const [a, t] = espera; espera = null;
    if (e.key === 'Escape') { t.textContent = nomeTecla(a); return; }
    if (!trocaTecla(a, e.key)) aviso('Essa tecla é reservada. Escolha outra.'); const i = ACOES.findIndex(q => q[0] === a), y = raiz.scrollTop; desenha(); corpo.querySelectorAll('.teclas button')[i]?.focus({ preventScroll: true }); raiz.scrollTop = y; mudou?.('teclas');
  }, true);
  return desenha;
}
