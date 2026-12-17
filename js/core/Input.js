// Entrada unificada: teclado, mouse (órbita de câmera) e touch (joystick virtual).
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();      // teclas apertadas neste frame
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.dragging = false;
    this.joy = { x: 0, y: 0, active: false };
    this.touchRun = false;
    this.enabled = true;

    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      this.pressed.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'tab'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      this.dragging = true;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointerup', e => {
      this.dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      if (this.dragging) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
    canvas.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.setupTouch(canvas);
  }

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
          this.mouseDX += (t.clientX - lastX) * 1.5;
          this.mouseDY += (t.clientY - lastY) * 1.5;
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
    document.getElementById('touch-interact').addEventListener('touchstart', e => { this.pressed.add('e'); e.preventDefault(); }, { passive: false });
    const run = document.getElementById('touch-run');
    run.addEventListener('touchstart', e => { this.touchRun = !this.touchRun; run.style.borderColor = this.touchRun ? '#e8c77a' : ''; e.preventDefault(); }, { passive: false });
  }

  down(k) { return this.enabled && this.keys.has(k); }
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
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  running() { return this.down('shift') || this.touchRun; }
  crouching() { return this.down('control') || this.down('c'); }

  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}
