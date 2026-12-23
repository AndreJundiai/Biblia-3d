// Controle (gamepad padrão: Xbox, PlayStation e parecidos). No jogo, cada botão vira a tecla equivalente;
// nos menus e nas escolhas, o direcional move o foco e o botão de baixo confirma.
const MORTO = 0.18, OLHAR = 900;                // zona morta e velocidade da câmera (pixels de mouse por segundo)
const TECLA = { 0: ' ', 2: 'e', 3: 'f', 4: 'h', 5: 'attack', 8: 'm', 9: 'p', 11: 'v', 12: 'b', 13: 'x', 14: 'j', 15: 'k' };   // 1 agacha, 7 e 10 correm
const NOMES = {
  xbox: { ' ': 'A', c: 'B', e: 'X', f: 'Y', h: 'LB', attack: 'RB', shift: 'RT', m: 'View', p: 'Menu', v: 'R3', b: '↑', x: '↓', j: '←', k: '→', wasd: 'Analógico esquerdo', mouse: 'Analógico direito' },
  play: { ' ': '✕', c: '○', e: '□', f: '△', h: 'L1', attack: 'R1', shift: 'R2', m: 'Create', p: 'Options', v: 'R3', b: '↑', x: '↓', j: '←', k: '→', wasd: 'Analógico esquerdo', mouse: 'Analógico direito' },
};
const FOCO = 'button, select, input, .codex-list li:not(.cat)', visivel = e => !e.disabled && e.getClientRects().length > 0;

