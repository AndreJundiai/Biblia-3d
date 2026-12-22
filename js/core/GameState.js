// NT_Core — estado global, save (localStorage), linha do tempo canônica e virtudes.
const SAVE_KEY = 'testemunha-nt-save-v1';

const DEFAULT_STATE = () => ({
  region: 'terra',
  completed: {},          // questId -> true
  unlockedRegions: ['terra', 'belem'],
  codex: ['intro'],       // ids de entradas desbloqueadas
  letters: [],            // epístolas coletadas
  delivered: [],          // epístolas entregues
  virtues: { fe: 0, esperanca: 0, amor: 0 },
  decisions: [],          // tudo o que André decidiu, em ordem
  choices: {},            // escolhas morais registradas
  playTime: 0,
});

export class GameState {
  constructor() {
    this.listeners = {};
    this.data = DEFAULT_STATE();
  }

  hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      this.data = Object.assign(DEFAULT_STATE(), JSON.parse(raw));
      if (this.data.region === 'jerusalem' && this.data.completed.jer_templo) this.data.region = 'golgota'; // a cruz virou capítulo próprio
      if (!this.data.unlockedRegions.includes('terra')) this.data.unlockedRegions.unshift('terra'); // saves antigos
      this.emit('change');
      return true;
    } catch { return false; }
  }

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch { /* modo privado */ }
  }

  reset() {
    this.data = DEFAULT_STATE();
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    this.emit('change');
  }

  isDone(id) { return !!this.data.completed[id]; }

  complete(id) {
    if (this.data.completed[id]) return false;
    this.data.completed[id] = true;
    this.save();
    this.emit('quest', id);
    this.emit('change');
    return true;
  }

  unlockRegion(id) {
    if (!this.data.unlockedRegions.includes(id)) {
      this.data.unlockedRegions.push(id);
      this.save();
    }
  }

  unlockCodex(id) {
    if (this.data.codex.includes(id)) return false;
    this.data.codex.push(id);
    this.save();
    this.emit('codex', id);
    return true;
  }

  addVirtue(name, amount = 1) {
    if (!(name in this.data.virtues)) return;
    this.data.virtues[name] += amount;
    this.save();
    this.emit('virtue', name);
    this.emit('change');
  }

  addLetter(id) {
    if (this.data.letters.includes(id)) return false;
    this.data.letters.push(id);
    this.save();
    this.emit('change');
    return true;
  }

  deliverLetters() {
    const pending = this.data.letters.filter(l => !this.data.delivered.includes(l));
    this.data.delivered.push(...pending);
    this.save();
    this.emit('change');
    return pending;
  }

  setChoice(key, value) {
    this.data.choices[key] = value;
    this.save();
  }

  on(evt, fn) { (this.listeners[evt] ||= []).push(fn); }
  emit(evt, ...args) { (this.listeners[evt] || []).forEach(fn => fn(...args)); }
}
