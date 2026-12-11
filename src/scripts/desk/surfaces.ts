// What is written on things in the room: the cards on the cork board, the notebook's pages and the phone.
// Drawn on canvases in the room's own fonts, so they take the lamp's light and blur with distance like
// everything else. The same text is in the page's HTML for screen readers.
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import type { Desk } from './index';
import { pinCard, thread } from './props';
import { rng } from './textures';
import { NOTEBOOK } from '../../data/notebook';

export interface DeskData {
  notes: { id: string; title: string; other: string; caveat: string; stack?: string[] }[];
  career: { title: string; note: string; kind: 'study' | 'work' | 'hackathon' | 'project' | 'next'; when?: string; file?: string }[];
  contact: { label: string; text: string }[];
  name: string;
  runs: Record<string, { title: string; better: 'higher' | 'lower'; digits: number; rows: { label: string; v: number; lo?: number; hi?: number; mark?: boolean }[] }>;
}

const HAND = '"Caveat Variable", "Bradley Hand", cursive';
const SERIF = '"Fraunces Variable", Georgia, serif';
const MONO = '"Geist Mono Variable", ui-monospace, monospace';

function wrap(x: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** Handwriting that wobbles a little: each line slightly off the horizontal. */
function hand(x: CanvasRenderingContext2D, lines: string[], X: number, Y: number, lh: number, r: () => number) {
  lines.forEach((l, i) => {
    x.save();
    x.translate(X + (r() - 0.5) * 4, Y + i * lh);
    x.rotate((r() - 0.5) * 0.012);
    x.fillText(l, 0, 0);
    x.restore();
  });
}

const PAPER: Record<string, [string, string]> = {
  study: ['#f2df98', '#3a3020'],
  work: ['#d6e2ea', '#1d2a33'],
  hackathon: ['#f1ead9', '#2b2622'],
  project: ['#e8d7b8', '#2b2622'],
  next: ['#cfe2c6', '#21301f'],
};
const PINS: Record<string, string> = { work: '#7a5aa6', study: '#d9a441', hackathon: '#c8493a', project: '#3f6fa6', next: '#4d8a55' };

export function drawBoard(desk: Desk, data: DeskData) {
  const n = data.career.length;
  const cols = n > 12 ? 5 : n > 6 ? 4 : 3;
  const xs = cols === 5 ? [-0.216, -0.108, 0, 0.108, 0.216] : cols === 4 ? [-0.198, -0.066, 0.066, 0.198] : [-0.17, 0, 0.17];
  const [cw, ch] = cols === 5 ? [0.1, 0.066] : cols === 4 ? [0.112, 0.0735] : [0.138, 0.09];
  const rows = Math.ceil(data.career.length / cols);
  const ys = rows <= 2 ? [0.075, -0.075] : [0.13, -0.002, -0.134];
  const r = rng(5);
  const pins: Vector3[] = [];
  data.career.forEach((c, i) => {
    const row = Math.floor(i / cols);
    const col = row % 2 === 0 ? i % cols : cols - 1 - (i % cols); // snake, so the thread runs back and forth
    const W = 640, H = 420;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d')!;
    const [bg, ink] = PAPER[c.kind];
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    // paper grain and a slightly darker edge
    for (let k = 0; k < 2500; k++) { x.fillStyle = `rgba(0,0,0,${r() * 0.05})`; x.fillRect(r() * W, r() * H, 2, 2); }
    const g = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,40,20,0.18)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // the pin goes in near the top edge, so writing starts below it
    x.fillStyle = ink;
    x.font = `700 74px ${HAND}`;
    const title = wrap(x, c.title, W - 70).slice(0, 2);
    const T0 = 124, TL = 66;
    hand(x, title, 36, T0, TL, r);
    const under = T0 + (title.length - 1) * TL + 18;
    if (c.kind === 'hackathon') { x.fillStyle = 'rgba(200,73,58,0.55)'; x.fillRect(30, under, W - 60, 3); x.fillStyle = ink; }
    x.globalAlpha = 0.85;
    x.font = `600 48px ${HAND}`;
    const note = wrap(x, c.note, W - 70);
    const first = under + 56;
    hand(x, note.slice(0, Math.max(1, Math.floor((H - 30 - first) / 48) + 1)), 36, first, 48, r);
    if (c.when) { x.font = `600 46px ${HAND}`; x.textAlign = 'right'; x.fillText(c.when, W - 36, H - 30); x.textAlign = 'left'; }
    x.globalAlpha = 1;
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
    const tilt = (r() - 0.5) * 0.12;
    const { pin, card } = pinCard(desk.room, tex, xs[col] + (r() - 0.5) * 0.012, ys[row] + (r() - 0.5) * 0.01, cw, ch, tilt, PINS[c.kind]);
    pins.push(pin);
    if (c.file) desk.room.hits.set(`card:${c.file}`, card);
  });
  thread(desk.room, pins);
}

