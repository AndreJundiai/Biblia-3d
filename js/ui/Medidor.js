// Medidor na tela (menu de pausa ou ?medidor no endereço): FPS, tempo de CPU e de GPU, chamadas de desenho e triângulos.
// O tempo de GPU depende de uma extensão que muitos celulares não liberam; aí o medidor diz "sem leitura".
const med = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0; };
export class Medidor {
  constructor(renderer, info) {
    this.r = renderer; this.info = info; this.on = false;
    this.el = document.createElement('div'); this.el.id = 'medidor'; this.el.className = 'hidden'; document.body.append(this.el);
    this.gl = renderer.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.fila = []; this.zera();
  }
  zera() { this.quadro = []; this.cpu = []; this.gpu = []; this.t = 0; }
  alterna(on = !this.on) { this.on = on; this.el.classList.toggle('hidden', !on); this.r.info.autoReset = !on; this.zera(); return on; }
  // raw: tempo desde o quadro anterior (s)
  inicio(raw) { if (!this.on) return; this.t0 = performance.now(); if (raw < 0.5) { this.quadro.push(raw * 1000); this.t += raw; } }
  antes() {
    if (!this.on) return; this.r.info.reset();
    if (this.ext && !this.aberta && this.fila.length < 6) { this.aberta = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.aberta); }
  }
  depois() {
    if (!this.on) return; const { gl, ext } = this;
    if (this.aberta) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.fila.push(this.aberta); this.aberta = null; }
    while (this.fila.length && gl.getQueryParameter(this.fila[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.fila.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
    this.cpu.push(performance.now() - this.t0);
    if (this.t < 1) return;
    const i = this.r.info.render, n = this.quadro.length, c = this.r.domElement;
    this.last = { fps: +(n / this.t).toFixed(1), piores: +(1000 / med(this.quadro, 0.95)).toFixed(1), cpu: +med(this.cpu, 0.5).toFixed(1), gpu: this.gpu.length ? +med(this.gpu, 0.5).toFixed(1) : null, chamadas: i.calls, triangulos: i.triangles };
    const L = this.last; this.el.textContent = `${L.fps} FPS (piores ${L.piores})\nCPU ${L.cpu} ms · GPU ${L.gpu === null ? 'sem leitura' : L.gpu + ' ms'}\n${L.chamadas} chamadas · ${Math.round(L.triangulos / 1000)} mil triângulos\n${this.info()} · ${c.width}×${c.height}`;
    this.zera();
  }
}
