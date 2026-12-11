// Materials drawn on canvases at load time: walnut, plaster, cork, felt, paper and vinyl.
// Nothing is downloaded; each texture is generated from a seeded random source so it looks the same every visit.
import { CanvasTexture, ClampToEdgeWrapping, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, opts: { repeat?: [number, number]; color?: boolean; aniso?: number } = {}): Texture {
  const t = new CanvasTexture(c);
  if (opts.color !== false) t.colorSpace = SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...opts.repeat); }
  else { t.wrapS = t.wrapT = ClampToEdgeWrapping; }
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = opts.aniso ?? 8;
  return t;
}

/** Fine value noise, used to dirty up flat colours. */
function speckle(x: CanvasRenderingContext2D, w: number, h: number, r: () => number, n: number, alpha: number, light = false) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0;
    x.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    const s = 1 + r() * 2;
    x.fillRect(r() * w, r() * h, s, s);
  }
}

/** Walnut: long grain lines that wander, darker pores, a few soft growth bands. Colour + roughness. */
export function walnut() {
  const W = 2048, H = 1024;
  const [c, x] = canvas(W, H);
  const r = rng(11);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5f3c27'); g.addColorStop(0.5, '#53331f'); g.addColorStop(1, '#5b3924');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // broad bands
  for (let i = 0; i < 14; i++) {
    const y = r() * H, hh = 30 + r() * 120;
    x.fillStyle = `rgba(${r() < 0.5 ? '40,22,12' : '120,80,52'},${0.08 + r() * 0.1})`;
    x.beginPath();
    x.moveTo(0, y);
    for (let X = 0; X <= W; X += 64) x.lineTo(X, y + Math.sin(X * 0.002 + i) * 18 + Math.sin(X * 0.011 + i * 3) * 5);
    x.lineTo(W, y + hh); x.lineTo(0, y + hh); x.closePath(); x.fill();
  }
  // grain lines
  for (let i = 0; i < 520; i++) {
    const y0 = r() * H;
    const a = 0.05 + r() * 0.16;
    x.strokeStyle = r() < 0.8 ? `rgba(28,14,6,${a})` : `rgba(150,105,70,${a * 0.7})`;
    x.lineWidth = 0.6 + r() * 1.6;
    x.beginPath();
    const ph = r() * 10, amp = 2 + r() * 9, f = 0.001 + r() * 0.003;
    for (let X = 0; X <= W; X += 16) {
      const y = y0 + Math.sin(X * f + ph) * amp + Math.sin(X * 0.02 + ph * 2) * 0.8;
      X === 0 ? x.moveTo(X, y) : x.lineTo(X, y);
    }
    x.stroke();
  }
  // pores
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(20,10,4,${0.1 + r() * 0.25})`;
    x.fillRect(r() * W, r() * H, 2 + r() * 5, 0.8);
  }
  // wear: lighter patch where wrists rest
  const wear = x.createRadialGradient(W * 0.5, H * 0.85, 10, W * 0.5, H * 0.85, W * 0.35);
  wear.addColorStop(0, 'rgba(170,120,85,0.12)'); wear.addColorStop(1, 'rgba(170,120,85,0)');
  x.fillStyle = wear; x.fillRect(0, 0, W, H);
  const color = tex(c, { aniso: 16 });

  const [rc, rx] = canvas(512, 256);
  rx.fillStyle = '#9a9a9a'; rx.fillRect(0, 0, 512, 256);
  const rr = rng(12);
  for (let i = 0; i < 260; i++) {
    rx.strokeStyle = `rgba(${rr() < 0.5 ? 255 : 0},${rr() < 0.5 ? 255 : 0},${rr() < 0.5 ? 255 : 0},0)`;
    const v = rr() < 0.5 ? 200 : 110;
    rx.strokeStyle = `rgba(${v},${v},${v},${0.15 + rr() * 0.2})`;
    rx.lineWidth = 1 + rr() * 2;
    const y = rr() * 256;
    rx.beginPath(); rx.moveTo(0, y); rx.lineTo(512, y + (rr() - 0.5) * 8); rx.stroke();
  }
  const rough = tex(rc, { color: false });
  return { color, rough };
}

/** Plaster wall: warm, slightly mottled, with fine sand. */
export function plaster() {
  const S = 1024;
  const [c, x] = canvas(S, S);
  const r = rng(21);
  x.fillStyle = '#8d7a70'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const X = r() * S, Y = r() * S, R = 60 + r() * 220;
    const g = x.createRadialGradient(X, Y, 0, X, Y, R);
    const tone = r() < 0.5 ? '70,55,50' : '160,140,128';
    g.addColorStop(0, `rgba(${tone},${0.06 + r() * 0.08})`); g.addColorStop(1, `rgba(${tone},0)`);
    x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2);
  }
  speckle(x, S, S, r, 26000, 0.18);
  speckle(x, S, S, r, 12000, 0.12, true);
  return tex(c, { repeat: [3, 2] });
}

/** Cork: dense little granules in three browns. */
export function cork() {
  const S = 1024;
  const [c, x] = canvas(S, S);
  const r = rng(31);
  x.fillStyle = '#a27a52'; x.fillRect(0, 0, S, S);
  const tones = ['#7c5532', '#c29669', '#8d6440', '#b4855a', '#6b4627'];
  for (let i = 0; i < 52000; i++) {
    x.fillStyle = tones[(r() * tones.length) | 0];
    x.globalAlpha = 0.35 + r() * 0.5;
    const s = 1 + r() * 3.5;
    x.beginPath(); x.ellipse(r() * S, r() * S, s, s * (0.5 + r() * 0.6), r() * 3, 0, 6.3); x.fill();
  }
  x.globalAlpha = 1;
  return tex(c, { repeat: [1.4, 1] });
}

/** Felt for the desk mat. */
export function felt(base = '#2f3a36') {
  const S = 512;
  const [c, x] = canvas(S, S);
  const r = rng(41);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 30000; i++) {
    const v = r() < 0.5 ? 0 : 255;
    x.strokeStyle = `rgba(${v},${v},${v},${0.03 + r() * 0.05})`;
    const X = r() * S, Y = r() * S, a = r() * 6.3, l = 2 + r() * 5;
    x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke();
  }
  return tex(c, { repeat: [3, 1.4] });
}

/** A record: grooves, a sheen band and a paper label. */
export function vinyl(label = '#d9a35b') {
  const S = 1024;
  const [c, x] = canvas(S, S);
  const m = S / 2;
  x.fillStyle = '#0d0c0e'; x.beginPath(); x.arc(m, m, m, 0, 6.3); x.fill();
  const r = rng(51);
  for (let R = m * 0.36; R < m * 0.97; R += 1.6) {
    x.strokeStyle = `rgba(255,255,255,${0.015 + r() * 0.03})`;
    x.lineWidth = 0.7; x.beginPath(); x.arc(m, m, R, 0, 6.3); x.stroke();
  }
  // gaps between tracks
  for (const f of [0.52, 0.66, 0.8]) { x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 4; x.beginPath(); x.arc(m, m, m * f, 0, 6.3); x.stroke(); }
  x.fillStyle = label; x.beginPath(); x.arc(m, m, m * 0.33, 0, 6.3); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(m, m, m * 0.33, 0, 6.3); x.arc(m, m, m * 0.3, 0, 6.3, true); x.fill();
  x.fillStyle = '#2a1a10'; x.font = `italic 600 ${S * 0.034}px "Fraunces Variable", Georgia, serif`; x.textAlign = 'center';
  x.fillStyle = '#111'; x.beginPath(); x.arc(m, m, S * 0.012, 0, 6.3); x.fill();
  return tex(c);
}

/** A soft dark spot, laid under objects so they sit on the desk (contact shadow). */
export function blob() {
  const S = 256;
  const [c, x] = canvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.45, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return tex(c, { color: false });
}

/** A soft round glow for bulbs and bokeh. */
export function glow() {
  const S = 128;
  const [c, x] = canvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return tex(c, { color: false });
}

/** Ruled paper, for the notebook's pages. */
export function ruled(seed = 61) {
  const W = 1024, H = 1400;
  const [c, x] = canvas(W, H);
  const r = rng(seed);
  x.fillStyle = '#efe4d0'; x.fillRect(0, 0, W, H);
  speckle(x, W, H, r, 9000, 0.05);
  x.strokeStyle = 'rgba(90,120,160,0.28)'; x.lineWidth = 2;
  for (let y = 150; y < H - 40; y += 54) { x.beginPath(); x.moveTo(40, y); x.lineTo(W - 40, y); x.stroke(); }
  x.strokeStyle = 'rgba(200,73,58,0.35)'; x.beginPath(); x.moveTo(120, 0); x.lineTo(120, H); x.stroke();
  return [c, x] as const;
}

export { canvas, tex };