/** One spread of the notebook: the project and what went the other way, then its caveat. */
export function drawNotebook(desk: Desk, data: DeskData, page: number) {
  const idx = ((page % data.notes.length) + data.notes.length) % data.notes.length;
  const n = data.notes[idx];
  const sp = NOTEBOOK[n.id];
  const r = rng(100 + idx);
  const [left, right] = desk.room.notebookPages;
  const W = 1024, H = 1434;
  const INK = '#0e1630', RED = '#8a2a1f', PENCIL = 'rgba(40,40,52,0.85)';
  const paper = (x: CanvasRenderingContext2D, ruled: boolean) => {
    x.fillStyle = '#efe5d2'; x.fillRect(0, 0, W, H);
    for (let k = 0; k < 9000; k++) { x.fillStyle = `rgba(80,60,40,${r() * 0.05})`; x.fillRect(r() * W, r() * H, 2, 2); }
    if (ruled) {
      x.strokeStyle = 'rgba(90,120,160,0.3)'; x.lineWidth = 2;
      for (let y = 170; y < H - 40; y += 64) { x.beginPath(); x.moveTo(30, y); x.lineTo(W - 30, y); x.stroke(); }
    } else {
      x.fillStyle = 'rgba(90,120,160,0.35)';
      for (let y = 60; y < H - 30; y += 40) for (let xx = 40; xx < W - 30; xx += 40) { x.beginPath(); x.arc(xx, y, 2, 0, Math.PI * 2); x.fill(); }
    }
  };
  const j = (v: number) => v + (r() - 0.5) * 3;
  /** A pen line that wobbles a little, drawn twice like a real hand going over it. */
  const pen = (x: CanvasRenderingContext2D, pts: [number, number][], dashed = false) => {
    x.setLineDash(dashed ? [14, 12] : []);
    for (let pass = 0; pass < 2; pass++) {
      x.beginPath();
      pts.forEach(([px, py], i) => (i ? x.lineTo(j(px), j(py)) : x.moveTo(j(px), j(py))));
      x.stroke();
    }
    x.setLineDash([]);
  };

  desk.paint(left, (x) => {
    paper(x, false);
    x.fillStyle = INK; x.font = `700 104px ${HAND}`;
    hand(x, [n.title], 70, 130, 0, r);
    // underline the title
    x.strokeStyle = INK; x.lineWidth = 3;
    pen(x, [[70, 152], [70 + x.measureText(n.title).width * 0.95, 156]]);
    x.fillStyle = RED; x.font = `600 54px ${HAND}`;
    hand(x, ['how it fits together'], 72, 232, 0, r);
    if (!sp) return;
    // the diagram
    const X0 = 70, X1 = W - 50, Y0 = 290, Y1 = 1010;
    x.font = `700 46px ${HAND}`;
    const boxes = new Map<string, { cx: number; cy: number; w: number; h: number }>();
    for (const nd of sp.nodes) {
      const lines = nd.label.split('\n');
      const w = Math.max(...lines.map((l) => x.measureText(l).width)) + 44;
      const h = lines.length * 48 + 32;
      const cx = X0 + nd.x * (X1 - X0), cy = Y0 + nd.y * (Y1 - Y0);
      const bx = Math.min(Math.max(cx, X0 + w / 2), X1 - w / 2);
      boxes.set(nd.id, { cx: bx, cy, w, h });
      x.fillStyle = nd.ink === 'red' ? 'rgba(200,73,58,0.08)' : 'rgba(22,32,58,0.04)';
      x.fillRect(bx - w / 2, cy - h / 2, w, h);
      x.strokeStyle = nd.ink === 'red' ? RED : INK; x.lineWidth = 4;
      const l = bx - w / 2, t = cy - h / 2;
      pen(x, [[l - 4, t], [l + w + 3, t + 1], [l + w, t + h + 3], [l + 1, t + h], [l - 2, t - 4]]);
      x.fillStyle = nd.ink === 'red' ? RED : INK; x.textAlign = 'center';
      lines.forEach((ln, i) => x.fillText(ln, bx + (r() - 0.5) * 3, cy - (lines.length - 1) * 24 + i * 48 + 15));
      x.textAlign = 'left';
    }
    // arrows: from the edge of one box to the edge of the next, slightly curved
    const edgePoint = (b: { cx: number; cy: number; w: number; h: number }, dx: number, dy: number) => {
      const sx = dx === 0 ? Infinity : (b.w / 2 + 10) / Math.abs(dx);
      const sy = dy === 0 ? Infinity : (b.h / 2 + 10) / Math.abs(dy);
      const k = Math.min(sx, sy);
      return [b.cx + dx * k, b.cy + dy * k] as [number, number];
    };
    for (const e of sp.edges) {
      const A = boxes.get(e.from), B = boxes.get(e.to);
      if (!A || !B) continue;
      const dx = B.cx - A.cx, dy = B.cy - A.cy, len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const bend = e.bend ?? 10;
      const nx = -uy * bend, ny = ux * bend;
      const [ax, ay] = edgePoint(A, ux, uy);
      const [bx, by] = edgePoint(B, -ux, -uy);
      const sx = ax + nx * 0.6, sy = ay + ny * 0.6, ex = bx + nx * 0.6, ey = by + ny * 0.6;
      const mx = (sx + ex) / 2 + nx, my = (sy + ey) / 2 + ny;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, it = 1 - t;
        pts.push([it * it * sx + 2 * it * t * mx + t * t * ex, it * it * sy + 2 * it * t * my + t * t * ey]);
      }
      x.strokeStyle = e.dashed ? PENCIL : INK; x.lineWidth = 4;
      pen(x, pts, e.dashed);
      const [px, py] = pts[pts.length - 2];
      const ang = Math.atan2(ey - py, ex - px);
      pen(x, [[ex - Math.cos(ang - 0.45) * 24, ey - Math.sin(ang - 0.45) * 24], [ex, ey], [ex - Math.cos(ang + 0.45) * 24, ey - Math.sin(ang + 0.45) * 24]]);
      if (e.label) {
        // the label sits beside the arrow, on the outside of its curve, never on the line
        x.font = `600 40px ${HAND}`;
        const tw = x.measureText(e.label).width;
        const side = bend >= 0 ? 1 : -1;
        const px2 = -uy * side, py2 = ux * side;
        let lx = mx + px2 * 34 - tw / 2 + px2 * tw * 0.45;
        let ly = my + py2 * 34 + 14;
        if (Math.abs(ux) > Math.abs(uy)) { lx = mx - tw / 2; ly = my - 20; } // above a sideways arrow
        lx = Math.min(Math.max(lx, X0), X1 - tw);
        x.fillStyle = 'rgba(239,229,210,0.92)'; x.fillRect(lx - 6, ly - 34, tw + 12, 44);
        x.fillStyle = e.dashed ? PENCIL : RED;
        x.fillText(e.label, lx, ly);
        x.font = `700 46px ${HAND}`;
      }
    }
    if (sp.aside) {
      x.font = `500 40px ${HAND}`; x.fillStyle = PENCIL;
      const ax = X0 + sp.aside.x * (X1 - X0), ay = Y0 + sp.aside.y * (Y1 - Y0);
      const tw = x.measureText(sp.aside.text).width;
      const tx = Math.min(Math.max(ax - tw / 2, X0), X1 - tw);
      hand(x, [sp.aside.text], tx, ay, 0, r);
      x.strokeStyle = PENCIL; x.lineWidth = 2;
      pen(x, [[tx, ay + 10], [tx + tw, ay + 12]]);
    }
    // three numbers, ticked off
    x.fillStyle = RED; x.font = `600 54px ${HAND}`;
    hand(x, ['the numbers'], 72, 1110, 0, r);
    x.font = `600 48px ${HAND}`;
    sp.numbers.forEach((t, i) => {
      const y = 1180 + i * 64;
      x.strokeStyle = '#2f6b3a'; x.lineWidth = 4;
      pen(x, [[78, y - 14], [92, y], [118, y - 30]]);
      x.fillStyle = INK; x.font = `700 48px ${HAND}`; hand(x, [t], 138, y, 0, r);
    });
  }, W, H);

  desk.paint(right, (x) => {
    paper(x, true);
    x.fillStyle = RED; x.font = `600 58px ${HAND}`;
    hand(x, ['what went the other way'], 70, 150, 0, r);
    const items = sp?.other ?? [n.other];
    // fit the bullets and the caveat on the page, smaller writing if it is a full page
    let size = 56, lh = 66;
    const lay = () => {
      x.font = `700 ${size}px ${HAND}`;
      const wrapped = items.map((t) => wrap(x, t, W - 170));
      const cav = wrap(x, sp?.caveat ?? n.caveat, W - 140);
      const stack = n.stack?.length ? wrap(x, n.stack.join(', '), W - 140) : [];
      const total = wrapped.reduce((a, w) => a + w.length, 0) + items.length * 0.4 + cav.length + 2 + (stack.length ? stack.length + 1.6 : 0);
      return { wrapped, cav, stack, total };
    };
    let L = lay();
    while (250 + L.total * lh > H - 240 && size > 38) { size -= 2; lh -= 2.5; L = lay(); }
    let y = 250;
    x.fillStyle = INK; x.font = `700 ${size}px ${HAND}`;
    for (const w of L.wrapped) {
      x.beginPath(); x.arc(84, y - size * 0.3, 6, 0, Math.PI * 2); x.fill();
      hand(x, w, 108, y, lh, r);
      y += w.length * lh + lh * 0.4;
    }
    y += lh * 0.6;
    x.fillStyle = RED; x.font = `600 58px ${HAND}`;
    hand(x, ['and the caveat'], 70, y, 0, r);
    y += lh;
    x.fillStyle = INK; x.font = `700 ${size}px ${HAND}`;
    hand(x, L.cav, 70, y, lh, r);
    if (L.stack.length) {
      y += L.cav.length * lh + lh * 0.6;
      x.fillStyle = RED; x.font = `600 58px ${HAND}`;
      hand(x, ['built with'], 70, y, 0, r);
      y += lh;
      x.fillStyle = INK; x.font = `700 ${size}px ${HAND}`;
      hand(x, L.stack, 70, y, lh, r);
    }
    // a circled note at the bottom, in pencil
    x.strokeStyle = PENCIL; x.lineWidth = 3;
    x.beginPath(); x.ellipse(W * 0.62, H - 190, 250, 80, -0.05, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(50,50,60,0.75)'; x.font = `500 56px ${HAND}`; x.textAlign = 'center';
    x.fillText('kept, not hidden', W * 0.62, H - 172);
    x.textAlign = 'right'; x.font = `500 48px ${HAND}`; x.fillStyle = 'rgba(60,60,70,0.6)';
    x.fillText(`${idx + 1} / ${data.notes.length}`, W - 60, H - 40);
  }, W, H);
  return n;
}

