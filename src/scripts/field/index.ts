// The latent space. Up to ~170k points move through three states:
//   0  your name, written in light
//   1  noise: "every model starts as noise"
//   2  structure: six clusters, one per project, each shaped by what the project does
// Rendered with depth of field (points away from the focus open into soft discs), bloom, AgX tone mapping
// and a faint nebula behind everything. The cursor parts the points as it passes.
//
// Stations the page uses: 0 overview · 1 the name · 2–7 projects · 11 about (the core) · 12 contact
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, HalfFloatType, Mesh, PerspectiveCamera,
  Points, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import {
  BlendFunction, BloomEffect, EffectComposer, EffectPass, NoiseEffect, RenderPass, ToneMappingEffect,
  ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { cascade, core, dust, graph, pages, rings, rng, series, spiral, type Shape } from './shapes';

export type Theme = 'night' | 'morning';
export interface FieldState { t: number; order: number; focus: number }
export interface Node { station: number; pos: Vector3 }

const S = 1.5; // cluster size
const CLUSTERS: { shape: Shape; at: Vector3; share: number; color: string }[] = [
  { shape: rings, at: new Vector3(-15, 2.5, 4), share: 0.09, color: '#ff8f66' }, // RingBreaker: ember
  { shape: cascade, at: new Vector3(-6, -2, -9), share: 0.09, color: '#5fd4c4' }, // Downshift: teal
  { shape: pages, at: new Vector3(6.5, 3, -11), share: 0.085, color: '#b9a2ff' }, // ClaimSight: lilac
  { shape: series, at: new Vector3(17, -1, -6), share: 0.085, color: '#f4c867' }, // FreshCast: wheat
  { shape: spiral, at: new Vector3(6.5, 3, 12), share: 0.09, color: '#ff7eb0' }, // Encore: rose
  { shape: graph, at: new Vector3(-4, -1, 13), share: 0.08, color: '#76b8ff' }, // TraceProof: ice
  { shape: core, at: new Vector3(0, 0.5, 0), share: 0.06, color: '#ffe6c2' }, // about
];
const DUST = { shape: dust, color: '#3d4f8f' };

interface Pose { pos: Vector3; look: Vector3 }
let portrait = false;
const NAME_AT = new Vector3(0, 3.1, 6); // upper third of the gate screen; y is reset for phones in nameTargets

function stationPose(k: number): Pose {
  if (k >= 2 && k <= 7) {
    const c = CLUSTERS[k - 2].at;
    const out = c.clone().setY(0).normalize();
    const side = new Vector3(-out.z, 0, out.x);
    const far = portrait ? 12 : 9;
    return {
      pos: c.clone().addScaledVector(out, far).addScaledVector(side, 3).add(new Vector3(0, 2.4, 0)),
      look: c.clone().addScaledVector(side, 0.4),
    };
  }
  if (k === 11) return { pos: new Vector3(5.5, 3.2, 10.5), look: new Vector3(0, 0.3, 0) };
  if (k === 12) return { pos: new Vector3(-26, 14, 26), look: new Vector3(2, -1, -2) };
  if (k === 1) return { pos: new Vector3(0, 0.6, 24), look: new Vector3(0, 0.6, 6) };
  if (portrait) return { pos: new Vector3(1, 50, 62), look: new Vector3(0, -6, 0) };
  return { pos: new Vector3(3, 19, 36), look: new Vector3(0, -2.5, 1) };
}

const ease = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

/** Pixels of the name, drawn in the display face, as points on a plane facing the gate camera. */
function nameTargets(count: number, r: () => number): Float32Array {
  NAME_AT.y = portrait ? 4.4 : 3.1;
  const lines = portrait ? ['Kushagra', 'Tewari'] : ['Kushagra Tewari'];
  const W = 1400, lh = 230, H = lh * lines.length + 80;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d', { willReadFrequently: true })!;
  let size = 210;
  x.font = `300 ${size}px "Fraunces Variable", Georgia, serif`;
  const widest = Math.max(...lines.map((l) => x.measureText(l).width));
  size = Math.min(size, (size * (W - 40)) / widest);
  x.font = `300 ${size}px "Fraunces Variable", Georgia, serif`;
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, W / 2, 40 + lh * (i + 0.5)));
  const img = x.getImageData(0, 0, W, H).data;
  const px: number[] = [];
  for (let y = 0; y < H; y += 2) for (let xx = 0; xx < W; xx += 2) if (img[(y * W + xx) * 4 + 3] > 120) px.push(xx, y);
  // As wide as 78% of what the gate camera sees at the name's distance (18 units), at most 19 units.
  const visible = 2 * 18 * Math.tan(((portrait ? 58 : 42) / 2) * (Math.PI / 180)) * (innerWidth / innerHeight);
  const span = Math.min(portrait ? 12 : 19, visible * (portrait ? 1.0 : 0.78));
  const k = span / W;
  const out = new Float32Array(count * 3);
  const n = px.length / 2;
  for (let i = 0; i < count; i++) {
    const j = Math.floor(r() * n) * 2;
    out[i * 3] = (px[j] + r() * 2 - W / 2) * k + NAME_AT.x;
    out[i * 3 + 1] = -(px[j + 1] + r() * 2 - H / 2) * k + NAME_AT.y;
    out[i * 3 + 2] = NAME_AT.z + (r() - 0.5) * 0.25;
  }
  return out;
}

