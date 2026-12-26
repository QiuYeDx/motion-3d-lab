import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./use-transform-CYA4qwjp.js";import{t as i}from"./use-motion-value-C8St-fsU.js";import{i as a,r as o}from"./index-BFwfr_Xp.js";import{Dn as s,Dt as c,E as l,Et as u,Ft as d,O as f,Ot as p,Tt as m,X as h,_t as g,ct as _,et as v,h as y,in as b,jn as x,lt as S,rn as C,tt as w,u as T,wn as E,yt as D}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as O}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as k}from"./iso-CZs2huui.js";import{t as A}from"./look-zK4TOkdE.js";var j=e(t(),1),M=`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,N=`
precision highp float;
uniform sampler2D tState;
uniform float uN;
vec4 at(ivec2 p) { return texelFetch(tState, clamp(p, ivec2(0), ivec2(int(uN) - 1)), 0); }
const ivec2 NB[6] = ivec2[6](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1), ivec2(1, -1), ivec2(-1, 1));
/** plan position of a lattice cell measured from the seed, in cells */
vec2 planOf(vec2 c) { vec2 d = c - floor(uN * 0.5); return vec2(d.x + d.y * 0.5, d.y * 0.8660254); }
`,P=`
${N}
uniform float uRho;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), c = ivec2(int(uN * 0.5));
  ivec2 d = p - c;
  int h = max(abs(d.x), max(abs(d.y), abs(d.x + d.y)));
  gl_FragColor = h <= 2 ? vec4(1.0, 0.0, 1.0, 0.0) : vec4(0.0, 0.0, 0.0, uRho);
}`,F=`
${N}
uniform float uRho;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = at(p);
  if (s.r < 0.5) {
    float sum = s.a;
    for (int k = 0; k < 6; k++) { vec4 n = at(p + NB[k]); sum += n.r > 0.5 ? s.a : n.a; }
    s.a = sum / 7.0;
    // the cloud far away keeps supplying vapour
    float r = length(planOf(vec2(p)));
    s.a = mix(s.a, uRho, smoothstep(uN * 0.46, uN * 0.49, r));
  }
  gl_FragColor = s;
}`,I=`
${N}
uniform float uBeta, uAlpha, uTheta, uKappa, uMu, uGamma;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = at(p);
  if (s.r < 0.5) {
    float n = 0.0, near = s.a;
    for (int k = 0; k < 6; k++) { vec4 q = at(p + NB[k]); n += step(0.5, q.r); near += q.a; }
    if (n > 0.5 && length(planOf(vec2(p))) < uN * 0.43) {
      s.g += (1.0 - uKappa) * s.a;
      s.b += uKappa * s.a;
      s.a = 0.0;
      bool join = n > 3.5 || (n < 2.5 ? s.g >= uBeta : (s.g >= 1.0 || (near < uTheta && s.g >= uAlpha)));
      if (join) { s.b += s.g; s.g = 0.0; s.r = 1.0; }
      else { float m = uMu * s.g, c = uGamma * s.b; s.g -= m; s.b -= c; s.a += m + c; }
    }
  }
  gl_FragColor = s;
}`,L=`
/** smooth lookup at a plan position (cells): barycentric between the three lattice points around it */
vec4 ice(vec2 p) {
  vec2 q = vec2(p.x - p.y * 0.57735027, p.y * 1.15470054) + floor(uN * 0.5);
  vec2 i = floor(q), f = q - i;
  ivec2 c = ivec2(i);
  vec4 b = at(c + ivec2(1, 0)), d = at(c + ivec2(0, 1));
  if (f.x + f.y < 1.0) return at(c) * (1.0 - f.x - f.y) + b * f.x + d * f.y;
  return at(c + ivec2(1, 1)) * (f.x + f.y - 1.0) + b * (1.0 - f.y) + d * (1.0 - f.x);
}
`,R=`
${N}
${L}
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * uN * 0.88;
  vec4 s = ice(p);
  float k = uN * 0.0035;
  float h = s.b, g = length(vec2(ice(p + vec2(k, 0.0)).b - h, ice(p + vec2(0.0, k)).b - h));
  gl_FragColor = vec4(smoothstep(0.3, 0.7, s.r), clamp(h * 0.3, 0.0, 1.0), clamp(g * 0.6, 0.0, 1.0), 1.0);
}`,z=`
${N}
${L}
uniform vec2 uRes, uCentre;
uniform float uScale, uTime, uSpin, uSoft, uFade;
uniform vec2 uLight;
uniform mat3 uTilt;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
vec3 back(vec2 uv) {
  vec3 c = mix(vec3(0.0016, 0.0040, 0.0120), vec3(0.0030, 0.0110, 0.0310), smoothstep(0.0, 1.0, uv.y));
  float a = uRes.x / uRes.y;
  c += vec3(0.0050, 0.0260, 0.0700) * exp(-3.4 * length((uv - uCentre) * vec2(a, 1.0)));
  c += vec3(0.0220, 0.0060, 0.0260) * exp(-3.6 * length((uv - vec2(uCentre.x + 0.20, 0.15)) * vec2(a, 1.0)));
  return c;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 q = (gl_FragCoord.xy - uCentre * uRes) / uScale;      // cells on screen
  // onto the tilted plane of the flake
  vec3 ro = vec3(q * 0.0, 900.0), rd = normalize(vec3(q, -900.0));
  vec3 n = uTilt * vec3(0.0, 0.0, 1.0);
  float t = -dot(ro, n) / dot(rd, n);
  vec3 hit = transpose(uTilt) * (ro + rd * t);
  vec2 p = hit.xy;
  float cs = cos(uSpin), sn = sin(uSpin);
  mat2 R = mat2(cs, sn, -sn, cs);
  p = R * p;
  vec3 bg = back(uv);
  vec3 col = bg;
  float lim = uN * 0.44;
  if (length(p) < lim) {
    float px = 1.0 / uScale;
    float e = max(0.9, px);
    vec4 s = ice(p);
    vec4 sx = ice(p + vec2(e, 0.0)), sy = ice(p + vec2(0.0, e)), tx = ice(p - vec2(e, 0.0)), ty = ice(p - vec2(0.0, e));
    float cover = (s.r * 2.0 + sx.r + sy.r + tx.r + ty.r) / 6.0;
    cover = smoothstep(0.34, 0.62, cover);
    // ridges sit where more water froze; the outline itself is a bevel
    vec2 g = vec2(sx.b - tx.b, sy.b - ty.b) / e * 0.85 + vec2(sx.r - tx.r, sy.r - ty.r) / e * 0.75;
    g = transpose(R) * g;
    vec3 N = normalize(vec3(-g, 1.0));
    vec3 L1 = normalize(vec3(uLight, 0.42)), L2 = normalize(vec3(-uLight.y, uLight.x, 0.35)), L3 = normalize(vec3(-uLight, 0.30));
    float slope = 1.0 - N.z;
    float a = pow(max(dot(N, L1), 0.0), 3.0), b = pow(max(dot(N, L2), 0.0), 4.0), c = pow(max(dot(N, L3), 0.0), 4.0);
    // light bent on its way through picks the backdrop from somewhere else
    vec3 through = back(uv - N.xy * 0.16) * 2.6;
    float thick = s.b;
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (thick * 0.42 + vec3(0.02, 0.16, 0.34)));
    vec3 iceC = through * (0.6 + 0.6 * film) + vec3(0.012, 0.046, 0.098) * (0.5 + 0.9 * film);
    float hot = smoothstep(0.02, 0.42, slope);
    iceC += hot * (vec3(0.80, 0.93, 1.0) * a * 2.1 + vec3(0.36, 0.52, 1.0) * b * 1.2 + vec3(1.0, 0.55, 0.60) * c * 1.0);
    iceC += vec3(0.55, 0.78, 1.0) * hot * 0.10;
    // tiny facets flashing as it turns
    vec2 cell = floor(p * 0.5);
    float tw = hash(cell);
    iceC += vec3(1.0) * step(0.985, tw) * pow(0.5 + 0.5 * sin(uTime * 2.2 + tw * 900.0 + uSpin * 40.0), 18.0) * (0.25 + hot);
    // not yet joined water: a breath of frost round the edge
    vec3 mist = vec3(0.35, 0.60, 0.95) * min(s.g, 1.0) * 0.05 * (1.0 - cover);
    // vapour eaten away close to the crystal shows as a darker halo
    float eaten = clamp(1.0 - s.a / 0.5, 0.0, 1.0) * (1.0 - cover);
    col = mix(bg * (1.0 - 0.30 * eaten * uSoft) + mist, iceC, cover * uFade);
  }
  col = 1.0 - exp(-col * 1.55);
  col = pow(col, vec3(0.4545));
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`,B=`
attribute vec4 aSeed;
attribute float aSlot;
uniform float uTime, uAspect, uCount;
varying vec2 vP;
varying float vBlur, vA, vSlot;
void main() {
  float z = aSeed.z;
  float size = mix(0.018, 0.10, z * z);
  float y = fract(aSeed.y - uTime * mix(0.012, 0.055, z) * (0.8 + 0.4 * aSeed.w));
  float x = aSeed.x + sin(uTime * 0.3 * (0.6 + aSeed.w) + aSeed.y * 20.0) * 0.03 * (0.4 + z);
  float a = uTime * (aSeed.w - 0.5) * 0.9 + aSeed.x * 40.0, c = cos(a), s = sin(a);
  float flat_ = 0.35 + 0.65 * abs(cos(uTime * 0.5 * (0.5 + aSeed.w) + aSeed.y * 30.0));
  vec2 q = mat2(c, s, -s, c) * position.xy * vec2(1.0, 1.0);
  q.y *= flat_;
  vP = position.xy;
  vBlur = abs(z - 0.45) * 1.7;
  vA = smoothstep(0.0, 0.08, y) * mix(0.55, 0.9, z);
  vSlot = aSlot;
  gl_Position = vec4(x * 2.0 - 1.0 + q.x * size * 2.0 / uAspect, mix(-1.25, 1.25, y) + q.y * size * 2.0, 0.0, 1.0);
}`,V=`
uniform sampler2D tAtlas;
uniform float uCount;
varying vec2 vP;
varying float vBlur, vA, vSlot;
void main() {
  float r = length(vP) * 2.0;
  vec3 col;
  float a;
  // until something has been grown there is only plain snow
  float soft = (1.0 - smoothstep(0.25 * (1.0 - vBlur), 0.95, r)) * mix(0.34, 0.13, clamp(vBlur, 0.0, 1.0));
  if (vSlot < uCount) {
    vec2 c = vec2(mod(vSlot, 3.0), floor(vSlot / 3.0));
    vec4 t = textureLod(tAtlas, (vP * 0.98 + 0.5 + c) / vec2(3.0, 2.0), vBlur * 4.6);
    a = t.r * (0.25 + 0.5 * t.b + 0.25 * t.g) * mix(0.9, 0.5, vBlur);
  } else a = soft;
  gl_FragColor = vec4(vec3(0.50, 0.72, 1.0) * a * vA * 0.75, 1.0);
}`,H=n(),U=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,W=U?400:500,G=U?9:14,K=6,q=U?70:130,J=[{beta:2.5,alpha:.3,theta:.012,kappa:.05,mu:.02,gamma:5e-5},{beta:1.9,alpha:.004,theta:.001,kappa:.05,mu:.015,gamma:1e-4},{beta:1.45,alpha:.25,theta:.025,kappa:.005,mu:.06,gamma:5e-5},{beta:1.3,alpha:.08,theta:.025,kappa:.003,mu:.07,gamma:5e-5},{beta:1.06,alpha:.35,theta:.112,kappa:.005,mu:.14,gamma:6e-4}],Y=.5,X=[`六角板片`,`带脊的瓣`,`扇形枝`,`星形枝`,`羽毛枝`],Z=(e,t)=>{let n=-8-e*14;return Math.min(1,Math.max(0,(.12+.95*t)*Math.exp(-(((n+15)/5.2)**2))))};function Q(e,t,n){let r=Z(e,t)*(J.length-1),i=Math.min(J.length-2,Math.floor(r)),a=r-i;for(let e of Object.keys(n))n[e]=J[i][e]+(J[i+1][e]-J[i][e])*a;return n}function $({ctl:e,look:t,onSize:n,onDone:r}){let i=y(e=>e.gl),a=(0,j.useMemo)(()=>{let e=(e,t,n,r,i=!1)=>new x(e,t,{type:n,minFilter:i?D:r,magFilter:r,depthBuffer:!1,generateMipmaps:i}),t=e=>Object.fromEntries(Object.entries(e).map(([e,t])=>[e,{value:t}])),n=(e,n,r,i={})=>new b({vertexShader:e,fragmentShader:n,uniforms:t({tState:null,uN:W,...r}),depthTest:!1,depthWrite:!1,toneMapped:!1,...i}),r={seed:n(M,P,{uRho:Y}),spread:n(M,F,{uRho:Y}),freeze:n(M,I,{uBeta:1.3,uAlpha:.08,uTheta:.025,uKappa:.003,uMu:.07,uGamma:5e-5}),keep:n(M,R,{}),show:n(M,z,{uRes:new s(1,1),uCentre:new s(.5,.5),uScale:1,uTime:0,uSpin:0,uSoft:1,uFade:1,uLight:new s(.6,.6),uTilt:new u}),flakes:n(B,V,{tAtlas:null,uTime:0,uAspect:1,uCount:0},{transparent:!0,blending:2})},i=new l;i.setAttribute(`position`,new v([-1,-1,0,3,-1,0,-1,3,0],3)),i.setAttribute(`uv`,new v([0,0,2,0,0,2],2));let a=new S;a.setAttribute(`position`,new v([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3)),a.setIndex([0,1,2,0,2,3]);let o=7;a.setAttribute(`aSeed`,new _(Float32Array.from({length:q*4},()=>(o=o*16807%2147483647)/2147483647),4)),a.setAttribute(`aSlot`,new _(Float32Array.from({length:q},(e,t)=>t%K),1)),a.instanceCount=q;let c=new p(i,r.show),m=new p(a,r.flakes);return c.frustumCulled=m.frustumCulled=!1,{M:r,tri:i,fg:a,quad:c,sQuad:new C().add(c),sSnow:new C().add(m),cam:new f,state:[e(W,W,w,d),e(W,W,w,d)],atlas:e(768,512,E,g,!0),row:new Float32Array(W/2*4),rule:{...J[0]},ready:!1,seeded:!1,reading:!1,radius:2,shown:2,grown:0,leaving:-1,enter:0,t:0,frame:0,pace:1}},[]);return(0,j.useEffect)(()=>{let e=!1,t=(...e)=>new C().add(...e.map(e=>new p(a.tri,e))),n=i.getRenderTarget(),r=[i.compileAsync(t(a.M.show),a.cam),i.compileAsync(a.sSnow,a.cam)];return i.setRenderTarget(a.state[0]),r.push(i.compileAsync(t(a.M.seed,a.M.spread,a.M.freeze),a.cam)),i.setRenderTarget(a.atlas),r.push(i.compileAsync(t(a.M.keep),a.cam)),i.setRenderTarget(n),Promise.all(r).catch(()=>{}).then(()=>void(e||(a.ready=!0))),()=>void(e=!0)},[i,a]),(0,j.useEffect)(()=>()=>[...a.state,a.atlas,a.tri,a.fg,...Object.values(a.M)].forEach(e=>e.dispose()),[a]),T((o,s)=>{if(!a.ready)return;let l=Math.min(s,1/20),{M:u}=a;a.t+=l,a.frame++;let d=i.autoClear;i.autoClear=!1;let f=(e,t)=>{e.uniforms.tState.value=a.state[0].texture,a.quad.material=e,i.setRenderTarget(t),i.render(a.sQuad,a.cam)};a.seeded||(f(u.seed,a.state[1]),a.state.reverse(),a.seeded=!0,a.radius=a.shown=2,a.enter=0,a.leaving=-1);let p=()=>{f(u.spread,a.state[1]),a.state.reverse(),f(u.freeze,a.state[1]),a.state.reverse()};if(a.t>e.held){let t=1-Math.exp(-l*.9);e.x.set(e.x.get()+(.5+.3*Math.sin(a.t*.31+a.grown*2.1)-e.x.get())*t),e.y.set(e.y.get()+(.55+.42*Math.sin(a.t*.47+.9+a.grown*1.3)-e.y.get())*t)}let g=()=>{let t=Q(e.x.get(),e.y.get(),a.rule),n=u.freeze.uniforms;n.uBeta.value=t.beta,n.uAlpha.value=t.alpha,n.uTheta.value=t.theta,n.uKappa.value=t.kappa,n.uMu.value=t.mu,n.uGamma.value=t.gamma};if(a.leaving<0){if(k&&a.frame<3)for(let t=0;t<5600;t++)t%100==0&&(e.x.set(.5+.2*Math.sin(t*.0011)),e.y.set(.62+.35*Math.sin(t*.0016+.6)),g()),p();else if(!k){g(),a.pace=m.clamp(a.pace+(s>.021?-.05:.01),.35,1);let e=Math.round(G*a.pace*(1+Math.max(0,a.rule.beta-1.1)*1.7));for(let t=0;t<e;t++)p()}}if(a.frame%12==0&&!a.reading&&(a.reading=!0,i.readRenderTargetPixelsAsync(a.state[0],W/2,W/2,W/2,1,a.row).then(()=>{let e=2;for(let t=0;t<W/2;t++)a.row[t*4]>.5&&(e=t);a.leaving<0&&(a.radius=e),n(e/(W*.42)*4.6)}).catch(()=>{}).finally(()=>void(a.reading=!1))),a.shown+=(a.radius-a.shown)*(1-Math.exp(-l*1.5)),a.enter=Math.min(1,a.enter+l*1.2),a.leaving<0&&!k&&(a.radius>W*.415||e.again&&a.radius>4)){let t=a.grown%K;a.atlas.viewport.set(t%3*256,Math.floor(t/3)*256,256,256),a.radius>W*.12&&(f(u.keep,a.atlas),a.grown++),a.leaving=e.again?0:-1e-4,e.again=!1,r()}a.leaving>=-1e-4&&a.leaving!==-1&&(a.leaving+=l/2.6,a.leaving>=1&&(a.seeded=!1));let{width:_,height:v}=o.size,y=_<760,b=o.viewport.dpr,x=Math.max(0,a.leaving),S=x<.35?0:((x-.35)/.65)**2,C=u.show.uniforms;C.uRes.value.set(_*b,v*b),C.uCentre.value.set(y||k?.5:.665,(y&&!k?.62:.52)-S*1.25);let w=Math.min(v*.9,y||k?_*1.02:_*.62)*b/(W*.88),T=m.lerp(2,1,Math.min(1,a.shown/(W*.36)));C.uScale.value=w*(k?1:T)*(1-S*.45)*(y?1:.98),C.uTime.value=a.t,C.uSpin.value=(k?.16:.12+a.t*.035)+S*.9,C.uFade.value=Math.min(1,a.enter*1.5);let E=t.x.get(),D=t.y.get();C.uLight.value.set(.55+E*.5,.62-D*.5);let O=new h(D*.42-.08+S*.8,E*.5,0);C.uTilt.value.setFromMatrix4(new c().makeRotationFromEuler(O)),f(u.show,null);let A=u.flakes.uniforms;A.tAtlas.value=a.atlas.texture,A.uTime.value=a.t,A.uAspect.value=_/v,A.uCount.value=Math.min(K,a.grown),i.render(a.sSnow,a.cam),i.autoClear=d},1),null}var ee=({ctl:e,onGrab:t})=>{let n=(0,j.useRef)(null),i=r(e.x,e=>`${e*100}%`),a=r(e.y,e=>`${(1-e)*100}%`),s=(0,j.useRef)(null);(0,j.useEffect)(()=>{let e=s.current.getContext(`2d`),t=e.createImageData(48,48);for(let e=0;e<48;e++)for(let n=0;n<48;n++){let r=Z(n/47,1-e/47);t.data.set([90+120*r,140+90*r,215+40*r,26+150*r],(e*48+n)*4)}e.putImageData(t,0,0)},[]);let c=r=>{let i=n.current.getBoundingClientRect(),a=e=>Math.min(1,Math.max(0,e));e.x.set(a((r.clientX-i.left)/i.width)),e.y.set(1-a((r.clientY-i.top)/i.height)),t()};return(0,H.jsxs)(`div`,{className:`snc-pad`,children:[(0,H.jsxs)(`div`,{ref:n,className:`snc-box`,tabIndex:0,role:`application`,"aria-label":`拖动改变温度和湿度，也可以用方向键`,onKeyDown:n=>{let r={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[n.key];r&&(n.preventDefault(),n.stopPropagation(),e.x.set(Math.min(1,Math.max(0,e.x.get()+r[0]*.05))),e.y.set(Math.min(1,Math.max(0,e.y.get()+r[1]*.05))),t())},onPointerDown:e=>{e.currentTarget.setPointerCapture(e.pointerId),c(e)},onPointerMove:e=>e.currentTarget.hasPointerCapture(e.pointerId)&&c(e),children:[(0,H.jsx)(`canvas`,{ref:s,width:48,height:48}),(0,H.jsx)(o.i,{style:{left:i,top:a}})]}),(0,H.jsx)(`span`,{className:`snc-y`,children:`更湿`}),(0,H.jsx)(`span`,{className:`snc-x0`,children:`−8°C`}),(0,H.jsx)(`span`,{className:`snc-x1`,children:`−22°C`})]})};function te(){let e=A({stiffness:40,damping:14,wander:.6,poster:[.1,-.1]}),t=i(.5),n=i(.7),r=(0,j.useMemo)(()=>({x:t,y:n,held:0,again:!1}),[t,n]),[s,c]=(0,j.useState)(X[3]),[l,u]=(0,j.useState)(1),d=(0,j.useRef)(null);return(0,j.useEffect)(()=>{let e=()=>c(X[Math.round(Z(t.get(),n.get())*4)]),r=t.on(`change`,e),i=n.on(`change`,e);return()=>(r(),i())},[t,n]),(0,H.jsxs)(`div`,{className:`stage snc`,children:[(0,H.jsx)(`style`,{children:ne}),(0,H.jsx)(O,{linear:!0,flat:!0,dpr:[1,1.75],gl:{antialias:!1,alpha:!1},children:(0,H.jsx)($,{ctl:r,look:e,onSize:e=>d.current&&(d.current.textContent=e.toFixed(1)),onDone:()=>u(e=>e+1)})}),(0,H.jsxs)(`div`,{className:`overlay`,children:[(0,H.jsxs)(o.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,H.jsx)(`div`,{className:`scrim`}),(0,H.jsxs)(`h1`,{children:[`天气，`,(0,H.jsx)(`br`,{}),`写在一片冰里`]}),(0,H.jsx)(`p`,{className:`snc-text`,children:`水汽碰到冰晶就冻住，没有谁安排花纹。六个角彼此不通气，却长得一样，因为它们同时穿过同一片云。`}),(0,H.jsxs)(`div`,{className:`snc-row`,children:[(0,H.jsx)(ee,{ctl:r,onGrab:()=>{r.held=1/0}}),(0,H.jsxs)(`div`,{className:`snc-now`,children:[(0,H.jsx)(`span`,{children:`这样的空气里长出`}),(0,H.jsx)(a,{mode:`popLayout`,initial:!1,children:(0,H.jsx)(o.b,{initial:{opacity:0,y:8},animate:{opacity:1,y:0},exit:{opacity:0,y:-8},transition:{duration:.28,ease:[.23,1,.32,1]},children:s},s)}),(0,H.jsxs)(`span`,{children:[`第 `,l,` 片，`,(0,H.jsx)(`em`,{ref:d,children:`0.1`}),` 毫米`]})]})]})]}),(0,H.jsxs)(`div`,{className:`dock`,children:[(0,H.jsx)(`button`,{className:`seg`,onClick:()=>void(r.again=!0),children:(0,H.jsx)(`span`,{children:`放它落下，重长一片`})}),(0,H.jsx)(`span`,{className:`dock-sep`}),(0,H.jsx)(`button`,{className:`seg`,onClick:()=>void(r.held=0),children:(0,H.jsx)(`span`,{children:`随风飘`})})]}),e.canTilt?(0,H.jsx)(`button`,{className:`hint snc-tilt`,onClick:e.enableTilt,children:`倾斜手机来看`}):(0,H.jsx)(`p`,{className:`hint`,children:`移动鼠标转动灯光`})]})]})}var ne=`
.snc { background: #071022; --soft-bg: rgba(6,14,32,.8); }
.snc canvas { display: block; touch-action: none; }
.snc .hero-copy { width: min(400px, calc(100% - 48px)); }
.snc-row { display: flex; align-items: flex-end; gap: 22px; margin-top: 34px; }
.snc-pad { position: relative; width: 168px; padding-bottom: 22px; flex: none; }
.snc-box { position: relative; height: 128px; border-radius: 14px; background: rgba(120,170,240,.08); box-shadow: inset 0 0 0 1px rgba(190,220,255,.2); cursor: crosshair; touch-action: none; overflow: hidden; }
.snc-box:focus-visible { outline: 2px solid #a9d4ff; outline-offset: 2px; }
.snc-box canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.snc-box i { position: absolute; width: 18px; height: 18px; margin: -9px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 4px rgba(255,255,255,.22), 0 2px 10px rgba(0,10,40,.5); pointer-events: none; }
.snc-pad span { position: absolute; font: 500 12px/1 var(--sans); color: var(--fg-2); pointer-events: none; }
.snc-y { left: 10px; top: 10px; }
.snc-x0 { left: 2px; bottom: 0; }
.snc-x1 { right: 2px; bottom: 0; }
.snc-now { display: grid; gap: 7px; padding-bottom: 22px; font-size: 13px; color: var(--fg-2); white-space: nowrap; }
.snc-now b { font: 600 22px/1.2 var(--display); color: var(--fg); }
.snc-now em { font-variant-numeric: tabular-nums; }
button.snc-tilt { border: 0; background: var(--glass); padding: 9px 14px; border-radius: 999px; color: var(--fg); }
@media (max-width: 760px) {
  .snc .hero-copy h1 { font-size: 28px; }
  .snc .hero-copy h1 br, .snc-text { display: none; }
  .snc-row { margin-top: 14px; gap: 16px; }
  .snc-pad { width: 150px; }
  .snc-box { height: 96px; }
}
`;export{te as default,Z as wildness};