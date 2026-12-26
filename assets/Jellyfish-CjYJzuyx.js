import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{r}from"./index-BFwfr_Xp.js";import{B as i,Dn as a,E as o,Jt as s,On as c,P as l,Qt as u,T as d,Vt as f,Xt as p,h as m,in as h,kn as g,tt as _,u as v}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as y}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as b}from"./iso-CZs2huui.js";import{t as x}from"./Seg-CSJd-HoZ.js";import{t as S}from"./BigLabel-BNXVzJj7.js";var C=e(t(),1),w=n(),T=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,E=7,D=72,O=.05,k=[1.6,.72,.56,.62,.42,.48,.36],A=k.map((e,t)=>Math.round((t?13500:42e3)*(T?.5:1))),j=T?2600:6e3,M=10,N=[{value:`moon`,label:`海月水母`,en:`Aurelia aurita`,sub:`伞像一只浅碟，正中四个环是它的生殖腺`,bell:`#5fa8ff`,rim:`#bfe4ff`,core:`#d79bff`,shape:[.55,.45,.75,.16],stripes:0},{value:`nettle`,label:`太平洋黄金水母`,en:`Chrysaora fuscescens`,sub:`口腕像一把散开的褶边，能拖到几米长`,bell:`#ff9a3d`,rim:`#ffd07a`,core:`#ff5a3a`,shape:[.82,1.5,1.9,.3],stripes:1},{value:`crystal`,label:`水晶水母`,en:`Aequorea victoria`,sub:`绿色荧光蛋白就是从它身上发现的`,bell:`#58d8c9`,rim:`#7dffb0`,core:`#4fb7ff`,shape:[.66,1.05,.2,.08],stripes:0}],P=`
uniform sampler2D tPose;       // per jelly two rows: xyz + pulse phase, quaternion
uniform float uFrac, uTime, uSize, uStripes;
uniform vec4 uShape;
uniform vec3 uBell, uRim, uCore;
uniform vec4 uInfo[${E}];  // size, seconds since startled, brightness, seed
attribute vec4 aP;             // around, along, kind, random
attribute float aWho;
varying vec3 vC;
const float PI2 = 6.2831853;
vec4 row(float i, float r) { return texelFetch(tPose, ivec2(int(i), int(r)), 0); }
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
/** pose \`a\` steps ago */
void pose(float a, float who, out vec3 p, out vec4 q) {
  float r = who * 2.0, x = a < uFrac ? a / max(uFrac, 1e-3) : 1.0 + a - uFrac;
  x = clamp(x, 0.0, ${70.99.toFixed(2)});
  float i = floor(x), f = x - i;
  p = mix(row(i, r).xyz, row(i + 1.0, r).xyz, f);
  vec4 a0 = row(i, r + 1.0), a1 = row(i + 1.0, r + 1.0);
  q = normalize(mix(a0, dot(a0, a1) < 0.0 ? -a1 : a1, f));
}
/** squeeze 0 … 1 over one beat: quick in, slow out */
float squeeze(float ph) { ph = fract(ph); return smoothstep(0.0, 0.26, ph) * (1.0 - smoothstep(0.30, 0.95, ph)); }
vec3 dome(float u, float v, float ph, float k) {
  float c = squeeze(ph - v * 0.13);
  float a = v * 1.72;
  float r = sin(a) * (1.0 - 0.34 * c * v) * k;
  float y = (cos(a) + 0.15) * uShape.x * (1.0 + 0.24 * c) * k;
  // scalloped margin
  r *= 1.0 + 0.035 * cos(u * 16.0) * smoothstep(0.8, 1.0, v);
  return vec3(cos(u) * r, y, sin(u) * r);
}
void main() {
  float who = aWho, kind = aP.z, rnd = aP.w, u = aP.x * PI2, v = aP.y;
  vec4 info = uInfo[int(who)];
  float size = info.x, ph = row(0.0, who * 2.0).w;
  vec3 p, base; vec4 q;
  float bright = 0.0, dot_ = 1.0, along = 0.0;
  vec3 col = uBell;
  if (kind < 0.5) {
    // bell, outer skin and a fainter inner one
    float inner = step(0.72, rnd);
    pose(0.0, who, base, q);
    p = dome(u, v, ph, 1.0 - 0.10 * inner);
    along = v * 0.5;
    col = mix(uBell, uRim, smoothstep(0.55, 1.0, v));
    float st = smoothstep(0.55, 0.95, cos(u * 16.0) * 0.5 + 0.5) * smoothstep(0.15, 0.6, v);
    col = mix(col, uCore, st * uStripes * 0.9);
    bright = 0.20 + 0.34 * pow(v, 5.0) + st * uStripes * 0.35;
  } else if (kind < 1.5) {
    // canals: thin bright lines from the crown to the margin
    pose(0.0, who, base, q);
    float n = floor(aP.x * 24.0);
    p = dome((n + 0.5) / 24.0 * PI2 + 0.05 * sin(v * 9.0 + n), v, ph, 0.985);
    along = v * 0.5;
    col = mix(uBell, uRim, 0.6);
    bright = 0.42 * smoothstep(0.1, 0.5, v);
  } else if (kind < 2.5) {
    // margin thread
    pose(0.0, who, base, q);
    p = dome(u, 0.985 + 0.02 * rnd, ph, 1.0);
    along = 0.5;
    col = uRim;
    bright = 0.95;
    dot_ = 1.15;
  } else if (kind < 3.5) {
    // four horseshoes under the crown
    pose(0.0, who, base, q);
    float n = floor(aP.x * 4.0), a = fract(aP.x * 4.0) * 5.0 + 0.65;
    vec2 c = 0.30 * vec2(cos(n * 1.5708 + 0.785), sin(n * 1.5708 + 0.785));
    float rr = 0.155 + 0.035 * (rnd - 0.5);
    float tw = n * 1.5708 + 0.785 + a;
    p = vec3(c.x + cos(tw) * rr, 0.0, c.y + sin(tw) * rr);
    p.y = (0.80 - length(p.xz) * 0.42) * uShape.x * (1.0 + 0.22 * squeeze(ph)) + 0.03 * (v - 0.5);
    col = uCore;
    bright = 0.62;
    along = 0.15;
  } else if (kind < 4.5) {
    // tentacles: hang from the margin, trail through old poses
    float n = floor(aP.x * 40.0), s = v, L = uShape.y * (0.65 + 0.55 * fract(n * 0.618));
    pose(s * L * 26.0, who, base, q);
    vec3 m = dome((n + 0.5) / 40.0 * PI2, 1.0, ph - s * 0.5, 1.0);
    float k = 1.0 - 0.5 * smoothstep(0.0, 1.0, s);
    float w = s * 0.16 * sin(uTime * 1.3 - s * 7.0 + n * 1.7);
    p = vec3(m.x * k + w, m.y - s * L * 0.95, m.z * k + s * 0.16 * cos(uTime * 1.1 - s * 6.0 + n * 2.3));
    p += (vec3(fract(rnd * 17.0), fract(rnd * 31.0), fract(rnd * 53.0)) - 0.5) * 0.014;
    col = mix(uRim, uBell, s);
    bright = 0.48 * (1.0 - s * 0.82);
    dot_ = 0.85;
    along = 0.5 + s * L * 0.6;
  } else {
    // oral arms: four ruffled ribbons
    float n = floor(aP.x * 4.0), side = fract(aP.x * 4.0) - 0.5, s = v, L = uShape.z;
    pose(s * L * 24.0, who, base, q);
    float a = n * 1.5708 + 0.785 + s * 0.7;
    float width = uShape.w * (0.35 + sin(s * 2.9 + 0.2)) * (1.0 - s * 0.45);
    float ruffle = sin(s * 34.0 + n * 2.0 + uTime * 0.8) * abs(side) * 0.30 * width / 0.16;
    vec2 d = vec2(cos(a), sin(a)), t = vec2(-d.y, d.x);
    vec2 xz = d * (0.10 + 0.05 * sin(s * 5.0 - uTime + n) + ruffle * 0.55) + t * side * width * 2.0;
    xz += s * 0.12 * vec2(sin(uTime * 0.8 - s * 4.0), cos(uTime * 0.7 - s * 3.6));
    p = vec3(xz.x, 0.30 * uShape.x - s * L * 0.9, xz.y);
    col = mix(uCore, uRim, abs(side) * 1.7);
    bright = (0.26 + 0.5 * smoothstep(0.32, 0.5, abs(side))) * (1.0 - s * 0.72);
    along = 0.15 + s * L * 0.6;
  }
  vec3 wp = base + qrot(q, p * size);
  // startled: a ring of light runs from the crown to the tips
  float d = along - info.y * 0.95;
  float flash = exp(-d * d * 60.0) * 2.6 * exp(-info.y * 0.7) + 0.35 * exp(-info.y * 1.6);
  col = mix(col, vec3(0.72, 1.0, 0.95), clamp(flash * 0.6, 0.0, 0.85));
  bright = bright * info.z * (0.82 + 0.3 * squeeze(ph - along * 0.4)) + flash * 0.55;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * dot_ * (0.75 + 0.5 * rnd) * mix(0.75, 1.0, size) / -mv.z;
  vC = col * bright * smoothstep(17.0, 8.0, -mv.z);
}`,F=`
varying vec3 vC;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 3.0) * (1.0 - smoothstep(0.75, 1.0, d)); gl_FragColor = vec4(vC * a * 0.95, 1.0); }`,I=`
uniform float uTime, uSize;
uniform vec4 uTouch[${M}];   // where the hand has been, and how fresh that is
attribute float aSeed;
varying vec3 vC;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.03 + 0.04 * aSeed) + 5.0, 10.0) - 5.0;
  p.x += 0.25 * sin(uTime * 0.21 + aSeed * 40.0);
  float g = 0.0;
  for (int i = 0; i < ${M}; i++) { vec2 d = p.xy - uTouch[i].xy; g += uTouch[i].z * exp(-dot(d, d) * 5.5); }
  g = min(g, 1.4) * (0.35 + 0.65 * fract(aSeed * 91.0)) * exp(-p.z * p.z * 0.10);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.5 + 0.8 * fract(aSeed * 17.0) + g * 0.9) / -mv.z;
  vC = vec3(0.20, 0.36, 0.55) * (0.16 + 0.16 * sin(uTime * 0.9 + aSeed * 60.0)) + vec3(0.20, 0.85, 1.0) * g * 0.9;
}`,L=`
uniform float uTime;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float y = vUv.y;
  vec3 c = mix(vec3(0.004, 0.012, 0.032), vec3(0.008, 0.060, 0.125), smoothstep(0.0, 1.0, y));
  // light falling in from the surface, slanted, slowly shifting
  float a = (vUv.x - 0.72) / (1.75 - y) + 0.06 * sin(uTime * 0.07);
  float r = 0.5 + 0.5 * sin(a * 21.0 + sin(uTime * 0.13) * 1.4);
  r *= 0.5 + 0.5 * sin(a * 9.0 - uTime * 0.11 + 1.0);
  c += vec3(0.03, 0.13, 0.20) * r * pow(y, 2.6) * exp(-a * a * 5.0);
  c += (h(gl_FragCoord.xy) - 0.5) / 200.0;
  gl_FragColor = vec4(pow(c * 0.42, vec3(1.0 / 2.2)), 1.0);
}`;function R({ctl:e}){let t=m(e=>e.camera),n=(0,C.useMemo)(()=>{let e=A.reduce((e,t)=>e+t,0),t=new Float32Array(e*4),n=new Float32Array(e),r=0;A.forEach((e,i)=>{for(let a=0;a<e;a++,r++){let o=a/e,s=o<.44?0:o<.52?1:o<.56?2:o<.6?3:o<.78?4:5,c=Math.random();t.set([Math.random(),s===0?Math.sqrt(Math.random()):s===4?c**.9:c,s,Math.random()],r*4),n[r]=i}});let a=new o;a.setAttribute(`position`,new d(new Float32Array(e*3),3)),a.setAttribute(`aP`,new d(t,4)),a.setAttribute(`aWho`,new d(n,1));let m=new Float32Array(4032),v=new i(m,D,14,p,_),y={transparent:!0,depthTest:!1,depthWrite:!1,blending:2},x=new h({vertexShader:P,fragmentShader:F,...y,uniforms:{tPose:{value:v},uFrac:{value:0},uTime:{value:0},uSize:{value:1},uStripes:{value:0},uShape:{value:new g(...N[0].shape)},uBell:{value:new l(N[0].bell)},uRim:{value:new l(N[0].rim)},uCore:{value:new l(N[0].core)},uInfo:{value:k.map((e,t)=>new g(e,9,t?.85:1,t))}}}),S=new o;S.setAttribute(`position`,new d(Float32Array.from({length:j*3},(e,t)=>(Math.random()-.5)*[17,10,9][t%3]),3)),S.setAttribute(`aSeed`,new d(Float32Array.from({length:j},()=>Math.random()),1));let C=new h({vertexShader:I,fragmentShader:F,...y,uniforms:{uTime:x.uniforms.uTime,uSize:{value:1},uTouch:{value:Array.from({length:M},()=>new g)}}}),w=new h({vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,fragmentShader:L,depthTest:!1,depthWrite:!1,uniforms:{uTime:x.uniforms.uTime}}),E=b||T?0:1.25;return{geo:a,mat:x,tex:v,data:m,dg:S,dust:C,sea:w,acc:0,warm:!1,trail:0,jellies:[[E+.2,.5,.3],[E+2.9,1.5,-1.8],[E-2.6,-.9,-1.4],[E+2.6,-1.5,.6],[E-1.6,2.2,-3],[E+.6,-2.5,-2.4],[E+4.2,.2,-3.4]].map(([e,t,n])=>new c(T?e*.45:e,T?t*.8+.5:t,n)).map((e,t)=>({home:e,p:e.clone(),v:new c,q:new s,ph:t*.37,rate:.42+.12/k[t],scare:0,away:new c})),a:new c,up:new c(0,1,0),aim:new c,tq:new s,hand:new c,c:new l,ray:new u,plane:new f(new c(0,0,1),0)}},[]);(0,C.useEffect)(()=>()=>[n.geo,n.mat,n.tex,n.dg,n.dust,n.sea].forEach(e=>e.dispose()),[n]);let r=(t,r)=>{n.jellies.forEach((i,a)=>{i.scare=Math.max(0,i.scare-t*.6),i.ph+=t*i.rate*(1+i.scare*1.7)*e.calm;let o=i.ph%1;n.aim.set(Math.sin(r*.11+a*2)*.75,Math.sin(r*.14+a)*.5,Math.cos(r*.1+a*1.4)*.5).add(i.home),n.a.copy(n.aim).sub(i.p);let s=Math.min(1.5,Math.max(.16,.5+n.a.y*.8))+i.scare;n.a.setY(0).multiplyScalar(.6).clampLength(0,.55).setY(1),i.scare>0&&n.a.addScaledVector(i.away,i.scare*1.3),n.a.normalize(),n.tq.setFromUnitVectors(n.up,n.a),i.q.slerp(n.tq,1-Math.exp(-t*(.55+i.scare*2.5))),n.a.copy(n.up).applyQuaternion(i.q),o<.27&&i.v.addScaledVector(n.a,t*(2.1*s+i.scare*1.6)*Math.sin(o/.27*Math.PI)),i.v.multiplyScalar(Math.exp(-t*1.05)),i.v.y-=t*.16,i.p.addScaledVector(i.v,t*(.6+k[a]*.4))})},y=(e,t)=>{let r=n.jellies[e],i=(e*2*D+t)*4;n.data.set([r.p.x,r.p.y,r.p.z,r.ph],i),n.data.set([r.q.x,r.q.y,r.q.z,r.q.w],i+288)},x=e=>{let t=n.mat.uniforms;for(t.uTime.value+=e,r(e,t.uTime.value),n.acc+=e;n.acc>=O;){n.acc-=O;for(let e=0;e<14;e++){let t=e*D*4;n.data.copyWithin(t+4,t,t+284)}}for(let e=0;e<E;e++)y(e,0);t.uFrac.value=n.acc/O};return v((r,i)=>{let o=Math.min(i,1/30),s=n.mat.uniforms;if(!n.warm){n.warm=!0;for(let e=0;e<E;e++)for(let t=0;t<D;t++)y(e,t);for(let e=0;e<420;e++)x(1/40)}b||x(o),n.tex.needsUpdate=!0;let c=n.dust.uniforms.uTouch.value;for(let e of c)e.z*=Math.exp(-o*1.5);let l=e.hit??(e.ptr.on?e.ptr:null);if(l){if(n.ray.setFromCamera(new a(l.x,l.y),t),n.ray.ray.intersectPlane(n.plane,n.hand)){let t=c[n.trail];(e.hit||Math.hypot(t.x-n.hand.x,t.y-n.hand.y)>.16)&&(n.trail=(n.trail+1)%M,c[n.trail].set(n.hand.x,n.hand.y,e.hit?1.5:.75,0))}e.hit&&=(n.jellies.forEach((e,t)=>{n.ray.ray.distanceToPoint(n.a.copy(e.p))>k[t]*1.35||(e.scare=1,e.ph=Math.ceil(e.ph),s.uInfo.value[t].y=0,n.ray.ray.closestPointToPoint(e.p,n.a),e.away.copy(e.p).sub(n.a).setZ(0).normalize())}),null)}for(let e of s.uInfo.value)e.y+=o;let u=N[e.kind],d=1-Math.exp(-o*2.2);s.uBell.value.lerp(n.c.set(u.bell),d),s.uRim.value.lerp(n.c.set(u.rim),d),s.uCore.value.lerp(n.c.set(u.core),d);let f=s.uShape.value;f.set(f.x+(u.shape[0]-f.x)*d,f.y+(u.shape[1]-f.y)*d,f.z+(u.shape[2]-f.z)*d,f.w+(u.shape[3]-f.w)*d),s.uStripes.value+=(u.stripes-s.uStripes.value)*d;let p=r.viewport.dpr*(r.size.height/900);s.uSize.value=25*p*(T?1.35:1),n.dust.uniforms.uSize.value=26*p}),(0,w.jsxs)(w.Fragment,{children:[(0,w.jsx)(`mesh`,{material:n.sea,frustumCulled:!1,renderOrder:-1,children:(0,w.jsx)(`planeGeometry`,{args:[2,2]})}),(0,w.jsx)(`points`,{geometry:n.dg,material:n.dust,frustumCulled:!1}),(0,w.jsx)(`points`,{geometry:n.geo,material:n.mat,frustumCulled:!1})]})}function z(){let e=(0,C.useRef)({x:0,y:0});return v(({camera:t,pointer:n,size:r},i)=>{let a=1-Math.exp(-Math.min(i,.05)*1.6),o=r.width<760||b;e.current.x+=((o?0:n.x)-e.current.x)*a,e.current.y+=((o?0:n.y)-e.current.y)*a,t.position.set(e.current.x*.7,e.current.y*.35,b?9.4:r.width<760?11:8.6),t.lookAt(0,0,-.5)}),null}function B(){let e=(0,C.useMemo)(()=>({kind:+!!b,calm:1,hit:null,ptr:{x:0,y:0,on:!1}}),[]),[t,n]=(0,C.useState)(`moon`),[i,a]=(0,C.useState)(!1),o=N.find(e=>e.value===t),s=e=>({x:e.clientX/window.innerWidth*2-1,y:1-e.clientY/window.innerHeight*2});return(0,w.jsxs)(`div`,{className:`stage jel`,onPointerMove:t=>Object.assign(e.ptr,s(t),{on:!0}),onPointerLeave:()=>e.ptr.on=!1,onPointerDown:t=>{t.target.closest(`.dock`)||(e.hit={...s(t),click:!0})},children:[(0,w.jsx)(`style`,{children:V}),(0,w.jsxs)(y,{dpr:[1,2],camera:{fov:42,near:.1,far:60,position:[0,0,8.6]},gl:{antialias:!1,alpha:!1},children:[(0,w.jsx)(z,{}),(0,w.jsx)(R,{ctl:e})]}),(0,w.jsxs)(`div`,{className:`overlay`,children:[(0,w.jsx)(S,{id:t,meta:`${A.reduce((e,t)=>e+t,0).toLocaleString()} 个光点 · 触手跟着走过的路`,title:o.label,sub:o.sub,aside:o.en}),(0,w.jsxs)(`div`,{className:`dock`,children:[(0,w.jsx)(x,{items:N.map(e=>({value:e.value,label:e.value===`nettle`?`黄金水母`:e.label})),value:t,onChange:t=>{e.kind=N.findIndex(e=>e.value===t),n(t)}}),(0,w.jsx)(`span`,{className:`dock-sep`}),(0,w.jsxs)(`button`,{className:`seg`,"aria-pressed":i,onClick:()=>{e.calm=i?1:.45,a(!i)},children:[i&&(0,w.jsx)(r.span,{layoutId:`jel-slow`,className:`seg-bg`}),(0,w.jsx)(`span`,{children:`慢下来`})]})]}),(0,w.jsx)(`p`,{className:`hint`,children:`点一下水母 · 划过水面看浮游生物发光`})]})]})}var V=`
.jel { background: #03101f; touch-action: none; }
.jel canvas { display: block; }
@media (max-width: 760px) { .jel .dock .seg { padding: 0 11px; flex: none; } }
`;export{B as default};