const VERT = /* glsl */ `
  attribute vec3 aRand;
  attribute vec4 aName;  // xyz: where it sits in the name, w: 1 if part of the name
  attribute vec4 aInfo;  // x seed, y cluster, z size, w marked
  uniform float uTime, uPhase, uPix, uView, uFade, uFocusDist, uDof, uIsolate, uBokeh, uAspect, uPush;
  uniform vec2 uPointer;
  uniform float uFocus[8];
  uniform vec3 uColors[8];
  uniform vec3 uCenters[8];
  uniform vec3 uNoiseCol, uNameCol, uHot;
  varying vec3 vColor; varying float vAlpha; varying float vCoc;

  float stag(float x, float s) { float t = clamp(x * 1.7 - s * 0.7, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

  void main() {
    float seed = aInfo.x;
    int c = int(aInfo.y + 0.5);
    float isName = aName.w;
    float a = stag(clamp(uPhase, 0.0, 1.0), seed);
    float b = stag(clamp(uPhase - 1.0, 0.0, 1.0), fract(seed * 7.31));

    // each cluster turns slowly about its own centre; the dust disc turns like a galaxy
    vec3 lc = position - uCenters[c];
    float ang = uTime * (c == 7 ? 0.012 : 0.05) * (mod(float(c), 2.0) * 2.0 - 1.0);
    float cs = cos(ang), sn = sin(ang);
    lc.xz = mat2(cs, -sn, sn, cs) * lc.xz;
    vec3 home = uCenters[c] + lc;

    vec3 p = mix(mix(aName.xyz, aRand, a), home, b);
    float t = uTime * 0.16 + seed * 6.2831;
    float amp = mix(mix(isName > 0.5 ? 0.025 : 0.6, 1.0, a), c == 7 ? 0.3 : 0.03, b);
    p += vec3(sin(t + p.y * 0.3), cos(t * 0.8 + p.z * 0.3), sin(t * 1.1 + p.x * 0.3)) * amp;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 dl = (clip.xy / clip.w - uPointer) * vec2(uAspect, 1.0);
    float push = exp(-dot(dl, dl) * 22.0) * uPush;
    mv.xy += normalize(dl + 1e-5) * push * (-mv.z) * 0.07;
    gl_Position = projectionMatrix * mv;

    float d = -mv.z;
    float f = uFocus[c] * b;
    float orbEarly = step(0.93, fract(seed * 13.7));
    vec3 start = isName > 0.5 ? uNameCol : mix(uNoiseCol, uColors[c], 0.65 * orbEarly);
    vec3 col = mix(start, uNoiseCol, a);
    col = mix(col, uColors[c], b);
    col = mix(col, uHot, aInfo.w * b * mix(0.35, 1.0, f));
    col *= 1.0 + push * 1.5;

    float coc = clamp(abs(d - uFocusDist) / (uFocusDist * 0.5), 0.0, 1.0) * uDof;
    float base = max(aInfo.z * uPix * uView * 0.05 / max(d, 0.5) * (1.0 + f * 0.3), 1.6 * uPix);
    float orb = step(0.93, fract(seed * 13.7));          // 7% of points may open into big discs
    float size = base + coc * coc * uBokeh * uPix * mix(0.25, 1.0, orb);
    gl_PointSize = size;
    float energy = pow(base / size, 1.3);

    float bright = mix(mix(isName > 0.5 ? 1.6 : mix(0.07, 1.25, orb), 0.5, a), c == 7 ? 0.7 : 0.95, b);
    float iso = mix(1.0, 0.22, uIsolate * (1.0 - uFocus[c]) * b);
    vAlpha = bright * (1.0 + 0.8 * aInfo.w * b) * energy * iso * smoothstep(170.0, 55.0, d) * smoothstep(1.2, 5.5, d) * uFade;
    vColor = col;
    vCoc = coc;
  }`;

