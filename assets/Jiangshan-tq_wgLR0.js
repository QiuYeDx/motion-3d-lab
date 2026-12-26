import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{t as i}from"./use-spring-BnbsTDSd.js";import{t as a}from"./use-motion-value-C8St-fsU.js";import{i as o,r as s}from"./index-BFwfr_Xp.js";import{Dn as c,E as l,Ht as u,On as d,P as f,T as p,cn as m,et as h,h as g,in as _,kn as v,mt as y,nn as b,u as x}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as S}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as C}from"./iso-CZs2huui.js";import{t as w}from"./Seg-CSJd-HoZ.js";import{a as T}from"./isoWarmup-DLZfwdYq.js";import{n as E}from"./glsl-CWQmPFgc.js";var D=e(t(),1),O=Math.tan(15*Math.PI/180),k=[{z:-60,base:.12,h:[.22,.5],w:[5,10],fade:.7,gap:.12,seed:3},{z:-44,base:.02,h:[.3,.78],w:[3.6,7],fade:.44,gap:.3,seed:11},{z:-30,base:-.14,h:[.32,.92],w:[2.4,5],fade:.2,gap:.4,seed:23},{z:-20,base:-.36,h:[.28,.78],w:[1.6,3.4],fade:.06,gap:.47,seed:37},{z:-13,base:-.62,h:[.2,.5],w:[1.1,2.4],fade:0,gap:.5,seed:41},{z:-8,base:-1.04,h:[.2,.46],w:[.8,1.7],fade:0,gap:.46,seed:59}];function A(e){let t=e*7919+13;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}var j=e=>{let t=Math.sin(e*127.1)*43758.5453;return t-Math.floor(t)},M=e=>{let t=Math.floor(e),n=e-t,r=n*n*(3-2*n);return j(t)*(1-r)+j(t+1)*r};function N(e,t){let n=(t-e.x)/e.w;if(Math.abs(n)>=1)return e.y0;let r=0;for(let[t,i,a,o,s]of e.bumps){let e=Math.abs(n-t)/i;e<1&&(r=Math.max(r,a*(1-e**+o)**s))}let i=(M(n*9+e.seed)-.5)*.09+(M(n*26+e.seed*3)-.5)*.045,a=Math.min(1,(1-Math.abs(n))*5);return e.y0+e.H*Math.max(0,r+i*a*(.4+r))}function P(e){let t=A(e.seed),n=-e.z*O,r=n*2.6,i=[],a=(e.w[0]+e.w[1])*.17;for(let o=-r;o<62+r;o+=a*(.7+t()*.6)){let r=M(o/(n*1.9)+e.seed*5)*.72+M(o/(n*.6)+e.seed)*.28;if(r<e.gap||e.z>-14&&[G.fisher,G.bridge,G.fall].some((t,n)=>Math.abs(o-t)<[3.4,5.4,2.6][n]*(e.z>-9?.72:1)))continue;let a=Math.min(1,(r-e.gap)/(.86-e.gap)),s=t(),c=n*(e.h[0]+(e.h[1]-e.h[0])*a**.8*(.55+s*.55)),l=(e.w[0]+(e.w[1]-e.w[0])*t())*(.6+.4*a),u=[[(t()-.5)*.3,.72+t()*.2,1,1.05+t()*.5,1.05+t()*.35]],d=2+Math.floor(t()*3);for(let e=0;e<d;e++){let e=(t()*2-1)*.66;u.push([e,Math.min(1-Math.abs(e),.24+t()*.2),.34+t()*.42,1.2+t()*.6,.9+t()*.3])}i.push({x:o,w:l,y0:n*(e.base-(1-s)*.09),H:c,seed:t()*50,bumps:u})}return i.sort((e,t)=>t.y0+t.H*.4-(e.y0+e.H*.4)),i}function F(e,t){let n=[],r=[],i=[],a=[];for(let o of e){let e=n.length/3;for(let s=0;s<=72;s++){let c=o.x+o.w*(s/72*2-1),l=N(o,c);n.push(c,l,0,c,o.y0-t*.05,0),r.push(l,l);for(let e=0;e<2;e++)i.push(o.x+o.bumps[0][0]*o.w,o.y0,o.H,o.seed);s<72&&a.push(e+s*2,e+s*2+1,e+s*2+2,e+s*2+2,e+s*2+1,e+s*2+3)}}let o=new l;return o.setAttribute(`position`,new h(n,3)),o.setAttribute(`aCrest`,new h(r,1)),o.setAttribute(`aInfo`,new h(i,4)),o.setIndex(a),o}var I={trunk:0,leaf:1,leafDark:2,wall:3,roof:4,wood:5,red:6,white:7},L=class{pos=[];tone=[];flap=[];idx=[];x=0;y=0;s=1;at(e,t,n){return this.x=e,this.y=t,this.s=n,this}poly(e,t,n=0){let r=this.pos.length/3,i=e.map(([e,t])=>new c(e,t));m.isClockWise(i)&&i.reverse();for(let e of i)this.pos.push(this.x+e.x*this.s,this.y+e.y*this.s,0),this.tone.push(t),this.flap.push(n*Math.abs(e.x)*this.s);for(let e of m.triangulateShape(i,[]))this.idx.push(r+e[0],r+e[1],r+e[2])}blob(e,t,n,r,i,a=.12,o=18){let s=[];for(let i=0;i<o;i++){let c=i/o*Math.PI*2,l=1+(j(e*31+t*17+i)-.5)*a*2;s.push([e+Math.cos(c)*n*l,t+Math.sin(c)*r*l])}this.poly(s,i)}stroke(e,t,n,r){let i=[],a=[];e.forEach((r,o)=>{let s=e[Math.max(0,o-1)],c=e[Math.min(e.length-1,o+1)],l=Math.hypot(c[0]-s[0],c[1]-s[1])||1,u=(t+(n-t)*o/(e.length-1))/2,d=-(c[1]-s[1])/l*u,f=(c[0]-s[0])/l*u;i.push([r[0]+d,r[1]+f]),a.unshift([r[0]-d,r[1]-f])}),this.poly([...i,...a],r)}geometry(){let e=new l;return e.setAttribute(`position`,new h(this.pos,3)),e.setAttribute(`aTone`,new h(this.tone,1)),e.setAttribute(`aFlap`,new h(this.flap,1)),e.setIndex(this.idx),e}};function R(e,t){let n=(t()-.5)*.5,r=e=>[n*e*e+Math.sin(e*5+n*9)*.035,e*.9];e.stroke([0,.25,.5,.75,1].map(r),.06,.022,I.trunk);let i=4+Math.floor(t()*2);for(let n=0;n<i;n++){let a=.42+n/(i-1)*.58,o=n===i-1?0:n%2?1:-1,[s,c]=r(a),l=(1.12-a)*.42,u=s+o*l;o&&e.stroke([[s,c-.04],[s+o*l*.5,c+0],[u,c+.02]],.022,.012,I.trunk);let d=.13+(1-a)*.17+t()*.03;e.blob(u,c+.035,d*1.08,.05,I.leafDark,.1),e.blob(u,c+.056,d,.045,I.leaf,.12)}}function z(e,t){e.stroke([[0,0],[.02,.4],[-.02,.62]],.055,.02,I.trunk);for(let n=0;n<6;n++){let r=n/6*Math.PI*2+t();e.blob(Math.cos(r)*.17,.66+Math.sin(r)*.13,.13,.1,n%2?I.leaf:I.leafDark,.16,14)}}function B(e,t=1,n=1){let r=0;e.poly([[-t*.52,-.05],[t*.52,-.05],[t*.52,.03],[-t*.52,.03]],I.wood);for(let i=0;i<n;i++){let n=t*(1-i*.24);e.poly([[-n*.4,r],[n*.4,r],[n*.4,r+.24],[-n*.4,r+.24]],I.wall);let a=Math.max(3,Math.round(n*5));for(let t=0;t<=a;t++){let i=-n*.4+t/a*n*.8;e.poly([[i-.012,r],[i+.012,r],[i+.012,r+.25],[i-.012,r+.25]],I.red)}r+=.23,e.poly([[-n*.6,r+.055],[-n*.5,r],[n*.5,r],[n*.6,r+.055],[n*.4,r+.09],[n*.27,r+.2],[-n*.27,r+.2],[-n*.4,r+.09]],I.roof),r+=.17}e.poly([[-t*.05,r],[t*.05,r],[0,r+.12]],I.roof)}function V(e){let t=0;for(let n=0;n<7;n++){let r=.2*(1-n*.09);e.poly([[-r*.72,t],[r*.72,t],[r*.68,t+.13],[-r*.68,t+.13]],I.wall),e.poly([[-r*.16,t],[r*.16,t],[r*.16,t+.09],[-r*.16,t+.09]],I.red),e.poly([[-r*1.25,t+.15],[-r,t+.115],[r,t+.115],[r*1.25,t+.15],[r*.7,t+.18],[-r*.7,t+.18]],I.roof),t+=.17}e.poly([[-.018,t],[.018,t],[0,t+.24]],I.roof)}function H(e,t){let n=e=>.16+.12*Math.cos(e/t*Math.PI),r=[],i=[];for(let e=0;e<=24;e++){let a=(e/24-.5)*t;r.push([a,n(a)+.045]),i.unshift([a,n(a)])}e.poly([...r,...i],I.wood);for(let r=0;r<=26;r++){let i=(r/26-.5)*t,a=n(i);if(r%2==0)for(let t of[-.03,.03])e.poly([[i+t-.01,-.12],[i+t+.01,-.12],[i+t*.6+.01,a],[i+t*.6-.01,a]],I.trunk);e.poly([[i-.006,a+.04],[i+.006,a+.04],[i+.006,a+.13],[i-.006,a+.13]],I.red)}e.stroke(r.map(([e,t])=>[e,t+.085]),.012,.012,I.red)}function U(e){let t=new L;if(t.poly([[-.62,.12],[-.46,-.02],[.44,-.02],[.66,.17],[.4,.06],[-.4,.05]],I.wood),t.poly([[-.24,.05],[.16,.05],[.14,.2],[.02,.25],[-.12,.25],[-.22,.2]],I.wall),e){t.stroke([[.24,.05],[.24,1.02]],.018,.012,I.trunk),t.poly([[.22,.24],[-.24,.3],[-.2,.9],[.22,.98]],I.white);for(let e=1;e<5;e++)t.stroke([[.22,.24+e*.148],[-.235+e*.008,.3+e*.12]],.01,.01,I.wood)}else t.stroke([[.36,.06],[.38,.26]],.06,.035,I.trunk),t.blob(.385,.29,.026,.028,I.white,0,10),t.poly([[.32,.3],[.45,.3],[.385,.36]],I.roof),t.stroke([[.28,.5],[.62,-.1]],.01,.01,I.trunk);return t.geometry()}function W(){let e=new L,t=A(5);for(let n=0;n<9;n++){let r=Math.ceil(n/2);e.at(-r*.62+t()*.2,(n%2?1:-1)*r*.3+t()*.16,.5+t()*.1),e.stroke([[-.34,.02],[0,0],[.24,.05],[.44,.03]],.05,.016,I.white),e.stroke([[-.3,.01],[-.56,-.02]],.014,.008,I.trunk),e.blob(.45,.034,.018,.014,I.red,0,8);let i=e.pos.length/3;e.poly([[.1,.02],[-.12,.02],[-.3,.44],[-.14,.5],[.02,.3]],I.white),e.poly([[-.3,.44],[-.14,.5],[-.2,.56],[-.36,.5]],I.trunk);for(let t=i;t<e.pos.length/3;t++)e.flap[t]=e.pos[t*3+1]-e.y+n*10}return e.geometry()}var G={fisher:9,bridge:23,fall:36,hall:47,end:60};function ee(e){let t=k[e],n=-t.z*O,r=P(t),i=A(t.seed+100),a=new L,o=n*(t.base-.03),s=(e,i,a,o)=>{let s={x:e,w:i,y0:n*t.base,H:n*a,seed:o,bumps:[[0,.86,1,1.35,1.1],[-.42,.42,.62,1.4,1],[.44,.4,.56,1.5,1]]};return r.push(s),r.sort((e,t)=>t.y0+t.H*.4-(e.y0+e.H*.4)),s},c=new Map;if(e===2){let e=s(G.fall,5.2,1.12,7.3);c.set(e,{x:e.x+.35,y:e.y0+e.H*.4,w:.62,h:e.H*.72});let t=s(8,4,.86,17.3);c.set(t,{x:t.x-.5,y:t.y0+t.H*.36,w:.4,h:t.H*.6})}let l=e===3?s(G.hall,4.3,.62,21.1):null,u=e=>r.reduce((t,n)=>Math.max(t,Math.abs(e-n.x)<n.w?N(n,e):-1e9),-1e9),d=(e,t)=>{let n=e;for(let r=-t;r<=t;r+=.1)u(e+r)-Math.abs(r)*.05>u(n)-Math.abs(n-e)*.05&&(n=e+r);return n};if(e>=1){let t=[0,.95,1.05,.98,.8,.86][e];for(let n of r){let r=e===1||e===5?2:e===4?3:5;for(let e=0;e<r;e++){let e=n.x+(i()*2-1)*n.w*.72,r=N(n,e);r<n.y0+n.H*.12||r<u(e)-.02||(a.at(e,r-.05*t,t*(.6+i()*.5)),(i()<.72?R:z)(a,i))}}}if(e===4){a.at(G.bridge,o+.1,1),H(a,9),a.at(G.bridge,o+.42,.95),B(a,1.1,2);let e=d(-1,3.4);u(e)>n*(t.base+.05)&&(a.at(e,u(e)-.08,.6),B(a,1,1))}if(e===3&&l){let e=(e,t,n,r)=>{let i=G.hall+e,o=Math.min(u(i-n),u(i+n));a.at(i,u(i)-.1-(u(i)-o)*.6,t),r(a)};e(.1,1.5,1,e=>B(e,1.5,3)),e(-1.9,1.15,.6,e=>B(e,1.1,2)),e(1.9,1.05,.6,e=>B(e,1.2,1)),e(3.1,1.9,.27,V)}if(e===2)for(let e of[1.5,21,52]){let t=d(e,2);a.at(t,Math.min(u(t-.26),u(t+.26))-.12,1.7),V(a)}let f=[],p=0;return r.forEach((e,t)=>{!c.has(e)&&t<r.length-1||(f.push({geo:F(r.slice(p,t+1),n),fall:c.get(e)}),p=t+1)}),{peaks:f,props:a.geometry()}}var K=n(),te=[{value:`qing`,label:`青绿`},{value:`gold`,label:`金碧`},{value:`ink`,label:`水墨`}],ne={qing:[`#d9bd88`,`#b08a4e`,`#c79a5c`,`#4f9a7c`,`#1c6c93`,`#2b8a86`,`#2b3a35`,`#c8452f`,`#4b3526`,`#3d7f5c`,`#22503f`,`#efe0bd`,`#33424c`,`#8a5a34`,`#b8412c`,`#f8f1df`],gold:[`#14223f`,`#070c1b`,`#1c2b45`,`#17555c`,`#143c78`,`#1d5f73`,`#e9bd62`,`#f3cf7e`,`#c99a4a`,`#2c7a6b`,`#154a4e`,`#f1d594`,`#d9a548`,`#a87633`,`#e0694a`,`#fff0cc`],ink:[`#ebe5d8`,`#c9c0ae`,`#ddd6c8`,`#a3a39c`,`#4d5355`,`#6b7070`,`#1f2224`,`#b8372a`,`#26282a`,`#5d6462`,`#33383a`,`#f0ebdf`,`#34393b`,`#6e6a62`,`#b8372a`,`#faf7ef`]},re={qing:{fg:`#2a2116`,fg2:`rgba(42,33,22,.74)`,soft:`#dcc290`,glass:`rgba(250,238,210,.66)`},gold:{fg:`#fbe9c2`,fg2:`rgba(251,233,194,.74)`,soft:`#14223f`,glass:`rgba(16,26,52,.66)`},ink:{fg:`#22211e`,fg2:`rgba(34,33,30,.7)`,soft:`#ebe5d8`,glass:`rgba(250,247,240,.7)`}},q=`
precision highp float;
uniform vec3 uPal[16];
uniform vec4 uCam;   // x, y of the painting camera, half view (tan) in x and y
uniform float uOpen, uTime, uFade, uGold, uInk;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.28 + noise(p * 4.3 + 3.0) * 0.17; }
// 1 inside what the painting camera sees at this depth; only matters once the sheets are taken apart
float seen(vec3 w) {
  vec2 c = abs(w.xy - uCam.xy) / (uCam.zw * -w.z);
  return mix(1.0, step(max(c.x, c.y), 1.0), step(0.001, uOpen));
}`,ie=`
attribute float aCrest;
attribute vec4 aInfo;
varying vec3 vW;
varying float vD;
varying vec4 vInfo;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vD = aCrest - position.y; vInfo = aInfo;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,ae=q+`
varying vec3 vW;
varying float vD;
varying vec4 vInfo;
void main() {
  float H = vInfo.z, seed = vInfo.w;
  vec2 p = vec2(vW.x - vInfo.x, vW.y - vInfo.y);
  float h = p.y / H;                       // 0 foot … 1 summit
  float n = fbm(p * 1.7 / H * 3.0 + seed);
  float slope = length(vec2(dFdx(vD), dFdy(vD))) / max(1e-5, length(vec2(dFdx(vW.y), dFdy(vW.y))) + 1e-5);
  float d = vD / max(1.0, slope);          // rough distance to the outline
  // folds fan out from the summit: a hard dark edge on one side of each, fading out to the next
  float q = p.x / (vD + H * 0.34);
  float s1 = q * 4.2 + n * 1.5 + seed;
  float s2 = q * 11.0 + fbm(p * 4.0 / H * 3.0 + seed * 2.0) * 2.4;
  float w1 = fwidth(s1), w2 = fwidth(s2);
  float c1 = fract(s1), c2 = fract(s2);
  float body = smoothstep(0.0, 0.95, c1) * 0.66 + smoothstep(0.0, 1.0, c2) * 0.34;
  float l1 = 1.0 - smoothstep(0.0, 0.035 + w1 * 1.2, min(c1, 1.0 - c1));
  float l2 = (1.0 - smoothstep(0.0, 0.05 + w2 * 1.2, min(c2, 1.0 - c2))) * (1.0 - smoothstep(0.25, 0.7, w2));
  l1 *= 1.0 - smoothstep(0.25, 0.7, w1);
  // malachite below, azurite on top, some hills more one than the other
  float kind = hash(vec2(seed, 3.1));
  vec3 top = mix(uPal[4], uPal[5], smoothstep(0.35, 0.75, kind));
  vec3 col = mix(uPal[2], uPal[3], smoothstep(0.04, 0.42, h + (n - 0.5) * 0.25));
  col = mix(col, top, smoothstep(0.3 + kind * 0.25, 0.82, h + (n - 0.5) * 0.35));
  col *= mix(0.68, 1.16, body);
  col = mix(col, mix(uPal[2], uPal[0], 0.4), (1.0 - body) * 0.0 + smoothstep(0.7, 1.0, body) * 0.22 * (1.0 - uGold));
  col *= 0.93 + 0.14 * noise(vW.xy * 9.0) ;
  // ink: washes thin out towards the foot
  col = mix(col, mix(uPal[0], col, 0.25 + 0.75 * smoothstep(0.0, 0.8, h) * (0.55 + 0.45 * (1.0 - body))), uInk);
  float px = fwidth(vW.y) ;
  float rim = 1.0 - smoothstep(px * 0.8, px * 2.4, d);
  float line = max(rim, max(l1 * 0.62, l2 * 0.26) * smoothstep(0.02, 0.4, h));
  col = mix(col, uPal[6], line * mix(0.72, 0.95, uGold));
  // moss dots along the ridges
  vec2 g = vW.xy * 7.0 / sqrt(H); vec2 gi = floor(g);
  float dotR = length(fract(g) - 0.5 - (vec2(hash(gi), hash(gi + 5.0)) - 0.5) * 0.5);
  float moss = (1.0 - smoothstep(0.13, 0.2, dotR)) * step(0.62, hash(gi + 9.0)) * smoothstep(0.35, 0.05, vD / H) * smoothstep(0.35, 0.7, h);
  col = mix(col, uPal[10], moss * 0.8 * (1.0 - smoothstep(0.1, 0.35, fwidth(g.y))));
  col += uGold * uPal[6] * smoothstep(0.5, 1.0, body) * smoothstep(0.55, 1.0, h) * 0.2;
  col = mix(col, uPal[0], uFade * (1.0 - uGold * 0.25));
  float a = smoothstep(0.0, 0.26, h + (fbm(vW.xy * vec2(0.9, 2.2) / H * 4.0 + uTime * 0.03) - 0.5) * 0.22);
  gl_FragColor = vec4(col, a * seen(vW));
}`,J=q+`
attribute float aTone, aFlap;
uniform float uBirds;
varying vec3 vW;
varying vec3 vCol;
void main() {
  vec3 p = position;
  float id = floor((aFlap + 2.0) / 10.0);
  p.y += uBirds * (aFlap - id * 10.0) * (sin(uTime * 5.2 + id * 1.7) * 1.05 - 0.55);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vCol = uPal[8 + int(aTone + 0.5)];
  gl_Position = projectionMatrix * viewMatrix * w;
}`,Y=q+`
varying vec3 vW;
varying vec3 vCol;
void main() {
  vec3 col = vCol * (0.9 + 0.2 * noise(vW.xy * 14.0));
  gl_FragColor = vec4(mix(col, uPal[0], uFade), seen(vW));
}`,X=`
varying vec3 vW;
varying vec2 vUv;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,Z=q+`
uniform float uWater, uHH, uSeed, uBack;
varying vec3 vW;
varying vec2 vUv;
void main() {
  vec2 p = vW.xy / uHH;
  vec2 c = abs(vW.xy - uCam.xy) / (uCam.zw * -vW.z);
  float m = max(c.x, c.y);
  float bg = 0.0; vec3 col = uPal[0];
  if (uBack > 0.5) {
    float weave = 0.5 + 0.25 * sin(vW.x * 26.0) + 0.25 * sin(vW.y * 26.0);
    float blot = fbm(vW.xy * 0.13);
    col = mix(uPal[0], uPal[1], smoothstep(0.25, 1.25, length((vW.xy - uCam.xy) / (uCam.zw * -vW.z) * vec2(0.72, 0.9))) * 0.8 + (blot - 0.5) * 0.35);
    col *= 0.975 + 0.05 * weave * (1.0 - smoothstep(0.02, 0.1, fwidth(vW.x)));
    // sun / moon hangs with the camera: it is infinitely far away
    vec2 s = (vW.xy - uCam.xy) / uHH - vec2(-0.42 * uCam.z / uCam.w, 0.62);
    float r = length(s), e = fwidth(r);
    float disc = 1.0 - smoothstep(0.105 - e, 0.105 + e, r);
    col = mix(col, uPal[7], disc * (0.82 + 0.18 * noise(s * 60.0)));
    col += uGold * uPal[7] * exp(-r * r * 9.0) * 0.28 * (1.0 - disc);
    bg = 1.0;
  }
  // net-like ripples below the water line, the way the old painters did it
  float below = uWater - p.y;
  vec2 q = vec2(p.x * 7.0, p.y * 26.0);
  q.y += sin(q.x * 1.7 + uSeed + uTime * 0.35) * 0.32 + sin(q.x * 3.9 - uTime * 0.22) * 0.14;
  float rip = abs(fract(q.y) - 0.5) * 2.0;
  float ew = fwidth(q.y);
  float line = (1.0 - smoothstep(0.0, 0.1 + ew * 1.6, rip)) * smoothstep(0.35, 0.62, noise(vec2(q.x * 0.9 + uSeed, floor(q.y) * 3.1)));
  float wa = line * smoothstep(0.0, 0.06, below) * (1.0 - smoothstep(0.3, 0.5, below)) * 0.34 * (1.0 - uFade);
  // mist lies on the water line
  float mist = smoothstep(0.42, 0.75, fbm(vec2(p.x * 1.1 - uTime * 0.012 + uSeed, p.y * 4.0))) * exp(-pow((p.y - uWater - 0.05) * 6.0, 2.0)) * 0.72 * (1.0 - uBack);
  vec3 mc = mix(uPal[0], vec3(1.0), 0.28 * (1.0 - uGold));
  float a = max(bg, mist);
  col = mix(mix(mc, col, bg), uPal[6], wa / max(0.001, max(a, wa)));
  a = max(a, wa);
  // opened up: tint the pane and draw its frame
  float inside = step(m, 1.0);
  vec2 fw = fwidth(c);
  float fr = max(step(1.0 - fw.x * 2.2, c.x), step(1.0 - fw.y * 2.2, c.y)) * inside;
  vec3 pane = mix(uPal[0], vec3(1.0), 0.3 - 0.2 * uGold);
  float pa = 0.16 * uOpen * (1.0 - bg);
  col = mix(mix(pane, col, clamp(a / max(a + pa, 0.001), 0.0, 1.0)), uPal[6], fr * uOpen * 0.75);
  a = max(max(a, pa), fr * uOpen * 0.75);
  gl_FragColor = vec4(col, a * mix(1.0, inside, step(0.001, uOpen)));
}`,oe=q+`
varying vec3 vW;
varying vec2 vUv;
void main() {
  float x = (vUv.x - 0.5) * 2.0;
  float spread = mix(1.0, 0.34, smoothstep(0.0, 1.0, vUv.y));
  float edge = 1.0 - smoothstep(spread * 0.72, spread, abs(x) + (noise(vec2(vUv.y * 14.0, uTime * 0.5)) - 0.5) * 0.2);
  float th = noise(vec2(x / spread * 9.0, vUv.y * 5.0 + uTime * 1.5)) * 0.6 + noise(vec2(x / spread * 21.0, vUv.y * 9.0 + uTime * 2.6)) * 0.4;
  vec3 col = mix(uPal[15], uPal[4], smoothstep(0.5, 0.85, th) * 0.5);
  gl_FragColor = vec4(col, edge * smoothstep(1.0, 0.94, vUv.y) * smoothstep(0.0, 0.3, vUv.y) * 0.94 * seen(vW));
}`,se=q+`
attribute vec4 aRnd;
uniform float uPx;
uniform vec2 uSlot;
varying vec3 vW;
varying float vR;
void main() {
  // flakes of gold leaf drifting through the whole depth; they wrap round the camera
  float z = -3.0 - aRnd.z * 26.0;
  float w = -z * uCam.z * 2.6;
  vec3 p = vec3(aRnd.x * w + uTime * (0.12 + aRnd.w * 0.12), aRnd.y * 2.4 - uTime * (0.025 + 0.03 * aRnd.w), z);
  p.x = uCam.x + mod(p.x - uCam.x, w) - w * 0.5;
  p.y = uCam.y + (fract(p.y / 2.4) - 0.5) * 2.3 * -z * uCam.w;
  vW = p; vR = aRnd.w;
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  gl_PointSize = uPx * (0.02 + 0.03 * aRnd.w) / -v.z;
  // drawn once per gap between two sheets: only the flakes that float in this gap
  if (z > uSlot.x || z <= uSlot.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,ce=q+`
