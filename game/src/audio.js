// Synthesised sound: no audio files, just WebAudio oscillators shaped
// into chimes, bubbles and a soft underwater hum. Starts on first input,
// as browsers require, and M silences it.

export class ReefAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambient = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  startAmbient() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 58;
    gain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    lfo.start();
    this.ambient = { osc, lfo };
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  play(kind) {
    if (!this.ctx) return;
    switch (kind) {
      case 'pearl':
        this.tone(1180, 0.16, { gain: 0.10 });
        this.tone(1760, 0.22, { gain: 0.07, delay: 0.05 });
        break;
      case 'shell':
        [660, 880, 1320].forEach((f, i) => this.tone(f, 0.34, { gain: 0.13, delay: i * 0.09 }));
        break;
      case 'vent':
        for (let i = 0; i < 5; i++) this.tone(420 + i * 130, 0.14, { gain: 0.06, slide: 260, delay: i * 0.06 });
        break;
      case 'sting':
        this.tone(220, 0.3, { type: 'sawtooth', gain: 0.10, slide: -140 });
        break;
      case 'locked':
        this.tone(196, 0.22, { type: 'triangle', gain: 0.13 });
        this.tone(147, 0.3, { type: 'triangle', gain: 0.13, delay: 0.12 });
        break;
      case 'course':
        this.tone(740, 0.1, { gain: 0.06, slide: 180 });
        break;
      case 'win':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.5, { gain: 0.13, delay: i * 0.11 }));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.55, { type: 'triangle', gain: 0.12, delay: i * 0.16 }));
        break;
      case 'click':
        this.tone(880, 0.07, { gain: 0.05 });
        break;
      default:
        break;
    }
  }
}
