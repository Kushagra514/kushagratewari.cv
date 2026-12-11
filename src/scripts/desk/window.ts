// The window: rain on the glass, and behind it a city at night, out of focus.
// Every light outside is a soft disc (it is far beyond the focus); each drop on the glass is a small lens
// that shows a sharper, upside-down piece of the city, and some drops slide down leaving a trail.
import { ShaderMaterial, Vector2 } from 'three';

const frag = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uRain;     // 0 dry .. 1 pouring
uniform float uDim;      // 0 night .. 1 lights off (intro)
uniform vec2 uSize;      // window size in metres, for aspect
varying vec2 vUv;

float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }

// One layer of city lights: a grid where some cells hold a lit window, drawn as a disc of radius r.
vec3 lights(vec2 p, float cell, float r, float density, vec3 warm, vec3 cool, float yMax) {
  vec2 g = p / cell;
  vec2 id0 = floor(g);
  vec3 col = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = id0 + vec2(i, j);
    vec3 n = h3(id + cell * 17.);
    if (n.x > density) continue;
    vec2 c = (id + 0.5 + (n.yz - 0.5) * 0.6) * cell;
    if (c.y > yMax * (0.55 + 0.45 * h1(vec2(floor(c.x / (cell * 3.)), 7.)))) continue; // skyline: taller and shorter blocks
    float d = length(p - c);
    float disc = smoothstep(r, r * 0.82, d);                  // a bokeh disc with a soft rim
    disc *= 0.75 + 0.25 * smoothstep(r * 0.4, r, d);          // brighter edge, as real bokeh has
    float flick = 0.85 + 0.15 * sin(uTime * (0.3 + n.y) + n.z * 40.);
    vec3 tint = n.y < 0.82 ? warm : cool;
    col += tint * disc * (0.35 + 0.65 * n.z) * flick;
  }
  return col;
}

vec3 city(vec2 p, float blur) {
  // sky: deep blue at the top, a faint orange glow from the street below
  vec3 col = mix(vec3(0.05, 0.035, 0.07), vec3(0.012, 0.016, 0.04), smoothstep(0.0, 1.0, p.y));
  col += vec3(0.16, 0.07, 0.03) * smoothstep(0.55, -0.1, p.y) * 0.5;
  float r = 0.0045 + blur * 0.011;
  col += lights(p, 0.05, r * 1.1, 0.2, vec3(1.0, 0.62, 0.3), vec3(0.55, 0.75, 1.0), 0.62) * 0.55;
  col += lights(p + vec2(0.31, 0.0), 0.03, r * 0.75, 0.16, vec3(1.0, 0.72, 0.45), vec3(0.7, 0.8, 1.0), 0.45) * 0.35;
  // two street lamps, large and warm
  col += vec3(1.0, 0.55, 0.22) * smoothstep(0.09 + blur * 0.05, 0.0, length(p - vec2(0.25, 0.08))) * 0.6;
  col += vec3(1.0, 0.55, 0.22) * smoothstep(0.07 + blur * 0.05, 0.0, length(p - vec2(0.82, 0.04))) * 0.45;
  return col;
}

// Drops that stay where they landed. Returns (offset.xy, mask).
vec3 still(vec2 uv, float t) {
  vec2 g = uv * vec2(34., 34.);
  vec2 id = floor(g);
  vec2 gv = fract(g) - 0.5;
  vec3 n = h3(id);
  vec2 c = (n.xy - 0.5) * 0.7;
  float life = fract(t * 0.05 + n.z);              // each drop appears, then slowly dries
  float r = (0.12 + 0.18 * n.y) * smoothstep(1.0, 0.75, life) * smoothstep(0.0, 0.05, life);
  float d = length(gv - c);
  float m = smoothstep(r, r * 0.55, d) * step(n.x, 0.28 + uRain * 0.5);
  return vec3((gv - c) * m, m);
}

// Drops that slide: one per column, falling in jerks, with a trail of droplets above.
vec3 sliding(vec2 uv, float t, float scale) {
  vec2 a = vec2(6., 1.) * scale;
  vec2 g = uv * a;
  float col = floor(g.x);
  float n = h1(vec2(col, scale));
  g.y += t * (0.08 + 0.12 * n) + n * 7.;            // each column at its own speed
  vec2 id = floor(g);
  vec2 gv = fract(g) - 0.5;
  vec3 q = h3(id + scale * 13.);
  float x = (q.x - 0.5) * 0.6;
  float tt = fract(t * 0.3 + q.y);
  float y = -0.45 + 0.9 * (1.0 - (tt + sin(tt * 18.) * 0.04)); // jerky fall from top to bottom of the cell
  x += sin(gv.y * 9. + q.z * 6.) * 0.06;
  vec2 d = (gv - vec2(x, y)) / vec2(1., a.y / a.x * 6.);
  float m = smoothstep(0.065, 0.03, length(d));
  // trail
  float trailY = smoothstep(y, y + 0.45, gv.y) * step(y, gv.y);
  float tx = smoothstep(0.035, 0.0, abs(gv.x - x));
  vec2 tg = vec2(gv.x - x, fract((gv.y) * 10.) - 0.5);
  float droplets = smoothstep(0.08, 0.04, length(tg / vec2(1., 1.6))) * trailY * smoothstep(0.08, 0.0, abs(gv.x - x));
  float wet = tx * trailY * 0.35;
  float mask = (m + droplets * 0.7) * step(q.z, 0.35 + uRain * 0.6);
  return vec3(d * mask * 3., mask + wet * 0.0);
}

void main() {
  vec2 uv = vUv;
  vec2 p = vec2(uv.x * uSize.x / uSize.y, uv.y);
  float t = uTime;
  vec3 s1 = still(p, t);
  vec3 s2 = sliding(p, t, 1.0);
  vec3 s3 = sliding(p * 1.7 + 0.3, t, 1.6);
  vec2 off = s1.xy * 0.14 + (s2.xy + s3.xy) * 0.6;
  float drop = clamp(s1.z + s2.z + s3.z, 0., 1.);
  // inside a drop the city is sharper and flipped; outside it is a blur, as the eye focuses on the glass
  vec2 q = vec2(uv.x, uv.y) + vec2(off.x, -off.y) * 0.9;
  vec3 col = city(q, 1.0 - drop * 0.75);
  col *= 1.0 + drop * 0.6;
  col += vec3(0.05, 0.06, 0.08) * drop;
  // condensation: the lower glass is a little milky
  col += vec3(0.02, 0.022, 0.03) * smoothstep(0.5, 0.0, uv.y) * (1.0 - drop);
  col *= 1.0 - uDim * 0.6;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function windowMaterial(w: number, h: number) {
  return new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uRain: { value: 0.6 }, uDim: { value: 0 }, uSize: { value: new Vector2(w, h) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: frag,
  });
}
