/*
 * SDF 字体: word → signed distance field → raymarched solid.
 *
 * wordField() rasterises a word on a canvas and runs an exact Euclidean distance transform on it (Felzenszwalb &
 * Huttenlocher, with the anti-aliased edge treatment of tiny-sdf). The shader lifts that 2D field into 3D.
 */

/** world size covered by the field texture, and its resolution */
export const FIELD_W = 6.4
export const FIELD_H = 3.2
export const TEX_W = 640
export const TEX_H = 320

const INF = 1e20

function edt1d(grid: Float64Array, offset: number, stride: number, n: number, f: Float64Array, v: Uint16Array, z: Float64Array) {
  v[0] = 0
  z[0] = -INF
  z[1] = INF
  f[0] = grid[offset]
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = grid[offset + q * stride]
    const q2 = q * q
    do {
      const r = v[k]
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = INF
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const r = v[k]
    grid[offset + q * stride] = f[r] + (q - r) * (q - r)
  }
}

function edt(g: Float64Array, w: number, h: number) {
  const n = Math.max(w, h)
  const f = new Float64Array(n)
  const v = new Uint16Array(n)
  const z = new Float64Array(n + 1)
  for (let x = 0; x < w; x++) edt1d(g, x, w, h, f, v, z)
  for (let y = 0; y < h; y++) edt1d(g, y * w, 1, w, f, v, z)
}

const FONT = '"SF Pro Display", "Inter", "Helvetica Neue", "Arial Black", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif'

let canvas: HTMLCanvasElement | null = null
const N = TEX_W * TEX_H

/** distance field of whatever is on the canvas, world units, bottom row first, written to every 4th float of `out` */
function measure(g: CanvasRenderingContext2D, out: Float32Array, channel: number) {
  const img = g.getImageData(0, 0, TEX_W, TEX_H).data
  const outer = new Float64Array(N).fill(INF)
  const inner = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    const a = img[i * 4 + 3] / 255
    if (a === 0) continue
    if (a === 1) {
      outer[i] = 0
      inner[i] = INF
    } else {
      const d = 0.5 - a
      outer[i] = d > 0 ? d * d : 0
      inner[i] = d < 0 ? d * d : 0
    }
  }
  edt(outer, TEX_W, TEX_H)
  edt(inner, TEX_W, TEX_H)
  const unit = FIELD_W / TEX_W
  for (let y = 0; y < TEX_H; y++)
    for (let x = 0; x < TEX_W; x++) {
      const i = y * TEX_W + x
      out[((TEX_H - 1 - y) * TEX_W + x) * 4 + channel] = Math.min(9, (Math.sqrt(outer[i]) - Math.sqrt(inner[i])) * unit)
    }
}

/** box blur of one channel, `passes` times (three passes ≈ a Gaussian) */
function blur(f: Float32Array, channel: number, radius: number, passes: number) {
  const line = new Float32Array(Math.max(TEX_W, TEX_H))
  const run = (start: number, stride: number, n: number) => {
    let sum = 0
    const at = (i: number) => f[start + Math.min(n - 1, Math.max(0, i)) * stride]
    for (let i = -radius; i <= radius; i++) sum += at(i)
    for (let i = 0; i < n; i++) {
      line[i] = sum / (radius * 2 + 1)
      sum += at(i + radius + 1) - at(i - radius)
    }
    for (let i = 0; i < n; i++) f[start + i * stride] = line[i]
  }
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < TEX_H; y++) run(y * TEX_W * 4 + channel, 4, TEX_W)
    for (let x = 0; x < TEX_W; x++) run(x * 4 + channel, TEX_W * 4, TEX_H)
  }
}

