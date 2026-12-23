/** GLSL helpers shared by the newer effects (explicit-LOD reads, noise, Voronoi, outline tests) */
export const FX_COMMON = /* glsl */ `
#define PI 3.14159265
#define TAU 6.28318531
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.07 + 19.7; a *= 0.5; }
  return s / 0.9375;
}
vec4 sceneT(vec2 px) { return textureLod(tScene, px / uRes, 0.0); }
vec3 toS(vec3 c) {
  c *= uExposure;
  c = c / (1.0 + c * 0.12);
  return clamp(linearToSrgb(c), 0.0, 1.0);
}
vec4 nrmT(vec2 px) { return textureLod(tNormal, px / uRes, 0.0); }
float depthL(vec2 px) {
  float d = textureLod(tDepth, px / uRes, 0.0).r;
  if (uOrtho > 0.5) return uNear + d * (uFar - uNear);
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}
/** hue family, steady under changing light: 0–11 hues, 12 light neutral, 13 dark */
float familyOf(vec3 c) {
  float mx = max(c.r, max(c.g, c.b));
  float ch = mx - min(c.r, min(c.g, c.b));
  if (mx < 0.13) return 13.0;
  if (ch < 0.17 * mx + 0.02) return mx < 0.34 ? 13.0 : 12.0;
  float h;
  if (mx == c.r) h = mod((c.g - c.b) / ch, 6.0);
  else if (mx == c.g) h = (c.b - c.r) / ch + 2.0;
  else h = (c.r - c.g) / ch + 4.0;
  return mod(floor(h * 2.0 + 0.5), 12.0);
}
/** Voronoi: xy = nearest site, z = distance to the cell's border, w = random per cell (all in cell units) */
vec4 voronoi(vec2 p) {
  vec2 n = floor(p), f = fract(p), mg = vec2(0.0), mr = vec2(0.0);
  float md = 8.0;
  for (int k = 0; k < 9; k++) {
    vec2 g = vec2(float(k % 3) - 1.0, float(k / 3) - 1.0);
    vec2 o = 0.12 + 0.76 * vec2(hash12(n + g), hash12(n + g + 37.2));
    vec2 r = g + o - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  float b = 8.0;
  for (int k = 0; k < 25; k++) {
    vec2 g = mg + vec2(float(k % 5) - 2.0, float(k / 5) - 2.0);
    vec2 o = 0.12 + 0.76 * vec2(hash12(n + g), hash12(n + g + 37.2));
    vec2 r = g + o - f;
    vec2 e = r - mr;
    if (dot(e, e) > 1e-5) b = min(b, dot(0.5 * (mr + r), normalize(e)));
  }
  return vec4(p + mr, b, hash12(n + mg + 91.7));
}
/** outline test at radius r (device px): x = silhouettes and depth steps, y = creases and colour borders */
vec2 outline(vec2 px, float r) {
  vec4 n0 = nrmT(px);
  vec3 c0 = toS(sceneT(px).rgb);
  float d0 = depthL(px), s = 0.0, c = 0.0;
  vec3 v0 = n0.rgb * 2.0 - 1.0;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.7853982;
    vec2 q = px + vec2(cos(a), sin(a)) * r;
    vec4 nk = nrmT(q);
    s = max(s, abs(nk.a - n0.a));
    if (nk.a > 0.5 && n0.a > 0.5) {
      s = max(s, smoothstep(0.02, 0.05, abs(depthL(q) - d0) / d0));
      vec3 vk = nk.rgb * 2.0 - 1.0;
      c = max(c, smoothstep(0.25, 0.6, 1.0 - dot(vk, v0)));
      vec3 dc = abs(toS(sceneT(q).rgb) - c0);
      c = max(c, smoothstep(0.16, 0.34, max(dc.r, max(dc.g, dc.b))));
    }
  }
  return vec2(s, c);
}
`

export const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
