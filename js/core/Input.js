// Entrada unificada: teclado, mouse (olhar livre com trava de ponteiro, ou arrastar), toque e controle.
// `device` é o último usado; a tela troca botões e nomes de teclas junto.
import { Controle } from './Controle.js';
import { logica, nomeTecla, opcoes } from './Opcoes.js';
const TOQUE = { e: 'Agir', attack: 'Golpe', ' ': 'Pular', shift: 'Correr', c: 'Agachar', x: 'Desistir', f: 'Montar', h: 'Chamar', v: 'Câmera', m: 'Mapa', wasd: 'Direcional', mouse: 'Arrastar a tela' };
const TECLADO = { attack: 'Clique', mouse: 'Mouse' };
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();      // teclas apertadas neste frame
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.dragging = false;
    this.locked = false;
    this.lockable = 'requestPointerLock' in canvas; // vira false se o navegador/moldura recusar
    this.lastLook = 0;
    this.joy = { x: 0, y: 0, active: false };
    this.touchRun = false; this.touchCrouch = false;
    this.enabled = true;

    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      if (!['INPUT', 'SELECT'].includes(e.target?.tagName) && e.key !== 'Unidentified') this.usa('teclado');
      const k = logica(e.key); if (!k) return;
      this.keys.add(k);
      this.pressed.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'tab'].includes(k) && e.target?.tagName !== 'BUTTON') e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(logica(e.key)));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || !this.enabled) return;
      if (e.button === 0 && (this.locked || !this.lockable)) this.pressed.add('attack');
      if (this.locked) return;
      this.dragging = true;
      if (this.lockable) this.lock();
      else canvas.setPointerCapture(e.pointerId);
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      if (e.pointerType === 'mouse' && this.device !== 'teclado' && Math.abs(e.movementX) + Math.abs(e.movementY) > 3) this.usa('teclado');
      // Saltos absurdos acontecem em alguns navegadores ao travar o ponteiro
      if ((this.locked || this.dragging) && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked && !this.releasing) this.onUnlock?.();
      this.releasing = false;
    });
    document.addEventListener('pointerlockerror', () => { this.lockable = false; });
    canvas.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    this.device = matchMedia('(pointer: coarse)').matches ? 'toque' : 'teclado'; document.body.dataset.device = this.device;
    window.addEventListener('touchstart', () => this.usa('toque'), { passive: true, capture: true });
    this.setupTouch(canvas);
    this.pad = new Controle(this);
  }

  get isTouch() { return this.device === 'toque'; }
  usa(d) {
    if (d === this.device) return; const era = this.device; this.device = d; document.body.dataset.device = d;
    if (era === 'controle') { this.pad.solta(); this.pad.agacha = false; this.pad.mira.classList.add('hidden'); }
    if (era === 'toque') { this.touchRun = this.touchCrouch = false; for (const b of document.querySelectorAll('#touch .on')) b.classList.remove('on'); }
    this.onDevice?.(d);
  }
  // Nome do comando no aparelho em uso: tecla, botão da tela ou botão do controle
  nome(k) { return (this.device === 'toque' ? TOQUE[k] : this.device === 'controle' ? this.pad.nomes[k] : k === 'wasd' ? ['w', 'a', 's', 'd'].map(nomeTecla).join(' ') : TECLADO[k] ?? nomeTecla(k)) ?? k.toUpperCase(); }
  update(dt) {
    this.pad.update(Math.min(dt, 0.05)); if (!this.enabled) return;
    // "Ligar e desligar": a corrida se desfaz ao parar; agachar fica até apertar de novo
    if (opcoes.corre && this.device === 'teclado') { if (this.pressed.has('shift')) this.correOn = !this.correOn; const m = this.moveVector(); if (!m.x && !m.y) this.correOn = false; }
    if (opcoes.agacha && this.device === 'teclado' && (this.pressed.has('c') || this.pressed.has('control'))) this.agachaOn = !this.agachaOn;
  }
  // Tremida no controle ou no celular (força 0..1)
  vibra(f) { if (opcoes.vibra) return; if (this.device === 'controle') this.pad.treme(f); else if (this.device === 'toque') try { navigator.vibrate?.(20 + f * 60); } catch { /* bloqueado na moldura */ } }

  // Só pode ser chamada a partir de um clique
  lock() {
    if (!this.lockable || this.device !== 'teclado') return;
    try { this.canvas.requestPointerLock()?.catch?.(() => { this.lockable = false; }); } catch { this.lockable = false; }
  }
  release() { if (this.locked) { this.releasing = true; document.exitPointerLock(); } }

  setupTouch(canvas) {
    const joy = document.getElementById('joystick');
    const stick = document.getElementById('stick');
    let joyId = null, camId = null, lastX = 0, lastY = 0;
    const center = () => { const r = joy.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; };
    joy.addEventListener('touchstart', e => { joyId = e.changedTouches[0].identifier; this.joy.active = true; e.preventDefault(); }, { passive: false });
    window.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          const c = center();
          let dx = (t.clientX - c.x) / c.r, dy = (t.clientY - c.y) / c.r;
          const len = Math.hypot(dx, dy);
          if (len > 1) { dx /= len; dy /= len; }
          this.joy.x = dx; this.joy.y = dy;
          stick.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
        } else if (t.identifier === camId) {
          this.mouseDX += (t.clientX - lastX) * 1.8;
          this.mouseDY += (t.clientY - lastY) * 1.8;
          lastX = t.clientX; lastY = t.clientY;
        }
      }
    }, { passive: true });
    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) { joyId = null; this.joy = { x: 0, y: 0, active: false }; stick.style.transform = ''; }
        if (t.identifier === camId) camId = null;
      }
    };
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    canvas.addEventListener('touchstart', e => {
      const t = e.changedTouches[0];
      if (camId === null) { camId = t.identifier; lastX = t.clientX; lastY = t.clientY; }
    }, { passive: true });
    // Botões: cada um simula uma tecla
    for (const b of document.querySelectorAll('#touch [data-key]')) {
      b.addEventListener('touchstart', e => { this.pressed.add(b.dataset.key); this.keys.add(b.dataset.key); e.preventDefault(); }, { passive: false });
      b.addEventListener('touchend', () => this.keys.delete(b.dataset.key));
      b.addEventListener('touchcancel', () => this.keys.delete(b.dataset.key));
    }
    const run = document.getElementById('touch-run');
    run.addEventListener('touchstart', e => { this.touchRun = !this.touchRun; run.classList.toggle('on', this.touchRun); e.preventDefault(); }, { passive: false });
    const low = document.getElementById('touch-crouch');
    low.addEventListener('touchstart', e => { this.touchCrouch = !this.touchCrouch; low.classList.toggle('on', this.touchCrouch); e.preventDefault(); }, { passive: false });
  }

  down(k) { return this.enabled && (this.keys.has(k) || this.pad.teclas.has(k)); }
  hit(k) { return this.enabled && this.pressed.has(k); }

  // Vetor de movimento no espaço da câmera: x = lateral, y = frente.
  moveVector() {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = 0, y = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) y += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y -= 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.joy.active) { x += this.joy.x; y -= this.joy.y; }
    x += this.pad.x; y += this.pad.y;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  running() { return (opcoes.corre && this.device === 'teclado' ? this.enabled && !!this.correOn : this.down('shift')) || this.touchRun || (this.enabled && this.pad.corre); }
  crouching() { return (opcoes.agacha && this.device === 'teclado' ? this.enabled && !!this.agachaOn : this.down('control') || this.down('c')) || (this.enabled && (this.touchCrouch || this.pad.agacha)); }

  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}
