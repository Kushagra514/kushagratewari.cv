// Everything in the room, built from simple shapes. Units are metres; the desk top is at y = 0.75,
// the back wall at z = -0.5, and you sit at about z = +0.6, looking at the monitor.
//
//   window (rain, city)        fairy lights along the wall         cork board (career)
//   lamp                       MONITOR                             books, plant
//   cat, notebook       keyboard  mouse  mug   phone              record player
import {
  AdditiveBlending, BoxGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group,
  InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  Points, PointsMaterial, BufferGeometry, Float32BufferAttribute, SphereGeometry, ShaderMaterial, TorusGeometry,
  TubeGeometry, Vector2, Vector3, ConeGeometry, Quaternion, type Texture, type Material,
 BackSide, CanvasTexture, CapsuleGeometry, FrontSide, SRGBColorSpace} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { blob, cork, felt, glow, plaster, rng, vinyl, walnut } from './textures';
import { windowMaterial } from './window';

export const DESK_Y = 0.75;
export const WALL_Z = -0.5;
export const SCREEN = { w: 0.6, h: 0.3375, at: new Vector3(0.02, 1.06, -0.255) };
export const BOARD = { w: 0.56, h: 0.42, at: new Vector3(0.74, 1.4, WALL_Z + 0.022) };
export const WINDOW = { x0: -1.05, x1: -0.4, y0: 1.0, y1: 1.78 };
export const NOTEBOOK = { at: new Vector3(-0.38, DESK_Y + 0.008, 0.21), rot: 0.12, pageW: 0.15, pageH: 0.21 };
export const PHONE = { at: new Vector3(0.53, DESK_Y + 0.005, 0.27), rot: -0.22, w: 0.072, h: 0.15 };
export const RECORD = { at: new Vector3(0.74, DESK_Y, 0.02) };
export const MUG = { at: new Vector3(0.27, DESK_Y, -0.06) };
export const CANDLE = new Vector3(0.58, 0, -0.22);
export const TABLET = { at: new Vector3(0.44, 0, -0.235), rot: -0.5, w: 0.2, h: 0.14, lean: 0.36 };
export const CAT = { at: new Vector3(-0.46, DESK_Y, -0.3) };

const std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial(o);

function shadowy<T extends Object3D>(o: T, cast = true, receive = true): T {
  o.traverse((c) => { if ((c as Mesh).isMesh) { c.castShadow = cast; c.receiveShadow = receive; } });
  return o;
}

export interface Room {
  root: Group;
  /** Things that can be clicked, by name. */
  hits: Map<string, Object3D>;
  screen: Mesh;
  screenMat: MeshBasicMaterial;
  windowMat: ShaderMaterial;
  bulbMat: MeshStandardMaterial;
  fairyMat: MeshStandardMaterial;
  flameMat: MeshStandardMaterial;
  flame: Mesh;
  keys: { mesh: InstancedMesh; base: Matrix4[]; press: Float32Array; byChar: Map<string, number> };
  vinyl: Mesh;
  tonearm: Group;
  steam: ShaderMaterial;
  cat: { body: Group; head: Group; ears: Group[]; eyes: Mesh[]; tailTip: Group };
  motes: Points;
  lampHead: Vector3;
  lampAim: Vector3;
  shadeInMat: MeshStandardMaterial;
  boardCards: Mesh[];
  notebookPages: [Mesh, Mesh];
  phoneScreen: Mesh;
  tabletScreen: Mesh;
}

