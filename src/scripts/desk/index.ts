// The desk at night. One warm lamp, one cool screen, rain on the window, a cat asleep in the light.
// The monitor shows a real page (the editor in index.astro) placed on the 3D screen with CSS3D, so its text
// is sharp and its links work. Everything else is WebGL, finished with depth of field, bloom and AgX.
//
// Views the page can ask for: establish (the wide first look), desk (sitting at it), screen, board, notebook,
// record, phone, and reading (a dim, blurred rest pose behind the case-study pages).
import {
  Color, HalfFloatType, HemisphereLight, PCFShadowMap, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera,
  PointLight, RectAreaLight, Raycaster, Scene, SpotLight, Vector2, Vector3, WebGLRenderer, CanvasTexture,
  SRGBColorSpace, type Object3D, type MeshStandardMaterial,
} from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import {
  BlendFunction, BloomEffect, SMAAEffect, SMAAPreset, DepthOfFieldEffect, EffectComposer, EffectPass, NoiseEffect, RenderPass,
  ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { BOARD, CANDLE, CAT, MUG, NOTEBOOK, PHONE, RECORD, SCREEN, TABLET, WINDOW, buildRoom, type Room } from './props';

export type View = 'establish' | 'desk' | 'screen' | 'board' | 'notebook' | 'record' | 'phone' | 'reading';
export interface DeskState { t: number; lamp: number; screen: number; view: View }

/** Pixel size of the page shown on the monitor; the 3D screen is 0.6 m across. */
export const SCREEN_PX = { w: 1600, h: 900 };

interface Framing { look: Vector3; dir: Vector3; w: number; h: number; focus?: Vector3 }

function framing(v: View, portrait: boolean): Framing {
  const S = SCREEN.at;
  switch (v) {
    case 'establish':
      return portrait
        ? { look: new Vector3(-0.05, 1.2, -0.3), dir: new Vector3(0.03, 0.22, 1), w: 1.45, h: 1.7, focus: S }
        : { look: new Vector3(-0.05, 1.12, -0.25), dir: new Vector3(0.06, 0.2, 1), w: 2.35, h: 1.3, focus: S };
    case 'desk':
      return portrait
        ? { look: new Vector3(-0.04, 1.08, -0.22), dir: new Vector3(0, 0.24, 1), w: 1.02, h: 0.9, focus: S }
        : { look: new Vector3(0.02, 1.02, -0.2), dir: new Vector3(0.0, 0.2, 1), w: 1.62, h: 0.82, focus: S };
    case 'screen':
      return { look: S.clone().add(new Vector3(0, 0.006, 0)), dir: new Vector3(0, 0.0, 1), w: SCREEN.w / 0.9, h: SCREEN.h / 0.9, focus: S }; // fills 90% of the tighter side
    case 'board':
      return { look: BOARD.at.clone(), dir: new Vector3(-0.1, -0.04, 1), w: BOARD.w * 1.18, h: BOARD.h * 1.2, focus: BOARD.at };
    case 'notebook': {
      const c = NOTEBOOK.at.clone();
      return { look: c, dir: new Vector3(-0.04, 1.6, 0.5), w: NOTEBOOK.pageW * 2.2, h: NOTEBOOK.pageH * 1.3, focus: c };
    }
    case 'record': {
      const c = RECORD.at.clone().lerp(new Vector3(TABLET.at.x, RECORD.at.y, TABLET.at.z), 0.42).add(new Vector3(0, 0.06, 0));
      return { look: c, dir: new Vector3(-0.22, 0.75, 1), w: 0.62, h: 0.4, focus: c };
    }
    case 'phone': {
      const c = PHONE.at.clone();
      return { look: c, dir: new Vector3(-0.05, 1.6, 0.35), w: PHONE.w * 3.2, h: PHONE.h * 1.5, focus: c };
    }
    case 'reading':
      return { look: new Vector3(-0.3, 1.05, -0.3), dir: new Vector3(0.2, 0.15, 1), w: 1.7, h: 0.95, focus: new Vector3(-0.7, 1.4, -0.5) };
  }
}

const PANEL_VIEWS = new Set<View>(['board', 'notebook', 'record', 'phone']);
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

export class Desk {
  renderer!: WebGLRenderer;
  camera = new PerspectiveCamera(38, 1, 0.02, 30);
  scene = new Scene();
  room!: Room;
  onFrame?: (s: DeskState) => void;
  onLost?: () => void;
  view: View = 'establish';

  private composer!: EffectComposer;
  private dof!: DepthOfFieldEffect;
  private bloom!: BloomEffect;
  private css!: CSS3DRenderer;
  private cssScene = new Scene();
  private screenObj: CSS3DObject | null = null;
  private lampLight!: SpotLight;
  private lampFill!: PointLight;
  private screenLight!: RectAreaLight;
  private moon!: RectAreaLight;
  private fairy: PointLight[] = [];
  private candle!: PointLight;
  private raf = 0;
  private last = 0;
  private time = 0;
  private reduced: boolean;
  private portrait = false;
  private pointer = new Vector2();
  private pointerS = new Vector2();
  private pos = new Vector3();
  private look = new Vector3();
  private focus = new Vector3();
  private flight: { from: [Vector3, Vector3, Vector3]; to: View; t: number; d: number; done: () => void } | null = null;
  private lamp = { v: 0, from: 0, to: 0, t: 0, d: 1 };
  private glow = { v: 0, from: 0, to: 0, t: 0, d: 1 };
  private music = 0;
  private musicTo = 0;
  private steamAge = 0;
  private catPurr = 0;
  private perf = { t: 0, frames: 0, checked: false };
  private raycaster = new Raycaster();

  constructor(private canvas: HTMLCanvasElement, opts: { reducedMotion?: boolean } = {}) {
    this.reduced = !!opts.reducedMotion;
  }

  async init() {
    const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.stop(); this.onLost?.(); });
    RectAreaLightUniformsLib.init();

    this.scene.background = new Color('#0b0809');
    this.room = buildRoom();
    this.scene.add(this.room.root);

    // The lamp: a warm spot with soft shadows, and a little fill so the wall behind it catches some light.
    const L = this.room.lampHead;
    this.lampLight = new SpotLight('#ffb46b', 0, 4, 0.95, 1, 2);
    this.lampLight.position.copy(L);
    this.lampLight.target.position.copy(this.room.lampAim);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    this.lampLight.shadow.camera.near = 0.05;
    this.lampLight.shadow.camera.far = 3;
    this.lampLight.shadow.bias = -0.0004;
    this.lampLight.shadow.normalBias = 0.01;
    this.lampLight.shadow.radius = 6;
    this.scene.add(this.lampLight, this.lampLight.target);
    this.lampFill = new PointLight('#ff9e57', 0, 2.2, 2);
    this.lampFill.position.copy(L).add(new Vector3(0, 0.08, -0.05));
    this.scene.add(this.lampFill);

    // The screen lights the keyboard, the mug and your hands, cool and soft.
    this.screenLight = new RectAreaLight('#9fd3ff', 0, SCREEN.w, SCREEN.h);
    this.screenLight.position.copy(SCREEN.at).add(new Vector3(0, 0, 0.004));
    this.screenLight.lookAt(SCREEN.at.clone().add(new Vector3(0, -0.15, 1)));
    this.scene.add(this.screenLight);

    // Night through the window: a faint blue on the left side of everything.
    const W = WINDOW;
    this.moon = new RectAreaLight('#6f86c9', 0.9, W.x1 - W.x0, W.y1 - W.y0);
    this.moon.position.set((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, -0.49);
    this.moon.lookAt((W.x0 + W.x1) / 2 + 0.4, 0.8, 0.5);
    this.scene.add(this.moon);
    this.scene.add(new HemisphereLight('#4a3640', '#1a1010', 0.55));
    this.candle = new PointLight('#ff9a3c', 0, 1.2, 2);
    this.candle.position.set(CANDLE.x, 0.84, CANDLE.z);
    this.scene.add(this.candle);
    // the fairy lights warm the top of the wall and the board a little
    for (const x of [-0.6, 0.15, 0.85]) {
      const p = new PointLight('#ffb35e', 0, 1.1, 2);
      p.position.set(x, 1.86, -0.38);
      this.fairy.push(p);
      this.scene.add(p);
    }

    // The page on the monitor.
    this.css = new CSS3DRenderer();
    const ce = this.css.domElement;
    ce.style.position = 'absolute'; ce.style.inset = '0'; ce.style.pointerEvents = 'none';
    ce.className = 'screen-3d';

    // No multisampling: it breaks the depth the depth-of-field reads. SMAA smooths edges at the end instead.
    this.composer = new EffectComposer(this.renderer, { frameBufferType: HalfFloatType, multisampling: 0 });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.dof = new DepthOfFieldEffect(this.camera, { focusDistance: 0.8, focusRange: 0.22, bokehScale: mobile ? 2 : 3.2, resolutionScale: 0.5 });
    this.dof.target = this.focus;
    this.composer.addPass(new EffectPass(this.camera, this.dof));
    this.bloom = new BloomEffect({ intensity: 0.85, luminanceThreshold: 0.55, luminanceSmoothing: 0.4, mipmapBlur: true, radius: 0.72, levels: 7 });
    const grain = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: false });
    grain.blendMode.opacity.value = 0.16;
    const vignette = new VignetteEffect({ offset: 0.3, darkness: 0.6 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
    this.composer.addPass(new EffectPass(this.camera, this.bloom, tone, vignette, grain));
    this.composer.addPass(new EffectPass(this.camera, new SMAAEffect({ preset: SMAAPreset.HIGH })));

    this.resize();
    addEventListener('resize', () => this.resize());
    this.applyPose(this.view, true);
    await document.fonts?.ready;
  }

  // ---- The page on the monitor ---------------------------------------------------------------
  /** Put an element on the 3D screen (or take it off with null). `layer` hosts the CSS3D view. */
  mountScreen(layer: HTMLElement | null, el: HTMLElement | null) {
    if (this.screenObj) {
      // CSS3DObject deletes its element from the page when it leaves the scene; that element may be
      // the live editor, already moved out to the phone layout, so hand the object a stand-in first.
      this.screenObj.element = document.createElement('div');
      this.cssScene.remove(this.screenObj);
      this.screenObj = null;
    }
    if (!layer || !el) { this.css.domElement.remove(); return; }
    layer.appendChild(this.css.domElement);
    const obj = new CSS3DObject(el);
    obj.position.copy(SCREEN.at).add(new Vector3(0, 0, 0.0008));
    obj.scale.setScalar(SCREEN.w / SCREEN_PX.w);
    this.cssScene.add(obj);
    this.screenObj = obj;
    this.resize();
  }

  // ---- Surfaces drawn on canvases: board cards, notebook pages, phone -------------------------
  paint(mesh: Mesh, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d')!, w, h);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    const m = mesh.material as MeshStandardMaterial | MeshBasicMaterial;
    m.map?.dispose();
    m.map = t;
    m.needsUpdate = true;
  }

  // ---- Light ---------------------------------------------------------------------------------
  setLamp(v: number, seconds = 0.6) { Object.assign(this.lamp, { from: this.lamp.v, to: v, t: 0, d: Math.max(0.001, seconds) }); }
  setScreenGlow(v: number, seconds = 1) { Object.assign(this.glow, { from: this.glow.v, to: v, t: 0, d: Math.max(0.001, seconds) }); }
  get lampOn() { return this.lamp.to > 0.5; }
  setMusic(on: boolean) { this.musicTo = on ? 1 : 0; }
  purr() { this.catPurr = 1; }
  sip() { this.steamAge = Math.max(0, this.steamAge - 240); }

  /** Push a key down for a moment. */
  pressKey(ch: string) {
    const k = this.room.keys;
    const i = k.byChar.get(ch.toLowerCase()) ?? (ch === ' ' ? k.byChar.get(' ') : undefined);
    if (i !== undefined) k.press[i] = 1;
  }

  // ---- Camera --------------------------------------------------------------------------------
  private pose(v: View): [Vector3, Vector3, Vector3] {
    const f = framing(v, this.portrait);
    const half = MathUtils.degToRad(this.camera.fov / 2);
    // Views with a panel beside them leave room for it: the object sits right of centre (or high, on phones).
    const side = PANEL_VIEWS.has(v);
    const fw = side && !this.portrait ? f.w / 0.62 : f.w;
    const fh = side && this.portrait ? f.h / 0.55 : f.h;
    const dist = Math.max(fh / 2 / Math.tan(half), fw / 2 / (Math.tan(half) * this.camera.aspect));
    const dir = f.dir.clone().normalize();
    const pos = f.look.clone().addScaledVector(dir, dist);
    const look = f.look.clone();
    if (side) {
      const fwd = dir.clone().negate();
      const right = new Vector3().crossVectors(fwd, new Vector3(0, 1, 0)).normalize();
      const up = new Vector3().crossVectors(right, fwd).normalize();
      const visH = 2 * dist * Math.tan(half);
      const shift = this.portrait ? up.multiplyScalar(-visH * 0.2) : right.multiplyScalar(-visH * this.camera.aspect * 0.18);
      pos.add(shift); look.add(shift);
    }
    return [pos, look, (f.focus ?? f.look).clone()];
  }

  private applyPose(v: View, instant = false) {
    const [p, l, f] = this.pose(v);
    if (instant) { this.pos.copy(p); this.look.copy(l); this.focus.copy(f); }
  }

  go(v: View, seconds = 1.6): Promise<void> {
    this.flight?.done();
    if (this.reduced || seconds < 0.05) { this.jump(v); return Promise.resolve(); }
    return new Promise((done) => {
      this.view = v;
      this.flight = { from: [this.pos.clone(), this.look.clone(), this.focus.clone()], to: v, t: 0, d: seconds, done };
    });
  }

  jump(v: View) {
    this.flight?.done();
    this.flight = null;
    this.view = v;
    this.applyPose(v, true);
  }

  setPointer(x: number, y: number) { this.pointer.set(x, y); }
  setReducedMotion(r: boolean) { this.reduced = r; }

  /** Which object is under this point of the window, if any. */
  pick(clientX: number, clientY: number): string | null {
    const ndc = new Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.room.hits;
    const targets: Object3D[] = [...hits.values()];
    const found = this.raycaster.intersectObjects(targets, true)[0];
    if (!found) return null;
    for (const [name, o] of hits) {
      let p: Object3D | null = found.object;
      while (p) { if (p === o) return name; p = p.parent; }
    }
    return null;
  }

  /** Where a point of the room is on screen, in CSS pixels. */
  toScreen(p: Vector3) {
    const v = p.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, behind: v.z > 1 };
  }

  private resize() {
    if (!this.renderer) return;
    const w = innerWidth, h = innerHeight;
    this.portrait = w / h < 0.9;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
    this.css.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = this.portrait ? 50 : 38;
    this.camera.updateProjectionMatrix();
    if (!this.flight) this.applyPose(this.view, true);
  }

  // ---- Loop ----------------------------------------------------------------------------------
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

  private watchPerf(dt: number) {
    if (this.perf.checked || document.visibilityState !== 'visible' || dt > 0.2) return;
    this.perf.t += dt; this.perf.frames++;
    if (this.perf.t < 3) return;
    this.perf.checked = true;
    const fps = this.perf.frames / this.perf.t;
    if (fps < 40) {
      this.renderer.setPixelRatio(1);
      this.dof.resolution.scale = 0.35;
      this.lampLight.shadow.radius = 3;
      this.resize();
    }
  }

  update(dt: number) {
    const t = (this.time += dt);
    const R = this.room;

    // light fades
    for (const f of [this.lamp, this.glow]) {
      if (f.t < f.d) { f.t = Math.min(f.d, f.t + dt); f.v = f.from + (f.to - f.from) * ease(f.t / f.d); }
    }
    const lamp = this.lamp.v;
    const flick = 1 + (this.reduced ? 0 : Math.sin(t * 7.3) * 0.004 + Math.sin(t * 13.1) * 0.003);
    this.lampLight.intensity = 3.6 * lamp * flick;
    this.lampFill.intensity = 0.9 * lamp;
    for (const f of this.fairy) f.intensity = 0.35 * lamp;
    R.bulbMat.emissiveIntensity = 5 * lamp;
    R.shadeInMat.emissiveIntensity = 0.35 * lamp;
    const cf = this.reduced ? 1 : 0.85 + 0.1 * Math.sin(t * 9.7) + 0.05 * Math.sin(t * 23.3 + Math.sin(t * 3.1) * 2);
    this.candle.intensity = 0.32 * lamp * cf;
    R.flameMat.emissiveIntensity = 9 * lamp * cf;
    R.flame.scale.y = 0.011 * (0.9 + 0.15 * cf);
    R.fairyMat.emissiveIntensity = 3.2 * lamp * (0.92 + 0.08 * Math.sin(t * 0.7));
    (R.motes.material as { opacity: number }).opacity = 0.55 * lamp;
    const g = this.glow.v;
    this.screenLight.intensity = 5 * g;
    R.screenMat.color.setRGB(0.004 + 0.07 * g * g, 0.006 + 0.1 * g * g, 0.008 + 0.13 * g * g);
    R.windowMat.uniforms.uTime.value = t;
    R.windowMat.uniforms.uDim.value = 0;

    // steam thins as the tea goes cold (about ten minutes)
    this.steamAge += dt;
    R.steam.uniforms.uTime.value = t;
    R.steam.uniforms.uAmount.value = MathUtils.clamp(1 - this.steamAge / 600, 0.12, 1) * (0.4 + 0.6 * lamp);

    // the cat: breathes, blinks, looks about slowly, twitches an ear, swishes the tip of its tail.
    // Purring (a click) makes it close its eyes, tilt its head into it and breathe faster.
    this.catPurr = Math.max(0, this.catPurr - dt * 0.12);
    const C = R.cat;
    const br = Math.sin(t * (1.5 + this.catPurr * 2.5));
    C.body.scale.set(1 + br * 0.008, 1 + br * 0.022, 1 + br * 0.01);
    const p = this.catPurr;
    const lookYaw = Math.sin(t * 0.13) * 0.32 + Math.sin(t * 0.047 + 1) * 0.22;
    const lookPitch = Math.sin(t * 0.09) * 0.08;
    C.head.rotation.set(0.28 * p, lookYaw * (1 - p), -0.05 + lookPitch * (1 - p) - 0.12 * p);
    C.head.position.y = 0.128 + br * 0.0015;
    const blinkPhase = (t * 0.23) % 1; // a slow blink every few seconds
    const blink = blinkPhase > 0.96 ? Math.sin(((blinkPhase - 0.96) / 0.04) * Math.PI) : 0;
    const open = MathUtils.clamp(1 - blink * 0.9 - p * 0.85, 0.08, 1);
    for (const e of C.eyes) e.scale.y = 0.55 * open;
    const twitch = Math.max(0, Math.sin(t * 0.37) ** 40) * Math.sin(t * 40) * 0.3;
    C.ears[0].rotation.x = 0.35 + twitch;
    C.ears[1].rotation.x = -0.35 - Math.max(0, Math.sin(t * 0.29 + 2) ** 60) * Math.sin(t * 38) * 0.25;
    C.tailTip.rotation.y = Math.sin(t * 1.1) * 0.45 + Math.sin(t * 2.7) * 0.12;
    C.tailTip.rotation.z = 0.15 + Math.sin(t * 0.8) * 0.12;

    // keys come back up
    const K = R.keys;
    let moved = false;
    const m = K.base[0].clone();
    for (let i = 0; i < K.press.length; i++) {
      if (K.press[i] <= 0.001) continue;
      K.press[i] = Math.max(0, K.press[i] - dt * 9);
      m.copy(K.base[i]);
      m.elements[13] -= 0.0035 * Math.sin(Math.min(1, K.press[i]) * Math.PI * 0.5);
      K.mesh.setMatrixAt(i, m);
      moved = true;
    }
    if (moved) K.mesh.instanceMatrix.needsUpdate = true;

    // the record turns and the arm swings over when music plays
    this.music += (this.musicTo - this.music) * (1 - Math.exp(-dt * 1.5));
    R.vinyl.rotation.z -= dt * 3.49 * this.music; // 33⅓ rpm
    R.tonearm.rotation.y = 0.32 - this.music * 0.42;

    // dust drifts
    if (!this.reduced) R.motes.rotation.y = Math.sin(t * 0.05) * 0.02;

    // camera
    if (this.flight) {
      const f = this.flight;
      f.t += dt;
      const u = ease(Math.min(1, f.t / f.d));
      const [p, l, fo] = this.pose(f.to);
      // rise a little in the middle of a move, so the camera arcs instead of sliding
      const lift = Math.sin(u * Math.PI) * Math.min(0.08, f.from[0].distanceTo(p) * 0.12);
      this.pos.lerpVectors(f.from[0], p, u).y += lift;
      this.look.lerpVectors(f.from[1], l, u);
      this.focus.lerpVectors(f.from[2], fo, u);
      if (f.t >= f.d) { this.flight = null; f.done(); }
    } else {
      const [p, l, fo] = this.pose(this.view);
      const k = 1 - Math.exp(-dt * 4);
      this.pos.lerp(p, k); this.look.lerp(l, k); this.focus.lerp(fo, k);
    }
    this.pointerS.lerp(this.pointer, 1 - Math.exp(-dt * 2.2));
    const loose = this.view === 'desk' || this.view === 'establish' || this.view === 'reading';
    const sway = this.reduced || !loose ? 0 : 1;
    this.camera.position.copy(this.pos);
    if (sway) {
      // a person sitting: a slow breath, and the head turns a little toward the cursor
      this.camera.position.x += this.pointerS.x * 0.035 + Math.sin(t * 0.21) * 0.004;
      this.camera.position.y += this.pointerS.y * 0.018 + Math.sin(t * 0.33) * 0.003;
    }
    this.camera.lookAt(this.look.x + this.pointerS.x * 0.05 * sway, this.look.y + this.pointerS.y * 0.03 * sway, this.look.z);
    this.dof.cocMaterial.focusRange = this.view === 'establish' || this.view === 'desk' ? 0.35 : this.view === 'screen' ? 0.15 : 0.3;

    this.composer.render(dt);
    if (this.screenObj) this.css.render(this.cssScene, this.camera);
    this.onFrame?.({ t, lamp, screen: g, view: this.view });
  }

  dispose() { this.stop(); this.composer?.dispose(); this.renderer?.dispose(); }
}

export { CAT, MUG, NOTEBOOK, PHONE, RECORD, BOARD, SCREEN };