/** The phone, face up: the time, and who to reach. */
export function drawPhone(desk: Desk, data: DeskData) {
  const W = 720, H = 1500;
  desk.paint(desk.room.phoneScreen, (x) => {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d1b2c'); g.addColorStop(0.6, '#2b1d22'); g.addColorStop(1, '#3a2418');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const now = new Date();
    x.fillStyle = '#f3e7d6'; x.textAlign = 'center';
    x.font = `300 200px ${SERIF}`;
    x.fillText(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, W / 2, 360);
    x.font = `400 40px ${SERIF}`; x.globalAlpha = 0.7;
    x.fillText(now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 430);
    x.globalAlpha = 1;
    x.textAlign = 'left';
    let y = 760;
    for (const c of data.contact) {
      x.fillStyle = 'rgba(255,255,255,0.08)';
      x.beginPath(); x.roundRect(48, y - 70, W - 96, 132, 32); x.fill();
      x.fillStyle = 'rgba(243,231,214,0.6)'; x.font = `400 30px ${MONO}`;
      x.fillText(c.label.toLowerCase(), 84, y - 20);
      x.fillStyle = '#f3e7d6'; x.font = `400 34px ${MONO}`;
      x.fillText(c.text.length > 30 ? `${c.text.slice(0, 29)}…` : c.text, 84, y + 30);
      y += 160;
    }
  }, W, H);
  const m = desk.room.phoneScreen.material as unknown as { color: { setRGB(r: number, g: number, b: number): void } };
  m.color.setRGB(0.55, 0.55, 0.55);
}


