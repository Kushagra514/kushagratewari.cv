// Every sound in the room, made in the browser; nothing is downloaded.
//   rain on the window, and the hum of a quiet room
//   a record: slow lo-fi, four tracks, played live from chords, a drum pattern, bass and a little melody,
//             with vinyl crackle and a wobble like old tape
//   small things: the lamp switch, keys as text types, a soft chime when an evaluation finishes, the cat
// Nothing plays until the visitor asks for sound.

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rainBuffer(ctx: AudioContext, seconds: number, seed: number) {
  const len = Math.floor(seconds * ctx.sampleRate);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const r = rng(seed + ch * 31);
    // the bed: pink noise (Paul Kellet's filter), soft and even like distant rain
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
    for (let i = 0; i < len; i++) {
      const w = r() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.05;
    }
    // drops on the glass: a short rounded tap each, low-passed so they patter rather than hiss
    const n = seconds * 90;
    for (let k = 0; k < n; k++) {
      const at = Math.floor(r() * len);
      const amp = Math.pow(r(), 2) * 0.22 + 0.02;
      const tau = 0.004 * (0.6 + r()) * ctx.sampleRate;
      const span = Math.min(len - at, Math.floor(tau * 6));
      const f = 900 + r() * 1800;
      const ph = (2 * Math.PI * f) / ctx.sampleRate;
      let lp = 0;
      for (let i = 0; i < span; i++) {
        lp += ((r() * 2 - 1) * 0.5 + Math.sin(i * ph) - lp) * 0.35;
        d[at + i] += lp * amp * Math.exp(-i / tau);
      }
    }
  }
  return buf;
}

