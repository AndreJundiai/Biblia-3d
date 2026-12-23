// HUD do mundo aberto: saúde, denários, suspeita, minimapa giratório, cronômetro e mapa grande.
import { opcoes } from '../core/Opcoes.js';
import { mapArt, SIZE, HALF, LABELS } from './geography.js';

const ICON = {
  // Desenhos em canvas (sem emoji): cada símbolo recebe (g, r)
  historia: (g, r) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * 0.42 : r; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.closePath(); g.fill(); },
  kairos: (g, r) => { g.beginPath(); g.moveTo(-r * 0.62, -r * 0.85); g.lineTo(r * 0.62, -r * 0.85); g.lineTo(-r * 0.62, r * 0.85); g.lineTo(r * 0.62, r * 0.85); g.closePath(); g.fill(); },   // ampulheta
  carga: (g, r) => { g.fillRect(-r * 0.7, -r * 0.5, r * 1.4, r * 1.2); g.strokeRect(-r * 0.7, -r * 0.5, r * 1.4, r * 1.2); g.beginPath(); g.moveTo(0, -r * 0.5); g.lineTo(0, r * 0.7); g.moveTo(-r * 0.7, 0.05 * r); g.lineTo(r * 0.7, 0.05 * r); g.stroke(); },
  ovelha: (g, r) => { g.beginPath(); g.ellipse(0, 0, r * 0.75, r * 0.52, 0, 0, 7); g.fill(); g.fillStyle = '#2a1c10'; g.beginPath(); g.arc(r * 0.72, -r * 0.12, r * 0.27, 0, 7); g.fill(); g.fillRect(-r * 0.4, r * 0.4, r * 0.15, r * 0.4); g.fillRect(r * 0.25, r * 0.4, r * 0.15, r * 0.4); },
  peixe: (g, r) => { g.beginPath(); g.ellipse(-r * 0.12, 0, r * 0.68, r * 0.36, 0, 0, 7); g.moveTo(r * 0.45, 0); g.lineTo(r * 0.95, -r * 0.42); g.lineTo(r * 0.95, r * 0.42); g.closePath(); g.fill(); },
  uva: (g, r) => { for (const [x, y] of [[-0.45, -0.3], [0, -0.35], [0.45, -0.3], [-0.24, 0.1], [0.24, 0.1], [0, 0.5]]) { g.beginPath(); g.arc(x * r, y * r, r * 0.27, 0, 7); g.fill(); } },
  coroa: (g, r) => { g.lineWidth = r * 0.3; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(0, 0, r * 0.62, -1, 4.14); g.stroke(); },
  espada: (g, r) => { g.rotate(0.78); g.fillRect(-r * 0.12, -r, r * 0.24, r * 1.4); g.fillRect(-r * 0.42, r * 0.36, r * 0.84, r * 0.18); g.fillRect(-r * 0.1, r * 0.5, r * 0.2, r * 0.5); },
  mao: (g, r) => { g.beginPath(); g.moveTo(0, r * 0.8); g.bezierCurveTo(-r * 1.3, -r * 0.1, -r * 0.5, -r, 0, -r * 0.3); g.bezierCurveTo(r * 0.5, -r, r * 1.3, -r * 0.1, 0, r * 0.8); g.fill(); },
  pao: (g, r) => { g.beginPath(); g.ellipse(0, 0, r * 0.8, r * 0.5, -0.35, 0, 7); g.fill(); g.strokeStyle = '#3a2410'; g.lineWidth = r * 0.12; for (const x of [-0.35, 0, 0.35]) { g.beginPath(); g.moveTo(x * r - r * 0.1, -r * 0.28); g.lineTo(x * r + r * 0.1, r * 0.22); g.stroke(); } },
  cama: (g, r) => { g.fillRect(-r * 0.85, -r * 0.05, r * 1.7, r * 0.38); g.fillRect(-r * 0.85, -r * 0.55, r * 0.18, r * 1.15); g.fillRect(r * 0.67, 0, r * 0.18, r * 0.6); g.beginPath(); g.arc(-r * 0.38, -r * 0.22, r * 0.2, 0, 7); g.fill(); },
  cavalo: (g, r) => { g.lineWidth = r * 0.34; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(0, -r * 0.05, r * 0.55, 2.4, 0.74 + 6.28); g.stroke(); },
  roda: (g, r) => { g.lineWidth = r * 0.2; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(0, 0, r * 0.75, 0, 7); for (let i = 0; i < 4; i++) { const a = i * 0.785; g.moveTo(-Math.cos(a) * r * 0.75, -Math.sin(a) * r * 0.75); g.lineTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75); } g.stroke(); },
  balanca: (g, r) => { g.lineWidth = r * 0.16; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(0, r * 0.7); g.moveTo(-r * 0.7, -r * 0.45); g.lineTo(r * 0.7, -r * 0.45); g.moveTo(-r * 0.4, r * 0.7); g.lineTo(r * 0.4, r * 0.7); g.stroke(); for (const q of [-1, 1]) { g.beginPath(); g.arc(q * r * 0.7, -r * 0.05, r * 0.32, 0, 3.14); g.fill(); } },
  sandalia: (g, r) => { g.beginPath(); g.ellipse(0, 0, r * 0.38, r * 0.82, 0.3, 0, 7); g.fill(); },
  missao: (g, r) => { g.beginPath(); g.moveTo(-r * 0.24, -r * 0.95); g.lineTo(r * 0.24, -r * 0.95); g.lineTo(r * 0.13, r * 0.28); g.lineTo(-r * 0.13, r * 0.28); g.closePath(); g.fill(); g.beginPath(); g.arc(0, r * 0.68, r * 0.2, 0, 7); g.fill(); },
  destino: (g, r) => { g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r, -r * 0.1, -r * 0.7, -r, 0, -r); g.bezierCurveTo(r * 0.7, -r, r, -r * 0.1, 0, r * 0.9); g.fill(); },
};
const COLOR = { missao: '#9fe3ff', historia: '#ffd34d', kairos: '#7fe3ff', carga: '#e8b06a', ovelha: '#ffffff', peixe: '#9fd8ff', uva: '#c99aff', coroa: '#b8e07a', espada: '#ff9a8a', mao: '#ffb3c7', pao: '#ffdf9a', cama: '#a8d0ff', cavalo: '#e6c9a0', roda: '#e6b070', balanca: '#c9f0c0', sandalia: '#e6c9a0', destino: '#ff6fd8' };

