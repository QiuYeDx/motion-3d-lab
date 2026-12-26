import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{r as i}from"./index-BFwfr_Xp.js";import{Dn as a,Dt as o,E as s,Ht as c,M as l,On as u,Ot as d,P as f,Qt as p,Rt as m,T as h,Tt as g,Vt as _,Wt as v,_t as y,at as ee,et as b,ft as x,h as S,in as C,it as w,jn as T,k as E,nn as te,rn as D,u as O,yt as k,z as ne}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as A}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as j}from"./iso-CZs2huui.js";import{t as M}from"./Seg-CSJd-HoZ.js";import{t as N}from"./PerformanceMonitor-rp4LGGht.js";import{t as P}from"./GPUComputationRenderer-8S3sqg1g.js";var F=e(t(),1),I=`
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float lifeOf(vec2 uv) { return mix(5.5, 9.5, hash12(uv * 517.31 + 3.7)); }
`,L=`
uniform float uDt, uTime, uTurb, uPS;
uniform vec3 uPtr, uPtrVel;
${I}

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
void snoiseGrad(vec3 v, out vec3 gradient) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  vec4 m2 = m * m;
  vec4 m4 = m2 * m2;
  vec4 pdotx = vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3));
  vec4 temp = m2 * m * pdotx;
  gradient = -8.0 * (temp.x * x0 + temp.y * x1 + temp.z * x2 + temp.w * x3);
  gradient += m4.x * p0 + m4.y * p1 + m4.z * p2 + m4.w * p3;
  gradient *= 105.0;
}
vec3 curl(vec3 p) {
  vec3 g1, g2, g3;
  snoiseGrad(p, g1);
  snoiseGrad(p + vec3(31.416, -47.853, 12.793), g2);
  snoiseGrad(p + vec3(-23.17, 19.31, 73.41), g3);
  return vec3(g3.y - g2.z, g1.z - g3.x, g2.x - g1.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 p = texture2D(texturePosition, uv);
  vec4 v = texture2D(textureVelocity, uv);
  if (p.w < 0.0 || p.w > lifeOf(uv) || p.y > 8.5) {
    gl_FragColor = vec4(0.0, 0.6, 0.0, 0.0);
    return;
  }
  vec3 pos = p.xyz;
  float h = max(pos.y, 0.0);
  // laminar right above the tips, turbulent higher up (like a real incense plume)
  float tb = smoothstep(0.35, 2.8, h);
  vec3 q = pos * vec3(0.62, 0.42, 0.62) + vec3(0.0, -uTime * 0.3, uTime * 0.06);
  vec3 field = vec3(0.0, mix(0.95, 0.4, smoothstep(0.0, 5.5, h)), 0.0);
  field += curl(q) * (0.035 + tb * 0.36 * uTurb);
  float sway = smoothstep(0.3, 3.2, h);
  field.x += (sin(uTime * 0.21 + h * 0.55) * 0.15 + sin(uTime * 0.13 + h * 1.3) * 0.05) * sway;
  field.z += sin(uTime * 0.17 + h * 0.4 + 1.3) * 0.07 * sway;
  // the plume entrains air and widens as it rises
  field.xz += pos.xz * 0.06 * tb;
  vec3 nv = mix(field, v.xyz, exp(-1.5 * uDt));

  // pointer: drag the smoke along with the cursor and spin it around
  vec3 d = pos - uPtr;
  float r2 = dot(d.xy, d.xy) + d.z * d.z * 0.35;
  float fall = exp(-r2 / 0.6) * uPS;
  float sp = length(uPtrVel);
  vec3 swirl = vec3(-d.y, d.x, 0.0) * sp * 0.9;
  nv += ((uPtrVel * 1.25 - nv) * min(1.0, uDt * 7.0) + swirl * uDt * 2.0) * fall;
  float s = length(nv);
  if (s > 6.0) nv *= 6.0 / s;
  gl_FragColor = vec4(nv, 0.0);
}
`,R=`
uniform float uDt, uTime;
${I}
vec3 spawn(vec2 uv) {
  float a = hash12(uv * 913.1 + uTime * 1.31);
  float b = hash12(uv * 271.7 - uTime * 0.77 + 5.1);
  float c = hash12(uv * 631.9 + uTime * 0.53 + 9.3);
  vec3 tip = a < 0.34 ? vec3(-0.13, 0.0, 0.05) : a < 0.67 ? vec3(0.0, 0.07, -0.05) : vec3(0.12, -0.03, 0.06);
  float th = b * 6.2831853;
  float r = 0.022 * sqrt(c);
  return tip + vec3(cos(th) * r, 0.0, sin(th) * r);
}
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 p = texture2D(texturePosition, uv);
  vec4 v = texture2D(textureVelocity, uv);
  if (p.w < 0.0) {
    float a = p.w + uDt;
    gl_FragColor = vec4(a >= 0.0 ? spawn(uv) : p.xyz, a);
    return;
  }
  if (p.w > lifeOf(uv) || p.y > 8.5) {
    gl_FragColor = vec4(spawn(uv), 0.0);
    return;
  }
  gl_FragColor = vec4(p.xyz + v.xyz * uDt, p.w + uDt);
}
`,z=`
uniform sampler2D tPos;
uniform float uSizeK, uDensity;
${I}
bool particle(vec2 uv, out vec3 p, out float size, out float a, out float h1) {
  vec4 P = texture2D(tPos, uv);
  h1 = hash12(uv * 91.7 + 1.3);
  p = P.xyz;
  if (P.w <= 0.0) { size = 0.0; a = 0.0; return false; }
  float t = P.w / lifeOf(uv);
  size = mix(0.035, 0.74, pow(t, 0.8)) * (0.6 + 0.8 * h1) * uSizeK;
  a = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.5, 1.0, t)) * smoothstep(8.5, 6.5, p.y);
  a *= 0.0035 / (0.003 + size * size) * uDensity;
  return true;
}
`,re=`
uniform mat4 uLightVP;
uniform float uLScale;
varying float vD, vA;
${z}
void main() {
  vec3 p; float size, a, h1;
  if (!particle(position.xy, p, size, a, h1)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vD = 0.0; return; }
  vec4 c = uLightVP * vec4(p, 1.0);
  gl_Position = c;
  vD = c.z * 0.5 + 0.5;
  vA = a;
  gl_PointSize = max(1.0, size * uLScale);
}
`,ie=`
uniform float uBase;
varying float vD, vA;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c);
  if (d2 > 1.0) discard;
  float m = exp(-d2 * 2.6) * vA;
  vec4 s = (uBase + vec4(1.0, 2.0, 3.0, 4.0)) / 8.0;
  vec4 w = 1.0 - smoothstep(s - 0.07, s + 0.07, vec4(vD));
  gl_FragColor = w * m;
}
`,ae=`
uniform sampler2D tL0, tL1;
uniform mat4 uLightVP;
uniform float uScale, uExt, uKeyI, uG, uInk;
uniform vec3 uL, uKey, uAmbLo, uAmbHi, uCam;
varying vec3 vCol;
varying float vA, vRot, vTile;
${z}
float sliceAt(vec4 A, vec4 B, float f) {
  vec4 wA = max(vec4(0.0), 1.0 - abs(f - vec4(0.0, 1.0, 2.0, 3.0)));
  vec4 wB = max(vec4(0.0), 1.0 - abs(f - vec4(4.0, 5.0, 6.0, 7.0)));
  return dot(A, wA) + dot(B, wB);
}
void main() {
  vec3 p; float size, a, h1;
  if (!particle(position.xy, p, size, a, h1)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vCol = vec3(0.0); vRot = 0.0; vTile = 0.0; return; }
  vec3 l = (uLightVP * vec4(p, 1.0)).xyz * 0.5 + 0.5;
  vec4 A = texture2D(tL0, l.xy);
  vec4 B = texture2D(tL1, l.xy);
  float tau = sliceAt(A, B, l.z * 8.0 - 1.0) * uExt;
  float T = exp(-tau);
  vec3 V = normalize(uCam - p);
  float ct = dot(-uL, V);
  float g = uG;
  // Henyey-Greenstein, normalised so its forward peak is 1
  float hg = (1.0 - g) * (1.0 - g) * (1.0 - g) / pow(1.0 + g * g - 2.0 * g * ct, 1.5);
  float phase = 0.3 + 1.0 * hg;
  vec3 amb = mix(uAmbLo, uAmbHi, smoothstep(0.0, 6.0, p.y)) * (0.3 + 0.7 * exp(-tau * 0.3));
  vec3 lit = uKey * (T * phase * uKeyI) + amb;
  // ink: shadowed smoke is dense ink, lit smoke thins out toward the paper
  float lum = dot(lit, vec3(0.3, 0.55, 0.15));
  vCol = lit;
  vA = a * mix(1.0, clamp(1.0 - lum * 0.45, 0.22, 0.8), uInk);
  vRot = h1 * 6.2831853;
  vTile = floor(fract(h1 * 7.31) * 4.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * uScale / -mv.z;
}
`,oe=`
uniform sampler2D tSprite;
uniform float uInk;
uniform vec3 uInkCol;
varying vec3 vCol;
varying float vA, vRot, vTile;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float cs = cos(vRot), sn = sin(vRot);
  c = mat2(cs, sn, -sn, cs) * c;
  vec2 tuv = (clamp(c, -0.5, 0.5) + 0.5 + vec2(mod(vTile, 2.0), floor(vTile / 2.0))) * 0.5;
  float m = texture2D(tSprite, tuv).r * (1.0 - smoothstep(0.16, 0.25, dot(c, c)));
  float a = m * vA;
  vec3 col = mix(vCol, uInkCol, uInk);
  gl_FragColor = vec4(col * a, a);
}
`,se=`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,ce=`
uniform sampler2D tSmoke;
uniform vec3 uBg0, uBg1, uGlowCol;
uniform vec2 uLightUV, uBaseUV;
uniform float uGlowI, uAspect, uRays, uInk, uTime, uReady;
varying vec2 vUv;
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float glowAt(vec2 uv) {
  vec2 d = (uv - uLightUV) * vec2(uAspect, 1.0);
  float r2 = dot(d, d);
  return exp(-r2 * 7.0) * 0.6 + 0.12 / (1.0 + r2 * 10.0);
}
void main() {
  vec2 uv = vUv;
  vec3 bg = mix(uBg1, uBg0, smoothstep(0.0, 1.0, uv.y));
  // a soft pool of light on the table under the censer
  vec2 bd = (uv - uBaseUV) * vec2(uAspect * 0.55, 2.4);
  bg += uGlowCol * exp(-dot(bd, bd) * 3.0) * 0.05 * (1.0 - uInk);
  bg += uGlowCol * glowAt(uv) * uGlowI;
  vec2 vd = (uv - 0.5) * vec2(uAspect, 1.0);
  bg *= mix(1.0 - dot(vd, vd) * 0.35, 1.0 - dot(vd, vd) * 0.08, uInk);
  // paper fibres in ink mode
  float grain = h12(floor(uv * vec2(uAspect, 1.0) * 900.0)) - 0.5;
  bg += grain * mix(0.006, 0.03, uInk);

  vec4 s = textureLod(tSmoke, uv, 0.0) * uReady;
  vec3 col = bg * (1.0 - s.a) + s.rgb;

  // light shafts: march toward the light, the glow is blocked wherever smoke is dense
  if (uRays > 0.001) {
    vec2 dl = uLightUV - uv;
    vec2 stp = dl * (0.85 / float(RAY_STEPS));
    vec2 q = uv + stp * h12(uv * 1777.0 + uTime);
    float acc = 0.0;
    float w = 1.0;
    for (int i = 0; i < RAY_STEPS; i++) {
      float a = textureLod(tSmoke, q, 0.0).a * uReady;
      acc += glowAt(q) * (1.0 - min(1.0, a * 2.2)) * w;
      w *= 0.94;
      q += stp;
    }
    col += uGlowCol * acc * uRays * (1.0 / float(RAY_STEPS)) * (1.0 - s.a * 0.6);
  }
  gl_FragColor = vec4(col, 1.0);
}
`,le=`
varying vec3 vN, vP;
void main() {
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`,ue=`
uniform vec3 uL, uKey, uBase, uCamW, uInkCol;
uniform float uInk, uKeyI;
varying vec3 vN, vP;
void main() {
  vec3 n = normalize(vN);
  vec3 V = normalize(uCamW - vP);
  float nl = max(dot(n, uL), 0.0);
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  vec3 H = normalize(uL + V);
  float spec = pow(max(dot(n, H), 0.0), 40.0);
  vec3 c = uBase * (0.18 + nl * 0.9 * uKeyI) + uKey * (spec * 0.5 * uKeyI + rim * 0.12);
  vec3 ink = uInkCol * (0.9 + nl * 0.25) + rim * 0.08;
  gl_FragColor = vec4(mix(c, ink, uInk), 1.0);
}
`,de=`
uniform float uScale, uTime;
attribute float aSeed;
varying float vF;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vF = 0.75 + 0.25 * sin(uTime * (2.0 + aSeed) + aSeed * 9.0) * sin(uTime * 3.7 + aSeed * 3.0);
  gl_PointSize = 0.28 * uScale / -mv.z;
}
`,fe=`
uniform float uInk;
varying float vF;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c);
  if (d2 > 1.0) discard;
  float core = exp(-d2 * 60.0);
  float halo = exp(-d2 * 6.0) * 0.35;
  // dark themes: additive glow (alpha 0); ink: a small deep-red ember painted over the paper
  vec3 glow = vec3(1.0, 0.42, 0.12) * (core * 2.0 + halo);
  vec3 ink = vec3(0.7, 0.12, 0.08) * core * 1.4;
  gl_FragColor = vec4(mix(glow, ink, uInk) * vF, clamp(core * 1.4, 0.0, 1.0) * vF * uInk);
}
`,B=n(),V=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,H=V?144:192,U=H*H,W=V?192:256,pe=V?14:24,G=2.3,K=11,q=40,J=new u(0,3.1,0),Y=4.4,me=[[-.13,0,.05],[0,.07,-.05],[.12,-.03,.06]],X=e=>{let t=parseInt(e.slice(1),16);return[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255]},Z=[{key:`side`,zh:`侧光`,en:`Side light`,dir:[1,.32,.38],keyI:2.3,glowI:.42,rays:.9,g:.45},{key:`back`,zh:`逆光`,en:`Back light`,dir:[.18,.28,-1],keyI:1.2,glowI:.55,rays:.9,g:.62},{key:`top`,zh:`顶光`,en:`Top light`,dir:[.15,1,.22],keyI:2.1,glowI:.38,rays:.8,g:.45}],Q=[{key:`ash`,zh:`烟灰`,bg0:`#101117`,bg1:`#060609`,keyCol:`#ffeedd`,ambLo:`#2e3038`,ambHi:`#343a48`,glow:`#ffdcb0`,base:`#5b4632`,stick:`#5a2a1a`,rays:1,glowMul:1,ink:0},{key:`neon`,zh:`霓虹`,bg0:`#0d0718`,bg1:`#05030a`,keyCol:`#ff3fae`,ambLo:`#0a5a8a`,ambHi:`#3a1f9a`,glow:`#ff58c0`,base:`#3a2a52`,stick:`#3a1a40`,rays:.8,glowMul:.45,ink:0},{key:`ink`,zh:`水墨`,bg0:`#f3ede2`,bg1:`#e7ddcb`,keyCol:`#ffffff`,ambLo:`#4a4a4a`,ambHi:`#6a6a6a`,glow:`#fff6e6`,base:`#2a2622`,stick:`#2a1a14`,rays:0,glowMul:.25,ink:1}],$=[{value:0,label:`淡`,k:.55},{value:1,label:`中`,k:1},{value:2,label:`浓`,k:1.7}],he=[`L`,`bg0`,`bg1`,`key`,`ambLo`,`ambHi`,`glow`,`base`,`stick`],ge=[`keyI`,`glowI`,`rays`,`g`,`ink`,`dens`];function _e(e,t,n){let r=Z[e],i=Q[t],a=new u(...r.dir).normalize();return{L:[a.x,a.y,a.z],keyI:r.keyI,glowI:r.glowI*i.glowMul,rays:r.rays*i.rays,g:r.g,ink:i.ink,dens:$[n].k,bg0:X(i.bg0),bg1:X(i.bg1),key:X(i.keyCol),ambLo:X(i.ambLo),ambHi:X(i.ambHi),glow:X(i.glow),base:X(i.base),stick:X(i.stick)}}var ve=e=>{let t={...e};for(let n of he)t[n]=[...e[n]];return t};function ye(){let e=document.createElement(`canvas`);e.width=e.height=256;let t=e.getContext(`2d`);t.fillStyle=`#000`,t.fillRect(0,0,256,256),t.globalCompositeOperation=`lighter`;for(let e=0;e<4;e++){let n=e%2*128+64,r=Math.floor(e/2)*128+64;for(let e=0;e<26;e++){let e=Math.random()*Math.PI*2,i=Math.random()**.7*30,a=n+Math.cos(e)*i,o=r+Math.sin(e)*i,s=10+Math.random()*26,c=t.createRadialGradient(a,o,0,a,o,s),l=.06+Math.random()*.1;c.addColorStop(0,`rgba(255,255,255,${l})`),c.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=c,t.fillRect(n-64,r-64,128,128)}}let n=new E(e);return n.colorSpace=``,n.generateMipmaps=!0,n.minFilter=k,n}function be(){let e=new x([[.001,0],[.3,0],[.33,.04],[.27,.09],[.3,.13],[.48,.2],[.58,.33],[.62,.48],[.6,.54],[.66,.57],[.66,.61],[.6,.62],[.57,.58],[.56,.5]].map(([e,t])=>new a(e,t-1.85)),64);return e.computeVertexNormals(),e}function xe({look:e,ptr:t}){let n=S(e=>e.gl),r=S(e=>e.scene),i=S(e=>e.camera),x=(0,F.useMemo)(()=>{let e=new P(H,H,n);n.extensions.has(`EXT_color_buffer_float`)||e.setDataType(ee);let t=e.createTexture(),r=e.createTexture(),i=t.image.data,a=r.image.data;for(let e=0;e<i.length;e+=4){let t=me[Math.floor(Math.random()*3)],n=Math.random()<.15?-Math.random()*2:Math.random()*5.2,r=Math.max(0,n)*.72,o=.03+r*r*.025;i[e]=t[0]+(Math.random()-.5)*2*o,i[e+1]=t[1]+r,i[e+2]=t[2]+(Math.random()-.5)*2*o,i[e+3]=n,a[e+1]=.6}let o=e.addVariable(`textureVelocity`,L,r),s=e.addVariable(`texturePosition`,R,t);e.setVariableDependencies(o,[o,s]),e.setVariableDependencies(s,[o,s]),Object.assign(o.material.uniforms,{uDt:{value:0},uTime:{value:0},uTurb:{value:1},uPS:{value:0},uPtr:{value:new u(99,99,0)},uPtrVel:{value:new u}}),Object.assign(s.material.uniforms,{uDt:{value:0},uTime:{value:0}});let c=e.init();return c&&console.error(c),{gpu:e,velVar:o,posVar:s}},[n]);(0,F.useEffect)(()=>()=>x.gpu.dispose(),[x]);let E=(0,F.useMemo)(()=>{let e=new s,t=new Float32Array(U*3);for(let e=0;e<U;e++)t[e*3]=(e%H+.5)/H,t[e*3+1]=(Math.floor(e/H)+.5)/H;e.setAttribute(`position`,new h(t,3));let n={type:ee,depthBuffer:!1,minFilter:y,magFilter:y},r=new T(W,W,n),i=new T(W,W,n),f=new T(4,4,n),g=new o,x=new C({vertexShader:re,fragmentShader:ie,uniforms:{tPos:{value:null},uSizeK:{value:1},uDensity:{value:1},uLightVP:{value:g},uLScale:{value:W/(2*Y)},uBase:{value:0}},transparent:!0,depthTest:!1,depthWrite:!1,blending:5,blendSrc:201,blendDst:201}),S=new v(e,x);S.frustumCulled=!1;let E=new D;E.add(S);let te=new m(-4.4,Y,Y,-4.4,.1,Y*4),O=ye(),k=new C({vertexShader:ae,fragmentShader:oe,uniforms:{tPos:{value:null},tL0:{value:r.texture},tL1:{value:i.texture},tSprite:{value:O},uLightVP:{value:g},uSizeK:{value:1},uDensity:{value:1},uScale:{value:500},uExt:{value:.35},uKeyI:{value:1.5},uG:{value:.5},uInk:{value:0},uL:{value:new u(1,0,0)},uKey:{value:new u(1,1,1)},uAmbLo:{value:new u},uAmbHi:{value:new u},uCam:{value:new u},uInkCol:{value:new u(.13,.125,.14)}},transparent:!0,depthTest:!1,depthWrite:!1,blending:5,blendSrc:201,blendDst:205}),A=new v(e,k);A.frustumCulled=!1,A.matrixAutoUpdate=!1;let j=new D;j.add(A);let M=new C({vertexShader:se,fragmentShader:ce,defines:{RAY_STEPS:pe},uniforms:{tSmoke:{value:f.texture},uBg0:{value:new u},uBg1:{value:new u},uGlowCol:{value:new u},uLightUV:{value:new a(1.1,.6)},uBaseUV:{value:new a(.7,.1)},uGlowI:{value:.5},uAspect:{value:1},uRays:{value:1},uInk:{value:0},uTime:{value:0},uReady:{value:1}},depthTest:!1,depthWrite:!1}),N=new c(2,2),P=new d(N,M);P.frustumCulled=!1,P.renderOrder=-1;let F=()=>({uL:{value:new u(1,0,0)},uKey:{value:new u(1,1,1)},uBase:{value:new u(.3,.25,.2)},uCamW:{value:new u},uInkCol:{value:new u(.1,.095,.1)},uInk:{value:0},uKeyI:{value:1}}),I=new C({vertexShader:le,fragmentShader:ue,uniforms:F(),side:2}),L=new C({vertexShader:le,fragmentShader:ue,uniforms:F()}),R=be(),z=new d(R,I),B=new l(.57,48).rotateX(-Math.PI/2).translate(0,-1.31,0),V=new C({vertexShader:le,fragmentShader:ue,uniforms:F()}),G=new d(B,V),K=new ne(.011,.011,1,6,1),q=me.map((e,t)=>{let n=new u(e[0]*.55+(t-1)*.02,-1.3,e[2]*.6),r=new u(...e).add(new u(0,-.02,0)).clone().sub(n),i=new d(K,L);return i.scale.set(1,r.length(),1),i.position.copy(n).addScaledVector(r,.5),i.quaternion.setFromUnitVectors(new u(0,1,0),r.normalize()),i}),J=new s;J.setAttribute(`position`,new b(me.flat(),3)),J.setAttribute(`aSeed`,new b([.3,1.7,2.9],1));let X=new C({vertexShader:de,fragmentShader:fe,uniforms:{uScale:{value:500},uTime:{value:0},uInk:{value:0}},transparent:!0,depthWrite:!1,blending:5,blendSrc:201,blendDst:205}),Z=new v(J,X);Z.frustumCulled=!1,Z.renderOrder=3;let Q=new w;return Q.add(z,G,...q,Z),{geo:e,L0:r,L1:i,smokeRT:f,lightVP:g,lightMat:x,lightScene:E,lightCam:te,sprite:O,smokeMat:k,smokePts:A,smokeScene:j,compMat:M,compGeo:N,comp:P,bowlMat:I,stickMat:L,ashMat:V,bowlGeo:R,ashGeo:B,stickGeo:K,tipGeo:J,tipMat:X,group:Q,buf:new a,v:new u,L:new u,lp:new u,inv:new o,ray:new p,ndc:new a,plane:new _(new u(0,0,1),0),hit:new u}},[]);(0,F.useEffect)(()=>()=>{for(let e of[E.geo,E.L0,E.L1,E.smokeRT,E.lightMat,E.sprite,E.smokeMat,E.compMat,E.compGeo,E.bowlMat,E.stickMat,E.ashMat,E.bowlGeo,E.ashGeo,E.stickGeo,E.tipGeo,E.tipMat])e.dispose()},[E]);let k=(0,F.useRef)(!1);(0,F.useEffect)(()=>{let e=!0,t=n.getRenderTarget(),a=new D,o=new c(2,2);a.add(new d(o,x.velVar.material),new d(o,x.posVar.material));let s=new m(-1,1,1,-1,0,1),l=[];return n.setRenderTarget(x.gpu.getCurrentRenderTarget(x.posVar)),l.push(n.compileAsync(a,s)),n.setRenderTarget(E.L0),l.push(n.compileAsync(E.lightScene,E.lightCam)),n.setRenderTarget(E.smokeRT),l.push(n.compileAsync(E.smokeScene,i)),n.setRenderTarget(null),l.push(n.compileAsync(r,i)),n.setRenderTarget(t),Promise.all(l).catch(()=>{}).then(()=>{o.dispose(),e&&(k.current=!0)}),()=>{e=!1}},[n,x,E,r,i]);let A=(0,F.useRef)({t:0,ff:j?5:1.6,ghost:0,prev:new u,vel:new u,ps:0,hasPrev:!1,lastPtr:-1});return O((a,o)=>{let s=Math.min(o,1/30),c=A.current,l=e.current,{width:u,height:d}=a.size,p=u/d,m=u<760;i.position.set(0,G,K),i.lookAt(0,G,0);let h=2*Math.tan(g.degToRad(q/2))*K,_=h*p,v=m&&!j?Math.min(.8,_/4.6):1,y=j||m?0:Math.min(_*.2,_/2-2.6),ee=m&&!j?G-h/2+h*.36:G-h/2+1.05;if(E.group.position.set(y,ee+1.85*v,0),E.group.scale.setScalar(v),E.group.updateMatrixWorld(),E.smokePts.matrix.copy(E.group.matrixWorld),E.smokePts.matrixWorld.copy(E.group.matrixWorld),E.inv.copy(E.group.matrixWorld).invert(),!k.current){n.setRenderTarget(null),n.setClearColor(new f().setRGB(l.bg1[0],l.bg1[1],l.bg1[2],te),1),n.clear(!0,!0,!1);return}let b=t.current,S=performance.now(),C=S-b.t<450,w=null;if(C)E.ray.setFromCamera(E.ndc.set(b.x,b.y),i),E.ray.ray.intersectPlane(E.plane,E.hit)&&(w=E.hit.applyMatrix4(E.inv)),c.ghost=0;else if(S-b.t>5e3&&!j){c.ghost+=s;let e=c.ghost%11;if(e>3&&e<5.6){let t=(e-3)/2.6,n=t*t*(3-2*t),r=Math.floor(c.ghost/11)%2?-1:1;w=E.hit.set(r*(-2.8+5.6*n),3+Math.sin(t*3.1)*.7,0)}}w?(c.hasPrev&&(E.v.copy(w).sub(c.prev).divideScalar(Math.max(s,.001)),E.v.length()>14&&E.v.setLength(14),c.vel.lerp(E.v,1-Math.exp(-s*18))),c.prev.copy(w),c.hasPrev=!0):(c.hasPrev=!1,c.vel.multiplyScalar(Math.exp(-s*6))),c.ps=g.damp(c.ps,+!!w,10,s);let T=c.ff>0?3:1;c.ff-=s;let D=x.velVar.material.uniforms,O=x.posVar.material.uniforms;for(let e=0;e<T;e++)c.t+=s,D.uDt.value=s,D.uTime.value=c.t,D.uPS.value=c.ps,D.uPtr.value.copy(c.prev),D.uPtrVel.value.copy(c.vel),O.uDt.value=s,O.uTime.value=c.t,x.gpu.compute();let ne=x.gpu.getCurrentRenderTarget(x.posVar).texture,M=E.L.set(l.L[0],l.L[1],l.L[2]).normalize();E.lightCam.position.copy(J).addScaledVector(M,Y*2),E.lightCam.up.set(0,1,0),Math.abs(M.y)>.92&&E.lightCam.up.set(0,0,-1),E.lightCam.lookAt(J),E.lightCam.updateMatrixWorld(),E.lightVP.multiplyMatrices(E.lightCam.projectionMatrix,E.lightCam.matrixWorldInverse);let N=E.lightMat.uniforms;N.tPos.value=ne,N.uDensity.value=l.dens,n.setClearColor(0,0);for(let e=0;e<2;e++)N.uBase.value=e*4,n.setRenderTarget(e?E.L1:E.L0),n.clear(!0,!1,!1),n.render(E.lightScene,E.lightCam);n.getDrawingBufferSize(E.buf);let P=Math.max(2,Math.round(E.buf.x*.5)),F=Math.max(2,Math.round(E.buf.y*.5));(E.smokeRT.width!==P||E.smokeRT.height!==F)&&E.smokeRT.setSize(P,F);let I=Math.tan(g.degToRad(q/2)),L=E.smokeMat.uniforms;L.tPos.value=ne,L.uDensity.value=l.dens,L.uScale.value=F/(2*I)*v,L.uKeyI.value=l.keyI,L.uG.value=l.g,L.uInk.value=l.ink,L.uL.value.copy(M),L.uKey.value.fromArray(l.key),L.uAmbLo.value.fromArray(l.ambLo),L.uAmbHi.value.fromArray(l.ambHi),L.uCam.value.copy(i.position).applyMatrix4(E.inv),n.setRenderTarget(E.smokeRT),n.clear(!0,!1,!1),n.render(E.smokeScene,i);let R=E.compMat.uniforms;R.uBg0.value.fromArray(l.bg0),R.uBg1.value.fromArray(l.bg1),R.uGlowCol.value.fromArray(l.glow),R.uGlowI.value=l.glowI,R.uRays.value=l.rays,R.uInk.value=l.ink,R.uAspect.value=p,R.uTime.value=c.t;let z=E.lp.copy(J).addScaledVector(M,7).applyMatrix4(E.group.matrixWorld).project(i);R.uLightUV.value.set(g.clamp(z.x*.5+.5,-.25,1.25),g.clamp(z.y*.5+.5,-.25,1.25));let re=E.v.set(0,-1.85,0).applyMatrix4(E.group.matrixWorld).project(i);R.uBaseUV.value.set(re.x*.5+.5,re.y*.5+.5);for(let[e,t]of[[E.bowlMat,l.base],[E.stickMat,l.stick],[E.ashMat,[.2,.19,.18]]]){let n=e.uniforms;n.uL.value.copy(M),n.uKey.value.fromArray(l.key),n.uBase.value.fromArray(t),n.uCamW.value.copy(i.position),n.uInk.value=l.ink,n.uKeyI.value=Math.min(1.2,l.keyI*.6)*(e===E.ashMat?.3:1)}E.tipMat.uniforms.uScale.value=E.buf.y/(2*I)*v,E.tipMat.uniforms.uTime.value=c.t,E.tipMat.uniforms.uInk.value=l.ink,n.setRenderTarget(null),n.render(r,i)},1),(0,B.jsxs)(B.Fragment,{children:[(0,B.jsx)(`primitive`,{object:E.comp}),(0,B.jsx)(`primitive`,{object:E.group})]})}function Se(){let[e,t]=(0,F.useState)(+!!j),[n,a]=(0,F.useState)(0),[o,s]=(0,F.useState)(1),[c,l]=(0,F.useState)(!j),[u,d]=(0,F.useState)(1.5),f=(0,F.useRef)(_e(e,n,o)),p=(0,F.useRef)({x:0,y:0,t:-1e9}),m=(0,F.useRef)(null),h=(0,F.useRef)(!0);(0,F.useEffect)(()=>{let t=_e(e,n,o);if(h.current){h.current=!1,f.current=t;return}let i=ve(f.current),a=r(0,1,{duration:1.4,ease:[.45,0,.2,1],onUpdate:e=>{let n=f.current;for(let r of ge)n[r]=i[r]+(t[r]-i[r])*e;for(let r of he)for(let a=0;a<3;a++)n[r][a]=i[r][a]+(t[r][a]-i[r][a])*e}});return()=>a.stop()},[e,n,o]),(0,F.useEffect)(()=>{if(!c)return;let e=setInterval(()=>t(e=>(e+1)%Z.length),9e3);return()=>clearInterval(e)},[c]),(0,F.useEffect)(()=>{let e=m.current,t=t=>{let n=e.getBoundingClientRect();p.current.x=(t.clientX-n.left)/n.width*2-1,p.current.y=-((t.clientY-n.top)/n.height*2-1),p.current.t=performance.now()},n=e=>{(e.pointerType===`mouse`||e.buttons!==0)&&t(e)};return e.addEventListener(`pointermove`,n),e.addEventListener(`pointerdown`,t),()=>{e.removeEventListener(`pointermove`,n),e.removeEventListener(`pointerdown`,t)}},[]);let g=Q[n],_=Z[e];return(0,B.jsxs)(`div`,{className:`stage vs-root`,"data-mode":g.key,style:{background:g.bg1},children:[(0,B.jsx)(`style`,{children:Ce}),(0,B.jsx)(`div`,{ref:m,className:`vs-canvas`,children:(0,B.jsxs)(A,{dpr:u,flat:!0,gl:{antialias:!1,alpha:!1,powerPreference:`high-performance`},camera:{position:[0,G,K],fov:q,near:.1,far:100},children:[(0,B.jsx)(N,{onDecline:()=>d(e=>Math.max(.85,e*.8)),flipflops:3}),(0,B.jsx)(xe,{look:f,ptr:p})]})}),(0,B.jsxs)(`div`,{className:`overlay`,children:[(0,B.jsxs)(i.div,{className:`hero-copy vs-copy`,initial:{opacity:0,y:14,filter:`blur(6px)`},animate:{opacity:1,y:0,filter:`blur(0px)`},transition:{duration:.9,delay:.2,ease:[.23,1,.32,1]},children:[(0,B.jsx)(`div`,{className:`scrim`}),(0,B.jsxs)(`p`,{className:`kicker`,children:[(0,B.jsx)(`i`,{}),_.en,` · `,U.toLocaleString(),` soft particles`]}),(0,B.jsx)(`h1`,{children:`让光穿过烟`}),(0,B.jsx)(`p`,{children:`烟会给自己投下阴影。逆光时，只剩一圈发亮的边。划过去，把它搅开。`})]}),(0,B.jsxs)(`div`,{className:`dock vs-dock`,children:[(0,B.jsx)(M,{items:Z.map((e,t)=>({value:t,label:e.zh})),value:e,onChange:e=>{t(e),l(!1)}}),(0,B.jsx)(`span`,{className:`dock-sep`}),(0,B.jsx)(M,{items:Q.map((e,t)=>({value:t,label:e.zh})),value:n,onChange:a}),(0,B.jsx)(`span`,{className:`dock-sep`}),V?(0,B.jsx)(`button`,{className:`seg vs-dens`,"aria-label":`浓度 ${$[o].label}`,onClick:()=>s(e=>(e+1)%$.length),children:(0,B.jsxs)(`span`,{children:[$.map(e=>(0,B.jsx)(`i`,{"data-on":e.value<=o},e.value)),$[o].label]})}):(0,B.jsx)(M,{items:$.map(e=>({value:e.value,label:e.label})),value:o,onChange:s})]}),(0,B.jsxs)(`p`,{className:`hint`,children:[`划过烟雾把它搅开`,(0,B.jsx)(`br`,{}),`静置时会有一阵风吹过`]})]})]})}var Ce=`
.vs-canvas { position: absolute; inset: 0; touch-action: none; }
.vs-root { transition: background .8s; }
.vs-copy { --soft-bg: #08080c; pointer-events: none !important; }
.vs-copy h1 { font-size: clamp(40px, 5vw, 68px); }
.vs-copy p:not(.kicker) { max-width: 360px; }
.vs-copy .kicker i { background: #ffcf9a; box-shadow: 0 0 10px #ffcf9a; }
.vs-root[data-mode='neon'] .vs-copy .kicker i { background: #ff58c0; box-shadow: 0 0 10px #ff58c0; }
.vs-root[data-mode='ink'] .vs-copy { --soft-bg: #f0e9dd; }
.vs-root[data-mode='ink'] .vs-copy .kicker i { background: #b8322a; box-shadow: none; }
.vs-copy .scrim { opacity: .55; transition: opacity .8s; }
.demo-page:has(.vs-root[data-mode='ink']) {
  --fg: #1f1c18;
  --fg-2: rgba(31, 28, 24, .62);
  --glass: rgba(250, 245, 236, .6);
  --glass-line: rgba(31, 28, 24, .1);
  color-scheme: light;
}
.demo-page:has(.vs-root) .chip, .demo-page:has(.vs-root) .overlay { transition: background .6s, color .6s; }
@media (max-width: 760px) {
  .vs-copy { bottom: 84px; }
  .vs-copy h1 { font-size: 34px; }
  .vs-copy p:not(.kicker) { font-size: 13.5px; margin-top: 10px; }
  .vs-copy .kicker { margin-bottom: 12px; font-size: 11px; }
  .vs-dock .seg { padding: 0 9px; }
  .vs-dock .dock-sep { margin: 0 1px; }
  .vs-dens i { display: inline-block; width: 3px; height: 10px; margin-right: 2px; border-radius: 2px; background: currentColor; opacity: .25; vertical-align: -1px; }
  .vs-dens i:nth-of-type(3) { margin-right: 6px; }
  .vs-dens i[data-on='true'] { opacity: 1; }
}
`;export{Se as default};