export function buildRoom(): Room {
  const root = new Group();
  const hits = new Map<string, Object3D>();
  const wood = walnut();
  const contact = blob();
  const shadowMat = new MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.7 });
  shadowMat.alphaMap = contact; shadowMat.map = null;
  /** A soft spot under an object, so it sits on the desk. */
  const spot = (x: number, z: number, w: number, d: number, o = 0.7) => {
    const m = new Mesh(new PlaneGeometry(w, d), shadowMat.clone());
    (m.material as MeshBasicMaterial).opacity = o;
    m.rotation.x = -Math.PI / 2; m.position.set(x, DESK_Y + 0.0006, z); m.renderOrder = 1;
    root.add(m);
  };

  // ---- Walls --------------------------------------------------------------------------------
  const wallMat = std({ map: plaster(), color: new Color('#5a4648'), roughness: 0.95 });
  const wallPiece = (x0: number, x1: number, y0: number, y1: number) => {
    const m = new Mesh(new PlaneGeometry(x1 - x0, y1 - y0), wallMat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALL_Z);
    m.receiveShadow = true;
    root.add(m);
  };
  const W = WINDOW;
  wallPiece(-2.4, W.x0, -0.2, 3); wallPiece(W.x1, 2.4, -0.2, 3);
  wallPiece(W.x0, W.x1, -0.2, W.y0); wallPiece(W.x0, W.x1, W.y1, 3);
  for (const side of [-1, 1]) {
    const m = new Mesh(new PlaneGeometry(3, 3.2), wallMat);
    m.rotation.y = -side * Math.PI / 2; m.position.set(side * 2.0, 1.4, 0.9); m.receiveShadow = true;
    root.add(m);
  }

  // ---- Window: glass with rain, a dark frame, a sill ------------------------------------------
  const ww = W.x1 - W.x0, wh = W.y1 - W.y0;
  const windowMat = windowMaterial(ww, wh);
  const glass = new Mesh(new PlaneGeometry(ww, wh), windowMat);
  glass.position.set((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, WALL_Z - 0.06);
  root.add(glass);
  const frameMat = std({ color: '#2b2322', roughness: 0.7 });
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = shadowy(new Mesh(new BoxGeometry(w, h, d), frameMat));
    m.position.set(x, y, z); root.add(m);
  };
  const cx = (W.x0 + W.x1) / 2, cy = (W.y0 + W.y1) / 2;
  // reveal (the wall's thickness) and frame
  for (const s of [-1, 1]) bar(0.02, wh, 0.07, cx + s * (ww / 2 - 0.01), cy, WALL_Z - 0.03);
  bar(ww, 0.02, 0.07, cx, W.y1 - 0.01, WALL_Z - 0.03);
  bar(ww, 0.03, 0.03, cx, W.y0 + 0.015, WALL_Z - 0.045);
  bar(0.022, wh, 0.03, cx, cy, WALL_Z - 0.05); // mullion
  bar(ww, 0.018, 0.03, cx, cy + 0.08, WALL_Z - 0.05); // transom
  const sill = shadowy(new Mesh(new RoundedBoxGeometry(ww + 0.12, 0.025, 0.1, 2, 0.006), std({ color: '#3b302c', roughness: 0.6 })));
  sill.position.set(cx, W.y0 - 0.012, WALL_Z + 0.02); root.add(sill);

  // ---- Desk ---------------------------------------------------------------------------------
  const deskMat = std({ map: wood.color, roughnessMap: wood.rough, roughness: 0.62, color: new Color('#d8c3b4') });
  const desk = new Mesh(new RoundedBoxGeometry(2.1, 0.045, 0.92, 3, 0.008), deskMat);
  desk.position.set(0, DESK_Y - 0.0225, -0.04); desk.receiveShadow = true;
  root.add(desk);

  // felt mat under the keyboard and mouse
  const mat = new Mesh(new RoundedBoxGeometry(0.78, 0.003, 0.3, 2, 0.0015), std({ map: felt('#323d39'), roughness: 1 }));
  mat.position.set(0.07, DESK_Y + 0.0015, 0.13); mat.receiveShadow = true; root.add(mat);

  // ---- Monitor -------------------------------------------------------------------------------
  const S = SCREEN;
  const dark = std({ color: '#151517', roughness: 0.55, metalness: 0.1 });
  const bezel = shadowy(new Mesh(new RoundedBoxGeometry(S.w + 0.024, S.h + 0.028, 0.02, 3, 0.005), dark));
  bezel.position.copy(S.at).add(new Vector3(0, -0.003, -0.011));
  const back = shadowy(new Mesh(new RoundedBoxGeometry(S.w * 0.6, S.h * 0.6, 0.04, 3, 0.012), dark));
  back.position.copy(S.at).add(new Vector3(0, -0.01, -0.04));
  const neck = shadowy(new Mesh(new BoxGeometry(0.045, 0.2, 0.018), std({ color: '#2a2a2d', roughness: 0.4, metalness: 0.6 })));
  neck.position.set(S.at.x, DESK_Y + 0.1, S.at.z - 0.06); neck.rotation.x = -0.12;
  const foot = shadowy(new Mesh(new RoundedBoxGeometry(0.22, 0.008, 0.15, 2, 0.003), std({ color: '#2a2a2d', roughness: 0.4, metalness: 0.6 })));
  foot.position.set(S.at.x, DESK_Y + 0.004, S.at.z - 0.04);
  const screenMat = new MeshBasicMaterial({ color: new Color('#0f1418') });
  const screen = new Mesh(new PlaneGeometry(S.w, S.h), screenMat);
  screen.position.copy(S.at);
  // the whole monitor (glass, frame and stand) answers a click, not just the glass
  const monitor = new Group();
  monitor.add(bezel, back, neck, foot, screen);
  root.add(monitor);
  hits.set('screen', monitor);
  spot(S.at.x, S.at.z - 0.04, 0.34, 0.22, 0.6);

  // ---- Keyboard ------------------------------------------------------------------------------
  const KB = new Vector3(0.0, DESK_Y + 0.003, 0.11);
  const kcase = shadowy(new Mesh(new RoundedBoxGeometry(0.312, 0.02, 0.112, 3, 0.006), std({ color: '#2c2826', roughness: 0.5 })));
  kcase.position.copy(KB).add(new Vector3(0, 0.01, 0)); kcase.rotation.x = 0.04;
  root.add(kcase);
  const u = 0.0189;
  const rows: [string, number][][] = [
    [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['back', 2]],
    [['tab', 1.5], ['q', 1], ['w', 1], ['e', 1], ['r', 1], ['t', 1], ['y', 1], ['u', 1], ['i', 1], ['o', 1], ['p', 1], ['[', 1], [']', 1], ['\\', 1.5]],
    [['caps', 1.75], ['a', 1], ['s', 1], ['d', 1], ['f', 1], ['g', 1], ['h', 1], ['j', 1], ['k', 1], ['l', 1], [';', 1], ["'", 1], ['enter', 2.25]],
    [['shift', 2.25], ['z', 1], ['x', 1], ['c', 1], ['v', 1], ['b', 1], ['n', 1], ['m', 1], [',', 1], ['.', 1], ['/', 1], ['rshift', 2.75]],
    [['ctrl', 1.25], ['alt', 1.25], ['cmd', 1.25], [' ', 6.25], ['ralt', 1.25], ['fn', 1.25], ['menu', 1.25], ['rctrl', 1.25]],
  ];
  const count = rows.reduce((n, r) => n + r.length, 0);
  const cap = new RoundedBoxGeometry(1, 1, 1, 2, 0.18);
  const capMat = std({ color: '#ffffff', roughness: 0.55 });
  const keyMesh = new InstancedMesh(cap, capMat, count);
  keyMesh.castShadow = true; keyMesh.receiveShadow = true;
  const base: Matrix4[] = [];
  const byChar = new Map<string, number>();
  const cream = new Color('#e9dfcd'), sage = new Color('#8f9b88'), mustard = new Color('#d4a443');
  let k = 0;
  rows.forEach((row, ri) => {
    let x = -7.5 * u;
    for (const [name, w] of row) {
      const m = new Matrix4().compose(
        new Vector3(KB.x + x + (w * u) / 2, KB.y + 0.024 - ri * 0.0012, KB.z - 0.045 + ri * u),
        new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.04),
        new Vector3(w * u - 0.0026, 0.0085, u - 0.0026),
      );
      base.push(m);
      keyMesh.setMatrixAt(k, m);
      const mod = name.length > 1 && name !== 'enter';
      keyMesh.setColorAt(k, name === 'enter' || name === 'esc' ? mustard : mod ? sage : cream);
      byChar.set(name, k);
      k++;
      x += w * u;
    }
  });
  byChar.set('\n', byChar.get('enter')!);
  root.add(keyMesh);
  hits.set('keyboard', kcase);
  spot(KB.x, KB.z, 0.4, 0.16, 0.55);

  // mouse
  const mouse = shadowy(new Mesh(new SphereGeometry(1, 24, 16), std({ color: '#2c2826', roughness: 0.45 })));
  mouse.scale.set(0.03, 0.013, 0.05); mouse.position.set(0.3, DESK_Y + 0.004, 0.13);
  root.add(mouse);
  spot(0.3, 0.13, 0.08, 0.11, 0.6);

  // ---- Lamp: a brass arm lamp on the left, its head over the keyboard -------------------------
  const brass = std({ color: '#b48c52', roughness: 0.32, metalness: 0.85 });
  const lampBase = new Vector3(-0.8, DESK_Y, -0.36);
  const elbow = new Vector3(-0.7, DESK_Y + 0.52, -0.4);
  const head = new Vector3(-0.36, DESK_Y + 0.47, -0.1);
  const aim = new Vector3(-0.2, DESK_Y, 0.08);
  const lamp = new Group();
  const plate = new Mesh(new CylinderGeometry(0.075, 0.085, 0.022, 40), brass);
  plate.position.copy(lampBase).add(new Vector3(0, 0.011, 0));
  const rod = (a: Vector3, b: Vector3, r: number) => {
    const len = a.distanceTo(b);
    const m = new Mesh(new CylinderGeometry(r, r, len, 14), brass);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  };
  const joint = (p: Vector3) => { const m = new Mesh(new SphereGeometry(0.012, 16, 12), brass); m.position.copy(p); return m; };
  const shoulder = lampBase.clone().add(new Vector3(0, 0.025, 0));
  lamp.add(plate, rod(shoulder, elbow, 0.0065), rod(elbow, head, 0.0065), joint(elbow), joint(shoulder));
  // the shade: a metal bell, closed at the top where the arm meets it, open toward the desk,
  // painted green outside and warm cream inside (the inside glows a little when the lamp is on)
  const bell: Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    bell.push(new Vector2(0.016 + 0.058 * Math.sin((u * Math.PI) / 2), 0.045 - 0.1 * u)); // a dome: rounds out, then falls straight
  }
  bell.push(new Vector2(0.077, -0.058)); // a rolled rim
  const shadeOut = new Mesh(new LatheGeometry(bell, 48), std({ color: '#3d4a3f', roughness: 0.4, metalness: 0.4, side: BackSide })); // the lathe's faces point inward
  const shadeInMat = std({ color: '#efe2c8', roughness: 0.6, emissive: new Color('#ffb46b'), emissiveIntensity: 0, side: FrontSide });
  const shadeIn = new Mesh(new LatheGeometry(bell.map((p) => new Vector2(p.x - 0.0015, p.y)), 48), shadeInMat);
  const cap2 = new Mesh(new SphereGeometry(0.017, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), brass);
  cap2.position.y = 0.044;
  const socket = new Mesh(new CylinderGeometry(0.011, 0.013, 0.03, 16), brass);
  socket.position.y = 0.03;
  const bulbMat = std({ color: '#fff4e2', emissive: new Color('#ffcf94'), emissiveIntensity: 0, roughness: 0.3 });
  const bulb = new Mesh(new SphereGeometry(0.022, 24, 16), bulbMat);
  bulb.position.y = -0.01;
  const shade = new Group();
  shade.add(shadeOut, shadeIn, cap2, socket, bulb);
  const coneOut = shadeOut;
  const shadeDir = aim.clone().sub(head).normalize();
  shade.position.copy(head);
  shade.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), shadeDir);
  lamp.add(shade);
  shadowy(lamp, true, true);
  coneOut.castShadow = true; bulb.castShadow = false;
  root.add(lamp);
  hits.set('lamp', shade);
  spot(lampBase.x, lampBase.z, 0.22, 0.22, 0.75);
  const lampHead = head.clone().addScaledVector(shadeDir, 0.035);

  // ---- Mug of tea, with steam ----------------------------------------------------------------
  const prof: Vector2[] = [];
  const R0 = 0.038, R1 = 0.042, H = 0.094, T = 0.0045;
  prof.push(new Vector2(0.0001, 0), new Vector2(R0 - 0.004, 0), new Vector2(R0, 0.004));
  for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push(new Vector2(R0 + (R1 - R0) * t, 0.004 + (H - 0.004) * t)); }
  prof.push(new Vector2(R1 - T * 0.5, H + 0.002), new Vector2(R1 - T, H));
  for (let i = 8; i >= 0; i--) { const t = i / 8; prof.push(new Vector2(R0 - T + (R1 - R0) * t, 0.012 + (H - 0.012) * t)); }
  prof.push(new Vector2(0.0001, 0.012));
  const glaze = std({ color: '#c3d1c9', roughness: 0.28, metalness: 0.0 });
  const mug = new Group();
  const cup = new Mesh(new LatheGeometry(prof, 48), glaze);
  const handle = new Mesh(new TorusGeometry(0.026, 0.0065, 12, 24, Math.PI * 1.15), glaze);
  handle.rotation.z = -Math.PI * 0.575; handle.position.set(R1 + 0.006, H * 0.5, 0);
  const tea = new Mesh(new CircleGeometry(R1 - T - 0.0008, 40), std({ color: '#3b2312', roughness: 0.12 }));
  tea.rotation.x = -Math.PI / 2; tea.position.y = H - 0.016;
  mug.add(cup, handle, tea);
  mug.position.copy(MUG.at); mug.rotation.y = 2.4;
  shadowy(mug); root.add(mug);
  hits.set('mug', mug);
  spot(MUG.at.x, MUG.at.z, 0.12, 0.12, 0.7);

  const steam = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uAmount;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec2 uv = vUv;
        float y = uv.y;
        float sway = (fbm(vec2(y*2.0 - uTime*0.35, uTime*0.1)) - 0.5) * 0.55 * y;
        float x = uv.x - 0.5 - sway;
        float wisp = fbm(vec2(x*5.0, y*3.0 - uTime*0.6));
        float body = smoothstep(0.22 + y*0.2, 0.0, abs(x)) * smoothstep(0.0, 0.18, y) * smoothstep(1.0, 0.45, y);
        float a = body * smoothstep(0.35, 0.85, wisp) * 0.22 * uAmount;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * a, a);
      }`,
  });
  for (const r of [0, Math.PI / 2]) {
    const s = new Mesh(new PlaneGeometry(0.1, 0.2), steam);
    s.position.copy(MUG.at).add(new Vector3(0, H + 0.1, 0)); s.rotation.y = r + 0.4; s.renderOrder = 5;
    root.add(s);
  }

  // ---- Record player on the right ------------------------------------------------------------
  const rp = new Group();
  const lightWood = std({ map: wood.color, color: new Color('#f2dcc8'), roughness: 0.5 });
  const plinth = new Mesh(new RoundedBoxGeometry(0.34, 0.06, 0.27, 3, 0.008), lightWood);
  plinth.position.y = 0.03;
  const top = new Mesh(new BoxGeometry(0.33, 0.002, 0.26), std({ color: '#1c1a19', roughness: 0.8 }));
  top.position.y = 0.061;
  const platter = new Mesh(new CylinderGeometry(0.118, 0.118, 0.012, 64), std({ color: '#3a3a3c', roughness: 0.3, metalness: 0.8 }));
  platter.position.set(-0.04, 0.068, 0);
  const disc = new Mesh(new CircleGeometry(0.114, 96), std({ map: vinyl(), roughness: 0.22, metalness: 0.1 }));
  disc.rotation.x = -Math.PI / 2; disc.position.set(-0.04, 0.0748, 0);
  const tonearm = new Group();
  tonearm.position.set(0.11, 0.062, -0.085);
  const post = new Mesh(new CylinderGeometry(0.011, 0.013, 0.026, 20), brass);
  post.position.y = 0.013;
  const arm = new Mesh(new CylinderGeometry(0.0028, 0.0028, 0.2, 10), std({ color: '#c9c9cc', metalness: 0.9, roughness: 0.25 }));
  arm.rotation.x = Math.PI / 2; arm.position.set(0, 0.026, 0.1);
  const shell = new Mesh(new BoxGeometry(0.016, 0.006, 0.03), std({ color: '#1a1a1a', roughness: 0.4 }));
  shell.position.set(0, 0.024, 0.2);
  const weight = new Mesh(new CylinderGeometry(0.009, 0.009, 0.018, 16), std({ color: '#2b2b2e', metalness: 0.7, roughness: 0.3 }));
  weight.rotation.x = Math.PI / 2; weight.position.set(0, 0.026, -0.012);
  tonearm.add(post, arm, shell, weight);
  tonearm.rotation.y = 0.32; // resting, off the record
  for (const [x, z] of [[0.13, 0.1], [0.1, 0.1]]) {
    const knob = new Mesh(new CylinderGeometry(0.008, 0.009, 0.01, 20), brass);
    knob.position.set(x, 0.066, z); rp.add(knob);
  }
  rp.add(plinth, top, platter, disc, tonearm);
  rp.position.copy(RECORD.at); rp.rotation.y = -0.18;
  shadowy(rp); root.add(rp);
  hits.set('record', rp);
  spot(RECORD.at.x, RECORD.at.z, 0.42, 0.33, 0.6);

  // ---- Notebook, open, with a pen -------------------------------------------------------------
  const nb = new Group();
  const cover = new Mesh(new RoundedBoxGeometry(NOTEBOOK.pageW * 2 + 0.012, 0.006, NOTEBOOK.pageH + 0.012, 2, 0.002), std({ color: '#4a3324', roughness: 0.7 }));
  cover.position.y = 0.003;
  nb.add(cover);
  const pageGeo = (side: number) => {
    const g = new PlaneGeometry(NOTEBOOK.pageW, NOTEBOOK.pageH, 24, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / NOTEBOOK.pageW + 0.5; // 0 at the spine side for the right page
      const t = side > 0 ? x : 1 - x;
      p.setZ(i, Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * 0.008 * (1 - t * 0.6));
    }
    g.computeVertexNormals();
    return g;
  };
  const pageMat = () => std({ color: '#b9b0a2', roughness: 0.95 });
  const left = new Mesh(pageGeo(-1), pageMat());
  const right = new Mesh(pageGeo(1), pageMat());
  for (const [m, s] of [[left, -1], [right, 1]] as const) {
    m.rotation.x = -Math.PI / 2; m.position.set(s * NOTEBOOK.pageW / 2, 0.0068, 0);
    nb.add(m);
  }
  const pen = new Mesh(new CylinderGeometry(0.0045, 0.0045, 0.14, 16), std({ color: '#1f2a3a', roughness: 0.35, metalness: 0.3 }));
  pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.5; pen.position.set(0.19, 0.006, 0.04);
  nb.add(pen);
  nb.position.copy(NOTEBOOK.at); nb.position.y = DESK_Y; nb.rotation.y = NOTEBOOK.rot;
  shadowy(nb); root.add(nb);
  hits.set('notebook', nb);
  spot(NOTEBOOK.at.x, NOTEBOOK.at.z, 0.38, 0.26, 0.5);

  // ---- Phone, face up ----------------------------------------------------------------------
  const ph = new Group();
  const body = new Mesh(new RoundedBoxGeometry(PHONE.w, 0.008, PHONE.h, 3, 0.0035), std({ color: '#1b1b1e', roughness: 0.3, metalness: 0.4 }));
  body.position.y = 0.004;
  const phoneScreen = new Mesh(new PlaneGeometry(PHONE.w - 0.006, PHONE.h - 0.008), new MeshBasicMaterial({ color: '#0b0d10' }));
  phoneScreen.rotation.x = -Math.PI / 2; phoneScreen.position.y = 0.0082;
  ph.add(body, phoneScreen);
  ph.position.copy(PHONE.at); ph.position.y = DESK_Y; ph.rotation.y = PHONE.rot;
  shadowy(ph); root.add(ph);
  hits.set('phone', ph);
  spot(PHONE.at.x, PHONE.at.z, 0.1, 0.18, 0.55);

  // ---- A tablet in landscape on a small aluminium stand, beside the monitor -------------------
  // Thin even bezel, rounded corners, a camera dot on the long top edge, leaning back on the stand.
  const tab = new Group();
  const lean = new Group(); // pivots on the bottom edge
  const alu = std({ color: '#8e9097', roughness: 0.32, metalness: 0.85 });
  const tbody = new Mesh(new RoundedBoxGeometry(TABLET.w, TABLET.h, 0.0062, 4, 0.0028), alu);
  tbody.position.set(0, TABLET.h / 2, 0);
  const glassFace = new Mesh(new RoundedBoxGeometry(TABLET.w - 0.0016, TABLET.h - 0.0016, 0.0008, 4, 0.0003), std({ color: '#050506', roughness: 0.08, metalness: 0.2 }));
  glassFace.position.set(0, TABLET.h / 2, 0.0031);
  const TB = 0.0085; // bezel
  const tabletScreen = new Mesh(new PlaneGeometry(TABLET.w - 2 * TB, TABLET.h - 2 * TB), new MeshBasicMaterial({ color: '#0b0d10' }));
  tabletScreen.position.set(0, TABLET.h / 2, 0.0037);
  const cam = new Mesh(new CircleGeometry(0.0011, 16), new MeshBasicMaterial({ color: '#15171c' }));
  cam.position.set(0, TABLET.h - TB / 2, 0.0037);
  lean.add(tbody, glassFace, tabletScreen, cam);
  lean.rotation.x = -TABLET.lean;
  lean.position.set(0, 0.011, 0.012);
  // the stand: a weighted foot with a lip at the front, and a hinged arm behind holding the tablet's back
  const tfoot = new Mesh(new RoundedBoxGeometry(0.085, 0.006, 0.07, 3, 0.0025), alu);
  tfoot.position.set(0, 0.003, -0.012);
  const lipS = new Mesh(new RoundedBoxGeometry(0.085, 0.014, 0.006, 2, 0.002), alu);
  lipS.position.set(0, 0.011, 0.018);
  const tarm = new Mesh(new RoundedBoxGeometry(0.03, 0.085, 0.005, 2, 0.002), alu);
  tarm.position.set(0, 0.045, -0.024); tarm.rotation.x = 0.5;
  tab.add(lean, tfoot, lipS, tarm);
  tab.position.set(TABLET.at.x, DESK_Y, TABLET.at.z); tab.rotation.y = TABLET.rot;
  shadowy(tab); root.add(tab);
  hits.set('tablet', tab);
  spot(TABLET.at.x, TABLET.at.z, 0.22, 0.14, 0.5);

  // ---- The cat: a ginger tabby lying in the lamp light, head up, half asleep -------------------
  // Facing +x in its own frame. Loaf pose: chest and haunch, paws tucked, tail wrapped round.
  const tabby = new CanvasTexture((() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#d8894a'; x.fillRect(0, 0, 512, 256);
    const r = rng(41);
    x.filter = 'blur(6px)';
    for (let i = 0; i < 11; i++) { // a few soft, uneven tabby stripes over the back
      const u = (i / 11) * 512 + r() * 20;
      x.fillStyle = `rgba(160, 78, 34, ${0.16 + r() * 0.14})`;
      x.beginPath(); x.ellipse(u, 60 + r() * 30, 9 + r() * 8, 48 + r() * 26, (r() - 0.5) * 0.4, 0, Math.PI * 2); x.fill();
    }
    x.filter = 'none';
    const belly = x.createLinearGradient(0, 150, 0, 256);
    belly.addColorStop(0, 'rgba(240,215,180,0)'); belly.addColorStop(1, 'rgba(240,215,180,0.95)');
    x.fillStyle = belly; x.fillRect(0, 0, 512, 256);
    return c;
  })());
  tabby.colorSpace = SRGBColorSpace;
  const fur = std({ color: '#ffffff', map: tabby, roughness: 0.95 });
  const ginger = std({ color: '#d0874a', roughness: 0.95 });
  const cream2 = std({ color: '#e8cba6', roughness: 0.95 });
  const pink = std({ color: '#d99a8e', roughness: 0.8 });
  const eyeMat = std({ color: '#1a1712', roughness: 0.25 });
  const catG = new Group();
  const ball = (r: number, m: MeshStandardMaterial, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const o = new Mesh(new SphereGeometry(r, 32, 20), m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); return o;
  };
  // body: one long loaf, a rounder haunch at the back and a chest at the front
  const catBody = new Group();
  catBody.add(
    ball(0.1, fur, 1.25, 0.62, 0.72, 0, 0.062, 0),
    ball(0.07, fur, 1, 0.95, 1.05, -0.07, 0.066, 0),
    ball(0.056, fur, 0.9, 1, 0.95, 0.07, 0.07, 0),
    ball(0.026, cream2, 0.6, 1.1, 0.95, 0.104, 0.06, 0),
  );
  // front paws tucked under the chest, just the tips showing
  catBody.add(ball(0.0125, cream2, 1.5, 0.6, 1, 0.108, 0.008, 0.024), ball(0.0125, cream2, 1.5, 0.6, 1, 0.108, 0.008, -0.024));
  // head: wide cheeks, a small muzzle, a pink nose, triangular ears, eyes that can close
  const headG = new Group();
  headG.add(ball(0.046, fur, 0.95, 0.86, 1.08, 0, 0, 0));
  headG.add(ball(0.019, cream2, 0.9, 0.68, 1.3, 0.034, -0.016, 0));
  headG.add(ball(0.006, pink, 0.8, 0.6, 1.1, 0.058, -0.004, 0));
  const earGeo = new ConeGeometry(0.021, 0.04, 4, 1);
  const innerGeo = new ConeGeometry(0.012, 0.026, 4, 1);
  const ears: Group[] = [];
  for (const s of [1, -1]) {
    const e = new Group();
    const outer = new Mesh(earGeo, ginger); outer.scale.set(0.45, 1, 1); outer.rotation.y = Math.PI / 4;
    const inner = new Mesh(innerGeo, pink); inner.scale.set(0.3, 1, 0.8); inner.rotation.y = Math.PI / 4; inner.position.set(0.004, -0.004, 0);
    e.add(outer, inner);
    e.position.set(-0.004, 0.036, s * 0.026); e.rotation.set(s * 0.35, 0, -0.1);
    headG.add(e); ears.push(e);
  }
  const eyes: Mesh[] = [];
  for (const s of [1, -1]) {
    const eye = ball(0.0075, eyeMat, 0.35, 0.55, 1.5, 0.041, 0.006, s * 0.019);
    eye.rotation.y = s * 0.4;
    headG.add(eye); eyes.push(eye);
  }
  headG.position.set(0.1, 0.128, 0);
  // tail: wrapped round the haunch toward the front, its tip on its own pivot so it can swish
  const tailCurve = new CatmullRomCurve3([
    new Vector3(-0.15, 0.03, 0), new Vector3(-0.15, 0.015, 0.06), new Vector3(-0.08, 0.012, 0.085), new Vector3(0.01, 0.012, 0.085),
  ]);
  const tail = new Mesh(new TubeGeometry(tailCurve, 24, 0.0125, 10, false), fur);
  const tailTip = new Group();
  const tipM = new Mesh(new CapsuleGeometry(0.0115, 0.05, 6, 10), ginger);
  tipM.rotation.z = Math.PI / 2; tipM.position.x = 0.03;
  tailTip.add(tipM);
  tailTip.position.set(0.01, 0.012, 0.085);
  catG.add(catBody, headG, tail, tailTip);
  catG.position.copy(CAT.at); catG.rotation.y = -0.9;
  shadowy(catG); root.add(catG);
  hits.set('cat', catG);
  spot(CAT.at.x, CAT.at.z, 0.34, 0.3, 0.8);

  // ---- A candle in an amber jar beside the record player: a second, smaller warmth -------------
  const jar = new Mesh(new CylinderGeometry(0.03, 0.03, 0.075, 32, 1, true), std({ color: '#d98b3a', roughness: 0.15, transparent: true, opacity: 0.55, side: DoubleSide }));
  jar.position.set(CANDLE.x, DESK_Y + 0.0375, CANDLE.z);
  const wax = new Mesh(new CylinderGeometry(0.027, 0.027, 0.045, 28), std({ color: '#f1e3c8', roughness: 0.6 }));
  wax.position.set(CANDLE.x, DESK_Y + 0.0225, CANDLE.z);
  const flameMat = std({ color: '#ffd9a0', emissive: new Color('#ffb04a'), emissiveIntensity: 0, roughness: 1 });
  const flame = new Mesh(new SphereGeometry(1, 12, 10), flameMat);
  flame.scale.set(0.0045, 0.011, 0.0045); flame.position.set(CANDLE.x, DESK_Y + 0.058, CANDLE.z);
  root.add(jar, wax, flame);
  spot(CANDLE.x, CANDLE.z, 0.09, 0.09, 0.5);

  // ---- Books and a plant on the right --------------------------------------------------------
  const books = [['#55665a', 0.2, 0.03, 0.15], ['#7a4636', 0.19, 0.028, 0.14], ['#3e4b62', 0.21, 0.034, 0.155]] as const;
  let by = DESK_Y;
  const shelf = new Group();
  root.add(shelf);
  hits.set('books', shelf);
  books.forEach(([c, w, h, d], i) => {
    const b = shadowy(new Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.003), std({ color: c, roughness: 0.75 })));
    b.position.set(0.63 + i * 0.006, by + h / 2, -0.37); b.rotation.y = 0.08 * (i - 1);
    by += h; shelf.add(b);
  });
  spot(0.5, -0.37, 0.28, 0.2, 0.6);
  const pot = shadowy(new Mesh(new CylinderGeometry(0.052, 0.04, 0.09, 32), std({ color: '#b5674a', roughness: 0.85 })));
  pot.position.set(0.88, DESK_Y + 0.045, -0.36); root.add(pot);
  const leafMat = std({ color: '#3f6b45', roughness: 0.6, side: DoubleSide });
  const lr = rng(77);
  for (let i = 0; i < 11; i++) {
    const leaf = new Mesh(new SphereGeometry(1, 12, 8), leafMat);
    leaf.scale.set(0.012, 0.055 + lr() * 0.03, 0.028);
    const a = (i / 11) * Math.PI * 2 + lr();
    leaf.position.set(0.88 + Math.cos(a) * 0.03, DESK_Y + 0.12 + lr() * 0.05, -0.36 + Math.sin(a) * 0.03);
    leaf.rotation.set(Math.sin(a) * 0.7, -a, Math.cos(a) * 0.7);
    shadowy(leaf); root.add(leaf);
  }
  spot(0.88, -0.36, 0.16, 0.16, 0.6);

  // ---- Cork board ----------------------------------------------------------------------------
  const B = BOARD;
  const bframe = shadowy(new Mesh(new RoundedBoxGeometry(B.w + 0.04, B.h + 0.04, 0.02, 2, 0.004), std({ map: wood.color, color: new Color('#e8cfb9'), roughness: 0.55 })));
  bframe.position.copy(B.at).add(new Vector3(0, 0, -0.012));
  const corkFace = new Mesh(new PlaneGeometry(B.w, B.h), std({ map: cork(), roughness: 0.95 }));
  corkFace.position.copy(B.at); corkFace.receiveShadow = true;
  root.add(bframe, corkFace);
  hits.set('board', corkFace);

  // ---- Fairy lights along the wall ----------------------------------------------------------
  const fairyMat = std({ color: '#ffd9a0', emissive: new Color('#ffb860'), emissiveIntensity: 0, roughness: 0.4 });
  const wire = new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, x = -1.3 + t * 2.6;
    return new Vector3(x, 1.97 - Math.sin(t * Math.PI * 3) ** 2 * 0.08 - Math.sin(t * Math.PI) * 0.02, WALL_Z + 0.015);
  }));
  root.add(new Mesh(new TubeGeometry(wire, 200, 0.0012, 4), std({ color: '#2a2420', roughness: 0.8 })));
  const bulbGeo = new SphereGeometry(0.0075, 12, 8);
  for (let i = 0; i <= 30; i++) {
    const b = new Mesh(bulbGeo, fairyMat);
    b.position.copy(wire.getPoint(i / 30)).add(new Vector3(0, -0.008, 0.002));
    root.add(b);
  }

  // ---- Dust in the lamp's light -------------------------------------------------------------
  const mr = rng(91);
  const mp: number[] = [];
  for (let i = 0; i < 260; i++) {
    const t = mr();
    const p = head.clone().lerp(aim, t * 0.95);
    const rad = 0.02 + t * 0.22;
    const a = mr() * 6.283, rr = Math.sqrt(mr()) * rad;
    mp.push(p.x + Math.cos(a) * rr, p.y + (mr() - 0.5) * 0.05, p.z + Math.sin(a) * rr);
  }
  const mg = new BufferGeometry();
  mg.setAttribute('position', new Float32BufferAttribute(mp, 3));
  const motes = new Points(mg, new PointsMaterial({
    size: 0.0035, map: glow(), color: new Color('#ffd7a8'), transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending,
  }));
  root.add(motes);

  // ---- Board cards (textures are drawn later, when the fonts have loaded) ---------------------
  const boardCards: Mesh[] = [];

  const keyState = { mesh: keyMesh, base, press: new Float32Array(count), byChar };
  return {
    root, hits, screen, screenMat, windowMat, bulbMat, fairyMat, flameMat, flame, keys: keyState, vinyl: disc, tonearm, steam,
    cat: { body: catBody, head: headG, ears, eyes, tailTip }, shadeInMat, motes, lampHead, lampAim: aim, boardCards,
    notebookPages: [left, right], phoneScreen, tabletScreen,
  };
}

/** A card pinned to the board: a sheet of paper with a drawn face, a pin, slightly askew. */
export function pinCard(room: Room, map: Texture, x: number, y: number, w: number, h: number, tilt: number, pinColor: string) {
  const B = BOARD;
  const card = new Mesh(new PlaneGeometry(w, h), std({ map, roughness: 0.9 }));
  card.position.set(B.at.x + x, B.at.y + y, B.at.z + 0.002 + Math.random() * 0.0008);
  card.rotation.z = tilt;
  card.castShadow = true; card.receiveShadow = true;
  const pin = new Mesh(new SphereGeometry(0.0065, 16, 10), std({ color: pinColor, roughness: 0.35 }));
  pin.position.set(card.position.x - Math.sin(tilt) * h * 0.4, card.position.y + Math.cos(tilt) * h * 0.4, card.position.z + 0.006);
  pin.castShadow = true;
  room.root.add(card, pin);
  room.boardCards.push(card);
  return { card, pin: pin.position.clone() };
}

/** Red thread from pin to pin, sagging a little between each. */
export function thread(room: Room, pins: Vector3[]) {
  const pts: Vector3[] = [];
  for (let i = 0; i < pins.length - 1; i++) {
    const a = pins[i], b = pins[i + 1];
    for (let s = 0; s < 6; s++) {
      const t = s / 6;
      pts.push(a.clone().lerp(b, t).add(new Vector3(0, -Math.sin(t * Math.PI) * 0.012, 0.004)));
    }
  }
  pts.push(pins[pins.length - 1].clone().add(new Vector3(0, 0, 0.004)));
  const curve = new CatmullRomCurve3(pts);
  const m = new Mesh(new TubeGeometry(curve, pts.length * 6, 0.0011, 5), std({ color: '#c8493a', roughness: 0.7 }));
  m.castShadow = true;
  room.root.add(m);
}

export type { Material };