export class Controle {
  constructor(input) {
    this.input = input; this.x = this.y = 0; this.corre = this.agacha = this.trava = false; this.teclas = new Set(); this.antes = []; this.nomes = NOMES.xbox; this.rep = 0; this.dir = '';
    this.mira = document.createElement('div'); this.mira.id = 'mira'; this.mira.className = 'hidden'; document.body.append(this.mira);
    addEventListener('gamepadconnected', e => input.onControle?.(true, e.gamepad.id));
    addEventListener('gamepaddisconnected', () => { this.solta(); this.agacha = this.trava = false; input.onControle?.(false); });
  }
  solta() { this.x = this.y = 0; this.corre = false; this.teclas.clear(); this.antes = []; }
  treme(f) { try { this.pega()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 80 + f * 160, strongMagnitude: Math.min(1, f), weakMagnitude: Math.min(1, f * 0.7) })?.catch?.(() => {}); } catch { /* sem motor */ } }
  // Dentro de molduras o navegador pode proibir a leitura
  pega() { if (this.nega) return null; try { return [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected && g.mapping === 'standard') ?? null; } catch { this.nega = true; return null; } }
  static vara(x = 0, y = 0) { const l = Math.hypot(x, y); if (l < MORTO) return [0, 0]; const k = Math.min(1, (l - MORTO) / (0.95 - MORTO)) / l; return [x * k, y * k]; }

  update(dt) {
    const g = this.pega(); if (!g) { if (this.antes.length) this.solta(); return; }
    const inp = this.input, b = g.buttons.map(q => q.pressed || q.value > 0.5), [lx, ly] = Controle.vara(g.axes[0], g.axes[1]), [rx, ry] = Controle.vara(g.axes[2], g.axes[3]), novo = i => b[i] && !this.antes[i];
    if (b.some(Boolean) || lx || ly || rx || ry) { this.nomes = /054c|playstation|dualsense|dualshock/i.test(g.id) ? NOMES.play : NOMES.xbox; inp.usa('controle'); }
    if (inp.device !== 'controle') { this.antes = b; return; }
    const raiz = this.menu(); this.teclas.clear(); this.x = this.y = 0; this.corre = false; this.mira.classList.toggle('hidden', !(raiz?.id === 'map' && this.noMapa));
    if (raiz) this.navega(raiz, b, novo, lx, ly, ry, dt);
    else {
      this.x = lx; this.y = -ly; if (novo(10)) this.trava = !this.trava; if (!lx && !ly) this.trava = false; this.corre = b[7] || this.trava; if (novo(1)) this.agacha = !this.agacha;
      const c = v => v * (0.35 + 0.65 * Math.abs(v)); inp.mouseDX += c(rx) * OLHAR * dt; inp.mouseDY += c(ry) * OLHAR * 0.7 * dt;
      for (const i in TECLA) { if (b[i]) this.teclas.add(TECLA[i]); if (novo(i)) inp.pressed.add(TECLA[i]); }
    }
    this.antes = b;
  }

  menu() {
    const p = document.querySelector('.panel:not(.hidden)'); if (p) return p;
    const t = document.getElementById('title-screen'); if (!t.classList.contains('hidden')) return t;
    const d = document.querySelector('#dialogue:not(.hidden) .choices'); return d?.children.length ? d : null;
  }
  navega(raiz, b, novo, lx, ly, ry, dt) {
    const L = [...raiz.querySelectorAll(FOCO)].filter(visivel); let at = L.includes(document.activeElement) ? document.activeElement : null;
    const foca = e => { if (!e) return; if (e.tagName === 'LI') e.tabIndex = -1; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); at = e; };
    if (!at) foca(L.find(e => !e.classList.contains('close') && !e.closest('.k-nav')) ?? L[0]);
    const mapa = raiz.id === 'map' && raiz.querySelector('#map-canvas'); if (!mapa) this.noMapa = false;
    if (mapa && (lx || ly)) {
      const r = mapa.getBoundingClientRect(); if (!this.noMapa) { this.noMapa = true; this.mx = 0.5; this.my = 0.5; }
      this.mx = Math.max(0, Math.min(1, this.mx + lx * dt * 0.45)); this.my = Math.max(0, Math.min(1, this.my + ly * dt * 0.45 * r.width / r.height)); lx = ly = 0;
      this.mira.style.transform = `translate(${r.left + this.mx * r.width}px, ${r.top + this.my * r.height}px)`;
    }
    const d = b[12] || ly < -0.55 ? 'c' : b[13] || ly > 0.55 ? 'b' : b[14] || lx < -0.55 ? 'e' : b[15] || lx > 0.55 ? 'd' : '';
    if (d !== this.dir) { this.dir = d; this.rep = 0; }
    if (d && (this.rep -= dt) <= 0) {
      this.rep = this.rep < -0.5 || !this.segue ? 0.4 : 0.13; this.segue = true; this.noMapa = false;
      if (at?.tagName === 'SELECT' && (d === 'e' || d === 'd')) { const i = at.selectedIndex + (d === 'd' ? 1 : -1); if (at.options[i]) { at.selectedIndex = i; at.dispatchEvent(new Event('change', { bubbles: true })); at.dispatchEvent(new Event('input', { bubbles: true })); } }
      else foca(this.vizinho(L, at, d));
    }
    if (!d) this.segue = false;
    if (ry) { const s = [raiz, ...raiz.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((p, q) => q.clientWidth * q.clientHeight - p.clientWidth * p.clientHeight)[0]; if (s) s.scrollTop += ry * 900 * dt; }
    if (novo(0)) { if (mapa && this.noMapa) { const r = mapa.getBoundingClientRect(); mapa.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + this.mx * r.width, clientY: r.top + this.my * r.height })); } else at?.click(); }
    else if (novo(1) || (novo(9) && raiz.classList.contains('panel'))) raiz.querySelector('.close')?.click();
  }
  // O botão mais próximo na direção pedida
  vizinho(L, at, d) {
    if (!at) return L[0]; const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(at), v = d === 'c' || d === 'b', s = d === 'b' || d === 'd' ? 1 : -1; let m = null, bm = Infinity;
    for (const e of L) { if (e === at) continue; const [a, q] = c(e), f = (v ? q - y : a - x) * s, l = Math.abs(v ? a - x : q - y); if (f < 4) continue; const k = f + l * (v ? 0.6 : 3); if (k < bm) { bm = k; m = e; } }
    return m;
  }
}
