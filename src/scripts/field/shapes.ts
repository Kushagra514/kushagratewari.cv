// Where each point settles once the field has "trained". Every cluster is drawn from what its project does.
import { Vector3 } from 'three';

export type Rand = () => number;

export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: Rand) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
const onSphere = (r: Rand, out: Vector3) => {
  const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  return out.set(s * Math.cos(th), u, s * Math.sin(th));
};

/** A shape writes local positions (about ±3 units) and says whether a point is a marked one (drawn warm). */
export type Shape = (r: Rand, out: Vector3) => number;

// RingBreaker: alerts grouped into rings: many small loops at random tilts, a few unringed strays.
export const rings: Shape = (r, out) => {
  const ring = Math.floor(r() * 18);
  const rr = rng(ring * 7919 + 3);
  if (r() < 0.12) { out.set(gauss(r) * 1.6, gauss(r) * 1.3, gauss(r) * 1.6); return 0; }
  const c = new Vector3(gauss(rr) * 1.5, gauss(rr) * 1.1, gauss(rr) * 1.5);
  const n = onSphere(rr, new Vector3());
  const a = new Vector3(1, 0, 0).cross(n).normalize();
  const b = n.clone().cross(a);
  const rad = 0.35 + rr() * 0.55;
  const th = r() * Math.PI * 2;
  out.copy(c).addScaledVector(a, Math.cos(th) * rad).addScaledVector(b, Math.sin(th) * rad);
  out.x += gauss(r) * 0.025; out.y += gauss(r) * 0.025; out.z += gauss(r) * 0.025;
  return ring === 4 ? 1 : 0;
};

// Downshift: a small dense student; a wide faint teacher; a thin stream of escalated queries between them.
export const cascade: Shape = (r, out) => {
  const k = r();
  if (k < 0.5) { onSphere(r, out).multiplyScalar(0.75 * Math.cbrt(r())); out.x -= 1.4; return 1; }
  if (k < 0.85) { onSphere(r, out).multiplyScalar(2.1 + gauss(r) * 0.05); out.x += 1.2; return 0; }
  const u = r();
  out.set(-0.7 + u * 1.9, Math.sin(u * Math.PI) * 0.6 + gauss(r) * 0.04, gauss(r) * 0.04);
  return 0;
};

// ClaimSight: a scanned bill: three pages, slightly fanned, with rows of line items.
export const pages: Shape = (r, out) => {
  const p = Math.floor(r() * 3);
  const row = Math.floor(r() * 22);
  const x = -1.4 + r() * 2.8 * (row % 5 === 0 ? 0.55 : 1);
  const y = 2 - row * 0.19;
  const ang = (p - 1) * 0.16;
  const z = (p - 1) * 0.35;
  out.set(x * Math.cos(ang) - z * Math.sin(ang), y + gauss(r) * 0.012, x * Math.sin(ang) + z * Math.cos(ang));
  return p === 1 && row > 18 ? 1 : 0;
};

// FreshCast: a year of demand as a ribbon, with gaps where the shelf was empty.
export const series: Shape = (r, out) => {
  let u = r();
  while ((u > 0.31 && u < 0.34) || (u > 0.62 && u < 0.66)) u = r();
  const x = -3 + u * 6;
  const y = Math.sin(u * Math.PI * 8) * 0.35 + Math.sin(u * Math.PI * 2) * 0.6;
  const w = r() * 1.2 - 0.6;
  out.set(x, y + gauss(r) * 0.03 + w * 0.15, w);
  return u > 0.9 ? 1 : 0;
};

// Encore: listening sessions as a spiral of tracks, the next one marked.
export const spiral: Shape = (r, out) => {
  const u = Math.pow(r(), 0.8);
  const th = u * Math.PI * 9;
  const rad = 0.25 + u * 2.3;
  out.set(Math.cos(th) * rad + gauss(r) * 0.05, (u - 0.5) * 1.6 + gauss(r) * 0.04, Math.sin(th) * rad + gauss(r) * 0.05);
  return u > 0.97 ? 1 : 0;
};

// TraceProof: the services of a shop and the calls between them; one service is the culprit.
const NODES = Array.from({ length: 11 }, (_, i) => {
  const r = rng(91 + i);
  return new Vector3(gauss(r) * 1.4, gauss(r) * 1.1, gauss(r) * 1.4);
});
const EDGES = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [4, 7], [5, 8], [6, 9], [7, 10], [8, 10], [0, 6], [4, 9]];
export const graph: Shape = (r, out) => {
  if (r() < 0.45) {
    const i = Math.floor(r() * NODES.length);
    onSphere(r, out).multiplyScalar(0.18 * Math.cbrt(r())).add(NODES[i]);
    return i === 7 ? 1 : 0;
  }
  const [a, b] = EDGES[Math.floor(r() * EDGES.length)];
  out.lerpVectors(NODES[a], NODES[b], r());
  out.x += gauss(r) * 0.02; out.y += gauss(r) * 0.02; out.z += gauss(r) * 0.02;
  return 0;
};

// The middle of it all: a soft core, for "about".
export const core: Shape = (r, out) => {
  onSphere(r, out).multiplyScalar(Math.pow(r(), 2.2) * 1.6);
  return r() < 0.08 ? 1 : 0;
};

/** The rest of the data: a wide, thin disc of dust that every cluster sits in. */
export const dust: Shape = (r, out) => {
  const rad = 4 + Math.pow(r(), 0.7) * 34;
  const th = r() * Math.PI * 2;
  out.set(Math.cos(th) * rad, gauss(r) * (1.2 + rad * 0.08), Math.sin(th) * rad);
  return 0;
};
