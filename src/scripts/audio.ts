// A quiet room tone made on the fly: a low pad that opens up as the field organizes, and a soft
// chime when you arrive at a project. Nothing is downloaded. Starts only when the visitor asks.
import type { FieldState } from './field';

const ROOT = 110; // A2
const CHORD = [1, 1.5, 2, 2.5198, 3]; // A, E, A, C♯, E: open and unhurried

export class Ambience {
  private ctx = new AudioContext();
  private master: GainNode;
  private tone: BiquadFilterNode;
  private on = false;
  private lastFocus = 0;

  constructor() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 400;
    this.tone.Q.value = 0.4;
    // A wide, slow echo so everything sounds like it is in a large quiet room.
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.61;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    this.tone.connect(this.master);
    this.tone.connect(delay);
    delay.connect(wet).connect(this.master);
    this.master.connect(ctx.destination);

    CHORD.forEach((m, i) => {
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator();
        o.type = i < 2 ? 'sine' : 'triangle';
        o.frequency.value = ROOT * m;
        o.detune.value = det + i * 1.3;
        const g = ctx.createGain();
        g.gain.value = 0.05 / (1 + i * 0.6);
        // each voice swells on its own slow cycle
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.03 + i * 0.011 + (det > 0 ? 0.004 : 0);
        const depth = ctx.createGain();
        depth.gain.value = g.gain.value * 0.8;
        lfo.connect(depth).connect(g.gain);
        o.connect(g).connect(this.tone);
        o.start(); lfo.start();
      }
    });
    // A breath of air underneath.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = b * 0.995 + (Math.random() * 2 - 1) * 0.02; d[i] = b; }
    const air = ctx.createBufferSource();
    air.buffer = buf; air.loop = true;
    const ag = ctx.createGain();
    ag.gain.value = 0.25;
    air.connect(ag).connect(this.master);
    air.start();
  }

  get playing() { return this.on; }

  async start() {
    await this.ctx.resume();
    this.on = true;
    this.master.gain.setTargetAtTime(0.55, this.ctx.currentTime, 1.6);
  }
  stop() {
    this.on = false;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.6);
  }

  update(s: FieldState) {
    if (!this.on) return;
    // The pad brightens as noise becomes structure.
    this.tone.frequency.setTargetAtTime(380 + s.order * 900 + s.focus * 300, this.ctx.currentTime, 0.8);
    if (s.focus > 0.6 && this.lastFocus <= 0.6) this.chime();
    this.lastFocus = s.focus;
  }

  chime() {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [ROOT * 8, ROOT * 12, ROOT * 10.08].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t + i * 0.09);
      g.gain.linearRampToValueAtTime(0.035, t + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 3.2);
      o.connect(g).connect(this.master);
      o.start(t + i * 0.09);
      o.stop(t + i * 0.09 + 3.4);
    });
  }
}
