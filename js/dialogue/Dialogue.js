// NT_DialogueAndLore — diálogos ramificados com referência Capítulo:Versículo, escolhas morais
// que alimentam as virtudes de 1 Coríntios 13:13 (fé, esperança, amor) e desbloqueio do códice.
//
// Formato de uma fala:
//   f: 1 marca fala inventada para o jogo a partir do texto citado; sem r, a tela avisa que a fala é ficção.
//   { s: 'Orador', t: 'Texto', r: 'Mt 5:3', codex: 'id', choices: [{ t, v: { amor: 1 }, set: ['chave', 'valor'], then: [falas...] }] }
export class Dialogue {
  constructor(state, input, audio) {
    this.state = state;
    this.input = input;
    this.audio = audio;
    this.el = document.getElementById('dialogue');
    this.speakerEl = this.el.querySelector('.speaker');
    this.textEl = this.el.querySelector('.text');
    this.refEl = this.el.querySelector('.ref');
    this.choicesEl = this.el.querySelector('.choices');
    this.hintEl = this.el.querySelector('.hint');
    this.active = false;
    this.el.addEventListener('click', e => { if (e.target.tagName !== 'BUTTON') this.advance(); });
    this.onToast = () => {};
  }

  play(lines) {
    return new Promise(resolve => {
      this.queue = [...lines];
      this.resolve = resolve;
      this.active = true;
      this.el.classList.remove('hidden');
      this.next();
    });
  }

  next() {
    clearInterval(this.typer);
    const line = this.queue.shift();
    if (!line) return this.finish();
    if (typeof line === 'function') { line(); return this.next(); }
    this.current = line;
    this.speakerEl.textContent = line.s || '';
    this.refEl.textContent = line.f ? `fala do jogo, a partir de ${line.r}` : line.r ? `— ${line.r}` : ['', 'Você', 'Narrador', 'André'].includes(line.s ?? '') ? '' : 'fala criada para o jogo';
    this.choicesEl.innerHTML = '';
    this.hintEl.style.visibility = line.choices ? 'hidden' : 'visible';
    if (line.codex && this.state.unlockCodex(line.codex)) this.onToast('Nova entrada no Códice');
    if (line.sfx === 'shofar') this.audio.shofar();
    const full = line.t;
    let i = 0;
    this.typing = true;
    this.textEl.textContent = '';
    this.typer = setInterval(() => {
      i += 2;
      this.textEl.textContent = full.slice(0, i);
      if (i >= full.length) this.doneTyping();
    }, 16);
  }

  doneTyping() {
    clearInterval(this.typer);
    this.typing = false;
    this.textEl.textContent = this.current.t;
    if (this.current.choices) {
      this.choicesEl.innerHTML = '';
      this.current.choices.forEach((c, idx) => {
        const b = document.createElement('button');
        b.textContent = `${idx + 1}. ${c.t}`;
        b.addEventListener('click', () => this.choose(c));
        this.choicesEl.appendChild(b);
      });
    }
  }

  choose(c) {
    if (c.v) for (const [k, n] of Object.entries(c.v)) { this.state.addVirtue(k, n); }
    (this.state.data.decisions ||= []).push({ t: c.t, onde: this.where?.() ?? '' }); this.state.save();
    if (c.set) this.state.setChoice(c.set[0], c.set[1]);
    if (c.then) this.queue.unshift(...c.then);
    this.current = null;
    this.next();
  }

  advance() {
    if (!this.active) return;
    if (this.typing) return this.doneTyping();
    if (this.current?.choices) return;
    this.next();
  }

  update() {
    if (!this.active) return;
    const inp = this.input;
    if (this.current?.choices && !this.typing) {
      for (let i = 0; i < this.current.choices.length; i++) if (inp.pressed.has(String(i + 1))) return this.choose(this.current.choices[i]);
    } else if (inp.pressed.has(' ') || inp.pressed.has('e') || inp.pressed.has('enter') || inp.pressed.has('attack')) this.advance();
  }

  finish() {
    this.active = false;
    this.el.classList.add('hidden');
    const r = this.resolve; this.resolve = null;
    r?.();
  }
}
