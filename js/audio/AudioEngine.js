// Áudio procedural (equivalente web do MetaSounds): drone modal, lira dedilhada
// (Karplus-Strong), vento/ondas (ruído filtrado), shofar e murmúrio de multidão.
const SCALES = {
  // Modos aproximados de música do Levante antigo
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 4, 5, 7, 8, 10], // "hijaz"-like, com 2ª menor e 3ª maior
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.mood = { root: 146.83, scale: 'dorian', density: 0.5, wind: 0.3, crowd: 0, waves: 0 };
    this.nextPluck = 0;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.8 : 0;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);

    // Reverb por convolução com resposta sintética (salão de pedra)
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(3.2, 2.5);
    const revGain = ctx.createGain(); revGain.gain.value = 0.45;
    this.reverb.connect(revGain).connect(this.master);
    this.dry = ctx.createGain(); this.dry.gain.value = 0.7;
    this.dry.connect(this.master);

    // Drone: duas oscilações levemente desafinadas + quinta
    this.droneGain = ctx.createGain(); this.droneGain.gain.value = 0.05;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    this.droneOsc = [0, 7, 12].map((semi, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? 'sine' : 'sawtooth';
      o.frequency.value = this.freq(semi) / 2;
      o.detune.value = (i - 1) * 6;
      o.connect(lp); o.start();
      return { o, semi };
    });
    lp.connect(this.droneGain).connect(this.reverb);
    this.droneGain.connect(this.dry);

    // Ruído para vento, ondas e multidão
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(4);
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 500; this.windFilter.Q.value = 0.7;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(this.windFilter).connect(this.windGain).connect(this.dry);
    this.wavesFilter = ctx.createBiquadFilter(); this.wavesFilter.type = 'lowpass'; this.wavesFilter.frequency.value = 400;
    this.wavesGain = ctx.createGain(); this.wavesGain.gain.value = 0;
    noise.connect(this.wavesFilter).connect(this.wavesGain).connect(this.dry);
    this.crowdFilter = ctx.createBiquadFilter(); this.crowdFilter.type = 'bandpass'; this.crowdFilter.frequency.value = 900; this.crowdFilter.Q.value = 2.5;
    this.crowdGain = ctx.createGain(); this.crowdGain.gain.value = 0;
    noise.connect(this.crowdFilter).connect(this.crowdGain).connect(this.reverb);
    noise.start();
    this.applyMood(0.1);
  }

  freq(semi) { return this.mood.root * Math.pow(2, semi / 12); }

  impulse(seconds, decay) {
    const ctx = this.ctx, len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  noiseBuffer(seconds) {
    const ctx = this.ctx, len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6 + (Math.random() * 2 - 1) * 0.15; }
    return buf;
  }

  setMood(m) {
    Object.assign(this.mood, m);
    if (this.ctx) this.applyMood(2.5);
  }

  // Atualização contínua (por frame) sem empilhar rampas: usa setTargetAtTime.
  setMoodImmediate(m) {
    Object.assign(this.mood, m);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(this.mood.wind * 0.12, t, 0.5);
    this.wavesGain.gain.setTargetAtTime(this.mood.waves * 0.18, t, 0.5);
    this.crowdGain.gain.setTargetAtTime(this.mood.crowd * 0.1, t, 0.5);
  }

  applyMood(ramp) {
    const t = this.ctx.currentTime;
    for (const p of [this.windGain.gain, this.wavesGain.gain, this.crowdGain.gain]) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }
    this.droneOsc.forEach(({ o, semi }) => o.frequency.linearRampToValueAtTime(this.freq(semi) / 2, t + ramp));
    this.windGain.gain.linearRampToValueAtTime(this.mood.wind * 0.12, t + ramp);
    this.wavesGain.gain.linearRampToValueAtTime(this.mood.waves * 0.18, t + ramp);
    this.crowdGain.gain.linearRampToValueAtTime(this.mood.crowd * 0.1, t + ramp);
  }

  // Lira dedilhada via Karplus-Strong pré-calculado
  pluck(freq, vel = 0.3) {
    const ctx = this.ctx;
    const sr = ctx.sampleRate, len = Math.floor(sr * 2.2);
    const period = Math.max(2, Math.floor(sr / freq));
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < period; i++) d[i] = Math.random() * 2 - 1;
    for (let i = period; i < len; i++) d[i] = (d[i - period] + d[i - period + 1]) * 0.497;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = vel;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = Math.random() * 1.2 - 0.6; src.connect(g).connect(pan); pan.connect(this.reverb); pan.connect(this.dry); }
    else { src.connect(g); g.connect(this.reverb); g.connect(this.dry); }
    src.start();
  }

  shofar() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.4;
    const g = ctx.createGain(); g.gain.value = 0;
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(330, t + 0.35);
    o.frequency.setValueAtTime(330, t + 1.6);
    o.frequency.exponentialRampToValueAtTime(440, t + 2.0);
    g.gain.linearRampToValueAtTime(0.25, t + 0.15);
    g.gain.setValueAtTime(0.25, t + 2.2);
    g.gain.linearRampToValueAtTime(0, t + 2.8);
    o.connect(f).connect(g); g.connect(this.reverb); g.connect(this.dry);
    o.start(t); o.stop(t + 3);
  }

  rumble(seconds = 3) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer(seconds + 1);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 90;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1.2, t + 0.4); g.gain.linearRampToValueAtTime(0, t + seconds);
    src.connect(f).connect(g).connect(this.master);
    src.start(t); src.stop(t + seconds + 0.5);
  }

  chord(semis = [0, 4, 7, 12], vel = 0.25) {
    if (!this.ctx || !this.enabled) return;
    semis.forEach((s, i) => setTimeout(() => this.pluck(this.freq(s), vel), i * 90));
  }

  silence(seconds) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 0.5);
    this.master.gain.setValueAtTime(0, t + seconds);
    this.master.gain.linearRampToValueAtTime(this.enabled ? 0.8 : 0, t + seconds + 1.5);
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.ctx) this.master.gain.linearRampToValueAtTime(this.enabled ? 0.8 : 0, this.ctx.currentTime + 0.3);
    return this.enabled;
  }

  update() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    if (t > this.nextPluck) {
      const sc = SCALES[this.mood.scale] || SCALES.dorian;
      const deg = sc[Math.floor(Math.random() * sc.length)] + (Math.random() < 0.3 ? 12 : 0);
      this.pluck(this.freq(deg), 0.12 + Math.random() * 0.12);
      this.nextPluck = t + (0.6 + Math.random() * 2.2) / Math.max(0.15, this.mood.density);
    }
  }
}