function crackleBuffer(ctx: AudioContext, seconds: number) {
  const len = Math.floor(seconds * ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  const r = rng(808);
  let h = 0;
  for (let i = 0; i < len; i++) { h += ((r() * 2 - 1) - h) * 0.3; d[i] = h * 0.0025; } // faint, softened surface noise
  for (let k = 0; k < seconds * 4; k++) { // the odd pop
    const at = Math.floor(r() * (len - 400));
    const a = Math.pow(r(), 3) * 0.35 + 0.03;
    for (let i = 0; i < 60 + r() * 200; i++) d[at + i] += (r() * 2 - 1) * a * Math.exp(-i / 18);
  }
  return buf;
}

function impulse(ctx: AudioContext, seconds: number, decay: number) {
  const len = Math.floor(seconds * ctx.sampleRate);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const r = rng(3);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = 0.55 - 0.47 * (i / len); // brighter early, darker late
      lp += ((r() * 2 - 1) - lp) * k;
      d[i] = lp * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// ---- The record ---------------------------------------------------------------------------------
type Quality = 'maj9' | 'm9' | 'm7' | 'dom9' | 'maj7' | 'm11' | '69';
const SHAPES: Record<Quality, number[]> = {
  maj9: [4, 7, 11, 14], m9: [3, 7, 10, 14], m7: [3, 7, 10, 15], dom9: [4, 10, 14, 16], maj7: [4, 7, 11, 16], m11: [3, 10, 14, 17], '69': [4, 9, 14, 16],
};
interface Track { title: string; bpm: number; chords: [number, Quality][]; seed: number }
export const TRACKS: Track[] = [
  { title: 'Rain on the window', bpm: 74, seed: 1, chords: [[52, 'm9'], [57, 'dom9'], [50, 'maj9'], [47, 'm11']] },
  { title: 'Tea gone cold', bpm: 70, seed: 2, chords: [[53, 'maj9'], [52, 'm7'], [50, 'm9'], [55, 'dom9']] },
  { title: 'Five seeds', bpm: 78, seed: 3, chords: [[51, 'maj7'], [50, 'm7'], [55, 'm9'], [48, 'm11']] },
  { title: 'The tests pass', bpm: 72, seed: 4, chords: [[57, 'maj9'], [54, 'm9'], [50, 'maj9'], [52, '69']] },
];

class Turntable {
  playing = false;
  index = 0;
  onTrack?: (t: Track) => void;
  private out: GainNode;
  private keysBus: GainNode;
  private wobble: OscillatorNode;
  private wobbleDepth: GainNode;
  private crackle: AudioBufferSourceNode | null = null;
  private crackleGain: GainNode;
  private timer = 0;
  private step = 0;
  private next = 0;
  private r = rng(1);
  private noise: AudioBuffer;
  private lastMelody = 67;

  constructor(private ctx: AudioContext, dest: AudioNode, private reverb: AudioNode, private delay: AudioNode) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    // the tone of an old record: rolled-off top, a little low-mid warmth
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 4800; tone.Q.value = 0.4;
    const warm = ctx.createBiquadFilter(); warm.type = 'peaking'; warm.frequency.value = 300; warm.gain.value = 3;
    this.out.connect(warm).connect(tone).connect(dest);
    this.keysBus = ctx.createGain(); this.keysBus.gain.value = 0.9;
    const kf = ctx.createBiquadFilter(); kf.type = 'lowpass'; kf.frequency.value = 2400;
    this.keysBus.connect(kf).connect(this.out);
    kf.connect(reverb);
    // tape wobble: every oscillator's pitch drifts with this
    this.wobble = ctx.createOscillator(); this.wobble.frequency.value = 0.45;
    this.wobbleDepth = ctx.createGain(); this.wobbleDepth.gain.value = 9; // cents
    this.wobble.connect(this.wobbleDepth); this.wobble.start();
    this.crackleGain = ctx.createGain(); this.crackleGain.gain.value = 0.35;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
    const clp = ctx.createBiquadFilter(); clp.type = 'lowpass'; clp.frequency.value = 3800;
    this.crackleGain.connect(hp).connect(clp).connect(this.out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0), nr = rng(9);
    for (let i = 0; i < d.length; i++) d[i] = nr() * 2 - 1;
  }

  get track() { return TRACKS[this.index]; }

  play() {
    if (this.playing) return;
    this.playing = true;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(0.9, t, 0.6);
    if (!this.crackle) {
      this.crackle = this.ctx.createBufferSource();
      this.crackle.buffer = crackleBuffer(this.ctx, 9);
      this.crackle.loop = true;
      this.crackle.connect(this.crackleGain);
      this.crackle.start();
    }
    this.begin();
    this.onTrack?.(this.track);
  }

  pause() {
    this.playing = false;
    clearInterval(this.timer);
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(0, t, 0.25);
  }

  skip() {
    this.index = (this.index + 1) % TRACKS.length;
    if (this.playing) { this.begin(); this.onTrack?.(this.track); }
  }

  private begin() {
    clearInterval(this.timer);
    this.step = 0;
    this.r = rng(this.track.seed * 97);
    this.next = this.ctx.currentTime + 0.15;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  /** Look 300 ms ahead and schedule every sixteenth note that falls in that window. */
  private schedule() {
    const tr = this.track;
    const sixteenth = 60 / tr.bpm / 4;
    while (this.next < this.ctx.currentTime + 0.3) {
      const s = this.step;
      const swing = s % 2 === 1 ? sixteenth * 0.16 : 0; // lazy, swung off-beats
      this.note(s, this.next + swing);
      this.next += sixteenth;
      this.step++;
    }
  }

  private note(s: number, t: number) {
    const tr = this.track;
    const bar = Math.floor(s / 16);
    const pos = s % 16;
    const [root, q] = tr.chords[bar % tr.chords.length];
    const r = this.r;
    const intro = bar < 2;
    // keys: the chord at the top of the bar, sometimes again on the "and" of three
    if (pos === 0 || (pos === 10 && r() < 0.45)) this.chord(root, q, t, pos === 0 ? 0.11 : 0.06);
    // bass
    if (!intro) {
      if (pos === 0) this.bass(root - 12, t, 0.35);
      if (pos === 7 && r() < 0.5) this.bass(root - 12 + 7, t, 0.18);
      if (pos === 10) this.bass(root - 12, t, 0.22);
    }
    // drums
    if (!intro) {
      if (pos === 0 || (pos === 10 && r() < 0.7) || (pos === 7 && r() < 0.2)) this.kick(t);
      if (pos === 4 || pos === 12) this.snare(t);
      if (pos % 2 === 0) this.hat(t, pos % 4 === 0 ? 0.03 : 0.018 * (0.6 + r() * 0.6));
    }
    // a few melody notes from the chord, slow and sparse
    if (bar >= 4 && (pos === 2 || pos === 8 || pos === 14) && r() < 0.32) {
      const pool = SHAPES[q].map((iv) => root + 12 + iv).concat([root + 24]);
      let m = pool[Math.floor(r() * pool.length)];
      while (m - this.lastMelody > 7) m -= 12;
      while (this.lastMelody - m > 7) m += 12;
      this.lastMelody = m;
      this.lead(m, t);
    }
  }

  private osc(type: OscillatorType, f: number, t: number) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t);
    this.wobbleDepth.connect(o.detune);
    o.onended = () => { try { this.wobbleDepth.disconnect(o.detune); } catch { /* already gone */ } };
    return o;
  }

  /** An electric-piano-like chord: soft sine body, a faint bell above it, notes rolled a few ms apart. */
  private chord(root: number, q: Quality, t: number, vel: number) {
    const notes = [root, ...SHAPES[q].map((i) => root + i)];
    notes.forEach((m, i) => {
      const at = t + i * 0.018 + this.r() * 0.008;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vel * (i === 0 ? 0.8 : 1), at + 0.012);
      g.gain.exponentialRampToValueAtTime(vel * 0.35, at + 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 3.4);
      const body = this.osc('sine', hz(m), at);
      const bell = this.osc('sine', hz(m) * 2.0, at);
      const bg = this.ctx.createGain(); bg.gain.setValueAtTime(0.18, at); bg.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
      body.connect(g); bell.connect(bg).connect(g);
      g.connect(this.keysBus);
      body.start(at); bell.start(at); body.stop(at + 3.5); bell.stop(at + 3.5);
    });
  }

  private bass(m: number, t: number, len: number) {
    const o = this.osc('triangle', hz(m), t);
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.4);
    o.connect(f).connect(g).connect(this.out);
    o.start(t); o.stop(t + len + 0.5);
  }

  private kick(t: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.4);
  }

  private snare(t: number) {
    const n = this.ctx.createBufferSource(); n.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    n.connect(f).connect(g).connect(this.out);
    g.connect(this.reverb);
    n.start(t, this.r() * 0.5); n.stop(t + 0.25);
    const o = this.ctx.createOscillator(); const og = this.ctx.createGain();
    o.frequency.setValueAtTime(190, t); og.gain.setValueAtTime(0.08, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(og).connect(this.out); o.start(t); o.stop(t + 0.1);
  }

  private hat(t: number, v: number) {
    const n = this.ctx.createBufferSource(); n.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 8200; f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(f).connect(g).connect(this.out); n.start(t, this.r() * 0.5); n.stop(t + 0.06);
  }

  private lead(m: number, t: number) {
    const o = this.osc('sine', hz(m), t);
    const vib = this.ctx.createOscillator(); vib.frequency.value = 5; const vg = this.ctx.createGain(); vg.gain.value = 6;
    vib.connect(vg).connect(o.detune);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    o.connect(g); g.connect(this.out); g.connect(this.delay); g.connect(this.reverb);
    o.start(t); vib.start(t); o.stop(t + 1.5); vib.stop(t + 1.5);
  }
}

