// audio.js — every sound is synthesized with WebAudio: no files, no
// network. A soft noise loop for thrust, a rising ping while a scan runs,
// a small arpeggio when a discovery lands, and a low alarm inside the Scar.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 420;
      this.thrustGain = this.ctx.createGain();
      this.thrustGain.gain.value = 0;
      src.connect(filt); filt.connect(this.thrustGain); this.thrustGain.connect(this.master);
      src.start();
    } catch { this.ctx = null; }
  }

  setThrust(on) {
    if (!this.ctx || !this.thrustGain) return;
    const t = this.ctx.currentTime;
    this.thrustGain.gain.setTargetAtTime(on && !this.muted ? 0.16 : 0, t, 0.08);
  }

  blip(freq, dur = 0.12, type = 'sine', vol = 0.22, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  scanPing(progress) { this.blip(480 + progress * 620, 0.09, 'sine', 0.12); }
  charted() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.blip(f, 0.16, 'triangle', 0.2), i * 70)); }
  discovery() { [392, 523, 659, 880].forEach((f, i) => setTimeout(() => this.blip(f, 0.22, 'triangle', 0.22), i * 85)); }
  hurt() { this.blip(140, 0.18, 'sawtooth', 0.2, 70); }
  dock() { this.blip(220, 0.1, 'square', 0.14); setTimeout(() => this.blip(330, 0.14, 'square', 0.12), 90); }
  alarm() { this.blip(880, 0.1, 'square', 0.07, 660); }
  scoop() { this.blip(300 + Math.random() * 160, 0.07, 'sine', 0.05); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'triangle', 0.22), i * 110)); }
  lose() { [440, 349, 262, 196].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'sawtooth', 0.14), i * 140)); }
}
