import{B as e,Xt as t,tt as n}from"./events-9ce18a08.esm-Doz0uHhY.js";import{n as r,t as i}from"./shared-BIb8yhc4.js";var a=[{id:`natural`,label:`原木`,en:`Natural woods`},{id:`ebony`,label:`黑檀`,en:`Ebony & holly`},{id:`dyed`,label:`染色`,en:`Dyed veneers`}],o={title:`木镶嵌`,en:`Marquetry`,background:`#6b4428`,theme:`dark`},s={natural:[`#8e3b24`,`#b9672f`,`#d9a558`,`#a8955a`,`#7f8a55`,`#6d7a52`,`#8d8a76`,`#7d7468`,`#5f4a44`,`#6b3c48`,`#8a3f44`,`#a14a35`,`#ecd9b0`,`#33211a`,`#6a432a`,`#7d5233`],ebony:[`#7a4a2c`,`#94643c`,`#c9a878`,`#b09a78`,`#8f7c60`,`#7a6850`,`#a39480`,`#8b7a68`,`#5c4a3e`,`#4d3a34`,`#63443a`,`#75503a`,`#f0e6d0`,`#1c1512`,`#211915`,`#2b211b`],dyed:[`#c23a2a`,`#de7a2c`,`#eab944`,`#93ab48`,`#3f8f56`,`#2c8a78`,`#2f8aa0`,`#2f6cae`,`#3a4aa0`,`#6e4596`,`#a63a78`,`#c8405c`,`#f0e0bc`,`#2b2220`,`#7a4e30`,`#8a5b38`]},c=`
${i}
uniform sampler2D tWood;   // 16×3
uniform float uFrom;
uniform float uTo;
uniform float uSwap;
uniform float uGrain;      // grain scale
uniform float uSun;        // direction of the light on the sheet, radians

/** which veneer: family + 16·facing + 64·tone; −1 = floor */
float pieceAt(vec2 px) {
  vec4 n = nrmT(px);
  if (n.a < 0.5) return -1.0;
  vec3 c = toS(sceneT(px).rgb);
  vec3 v = normalize(n.rgb * 2.0 - 1.0);
  float facing = v.z > 0.93 ? 0.0 : 1.0 + floor(mod(atan(v.y, v.x) / TAU + 1.0, 1.0) * 3.0);
  float tone = step(0.46, max(c.r, max(c.g, c.b)));
  return familyOf(c) + 16.0 * facing + 64.0 * tone;
}

/** x plank id, y/z position across/along the plank (0..1), w 1 = turned plank */
vec4 herringbone(vec2 p) {
  const float N = 5.0;
  vec2 i = floor(p), f = fract(p);
  float t = mod(i.x - i.y, 2.0 * N);
  if (t < N) return vec4(hash12(vec2(i.x - t, i.y)), f.y, (t + f.x) / N, 0.0);
  return vec4(hash12(vec2(i.x + 71.0, i.y - (2.0 * N - 1.0 - t))), f.x, (2.0 * N - 1.0 - t + f.y) / N, 1.0);
}

vec3 veneer(vec3 wood, vec2 cp, float ang, float id) {
  vec2 d = vec2(cos(ang), sin(ang));
  vec2 g = vec2(dot(cp, d), dot(cp, vec2(-d.y, d.x))) * uGrain + vec2(id * 173.0, id * 311.0);
  // cathedral figure: rings bent by a slow noise along the grain
  float bend = fbm(g * vec2(0.007, 0.028));
  float ring = 0.5 + 0.5 * sin((g.y * 0.17 + bend * 15.0) * 2.0);
  float fine = vnoise(g * vec2(0.03, 1.1));
  float pore = smoothstep(0.72, 0.9, vnoise(g * vec2(0.10, 2.3) + 50.0));
  vec3 c = wood * (0.86 + 0.20 * ring + 0.16 * (fine - 0.5) + 0.20 * (bend - 0.5));
  c = mix(c, c * vec3(0.66, 0.58, 0.52), pore * 0.45);
  // grain across the light glows, along it goes dull
  float sh = sin(ang - uSun);
  return c * (0.86 + 0.30 * sh * sh);
}

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;
  float id = pieceAt(px);
  // slivers thinner than the saw go to a neighbour; joints are where neighbours disagree
  float a = pieceAt(px + vec2(1.3, 0.0) * uDpr), b = pieceAt(px - vec2(1.3, 0.0) * uDpr);
  float c = pieceAt(px + vec2(0.0, 1.3) * uDpr), d = pieceAt(px - vec2(0.0, 1.3) * uDpr);
  if (a != id && b != id) id = a;
  else if (c != id && d != id) id = c;
  float joint = 0.25 * (float(a != id) + float(b != id) + float(c != id) + float(d != id));

  float row = vnoise(cp * 0.02 + 4.0) < uSwap ? uTo : uFrom;
  vec3 col;
  if (id < -0.5) {
    float w = 25.0;
    vec2 p = vec2(cp.x + cp.y, cp.y - cp.x) * 0.70710678 / w;
    vec4 H = herringbone(p);
    vec3 wood = mix(texelFetch(tWood, ivec2(14, int(row)), 0).rgb, texelFetch(tWood, ivec2(15, int(row)), 0).rgb, H.x);
    col = veneer(wood, cp, H.w > 0.5 ? PI * 0.75 : PI * 0.25, H.x);
    float e = min(min(H.y, 1.0 - H.y) * w, min(H.z, 1.0 - H.z) * w * 5.0);
    col *= 0.52 + 0.48 * smoothstep(0.1, 1.0, e);
    // the scene's shadow falls on the floor through the alpha-less clear colour: keep a soft vignette instead
  } else {
    float tone = floor(id / 64.0), facing = floor(mod(id, 64.0) / 16.0), fam = mod(id, 16.0);
    vec3 wood = texelFetch(tWood, ivec2(int(fam), int(row)), 0).rgb;
    wood *= tone > 0.5 ? 1.06 : 0.62;
    float ang = fam * 2.17 + facing * 2.0944 + 0.35 + tone * 0.35;
    col = veneer(wood, cp, ang, fract(id * 0.137));
    // sand-shading: edges scorched in hot sand where the form turns away
    vec3 s = toS(sceneT(px).rgb);
    float v = max(s.r, max(s.g, s.b));
    float in01 = tone > 0.5 ? smoothstep(0.46, 0.85, v) : smoothstep(0.04, 0.46, v);
    col *= mix(vec3(0.60, 0.50, 0.42), vec3(1.05), 0.35 + 0.65 * in01);
  }
  col = mix(col, vec3(0.10, 0.055, 0.03), joint * 0.85);

  // shellac: a broad sheen sweeping with the light, over tiny ripples left by the pad
  float sweep = wipeCoord(px) - 0.5 - 0.42 * cos(uSun);
  float sheen = exp(-pow((sweep + 0.012 * vnoise(cp * 0.02)) / 0.15, 2.0));
  col += vec3(1.0, 0.93, 0.80) * sheen * 0.085;
  vec2 uv = px / uRes;
  col *= 1.0 - 0.30 * smoothstep(0.4, 1.05, length((uv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  return clamp(col, 0.0, 1.0);
}`,l={natural:0,ebony:1,dyed:2},u=new WeakMap;function d(){let i=new Float32Array(192);a.forEach(e=>s[e.id].forEach((t,n)=>i.set([...r(t),1],(l[e.id]*16+n)*4)));let d=new e(i,16,3,t,n);d.needsUpdate=!0;let f={tWood:{value:d},uFrom:{value:0},uTo:{value:0},uSwap:{value:1.01},uGrain:{value:1},uSun:{value:.8}},p={grain:1,t:0},m={frag:c,normals:!0,background:o.background,uniforms:f,update(e){p.t+=e,f.uSwap.value=Math.min(1.01,f.uSwap.value+e/.9),f.uGrain.value+=(p.grain-f.uGrain.value)*(1-Math.exp(-e*5)),f.uSun.value=.9+Math.sin(p.t*.32)*1.1}};return u.set(m,p),m}function f(e,t){let n=e.uniforms;n.uTo.value!==l[t]&&(n.uFrom.value=n.uTo.value,n.uTo.value=l[t],n.uSwap.value=0)}var p=(e,t)=>void(u.get(e).grain=t);export{f as a,p as i,o as n,a as r,d as t};