// Escolha do nível gráfico pelo aparelho e resolução que se ajusta sozinha. Só lógica, sem Three.js: tests/regulador.mjs simula aparelhos.
export const NIVEIS = ['baixa', 'media', 'alta', 'ultra'];

// Palpite inicial, de propósito prudente: a ultra nunca é escolhida sozinha.
// a: { gpu: nome da placa ('' se o navegador esconder), toque, memoria (GB, 0 se desconhecida), nucleos }
export function detectar({ gpu = '', toque = false, memoria = 0, nucleos = 0 } = {}) {
  const g = gpu.toLowerCase(), n = re => +(g.match(re)?.[1] ?? 0);
  if (/swiftshader|llvmpipe|softpipe|basic render|software/.test(g)) return 'baixa';
  if ((memoria && memoria <= 3) || (nucleos && nucleos <= 2)) return 'baixa';
  if (toque || /adreno|mali|powervr|xclipse/.test(g)) {
    const forte = n(/adreno[^0-9]*(\d{3})/) >= 730 || /immortalis|xclipse 9/.test(g) || n(/mali-g(\d{3})/) >= 710;
    return forte && (!memoria || memoria >= 6) ? 'media' : 'baixa';   // no iPhone o navegador diz só "Apple GPU": começa na baixa
  }
  if (/nvidia|geforce|quadro|radeon (rx|pro)|\barc\b|apple m\d/.test(g)) return /geforce (gt |mx|[2-9]\d\dm?\b)/.test(g) ? 'media' : 'alta';
  if (/intel|uhd|iris|radeon|vega/.test(g)) return 'media';       // placa integrada
  return memoria >= 8 || !memoria ? 'alta' : 'media';
}

const PASSOS = [1, 0.85, 0.7, 0.6, 0.5], JANELA = 2;
// Observa o FPS em janelas de 2 s e devolve o que mudar. Abaixo de 50 FPS baixa a resolução; se nem no fim adiantou, o gargalo
// não é a placa (ou a tela trava em 30): desfaz e espera. Com folga, tenta subir; se não aguentar, volta e demora mais a tentar.
export class Regulador {
  constructor({ inicio = 1, piso = 0.5 } = {}) { this.reinicia(inicio, piso); }
  reinicia(inicio = 1, piso = 0.5) { this.passos = PASSOS.filter(p => p >= piso); this.i = Math.max(0, this.passos.findIndex(p => p <= inicio + 1e-6)); this.t = this.n = 0; this.bom = this.ruim = this.pausa = 0; this.espera = 12; this.trava = 120; this.teste = null; this.pula = true; return this; }
  get escala() { return this.passos[this.i]; }
  // Esquece a janela em curso (carregamento, pausa, troca de aba)
  quebra() { this.t = this.n = 0; this.pula = true; }
  // raw: duração do quadro (s). Devolve null, { escala } ou { nivel: -1 }
  quadro(raw, { resolucao = true } = {}) {
    if (raw > 0.5) { this.quebra(); return null; }
    this.t += raw; this.n++; if (this.t < JANELA) return null;
    const fps = this.n / this.t; this.t = this.n = 0; this.fps = fps;
    if (this.pula) { this.pula = false; return null; }              // a primeira janela depois de uma mudança tem engasgos
    this.pausa = Math.max(0, this.pausa - JANELA);
    const T = this.teste; this.teste = null;
    if (T?.d === 1 && fps < T.fps * 1.12) {
      // Com a tela sincronizada, um passo só pode não aparecer no FPS: desce até o fim antes de concluir que não adianta
      if (this.i < this.passos.length - 1) { this.teste = { ...T }; return this.vai(this.i + 1); }
      if (this.i !== T.de) { this.pausa = this.trava; this.trava = Math.min(960, this.trava * 2); return this.vai(T.de); }
    }
    if (T?.d === -1 && fps < 52) { this.espera = Math.min(240, this.espera * 2); this.bom = 0; return this.vai(T.de); } // subiu e não aguentou
    this.ruim = fps < 28 ? this.ruim + JANELA : 0; this.bom = fps >= 56 ? this.bom + JANELA : 0;
    const podeBaixar = resolucao && !this.pausa && this.i < this.passos.length - 1;
    if (fps < 50 && podeBaixar) return this.muda(1, fps);
    if (this.ruim >= 6) { this.ruim = 0; this.pausa = 0; this.pula = true; return { nivel: -1 }; }
    if (resolucao && this.bom >= this.espera && this.i > 0) { this.bom = 0; return this.muda(-1, fps); }
    return null;
  }
  muda(d, fps) { this.teste = { d, de: this.i, fps }; return this.vai(this.i + d); }
  vai(i) { this.i = i; this.pula = true; return { escala: this.escala }; }
}