export interface NowPlaying { title: string; artist: string; playing: boolean; index: number }

/** The tablet's screen, landscape: the song that is playing, and the queue beside it. */
export function drawTablet(desk: Desk, now: NowPlaying | null, queue: { title: string; artist: string }[] = []) {
  const W = 1600, H = 1080;
  const hues = [[30, 62], [205, 45], [150, 38], [8, 55], [270, 30]];
  const [hue, sat] = hues[(now?.index ?? 4) % hues.length];
  desk.paint(desk.room.tabletScreen, (x) => {
    // wallpaper: the song's colour, very dark, a soft glow behind the cover
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, `hsl(${hue} ${sat * 0.45}% 13%)`); g.addColorStop(1, '#0d0a0b');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const glowG = x.createRadialGradient(380, 470, 40, 380, 470, 560);
    glowG.addColorStop(0, `hsla(${hue} ${sat}% 50% / 0.35)`); glowG.addColorStop(1, 'transparent');
    x.fillStyle = glowG; x.fillRect(0, 0, W, H);
    // status bar
    const d = new Date();
    x.fillStyle = 'rgba(243,231,214,0.8)'; x.font = `500 34px ${MONO}`;
    x.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, 56, 64);
    x.fillRect(W - 120, 40, 60, 28); x.fillStyle = `hsl(${hue} ${sat * 0.45}% 13%)`; x.fillRect(W - 116, 44, 40, 20);
    // the cover: a record seen from above, in the song's colour
    const cx = 380, cy = 470, r = 260;
    const art = x.createRadialGradient(cx - 90, cy - 100, 20, cx, cy, r * 1.3);
    art.addColorStop(0, `hsl(${hue} ${sat}% 66%)`); art.addColorStop(1, `hsl(${hue} ${sat}% 22%)`);
    x.save(); x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 50; x.shadowOffsetY = 20;
    x.fillStyle = art; x.beginPath(); x.roundRect(cx - r, cy - r, r * 2, r * 2, 28); x.fill(); x.restore();
    x.strokeStyle = 'rgba(0,0,0,0.16)'; x.lineWidth = 3;
    for (let k = 60; k < r * 0.95; k += 22) { x.beginPath(); x.arc(cx, cy, k, 0, Math.PI * 2); x.stroke(); }
    x.fillStyle = 'rgba(243,231,214,0.85)'; x.beginPath(); x.arc(cx, cy, 46, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(0,0,0,0.6)'; x.beginPath(); x.arc(cx, cy, 8, 0, Math.PI * 2); x.fill();
    // title, artist, progress, controls under the cover
    x.textAlign = 'center';
    const title = now?.title ?? 'Nothing playing';
    x.fillStyle = '#f3e7d6'; x.font = `500 58px ${SERIF}`;
    x.fillText(title.length > 22 ? `${title.slice(0, 21)}…` : title, cx, 820);
    x.fillStyle = 'rgba(243,231,214,0.6)'; x.font = `400 40px ${SERIF}`;
    x.fillText(now?.artist ?? 'Pick a song', cx, 876);
    x.fillStyle = 'rgba(243,231,214,0.18)'; x.beginPath(); x.roundRect(cx - 250, 920, 500, 8, 4); x.fill();
    x.fillStyle = '#f3e7d6'; x.beginPath(); x.roundRect(cx - 250, 920, now?.playing ? 170 : 0, 8, 4); x.fill();
    const y = 1000;
    const tri = (px: number, dir: 1 | -1, s2: number) => { x.beginPath(); x.moveTo(px - dir * s2, y - s2); x.lineTo(px + dir * s2, y); x.lineTo(px - dir * s2, y + s2); x.closePath(); x.fill(); };
    tri(cx - 150, -1, 20); x.fillRect(cx - 178, y - 20, 6, 40);
    tri(cx + 150, 1, 20); x.fillRect(cx + 172, y - 20, 6, 40);
    if (now?.playing) { x.fillRect(cx - 22, y - 30, 14, 60); x.fillRect(cx + 8, y - 30, 14, 60); }
    else tri(cx + 6, 1, 30);
    // the queue on the right
    x.textAlign = 'left';
    const qx = 790;
    x.fillStyle = 'rgba(243,231,214,0.55)'; x.font = `400 36px ${SERIF}`;
    x.fillText('Up next', qx, 230);
    queue.forEach((q, i) => {
      const yy = 330 + i * 150;
      const cur = now && i === now.index;
      if (cur) { x.fillStyle = 'rgba(243,231,214,0.08)'; x.beginPath(); x.roundRect(qx - 30, yy - 70, W - qx - 30, 128, 22); x.fill(); }
      const [h2, s2] = hues[i % hues.length];
      const sw = x.createLinearGradient(qx, yy - 50, qx + 96, yy + 46);
      sw.addColorStop(0, `hsl(${h2} ${s2}% 60%)`); sw.addColorStop(1, `hsl(${h2} ${s2}% 26%)`);
      x.fillStyle = sw; x.beginPath(); x.roundRect(qx, yy - 50, 96, 96, 14); x.fill();
      x.fillStyle = cur ? '#ffb46b' : '#f3e7d6'; x.font = `500 46px ${SERIF}`;
      x.fillText(q.title, qx + 130, yy - 6);
      x.fillStyle = 'rgba(243,231,214,0.55)'; x.font = `400 34px ${SERIF}`;
      x.fillText(q.artist, qx + 130, yy + 38);
    });
  }, W, H);
  const m = desk.room.tabletScreen.material as unknown as { color: { setRGB(r: number, g: number, b: number): void } };
  m.color.setRGB(0.62, 0.62, 0.62);
}