/** lets paint run down from the lower edges of whatever is on the canvas */
function drawDrips(g: CanvasRenderingContext2D) {
  const img = g.getImageData(0, 0, TEX_W, TEX_H).data
  const ink = (x: number, y: number) => y >= 0 && y < TEX_H && x >= 0 && x < TEX_W && img[(y * TEX_W + x) * 4 + 3] > 127
  const hash = (n: number) => {
    const v = Math.sin(n * 78.233 + 11.7) * 43758.5453
    return v - Math.floor(v)
  }
  for (let x = 14, k = 0; x < TEX_W - 14; k++) {
    const half = 4.5 + hash(k) * 4.5
    // lower edges in this column, lowest first; now and then pick one further up
    const edges: number[] = []
    for (let y = TEX_H - 1; y > 0; y--) if (ink(x, y) && !ink(x, y + 1)) edges.push(y)
    if (edges.length) {
      const y = edges[hash(k + 50) < 0.72 ? 0 : Math.floor(hash(k + 90) * edges.length)]
      const len = 16 + hash(k + 20) ** 1.6 * 78
      const flare = half * 2.6
      const top = y - 5
      g.beginPath()
      g.moveTo(x - flare, top)
      g.bezierCurveTo(x - half, top + 6, x - half * 0.72, top + 16, x - half * 0.66, y + len * 0.7)
      g.lineTo(x - half * 0.66, y + len)
      g.lineTo(x + half * 0.66, y + len)
      g.lineTo(x + half * 0.66, y + len * 0.7)
      g.bezierCurveTo(x + half * 0.72, top + 16, x + half, top + 6, x + flare, top)
      g.fill()
      g.beginPath()
      g.arc(x, y + len, half, 0, Math.PI * 2)
      g.fill()
    }
    x += Math.round(17 + hash(k + 7) * 20)
  }
}

/**
 * Three signed distances (world units, negative inside) per texel:
 *   r — the word · g — the word with paint running off it · b — the word blurred, whose rounded ridges inflate well
 */
export function wordField(word: string, out: Float32Array) {
  canvas ??= document.createElement('canvas')
  canvas.width = TEX_W
  canvas.height = TEX_H
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  g.clearRect(0, 0, TEX_W, TEX_H)
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.font = `900 200px ${FONT}`
  let m = g.measureText(word)
  const w0 = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 1
  const h0 = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 1
  // leave a margin: drips and bulges need real distances around the word
  const px = Math.min((200 * TEX_W * 0.87) / w0, (200 * TEX_H * 0.56) / h0)
  g.font = `900 ${px}px ${FONT}`
  m = g.measureText(word)
  g.fillStyle = '#000'
  g.fillText(
    word,
    TEX_W / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
    TEX_H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
  )
  measure(g, out, 0)
  for (let i = 0; i < N; i++) out[i * 4 + 2] = out[i * 4]
  drawDrips(g)
  measure(g, out, 1)
  // one-pixel smoothing hides the anti-aliasing noise that would show up as streaks on the side walls
  blur(out, 0, 1, 2)
  blur(out, 1, 1, 3)
  blur(out, 2, 4, 3)
}

export const SDF_VERT = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

