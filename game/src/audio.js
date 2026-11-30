// Tiny synthesized sound: every effect is a short WebAudio oscillator or a
// burst of filtered noise, made on first use so the page needs no audio files.
// M toggles it; a failed AudioContext never breaks the game.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  unlock() {
    if (this.ensure() && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  tone(freq, dur, type = 'sine', slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0.9, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* sound is garnish; never fail the game */ }
  }

  noise(dur, filterFreq = 1200, delay = 0) {
    if (this.muted || !this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.7, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t0);
    } catch { /* sound is garnish */ }
  }

  chop() { this.noise(0.09, 900); this.tone(140, 0.08, 'triangle', 70); }
  pickup() { this.tone(660, 0.09, 'sine', 990); }
  hurt() { this.tone(220, 0.18, 'sawtooth', 110); }
  wolfDie() { this.tone(320, 0.35, 'sawtooth', 60); }
  build() { this.noise(0.16, 700); this.tone(330, 0.12, 'triangle', 495, 0.05); }
  eat() { this.tone(520, 0.08, 'sine', 700); this.tone(780, 0.1, 'sine', 900, 0.08); }
  dawn() { this.tone(392, 0.25, 'sine'); this.tone(523, 0.3, 'sine', null, 0.18); }
  dusk() { this.tone(196, 0.4, 'sine', 130); }
  gameOver() { this.tone(330, 0.3, 'triangle', 220); this.tone(220, 0.5, 'triangle', 110, 0.25); }
}