const FRAG = /* glsl */ `
  varying vec3 vColor; varying float vAlpha; varying float vCoc;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;
    float core = exp(-r * r * 6.0);
    float bokeh = smoothstep(1.0, 0.8, r) * (0.65 + 0.35 * smoothstep(0.45, 0.92, r));
    float a = mix(core, bokeh * 0.75, smoothstep(0.05, 0.6, vCoc)) * vAlpha;
    gl_FragColor = vec4(vColor * a, a);
  }`;

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;
  float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec3 d = normalize(vDir);
    float t = uTime * 0.008;
    float m = fbm(d * 2.2 + vec3(t, 0.0, -t));
    float m2 = fbm(d * 4.5 - vec3(0.0, t, t) + m);
    vec3 base = mix(vec3(0.0012, 0.0016, 0.0032), vec3(0.003, 0.0042, 0.009), smoothstep(-0.4, 0.6, d.y));
    vec3 neb = mix(vec3(0.05, 0.022, 0.09), vec3(0.01, 0.05, 0.065), m2) * smoothstep(0.5, 0.95, m) * 0.5;
    float band = exp(-d.y * d.y * 14.0) * 0.03;
    gl_FragColor = vec4(base + neb + vec3(0.06, 0.07, 0.11) * band * m2, 1.0);
  }`;

export class Field {
  onFrame?: (s: FieldState) => void;
  onLost?: () => void;
  nodes: Node[] = CLUSTERS.slice(0, 6).map((c, i) => ({ station: i + 2, pos: c.at.clone().add(new Vector3(0, 4.1, 0)) }));

  private renderer!: WebGLRenderer;
  private composer!: EffectComposer;
  private bloom!: BloomEffect;
  private scene = new Scene();
  private camera = new PerspectiveCamera(42, 1, 0.1, 400);
  private mat!: ShaderMaterial;
  private sky!: ShaderMaterial;
  private geo!: BufferGeometry;
  private N = 0;
  private raf = 0;
  private last = 0;
  private time = 0;
  private cur: Pose = stationPose(1);
  private station = 1;
  private flight: { from: Pose; to: Pose; start: number; dur: number; lift: number; done: () => void } | null = null;
  private phase = 0;
  private phaseFrom = 0;
  private phaseTo = 0;
  private phaseStart = 0;
  private phaseDur = 1;
  private focus = new Float32Array(8);
  private focusTo = new Float32Array(8);
  private hover = new Float32Array(8);
  private isolate = 0;
  private dof = 1;
  private pointer = new Vector2(9, 9);
  private pointerS = new Vector2(9, 9);
  private pushS = 0;
  private moved = 0;
  private shift = 0;
  private shiftS = 0;
  private fade = 0;
  private lit = false;
  private reduced: boolean;
  private mode: 'journey' | 'reading' = 'journey';
  private tmp = new Vector3();
  private perf = { t: 0, frames: 0, checked: false };

  constructor(private canvas: HTMLCanvasElement, opts: { theme: Theme; reducedMotion: boolean }) {
    this.reduced = opts.reducedMotion;
  }

  async init() {
    portrait = innerWidth < innerHeight;
    const mobile = Math.min(innerWidth, innerHeight) < 700;
    const weak = (navigator.hardwareConcurrency ?? 8) <= 4;
    const N = (this.N = mobile ? 60000 : weak ? 90000 : 170000);
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.25));
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.stop(); this.onLost?.(); });

    try { await document.fonts.load('300 100px "Fraunces Variable"'); } catch { /* falls back to Georgia */ }

    const r = rng(7);
    const rand = new Float32Array(N * 3), target = new Float32Array(N * 3), name = new Float32Array(N * 4), info = new Float32Array(N * 4);
    const namePts = nameTargets(N, r);
    const nameShare = mobile ? 0.5 : 0.42;
    const g = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
    const cum: number[] = [];
    CLUSTERS.reduce((s, c) => { cum.push(s + c.share); return s + c.share; }, 0);
    const p = new Vector3();
    for (let i = 0; i < N; i++) {
      // Clusters are picked at random per point, so any prefix of the buffer is a fair sample (see watchPerf).
      const u = r();
      let k = cum.findIndex((c) => u < c);
      if (k < 0) k = 7;
      const shape = k === 7 ? DUST.shape : CLUSTERS[k].shape;
      const marked = shape(r, p);
      if (k < 7) p.multiplyScalar(S).add(CLUSTERS[k].at);
      target.set([p.x, p.y, p.z], i * 3);
      const rx = g() * 13, ry = g() * 8, rz = g() * 13;
      rand.set([rx, ry, rz], i * 3);
      const inName = r() < nameShare;
      if (inName) name.set([namePts[i * 3], namePts[i * 3 + 1], namePts[i * 3 + 2], 1], i * 4);
      else name.set([rx * 1.3, ry * 1.3, rz * 1.3 - 4, 0], i * 4);
      const size = k === 7 ? 0.5 + r() * 0.8 : 0.7 + r() * 0.9 + marked * 0.6;
      info.set([r(), k, size, marked], i * 4);
    }

    const geo = (this.geo = new BufferGeometry());
    geo.setAttribute('position', new BufferAttribute(target, 3));
    geo.setAttribute('aRand', new BufferAttribute(rand, 3));
    geo.setAttribute('aName', new BufferAttribute(name, 4));
    geo.setAttribute('aInfo', new BufferAttribute(info, 4));

    const colors = [...CLUSTERS.map((c) => new Color(c.color)), new Color(DUST.color)];
    const centers = [...CLUSTERS.map((c) => c.at.clone()), new Vector3()];
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uPhase: { value: 0 }, uPix: { value: 1 }, uView: { value: innerHeight },
        uFade: { value: 0 }, uFocusDist: { value: 18 }, uDof: { value: 1 }, uIsolate: { value: 0 },
        uBokeh: { value: mobile ? 10 : 18 }, uAspect: { value: 1 }, uPush: { value: 0 }, uPointer: { value: this.pointerS },
        uFocus: { value: this.focus }, uColors: { value: colors }, uCenters: { value: centers },
        uNoiseCol: { value: new Color('#9fb0d6') }, uNameCol: { value: new Color('#fff1dc') }, uHot: { value: new Color('#ffffff') },
      },
      vertexShader: VERT, fragmentShader: FRAG,
    });
    const pts = new Points(geo, this.mat);
    pts.frustumCulled = false;

    this.sky = new ShaderMaterial({
      side: BackSide, depthWrite: false, depthTest: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: SKY_FRAG,
    });
    const sky = new Mesh(new SphereGeometry(300, 32, 16), this.sky);
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    this.scene.add(sky, pts);

    this.composer = new EffectComposer(this.renderer, { frameBufferType: HalfFloatType });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new BloomEffect({ intensity: 1.35, luminanceThreshold: 0.12, luminanceSmoothing: 0.35, mipmapBlur: true, radius: 0.78, levels: 7 });
    const grain = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: false });
    grain.blendMode.opacity.value = 0.12;
    const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.62 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
    this.composer.addPass(new EffectPass(this.camera, this.bloom, tone, vignette, grain));

    this.resize();
    addEventListener('resize', () => this.resize());
    this.apply(this.cur);
  }

  private resize() {
    if (!this.renderer) return;
    const w = innerWidth, h = innerHeight;
    const was = portrait;
    portrait = w < h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = portrait ? 58 : 42;
    this.camera.updateProjectionMatrix();
    const U = this.mat.uniforms;
    U.uView.value = h;
    U.uAspect.value = w / h;
    U.uPix.value = this.renderer.getPixelRatio();
    if (was !== portrait && !this.flight) this.cur = stationPose(this.station);
  }

  start() {
    if (this.raf) return;
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const raw = (now - this.last) / 1000;
      this.last = now;
      this.watchPerf(raw);
      this.update(Math.min(0.25, raw));
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  /** After a few seconds of real frames, draw fewer points if the machine is struggling. */
  private watchPerf(dt: number) {
    if (this.perf.checked || document.visibilityState !== 'visible' || dt > 0.2) return;
    this.perf.t += dt; this.perf.frames++;
    if (this.perf.t < 3) return;
    this.perf.checked = true;
    const fps = this.perf.frames / this.perf.t;
    if (fps < 40) {
      this.geo.setDrawRange(0, Math.floor(this.N * (fps < 25 ? 0.4 : 0.65)));
      this.renderer.setPixelRatio(1);
      this.mat.uniforms.uBokeh.value *= 0.6;
      this.resize();
    }
  }

  lightUp() { this.lit = true; }

  /** 0 name · 1 noise · 2 clusters. */
  morph(to: number, seconds: number) {
    this.phaseFrom = this.phase;
    this.phaseTo = to;
    this.phaseStart = this.time;
    this.phaseDur = this.reduced ? 0.001 : Math.max(0.001, seconds);
  }
  organize(seconds: number) { this.morph(2, seconds); }
  get organized() { return this.phase >= 2 ? 1 : this.phase / 2; }
  get position() { return this.station; }

  jump(k: number) {
    this.flight?.done();
    this.flight = null;
    this.station = k;
    this.cur = stationPose(k);
    this.setFocusFor(k);
    if (this.renderer) this.apply(this.cur);
  }

  flyTo(k: number, seconds: number): Promise<void> {
    this.flight?.done();
    const from = { pos: this.cur.pos.clone(), look: this.cur.look.clone() };
    const to = stationPose(k);
    this.station = k;
    this.setFocusFor(k);
    if (this.reduced) { this.cur = to; return Promise.resolve(); }
    return new Promise((resolve) => {
      const lift = Math.min(9, from.pos.distanceTo(to.pos) * 0.2);
      this.flight = { from, to, start: this.time, dur: Math.max(0.01, seconds), lift, done: resolve };
    });
  }

  private setFocusFor(k: number) {
    this.focusTo.fill(0);
    if (k >= 2 && k <= 7) this.focusTo[k - 2] = 1;
    if (k === 11) this.focusTo[6] = 1;
  }

  setLanternGlow(i: number, v: number) { this.hover[i] = v * 0.7; }

  toScreen(p: Vector3): { x: number; y: number } | null {
    this.tmp.copy(p).project(this.camera);
    if (this.tmp.z > 1 || this.tmp.z < -1) return null;
    return { x: (this.tmp.x * 0.5 + 0.5) * innerWidth, y: (-this.tmp.y * 0.5 + 0.5) * innerHeight };
  }

  setTheme(_t: Theme) { /* one light: night */ }
  setMode(m: 'journey' | 'reading') { this.mode = m; }
  setReducedMotion(v: boolean) { this.reduced = v; }
  setPointer(x: number, y: number) { this.pointer.set(x, y); this.moved = 1; }
  setFrameShift(v: number) { this.shift = v; }

  private apply(p: Pose) {
    const c = this.camera;
    const drift = this.reduced ? 0 : 1;
    const px = this.pointerS.x < 5 ? this.pointerS.x : 0, py = this.pointerS.y < 5 ? this.pointerS.y : 0;
    c.position.copy(p.pos);
    c.position.x += (Math.sin(this.time * 0.07) * 0.5 + px * 0.7) * drift;
    c.position.y += (Math.sin(this.time * 0.05 + 1) * 0.3 + py * 0.4) * drift;
    c.lookAt(p.look);
    c.filmOffset = -this.shiftS * c.getFilmWidth();
    c.updateProjectionMatrix();
  }

  private update(dt: number) {
    const time = (this.time += dt);
    const k = 1 - Math.exp(-dt * 2.5);
    if (this.pointerS.x > 5) this.pointerS.copy(this.pointer);
    else this.pointerS.lerp(this.pointer, 1 - Math.exp(-dt * 6));
    this.moved *= Math.exp(-dt * 0.8);
    this.pushS += ((this.reduced ? 0 : 0.35 + 0.65 * this.moved) - this.pushS) * k;
    this.shiftS += (this.shift - this.shiftS) * k;
    this.fade += ((this.lit ? (this.mode === 'reading' ? 0.5 : 1) : 0) - this.fade) * (1 - Math.exp(-dt * 0.9));

    const u = Math.min(1, (time - this.phaseStart) / this.phaseDur);
    this.phase = this.phaseFrom + (this.phaseTo - this.phaseFrom) * ease(u);

    if (this.flight) {
      const f = this.flight;
      const v = Math.min(1, (time - f.start) / f.dur);
      const e = ease(v);
      this.cur = {
        pos: f.from.pos.clone().lerp(f.to.pos, e).add(this.tmp.set(0, Math.sin(Math.PI * e) * f.lift, 0)),
        look: f.from.look.clone().lerp(f.to.look, ease(Math.min(1, v * 1.15))),
      };
      if (v >= 1) { this.flight = null; this.cur = f.to; f.done(); }
    }
    let fmax = 0;
    for (let i = 0; i < 8; i++) {
      const goal = Math.max(this.focusTo[i], this.hover[i]);
      this.focus[i] += (goal - this.focus[i]) * (1 - Math.exp(-dt * 1.8));
      fmax = Math.max(fmax, this.focus[i]);
    }
    const near = this.station >= 2 && this.station !== 12 && !this.flight;
    this.isolate += ((near ? 1 : 0) - this.isolate) * (1 - Math.exp(-dt * 1.5));
    // Depth of field: strong on the name and up close, gentle from the overview.
    const dofGoal = this.station === 1 ? 1 : this.station === 0 || this.station === 12 ? 0.35 : 0.85;
    this.dof += (dofGoal - this.dof) * k;

    this.apply(this.cur);
    const U = this.mat.uniforms;
    U.uTime.value = this.reduced ? 0 : time;
    U.uPhase.value = this.phase;
    U.uFade.value = this.fade;
    U.uFocusDist.value = this.camera.position.distanceTo(this.cur.look);
    U.uDof.value = this.dof;
    U.uIsolate.value = this.isolate;
    U.uPush.value = this.pushS;
    this.sky.uniforms.uTime.value = time;
    this.bloom.intensity = 1.1 + 0.5 * fmax;
    this.composer.render(dt);
    this.onFrame?.({ t: this.station, order: this.phase / 2, focus: fmax });
  }

  dispose() { this.stop(); this.composer?.dispose(); this.renderer?.dispose(); }
}
