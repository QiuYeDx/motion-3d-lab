import{On as e,k as t}from"./events-9ce18a08.esm-Doz0uHhY.js";import{n,t as r}from"./shared-BIb8yhc4.js";var i=[{id:`green`,label:`绿油`,en:`Green mask`},{id:`black`,label:`黑金`,en:`Black & gold`},{id:`blue`,label:`蓝板`,en:`Blue mask`}],a={title:`电路板`,en:`Circuit Board`,background:`#063d26`,theme:`dark`},o=[`R12`,`C7`,`R3`,`C21`,`D4`,`R48`,`C9`,`L2`,`R7`,`C33`,`Q5`,`R21`,`C2`,`D1`,`R16`,`C14`],s=`
${r}
uniform sampler2D tLabel;  // 4×4 reference designators
uniform vec3 uMask;
uniform vec3 uTrace;       // copper seen through the mask
uniform vec3 uPlate;       // bare plated copper
uniform vec3 uGlow;
uniform float uTile;       // CSS px
uniform float uSignal;

float oct(vec2 q) { return max(max(q.x, q.y), (q.x + q.y) * 0.72); }

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;
  vec4 n0 = nrmT(px);
  vec3 c0 = toS(sceneT(px).rgb);
  bool obj = n0.a > 0.5;
  float tone = obj ? 0.12 + 0.95 * luma(c0) : 0.20;

  vec2 T = cp / uTile;
  vec2 id = floor(T), f = fract(T);
  float h = hash12(id + 0.3), h2 = hash12(id + 17.1);
  if (h < 0.5) f.x = 1.0 - f.x;
  if (h2 < 0.5) f = 1.0 - f;
  float gA = oct(f), gB = oct(1.0 - f);
  float px1 = 1.0 / uTile;                         // one CSS px in tile units

  // board: glass weave under the mask
  vec3 col = uMask * (0.95 + 0.05 * sin(cp.x * 1.9) * sin(cp.y * 1.9) + 0.05 * (vnoise(cp * 0.03) - 0.5));

  float w = mix(0.018, 0.092, smoothstep(0.12, 0.68, tone));   // half width of a trace
  float bare = smoothstep(0.50, 0.58, tone);
  vec3 cu = mix(uTrace, uPlate, bare);

  // bottom layer, seen through the board
  float lb = floor(gB * 4.0);
  float dB = abs(fract(gB * 4.0) - 0.5) * 0.25;
  if (gB < 1.0) col = mix(col, mix(uMask, uTrace, 0.42), (1.0 - smoothstep(w * 0.8, w * 0.8 + px1, dB)));

  // a solid pour where it is brightest, with clearance round the traces
  float pour = obj ? smoothstep(0.70, 0.74, tone) : 0.0;
  vec3 pourC = uPlate * (0.80 + 0.10 * vnoise(cp * 0.5));
  if (gA >= 1.0) col = mix(col, pourC, pour);

  // top layer
  if (gA < 1.0) {
    float lane = floor(gA * 4.0);
    float d = abs(fract(gA * 4.0) - 0.5) * 0.25;
    float clear = 1.0 - smoothstep(w + px1 * 1.2, w + px1 * 2.4, d);
    col = mix(mix(col, pourC, pour), uMask * 0.72, clear * 0.75);
    float on = 1.0 - smoothstep(w - px1 * 0.4, w + px1 * 0.6, d);
    // traces stand proud of the board: lit on the upper left
    float side = (fract(gA * 4.0) - 0.5) * 0.25 / max(w, 1e-3);
    vec3 t = cu * (1.0 + 0.16 * side * (h < 0.5 ? 1.0 : -1.0));
    col = mix(col, t, on);
    // packets of light running along some lanes
    float s = atan(f.y, f.x) / (PI * 0.5);
    float lh = hash12(id * 3.1 + lane);
    float run = fract(s * 0.5 + (lh < 0.5 ? 1.0 : -1.0) * uTime * (0.35 + 0.4 * lh) + lh * 9.0);
    float pulse = pow(max(0.0, 1.0 - run * 3.2), 2.0) * step(0.62, hash12(id * 1.7 + lane * 5.0)) * uSignal;
    col += uGlow * pulse * (on * 1.1 + 0.35 * exp(-max(d - w, 0.0) * 26.0));
    // vias where a lane changes layer
    float vh = hash12(id * 2.3 + lane * 3.0);
    if (vh < 0.34) {
      float r = (lane + 0.5) * 0.25;
      float va = (0.25 + 0.5 * hash12(id + lane)) * PI * 0.5;
      vec2 dir = vec2(cos(va), sin(va));
      vec2 vp = dir * r / oct(dir);
      float vd = length(f - vp) / px1;
      float R = max(3.4, w / px1 + 1.7);
      col = mix(col, uPlate * (0.86 + 0.2 * smoothstep(R, 0.0, vd)), 1.0 - smoothstep(R - 0.6, R + 0.4, vd));
      col = mix(col, uMask * 0.22, 1.0 - smoothstep(R * 0.45 - 0.4, R * 0.45 + 0.5, vd));
    }
  }

  // parts on the empty board
  vec2 ci = floor(cp / (uTile * 2.0));
  float ch = hash12(ci + 5.5);
  if (!obj && ch < 0.17) {
    vec2 q = (fract(cp / (uTile * 2.0)) - 0.5) * uTile * 2.0;
    if (hash12(ci + 9.0) < 0.5) q = vec2(q.y, -q.x);
    vec2 a = abs(q);
    // clear of the scene's own shapes
    vec2 mid = (ci + 0.5) * uTile * 2.0 * uDpr;
    float free = 1.0;
    for (int k = 0; k < 6; k++) {
      float an = float(k) * 1.0472;
      free *= step(nrmT(mid + vec2(cos(an), sin(an)) * 30.0 * uDpr).a, 0.5);
    }
    if (free > 0.5 && a.x < 26.0 && a.y < 22.0) {
      float keep = max(a.x - 20.0, a.y - 11.0);
      col = mix(col, uMask, 1.0 - smoothstep(-0.5, 0.5, keep));
      float silk = abs(max(a.x - 18.5, a.y - 9.5));
      col = mix(col, vec3(0.93, 0.95, 0.92), (1.0 - smoothstep(0.35, 0.95, silk)) * step(3.5, a.y) * 0.9);
      float pad = max(abs(a.x - 11.5) - 4.0, a.y - 6.0);
      col = mix(col, vec3(0.80, 0.82, 0.84) * (0.86 + 0.02 * q.y), 1.0 - smoothstep(-0.4, 0.6, pad));
      float body = max(a.x - 9.0, a.y - 5.4);
      vec3 bc = hash12(ci + 2.0) < 0.55 ? vec3(0.075) : vec3(0.63, 0.49, 0.35);
      col = mix(col, bc * (1.1 + 0.05 * q.y), 1.0 - smoothstep(-0.4, 0.6, body));
    }
    vec2 lq = (fract(cp / (uTile * 2.0)) - 0.5) * uTile * 2.0 - vec2(0.0, 27.0);
    if (free > 0.5 && abs(lq.x) < 15.0 && abs(lq.y) < 7.0) {
      float k = floor(hash12(ci + 31.0) * 16.0);
      vec2 g = vec2(mod(k, 4.0), floor(k / 4.0)) + vec2(lq.x / 30.0 + 0.5, lq.y / 14.0 + 0.5);
      col = mix(col, vec3(0.93, 0.95, 0.92), textureLod(tLabel, g / 4.0, 1.0).a * 0.9);
    }
  }

  // silkscreen outlines
  vec2 e = outline(px, 1.2 * uDpr);
  float ln = max(e.x, e.y * 0.8);
  col = mix(col, vec3(0.94, 0.96, 0.93), clamp(ln, 0.0, 1.0) * 0.92);

  // glossy mask: form light on objects, a window sliding over the board
  if (obj) col *= 0.70 + 0.55 * smoothstep(0.05, 0.9, luma(c0));
  float band = exp(-pow((wipeCoord(px) - fract(uTime * 0.035) * 1.6 + 0.3) / 0.07, 2.0));
  col += vec3(0.8, 0.95, 0.9) * band * 0.05;
  vec2 uv = px / uRes;
  col *= 1.0 - 0.30 * smoothstep(0.4, 1.05, length((uv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  return clamp(col, 0.0, 1.0);
}`,c={green:{uMask:`#07482c`,uTrace:`#1d8a50`,uPlate:`#e2bd68`,uGlow:`#a8ffcf`},black:{uMask:`#101114`,uTrace:`#34363d`,uPlate:`#e9bd5c`,uGlow:`#ffd98a`},blue:{uMask:`#0a2c74`,uTrace:`#2a62c4`,uPlate:`#dfe4ea`,uGlow:`#9fe4ff`}},l=[`uMask`,`uTrace`,`uPlate`,`uGlow`],u=new WeakMap,d=t=>Object.fromEntries(l.map(r=>[r,new e(...n(t[r]))])),f=null;function p(){if(f)return f;f=document.createElement(`canvas`),f.width=512,f.height=256;let e=f.getContext(`2d`,{willReadFrequently:!0});return e.fillStyle=`#fff`,e.font=`600 44px ui-monospace, "SF Mono", Consolas, monospace`,e.textAlign=`center`,e.textBaseline=`middle`,o.forEach((t,n)=>e.fillText(t,n%4*128+64,256-(Math.floor(n/4)*64+32))),f}function m(){let e=new t(p()),n=d(c.green),r={tLabel:{value:e},uMask:{value:n.uMask},uTrace:{value:n.uTrace},uPlate:{value:n.uPlate},uGlow:{value:n.uGlow},uTile:{value:40},uSignal:{value:1}},i={to:d(c.green),tile:40},o={frag:s,normals:!0,background:a.background,uniforms:r,update(e){let t=1-Math.exp(-e*5);for(let e of l)r[e].value.lerp(i.to[e],t);r.uTile.value=i.tile}};return u.set(o,i),o}var h=(e,t)=>void(u.get(e).to=d(c[t])),g=(e,t)=>void(u.get(e).tile=t);export{g as a,h as i,a as n,i as r,m as t};