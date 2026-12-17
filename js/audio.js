// Tiny synth sound kit (no files). Created on first user gesture.
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.last = {}; this.budget = 0; this.bt = 0; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }
  ok(key, gap) {
    if (!this.ctx || this.muted) return false;
    const t = this.ctx.currentTime;
    if (t - this.bt > 0.1) { this.bt = t; this.budget = 0; }
    if (this.budget > 3) return false;
    if (this.last[key] && t - this.last[key] < gap) return false;
    this.last[key] = t; this.budget++;
    return true;
  }
  tone(freq, dur, type = 'sine', vol = 0.3, slide = 0.5, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseBurst(dur, freq, vol = 0.3, q = 1, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.2), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.02);
  }
  gulp(size) { // size = object fit
    if (!this.ok('gulp', 0.035)) return;
    const f = 620 / Math.sqrt(1 + size * 1.5) * (0.9 + Math.random() * 0.2);
    this.tone(f, 0.12 + Math.min(0.3, size * 0.03), 'sine', 0.22, 0.45);
    if (size > 3) this.noiseBurst(0.35 + size * 0.03, 900, 0.35);
  }
  crunch() { if (!this.ok('crunch', 0.15)) return; this.noiseBurst(0.7, 1400, 0.45, 2); this.tone(70, 0.6, 'triangle', 0.35, 0.5); }
  holeEat() { if (!this.ok('hole', 0.1)) return; this.tone(300, 0.35, 'square', 0.12, 0.25); this.tone(150, 0.5, 'sine', 0.3, 0.3, 0.05); }
  death() { if (!this.ok('death', 0.3)) return; this.tone(440, 0.8, 'sawtooth', 0.12, 0.15); this.noiseBurst(0.6, 600, 0.3); }
  siren() { if (!this.ok('siren', 1)) return; for (let i = 0; i < 3; i++) { this.tone(700, 0.18, 'square', 0.06, 1, i * 0.36); this.tone(520, 0.18, 'square', 0.06, 1, i * 0.36 + 0.18); } }
  patch() { if (!this.ok('patch', 0.2)) return; this.tone(180, 0.12, 'square', 0.2, 1); this.tone(180, 0.12, 'square', 0.2, 1, 0.15); this.noiseBurst(0.2, 3000, 0.2, 4); }
  dash() { if (!this.ok('dash', 0.2)) return; this.noiseBurst(0.3, 2500, 0.18, 0.7); }
  bell() { if (!this.ctx || this.muted) return; [0, 0.25, 0.5].forEach((d) => this.tone(880, 1.2, 'sine', 0.25, 0.98, d)); }
  unlock() { if (!this.ok('unlock', 0.3)) return; [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.15, 1, i * 0.07)); }
  click() { if (!this.ok('click', 0.05)) return; this.tone(900, 0.05, 'square', 0.06, 0.8); }
}