export function drawIcon(g, name, x, y, r, disc = true) {
  g.save(); g.translate(x, y);
  if (disc) { g.fillStyle = 'rgba(26,16,6,.88)'; g.beginPath(); g.arc(0, 0, r * 1.45, 0, 7); g.fill(); g.strokeStyle = COLOR[name]; g.lineWidth = 1.2; g.stroke(); }
  g.fillStyle = COLOR[name] || '#fff'; g.strokeStyle = '#2a1a0a'; g.lineWidth = r * 0.16;
  ICON[name]?.(g, r); g.restore();
}

// Pontos do mapa: além da cor, a forma diz o que é (soldado é triângulo, carro é quadrado, o resto é círculo)
const DALTO = { '#7fe07a': '#f0e442', '#6fb7ff': '#56b4e9', '#c99aff': '#cc79a7' };
function ponto(g, cor, x, y, r) {
  const guarda = /^#ff[0-6]/.test(cor), carro = cor === '#7fe07a'; g.fillStyle = opcoes.cores ? guarda ? '#d55e00' : DALTO[cor] ?? cor : cor; g.beginPath();
  if (guarda) { g.moveTo(x, y - r * 1.5); g.lineTo(x + r * 1.4, y + r); g.lineTo(x - r * 1.4, y + r); g.closePath(); } else if (carro) g.rect(x - r, y - r, r * 2, r * 2); else g.arc(x, y, r, 0, 7); g.fill();
}
export class HUD {
  constructor(sb) {
    this.sb = sb;
    this.root = document.getElementById('sandbox-hud');
    const q = s => this.root.querySelector(s);
    this.cv = q('#minimap'); this.g = this.cv.getContext('2d');
    this.place = q('#place'); this.bar = q('#health i'); this.money = q('#money b'); this.wanted = q('#wanted'); this.timer = q('#job-timer'); this.tip = q('#tip');
    this.sub = document.getElementById('subtitle');
    this.root.classList.remove('hidden');
    this.last = {}; this.acc = 0;
  }
  destroy() { this.root.classList.add('hidden'); this.sub.classList.remove('show'); this.setTip(''); }
  set(el, key, v, fn) { if (this.last[key] !== v) { this.last[key] = v; fn(el, v); } }
  say(name, text, ms = 3600) { this.sub.innerHTML = ''; if (name) { const b = document.createElement('b'); b.textContent = name + ' '; this.sub.append(b); } this.sub.append(text); this.sub.classList.add('show'); clearTimeout(this.subT); this.subT = setTimeout(() => this.sub.classList.remove('show'), ms); }
  setTip(html) { this.set(this.tip, 'tip', html, (e, v) => { e.innerHTML = v; e.classList.toggle('hidden', !v); }); }
  update(dt) {
    const s = this.sb;
    this.set(this.bar, 'hp', Math.ceil(s.health), (e, v) => { e.style.width = v + '%'; e.classList.toggle('low', v < 35); });
    this.set(this.money, 'money', s.save.money, (e, v) => { e.textContent = v; e.parentElement.classList.remove('pulse'); void e.offsetWidth; e.parentElement.classList.add('pulse'); });
    const st = s.stars, hidden = st > 0 && s.lostT > 1.5;
    this.set(this.wanted, 'st', st + (hidden ? 'h' : ''), e => { e.classList.toggle('on', st > 0); e.classList.toggle('evading', hidden); [...e.querySelectorAll('svg')].forEach((x, i) => x.classList.toggle('lit', i < st)); });
    const j = s.job, tm = j?.time !== undefined ? Math.max(0, Math.ceil(j.time)) : null;
    this.set(this.timer, 'tm', tm, (e, v) => { e.classList.toggle('hidden', v === null); if (v !== null) { e.textContent = `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; e.classList.toggle('low', v < 15); } });
    this.acc += dt;
    if (this.acc > 1 / 20) { this.acc = 0; this.minimap(); }
  }
  minimap() {
    const { g, cv, sb } = this, p = sb.ctx.player, W = cv.width, R = W / 2, yaw = p.yaw;
    const span = (p.mount ?? p.cart)?.speed > 5 ? 0.62 : 0.85, k = 1200 / SIZE;          // px por metro
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W);
    g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.clip();
    g.fillStyle = '#54747a'; g.fillRect(0, 0, W, W);
    g.translate(R, R); g.rotate(yaw); g.scale(span * W / 210, span * W / 210);
    g.drawImage(mapArt(), (-HALF - p.pos.x), (-HALF - p.pos.z), 1200 / k, 1200 / k);
    g.restore();
    const S = span * W / 210, c = Math.cos(yaw), s = Math.sin(yaw);
    const to = (x, z) => { const dx = (x - p.pos.x) * S, dz = (z - p.pos.z) * S; return [dx * c - dz * s, dx * s + dz * c]; };
    const put = (x, z, fn, clampIt) => { let [u, v] = to(x, z); const d = Math.hypot(u, v), lim = R - 15; if (d > lim) { if (!clampIt) return; u *= lim / d; v *= lim / d; } fn(R + u, R + v); };
    for (const b of sb.blips()) {
      if (b.r) { g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.clip(); const [u, v] = to(b.x, b.z); g.fillStyle = 'rgba(255,220,120,.3)'; g.beginPath(); g.arc(R + u, R + v, b.r * S, 0, 7); g.fill(); g.restore(); continue; }
      put(b.x, b.z, (x, y) => { if (b.dot) { g.strokeStyle = '#1a1006'; g.lineWidth = 1.5; ponto(g, b.dot, x, y, b.size || 4); g.stroke(); } else drawIcon(g, b.icon, x, y, W * 0.038); }, b.far);
    }
    // Seta do jogador, norte e moldura
    g.save(); g.translate(R, R); g.rotate(yaw + Math.PI - p.heading); g.fillStyle = '#fff'; g.strokeStyle = '#1a1006'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.lineWidth = 5; g.strokeStyle = sb.stars ? '#b8402c' : '#3b2914'; g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.stroke(); g.lineWidth = 1.5; g.strokeStyle = '#e8c77a'; g.beginPath(); g.arc(R, R, R - 6, 0, 7); g.stroke();
    const nx = R + s * (R - 14), ny = R - c * (R - 14); g.fillStyle = '#3b2914'; g.beginPath(); g.arc(nx, ny, 9, 0, 7); g.fill(); g.fillStyle = '#ffe6a8'; g.font = 'bold 12px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 1);
    this.set(this.place, 'pl', sb.placeName, (e, v) => { e.textContent = v; });
  }
  bigMap(cv) {
    const S = 900; cv.width = S; cv.height = S; const g = cv.getContext('2d'), sb = this.sb, k = S / SIZE, X = x => (x + HALF) * k;
    g.drawImage(mapArt(), 0, 0, S, S);
    const v = g.createRadialGradient(S / 2, S / 2, S * 0.4, S / 2, S / 2, S * 0.75); v.addColorStop(0, 'rgba(60,35,10,0)'); v.addColorStop(1, 'rgba(60,35,10,.5)'); g.fillStyle = v; g.fillRect(0, 0, S, S);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of LABELS) { g.font = l.big ? 'bold 17px Georgia' : l.sea ? 'italic 15px Georgia' : '15px Georgia'; g.lineWidth = 4; g.strokeStyle = l.sea ? 'rgba(30,60,70,.6)' : 'rgba(255,240,205,.8)'; g.fillStyle = l.sea ? '#e8f4f4' : l.big ? '#3a1c08' : 'rgba(80,50,20,.75)'; g.strokeText(l.n, X(l.x), X(l.z)); g.fillText(l.n, X(l.x), X(l.z)); }
    for (const b of sb.blips(true)) { if (b.r) { g.fillStyle = 'rgba(255,220,120,.35)'; g.beginPath(); g.arc(X(b.x), X(b.z), b.r * k, 0, 7); g.fill(); } else if (b.dot) { ponto(g, b.dot, X(b.x), X(b.z), 4); } else drawIcon(g, b.icon, X(b.x), X(b.z), b.icon === 'historia' || b.icon === 'kairos' || b.icon === 'destino' ? 12 : 8.5); }
    const p = sb.ctx.player; g.save(); g.translate(X(p.pos.x), X(p.pos.z)); g.rotate(Math.PI - p.heading); g.fillStyle = '#fff'; g.strokeStyle = '#1a1006'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
export const LEGEND = [['kairos', 'Próximo ponto no tempo'], ['missao', 'Missões'], ['carga', 'Entregas'], ['ovelha', 'Pastor'], ['peixe', 'Pesca'], ['uva', 'Vinha'], ['coroa', 'Corrida'], ['espada', 'Estrada livre'], ['mao', 'Ajuda'], ['pao', 'Pão'], ['cama', 'Hospedaria'], ['cavalo', 'Montarias'], ['roda', 'Carros'], ['balanca', 'Restituição'], ['destino', 'Seu destino']];