// ---- The room ---------------------------------------------------------------------------------
export type Mix = 'music' | 'rain' | 'keys';

export class Sound {
  readonly ctx: AudioContext;
  readonly record: Turntable;
  private master: GainNode;
  private buses: Record<Mix, GainNode>;
  private fx: GainNode;
  private reverb: ConvolverNode;
  private noise: AudioBuffer;
  private on = false;

  constructor() {
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'playback' }));
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    this.master.connect(comp).connect(ctx.destination);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx, 2.6, 2.4);
    const wet = ctx.createGain(); wet.gain.value = 0.2;
    this.reverb.connect(wet).connect(this.master);
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2000;
    delay.connect(dl).connect(fb).connect(delay);
    const dw = ctx.createGain(); dw.gain.value = 0.35;
    dl.connect(dw).connect(this.master);

    this.buses = { music: ctx.createGain(), rain: ctx.createGain(), keys: ctx.createGain() };
    this.buses.music.gain.value = 0.7; this.buses.rain.gain.value = 0.5; this.buses.keys.gain.value = 0.5;
    for (const b of Object.values(this.buses)) b.connect(this.master);
    this.fx = ctx.createGain(); this.fx.gain.value = 0.8; this.fx.connect(this.master);

    // rain against glass: drops, dulled by the window
    const rain = ctx.createBufferSource();
    rain.buffer = rainBuffer(ctx, 8, 5); rain.loop = true;
    const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 3200; rf.Q.value = 0.5;
    const rh = ctx.createBiquadFilter(); rh.type = 'highpass'; rh.frequency.value = 160;
    rain.connect(rh).connect(rf).connect(this.buses.rain);
    rain.start();
    // the room's hum: very low, very quiet
    const hum = ctx.createOscillator(); hum.frequency.value = 55;
    const hg = ctx.createGain(); hg.gain.value = 0.008;
    hum.connect(hg).connect(this.buses.rain); hum.start();

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0), r = rng(77);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;

    this.record = new Turntable(ctx, this.buses.music, this.reverb, delay);
  }

  get playing() { return this.on; }

  async start() {
    await this.ctx.resume();
    this.on = true;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0.7, t, 0.7);
  }

  stop() {
    this.on = false;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0, t, 0.3);
  }

  setMix(kind: Mix, v: number) { this.buses[kind].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }

  private burst(t: number, freq: number, q: number, len: number, vel: number, dest: AudioNode = this.fx) {
    const n = this.ctx.createBufferSource(); n.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    n.connect(f).connect(g).connect(dest);
    n.start(t, Math.random() * 0.8); n.stop(t + len + 0.02);
  }

  /** A mechanical key: a high click and a low thock. */
  key() {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.burst(t, 3200 + Math.random() * 900, 1.4, 0.025, 0.22, this.buses.keys);
    this.burst(t + 0.004, 300 + Math.random() * 60, 2, 0.05, 0.35, this.buses.keys);
  }

  /** The lamp's switch. */
  click() {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.burst(t, 2400, 2, 0.02, 0.5);
    this.burst(t + 0.06, 1800, 2, 0.025, 0.35);
  }

  /** Two soft notes: it finished, and it worked. */
  chime() {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    [[76, 0], [83, 0.12]].forEach(([m, d]) => {
      const o = this.ctx.createOscillator(); o.frequency.value = hz(m);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.09, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + d + 1.6);
      o.connect(g); g.connect(this.fx); g.connect(this.reverb);
      o.start(t + d); o.stop(t + d + 1.7);
    });
  }

  /** The cat, pleased. */
  purr() {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
    const am = this.ctx.createGain(); am.gain.value = 0;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 26;
    const lg = this.ctx.createGain(); lg.gain.value = 0.5;
    lfo.connect(lg).connect(am.gain);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.4); g.gain.setTargetAtTime(0, t + 2.2, 0.4);
    n.connect(f).connect(am).connect(g).connect(this.fx);
    n.start(t); lfo.start(t); n.stop(t + 4); lfo.stop(t + 4);
  }
}