varying vec3 vW;
varying float vR;
void main() {
  float a = uTime * (0.6 + vR) + vR * 40.0;
  vec2 c = gl_PointCoord - 0.5; c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
  c.y /= 0.35 + 0.65 * abs(sin(a * 1.3));
  float k = step(max(abs(c.x), abs(c.y)), 0.3);
  gl_FragColor = vec4(mix(uPal[6], vec3(1.0, 0.9, 0.62), 0.4 + 0.6 * abs(sin(a * 1.3))), k * uGold * 0.85 * seen(vW));
}`,Q=-37;function le({ctl:e,mode:t}){T();let n=g(e=>e.size),r=g(e=>e.viewport.dpr),i=(0,D.useMemo)(()=>({t:3}),[]),a=(0,D.useRef)([]),o=(0,D.useRef)(null),s=(0,D.useRef)(null),m=(0,D.useMemo)(()=>{let e=e=>ne[e].map(e=>new d(...E(e))),t={uPal:{value:e(`qing`)},uCam:{value:new v(0,0,O,O)},uOpen:{value:0},uTime:{value:0},uGold:{value:0},uInk:{value:0}},n=(e,n,r={})=>new _({vertexShader:e,fragmentShader:n,uniforms:{...t,uFade:{value:0},...r},transparent:!0,depthTest:!1,depthWrite:!1,side:2}),r=k.map((e,t)=>{let r=-e.z*O;return{...e,hh:r,built:ee(t),peak:n(ie,ae,{uFade:{value:e.fade}}),prop:n(J,Y,{uFade:{value:e.fade*.8},uBirds:{value:0}}),silk:n(X,Z,{uFade:{value:e.fade},uWater:{value:e.base},uHH:{value:r},uSeed:{value:e.seed},uBack:{value:0}})}}),i=n(X,Z,{uFade:{value:1},uWater:{value:-9},uHH:{value:66*O},uSeed:{value:1},uBack:{value:1}}),a=new l;a.setAttribute(`position`,new p(new Float32Array(1560),3)),a.setAttribute(`aRnd`,new p(Float32Array.from({length:2080},()=>Math.random()),4));let o=new l;return o.setAttribute(`position`,new p(new Float32Array(24),3)),{shared:t,sheets:r,back:i,target:{qing:e(`qing`),gold:e(`gold`),ink:e(`ink`)},fall:n(X,oe),boat:n(J,Y,{uBirds:{value:0}}),bird:n(J,Y,{uBirds:{value:1}}),gold:k.map((e,t)=>n(se,ce,{uPx:{value:1},uSlot:{value:new c(k[t+1]?.z??0,e.z)}})),dust:a,ray:o,rayMat:new y({transparent:!0,depthTest:!1,depthWrite:!1,toneMapped:!1}),quad:new u(1,1),boatG:U(!1),sailG:U(!0),desk:new f,craneG:W()}},[]),h=(0,D.useMemo)(()=>[{x:G.fisher,k:4,s:.95,sail:!1,v:.05},{x:G.fisher+4.6,k:3,s:1.1,sail:!0,v:-.07},{x:17.4,k:3,s:1.15,sail:!0,v:.06},{x:29.5,k:4,s:.9,sail:!1,v:-.05},{x:40,k:3,s:1.1,sail:!0,v:.05},{x:G.end-2,k:4,s:1.05,sail:!0,v:.08}],[]),S=(0,D.useRef)(!0);x(({camera:c,gl:l},u)=>{let d=Math.min(u,1/30);C||(i.t+=d);let f=m.shared,p=S.current?1:1-Math.exp(-d*3.2);S.current=!1,m.target[t].forEach((e,t)=>f.uPal.value[t].lerp(e,p)),f.uGold.value+=(+(t===`gold`)-f.uGold.value)*p,f.uInk.value+=(+(t===`ink`)-f.uInk.value)*p;let g=e.open.get(),_=e.x.get()+e.px.get()*.5,v=e.py.get()*-.35,y=n.width/n.height;f.uTime.value=i.t,f.uOpen.value=g,f.uCam.value.set(_,v,O*(y<.8?y+(.8-y)*Math.min(1,g*2):Math.min(y,1.78)),O);for(let e of m.gold)e.uniforms.uPx.value=n.height*r/O/2;let x=-g*(y<.8?.82:1.02),w=g*.3,T=32+g*(y<.8?250:88);c.position.set(_+Math.sin(x)*Math.cos(w)*T,v+Math.sin(w)*T,-32+Math.cos(x)*Math.cos(w)*T),c.lookAt(_,v,-32),c.setViewOffset(n.width,n.height,g*(y<.8?-.1:-.045)*n.width,g*(y<.8?.09:0)*n.height,n.width,n.height);let E=f.uPal.value[0],D=f.uPal.value[1];m.desk.setRGB(E.x*.35+D.x*.65,E.y*.35+D.y*.65,E.z*.35+D.z*.65,b),l.setClearColor(m.desk,1),a.current.forEach((e,t)=>{let n=h[t];if(!e)return;let r=k[n.k];e.position.set(n.x+Math.sin(i.t*n.v+t)*1.6,-r.z*O*(r.base-.15)+Math.sin(i.t*1.1+t)*.03,0),e.rotation.z=Math.sin(i.t*.9+t*2)*.03,e.scale.set(n.s*Math.tanh(Math.cos(i.t*n.v+t)*Math.sign(n.v)*9),n.s,1)});let A=(i.t*.75+14)%60-30;o.current.position.set(_*.425+(A+(C?17:0))*2.05,5.1+Math.sin(i.t*.3)*.8,Q);let j=m.ray.attributes.position,M=f.uCam.value;[[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([e,t],n)=>{j.setXYZ(n*2,_,v,0),j.setXYZ(n*2+1,_+e*M.z*66,v+t*M.w*66,-66)}),j.needsUpdate=!0;let N=f.uPal.value[6];m.rayMat.color.setRGB(N.x,N.y,N.z),m.rayMat.opacity=g*.5,s.current.visible=g>.01});let w=e=>(e+1)*10;return(0,K.jsxs)(K.Fragment,{children:[(0,K.jsx)(`mesh`,{geometry:m.quad,material:m.back,position:[31,0,-66],scale:[260,60,1],renderOrder:0,frustumCulled:!1}),m.sheets.map((e,t)=>(0,K.jsxs)(`group`,{"position-z":e.z,children:[(0,K.jsx)(`mesh`,{geometry:m.quad,material:e.silk,position:[31,0,-.02],scale:[62+e.hh*8,e.hh*2.6,1],renderOrder:w(t),frustumCulled:!1}),e.built.peaks.map(({geo:n,fall:r},i)=>(0,K.jsxs)(`group`,{children:[(0,K.jsx)(`mesh`,{geometry:n,material:e.peak,renderOrder:w(t)+1+i*2,frustumCulled:!1}),r&&(0,K.jsx)(`mesh`,{geometry:m.quad,material:m.fall,position:[r.x,r.y,0],scale:[r.w,r.h,1],renderOrder:w(t)+2+i*2,frustumCulled:!1})]},i)),(0,K.jsx)(`mesh`,{geometry:e.built.props,material:e.prop,renderOrder:w(t)+7,frustumCulled:!1}),h.map((e,n)=>e.k===t&&(0,K.jsx)(`mesh`,{ref:e=>void(a.current[n]=e),geometry:e.sail?m.sailG:m.boatG,material:m.boat,renderOrder:w(t)+8,frustumCulled:!1},`b${n}`))]},t)),(0,K.jsx)(`mesh`,{ref:o,geometry:m.craneG,material:m.bird,renderOrder:w(k.filter(e=>e.z<Q).length-1)+9,frustumCulled:!1,scale:1.85}),m.gold.map((e,t)=>(0,K.jsx)(`points`,{geometry:m.dust,material:e,renderOrder:w(t)+9,frustumCulled:!1},t)),(0,K.jsx)(`lineSegments`,{ref:s,geometry:m.ray,material:m.rayMat,renderOrder:90,frustumCulled:!1})]})}var $=[{x:0,t:`卷首`,d:`远山淡，近山浓。往前走一步，前面的走得多，后面的走得少。`},{x:G.fisher,t:`渔舟`,d:`有人撑船，有人张帆。水纹一根一根，画得像网。`},{x:G.bridge,t:`长桥`,d:`桥架在水浅的地方，中间留了一座亭子，走累了可以坐。`},{x:G.fall,t:`飞瀑`,d:`水从石青里落下来，到了山脚就散成雾。`},{x:G.hall,t:`楼阁`,d:`山坳里藏着一群房子，屋檐都往上翘。`},{x:G.end,t:`卷尾`,d:`船往外走，山往后退。往回拖，再看一遍。`}];function ue(){let e=a(C?45.5:0),t=a(0),n=i(0,{stiffness:50,damping:16}),c=i(0,{stiffness:50,damping:16}),l=(0,D.useMemo)(()=>({x:e,open:t,px:n,py:c}),[e,t,n,c]),[u,d]=(0,D.useState)(`qing`),[f,p]=(0,D.useState)(!1),[m,h]=(0,D.useState)(0),g=(0,D.useRef)(null),_=(0,D.useRef)(0),v=(0,D.useRef)(null),y=e=>Math.min(G.end+1,Math.max(0,e));(0,D.useEffect)(()=>e.on(`change`,e=>h($.reduce((t,n,r)=>Math.abs(n.x-e)<Math.abs($[t].x-e)?r:t,0))),[e]),(0,D.useEffect)(()=>{if(C)return;let t=0,n=performance.now(),r=1,i=a=>{let o=Math.min(.05,(a-n)/1e3);n=a,a>_.current&&!v.current&&(e.get()>=G.end&&(r=-1),e.get()<=0&&(r=1),e.set(y(e.get()+r*o*1.15*Math.min(1,(a-_.current)/1500)))),t=requestAnimationFrame(i)};return _.current=performance.now()+900,t=requestAnimationFrame(i),()=>cancelAnimationFrame(t)},[e]);let b=()=>{_.current=performance.now()+5e3,g.current?.stop()},x=t=>{b(),g.current=r(e,y(t),{duration:1.1+Math.abs(t-e.get())*.035,ease:[.4,0,.15,1]}),_.current=performance.now()+7e3},T=()=>{v.current&&(v.current=null,b(),g.current=r(e,e.get(),{type:`inertia`,velocity:e.getVelocity(),power:.7,timeConstant:420,min:0,max:G.end+1,bounceStiffness:120,bounceDamping:26}))},E=re[u];return(0,K.jsxs)(`div`,{className:`stage qls`,style:{"--fg":E.fg,"--fg-2":E.fg2,"--glass":E.glass,"--soft-bg":E.soft},onWheel:t=>{b(),e.set(y(e.get()+(Math.abs(t.deltaX)>Math.abs(t.deltaY)?t.deltaX:t.deltaY)*.008))},onPointerDown:e=>{e.target.closest(`button`)||(b(),v.current={id:e.pointerId,x:e.clientX},e.currentTarget.setPointerCapture(e.pointerId))},onPointerMove:t=>{n.set(t.clientX/innerWidth*2-1),c.set(t.clientY/innerHeight*2-1);let r=v.current;r?.id===t.pointerId&&(_.current=performance.now()+5e3,e.set(y(e.get()-(t.clientX-r.x)*(12/innerHeight))),r.x=t.clientX)},onPointerUp:T,onPointerCancel:T,children:[(0,K.jsx)(`style`,{children:de}),(0,K.jsx)(S,{flat:!0,dpr:[1,2],camera:{fov:30,near:.5,far:400,position:[0,0,0]},gl:{antialias:!0,alpha:!1},children:(0,K.jsx)(le,{ctl:l,mode:u})}),(0,K.jsxs)(`div`,{className:`overlay`,children:[(0,K.jsxs)(s.div,{className:`qls-copy`,animate:{opacity:+!f,x:f?24:0},initial:!1,transition:{duration:.5,ease:[.23,1,.32,1]},children:[(0,K.jsx)(`div`,{className:`qls-soft`}),(0,K.jsx)(`h1`,{children:`千里江山`}),(0,K.jsx)(o,{mode:`popLayout`,initial:!1,children:(0,K.jsxs)(s.p,{initial:{opacity:0,filter:`blur(6px)`},animate:{opacity:1,filter:`blur(0px)`},exit:{opacity:0,filter:`blur(6px)`},transition:{duration:.7},children:[(0,K.jsx)(`b`,{children:$[m].t}),$[m].d]},m)})]}),(0,K.jsxs)(s.div,{className:`qls-how`,initial:!1,animate:{opacity:+!!f,y:f?0:12},transition:{duration:.5,delay:f?.5:0,ease:[.23,1,.32,1]},children:[(0,K.jsx)(`h2`,{children:`六层绢，一台相机`}),(0,K.jsx)(`p`,{children:`没有哪一层自己在动，动的只有相机。同样往前走一步，近的那层几乎走出画面，远的那层才挪一点点。`})]}),(0,K.jsx)(`div`,{className:`qls-stops`,children:$.map((e,t)=>(0,K.jsx)(`button`,{"aria-pressed":t===m,onClick:()=>x(e.x),children:e.t},e.t))}),(0,K.jsxs)(`div`,{className:`dock`,children:[(0,K.jsx)(w,{items:te,value:u,onChange:d}),(0,K.jsx)(`span`,{className:`dock-sep`}),(0,K.jsx)(`button`,{className:`seg`,"aria-pressed":f,onClick:()=>{let e=!f;p(e),r(t,+!!e,{duration:1.9,ease:[.6,0,.1,1]})},children:(0,K.jsx)(`span`,{children:f?`合起来`:`拆开看`})})]}),(0,K.jsx)(`p`,{className:`hint`,children:`左右拖动 · 滚轮展卷`})]})]})}var de=`
.qls { background: #d9bd88; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.qls:active { cursor: grabbing; }
.qls canvas { display: block; }
.qls .overlay { transition: color .8s; }
.qls-copy { position: absolute; top: 84px; right: clamp(20px, 5vw, 76px); display: flex; flex-direction: row-reverse; gap: 22px; pointer-events: none !important; font-family: 'Songti SC', 'STSong', 'Noto Serif SC', 'SimSun', serif; isolation: isolate; }
.qls-copy h1, .qls-copy p { writing-mode: vertical-rl; margin: 0; }
.qls-copy h1 { font: 700 clamp(44px, 5vw, 70px)/1.1 'Songti SC', 'STSong', 'Noto Serif SC', 'SimSun', serif; letter-spacing: .12em; }
.qls-copy p { height: 15.5em; font-size: 17px; line-height: 2; letter-spacing: .12em; color: var(--fg); }
.qls-copy p b { display: inline-block; margin-bottom: .8em; padding: .5em .12em .42em; border-radius: 3px; background: #b8372a; color: #fff3e0; font-weight: 600; line-height: 1.3; }
.qls-soft { position: absolute; z-index: -1; inset: -70px -110px -90px -90px; background: radial-gradient(closest-side, var(--soft-bg) 0%, color-mix(in srgb, var(--soft-bg) 76%, transparent) 52%, transparent 100%); opacity: .82; transition: opacity .6s; }
.qls-how { position: absolute; right: clamp(24px, 5vw, 76px); bottom: 118px; width: min(380px, calc(100% - 48px)); pointer-events: none !important; }
.qls-how h2 { margin: 0; font: 600 clamp(26px, 3vw, 40px)/1.15 var(--display); letter-spacing: -.02em; }
.qls-how p { margin: 14px 0 0; font-size: 15px; line-height: 1.75; color: var(--fg-2); }
.qls-stops { position: absolute; left: 24px; bottom: 26px; display: flex; gap: 2px; padding: 0 6px; border-radius: 10px; background: color-mix(in srgb, var(--soft-bg) 62%, transparent); white-space: nowrap; transition: background .6s; }
.qls .hint { padding: 6px 9px; margin: 0 -9px -6px 0; border-radius: 10px; background: color-mix(in srgb, var(--soft-bg) 62%, transparent); }
.qls-stops button { flex: none; border: 0; background: none; padding: 8px 9px; font: 500 13px/1 var(--sans); color: var(--fg-2); opacity: .8; cursor: pointer; transition: opacity .3s, color .3s; }
.qls-stops button[aria-pressed='true'] { color: var(--fg); opacity: 1; box-shadow: inset 0 -2px 0 -0.5px #b8372a; }
@media (max-width: 760px) {
  .qls-copy { top: 72px; gap: 12px; }
  .qls-copy h1 { font-size: 38px; }
  .qls-copy p { font-size: 14px; }
  .qls-stops { left: 50%; transform: translateX(-50%); bottom: 76px; }
  .qls-stops button { padding: 8px 8px; }
  .qls-how { bottom: 124px; }
}
`;export{ue as default};