export const SDF_FRAG = /* glsl */ `
precision highp float;
varying vec2 vNdc;
uniform sampler2D tA;
uniform sampler2D tB;
uniform float uMorph;      // 0 word A … 1 word B
uniform float uPuff;       // weights of the looks; plain extrusion is what is left
uniform float uMelt;
uniform float uSlice;
uniform float uTime;
uniform float uYaw;
uniform float uPx;         // world size of a pixel at distance 1
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uCam;
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uChrome;
uniform vec3 uBgTop;
uniform vec3 uBgLow;

const vec2 EXT = vec2(${(FIELD_W / 2).toFixed(2)}, ${(FIELD_H / 2).toFixed(2)});
const float FLOOR = -1.2;

float hash(float n) { return fract(sin(n * 91.17) * 43758.5453); }
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

/** 2D distance to the current word */
float word(vec2 p) {
  vec2 q = clamp(p, -EXT * 0.985, EXT * 0.985);
  vec2 uv = q / (EXT * 2.0) + 0.5;
  vec3 f;
  if (uMorph < 0.001) f = textureLod(tA, uv, 0.0).rgb;
  else if (uMorph > 0.999) f = textureLod(tB, uv, 0.0).rgb;
  else {
    float w = sin(3.14159 * uMorph);
    vec2 wob = vec2(sin(p.y * 5.0 + uTime * 3.0), cos(p.x * 4.0 - uTime * 2.6)) * 0.02 * w;
    f = mix(textureLod(tA, uv + wob, 0.0).rgb, textureLod(tB, uv + wob, 0.0).rgb, uMorph) - 0.05 * w;
  }
  // blending towards the dripping field makes the drips grow out of the edge, tip last
  float d = mix(mix(f.r, f.b - 0.012, uPuff), f.g, 1.0 - pow(1.0 - uMelt, 2.2));
  return d + length(p - q);
}

float map(vec3 p) {
  float cut = -1.0;
  if (uSlice > 0.001) {
    // horizontal slabs, each sliding and turning on its own
    const float N = 6.0;                         // slabs per unit
    float id = floor(p.y * N);
    float ph = id * 0.36 - uTime * 1.1;
    float a = sin(ph) * 0.2 * uSlice;
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    p.x += sin(ph * 0.7 + 1.3) * 0.1 * uSlice;
    cut = abs(fract(p.y * N) - 0.5) / N - (0.5 - 0.11 * uSlice) / N;
  }
  float d2 = word(p.xy);
  // one rounded extrusion does for all looks: fat radius and no depth = balloon, thin radius and depth = block
  float r = mix(0.028, 0.2, uPuff);
  r = mix(r, 0.075, uMelt);
  float h = mix(0.27, 0.05, uPuff);
  h = mix(h, 0.15, uMelt);
  if (uPuff > 0.001) r += 0.012 * sin(uTime * 1.7 + p.x * 1.2) * uPuff;
  vec2 w = vec2(d2 + r, abs(p.z) - h);
  float d = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - r;
  d = max(d, cut);
  if (uMelt > 0.001) {
    // the puddle it all runs into
    float edge = 0.95 + 0.13 * sin(p.x * 2.7 + 1.0) + 0.08 * sin(p.x * 5.1 + p.z * 4.0);
    float f = (length(p.xz * vec2(0.37, 1.3)) - edge * uMelt) * 0.6;
    vec2 q = vec2(f + 0.05, abs(p.y - FLOOR));
    float pool = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - 0.05 * uMelt;
    d = max(smin(d, pool, 0.14), FLOOR - p.y);
  }
  return d;
}

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}

vec2 box(vec3 ro, vec3 rd, vec3 c, vec3 b) {
  vec3 m = 1.0 / rd;
  vec3 n = m * (ro - c);
  vec3 k = abs(m) * b;
  vec3 a = -n - k, z = -n + k;
  return vec2(max(max(a.x, a.y), a.z), min(min(z.x, z.y), z.z));
}

/** the photo studio the letters mirror: a cream room with softboxes */
vec3 studio(vec3 r) {
  vec3 c = mix(uBgLow * 0.62, uBgTop * 1.0, smoothstep(-0.5, 0.7, r.y));
  float top = smoothstep(0.55, 0.72, r.y) * (1.0 - smoothstep(0.55, 0.75, abs(r.x)));
  float side = smoothstep(0.62, 0.70, -r.x) * smoothstep(-0.25, -0.1, r.y) * (1.0 - smoothstep(0.5, 0.62, r.y));
  float dark = smoothstep(0.55, 0.75, r.x) * smoothstep(-0.6, 0.0, r.y);
  c = mix(c, c * 0.35, dark * 0.8);
  c *= 1.0 - 0.45 * smoothstep(0.1, 0.0, abs(r.y + 0.08)) * uChrome;
  return c + vec3(1.0, 0.98, 0.95) * (top * 1.5 + side * 1.1);
}

vec3 rotY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }

vec3 shade(vec3 p, vec3 rd, float t, vec3 L) {
  vec3 n = normalAt(p, max(0.011, t * uPx));
  float ao = clamp(0.35 + 0.65 * map(p + n * 0.16) / 0.16, 0.0, 1.0) * clamp(0.5 + 0.5 * map(p + n * 0.45) / 0.45, 0.0, 1.0);
  float dif = max(dot(n, L), 0.0);
  float wrap = dif * 0.7 + 0.3 * max(dot(n, L) * 0.5 + 0.5, 0.0);
  vec3 base = mix(uColA, uColB, smoothstep(-2.4, 2.4, p.x + p.y * 0.8));
  // reflections stay put while the word turns: look them up in the camera's frame
  vec3 r = rotY(reflect(rd, n), -uYaw);
  float f = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  vec3 env = studio(r);
  vec3 plastic = base * (wrap * 1.15 + 0.30 + 0.16 * max(-n.y, 0.0)) * mix(vec3(1.0), base + 0.35, 0.35);
  plastic = plastic * ao + env * (0.045 + 0.6 * f) * (0.4 + 0.6 * ao);
  vec3 chrome = pow(env, vec3(1.35)) * mix(vec3(1.0), base * 1.5, 0.5) * (0.45 + 0.55 * ao);
  return mix(plastic, chrome, uChrome);
}

void main() {
  vec4 v = uInvProj * vec4(vNdc, 1.0, 1.0);
  vec3 rd = normalize(mat3(uCamWorld) * (v.xyz / v.w));
  vec3 ro = uCam;
  vec3 L = normalize(rotY(vec3(-0.45, 0.85, 0.62), uYaw));

  vec3 bg = mix(uBgLow, uBgTop, smoothstep(-0.75, 0.9, vNdc.y));
  vec3 col = bg;

  // floor: only a shadow on the backdrop
  if (rd.y < 0.0) {
    float tf = (FLOOR - ro.y) / rd.y;
    vec3 p = ro + rd * tf;
    if (dot(p.xz, p.xz) < 40.0) {
      float sh = 1.0;
      vec2 b = box(p, L, vec3(0.0, -0.05, 0.0), vec3(3.3, 1.5, 0.6));
      if (b.x < b.y && b.y > 0.0) {
        float t = max(b.x, 0.02);
        for (int i = 0; i < 26; i++) {
          float d = map(p + L * t);
          sh = min(sh, 5.5 * d / t + 0.12);
          t += clamp(d * 0.8, 0.03, 0.3);
          if (sh < 0.02 || t > b.y) break;
        }
        sh = clamp(sh, 0.0, 1.0);
        sh = sh * sh * (3.0 - 2.0 * sh);
      }
      float contact = clamp(map(p + vec3(0.0, 0.02, 0.0)) / 0.5, 0.0, 1.0);
      float fade = 1.0 - smoothstep(3.0, 6.0, length(p.xz));
      vec3 tint = mix(uColA, vec3(0.35, 0.3, 0.3), 0.55 + 0.3 * uChrome);
      col *= mix(vec3(1.0), mix(tint, vec3(1.0), 0.42), (1.0 - sh) * 0.75 * fade);
      col *= mix(0.72, 1.0, mix(1.0, contact, fade));
    }
  }

  vec2 b = box(ro, rd, vec3(0.0, -0.05, 0.0), vec3(3.4, 1.55, 0.95 + 1.4 * uSlice));
  if (b.x < b.y && b.y > 0.0) {
    float t = max(b.x, 0.0);
    float k = mix(0.9, 0.55, uSlice);   // warped space: shorter steps
    float best = 1e3, tb = t;
    bool hit = false;
    for (int i = 0; i < 96; i++) {
      float d = map(ro + rd * t);
      float px = t * uPx;
      if (d < px * 0.35) { hit = true; break; }
      if (d / px < best) { best = d / px; tb = t; }
      t += d * k;
      if (t > b.y) break;
    }
    // rays that miss by less than a pixel still get part of the surface they grazed: a smooth outline
    if (!hit) t = tb;
    float cov = hit ? 1.0 : clamp(1.15 - best, 0.0, 1.0);
    if (cov > 0.0) col = mix(col, shade(ro + rd * t, rd, t, L), cov);
  }
  col = col / (1.0 + max(col - 0.85, 0.0) * 0.55);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`
