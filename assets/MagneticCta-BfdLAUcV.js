import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{t as i}from"./use-spring-BnbsTDSd.js";import{t as a}from"./use-motion-value-C8St-fsU.js";import{i as o,r as s}from"./index-BFwfr_Xp.js";import{Dn as c,On as l,ct as u,et as d,h as f,in as p,lt as m,u as h}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as g}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as _}from"./iso-CZs2huui.js";import{t as v}from"./Seg-CSJd-HoZ.js";import{n as y}from"./glsl-CWQmPFgc.js";var b=e(t(),1),x=n(),S=`
precision highp float;
attribute vec2 aHome;   // -0.5 … 0.5 of the screen
attribute vec4 aSeed;
attribute vec3 aWord;   // px from the centre of the word, z = 1 if it has a place in it
uniform vec2 uRes, uPill, uAt, uWordAt, uMouse;
uniform float uTime, uPull, uBurst, uShow;
uniform vec3 uC0, uC1, uC2, uC3;
varying vec2 vP;
varying vec3 vCol;
varying float vA;
varying vec2 vSize;
#define TAU 6.2831853

// a point on the outline of the button, grown by d, and the way along it
void pill(float u, float d, out vec2 p, out vec2 t) {
  float r = uPill.y * 0.5 + d;
  float l = uPill.x - uPill.y;
  float per = 2.0 * l + TAU * r;
  float s = fract(u) * per;
  float arc = 0.5 * TAU * r;
  if (s < l) { p = vec2(-l * 0.5 + s, r); t = vec2(1, 0); }
  else if ((s -= l) < arc) { float a = s / r; p = vec2(l * 0.5 + sin(a) * r, cos(a) * r); t = vec2(cos(a), -sin(a)); }
  else if ((s -= arc) < l) { p = vec2(l * 0.5 - s, -r); t = vec2(-1, 0); }
  else { float a = (s - l) / r; p = vec2(-l * 0.5 - sin(a) * r, -cos(a) * r); t = vec2(-cos(a), sin(a)); }
}
float io(float k) { k = clamp(k, 0.0, 1.0); return k * k * k * (k * (k * 6.0 - 15.0) + 10.0); }

void main() {
  vec2 home = aHome * (uRes + 60.0);
  float q = aSeed.x * TAU;
  home += vec2(sin(uTime * (0.25 + aSeed.y * 0.3) + q), cos(uTime * (0.2 + aSeed.z * 0.3) + q * 1.7)) * 9.0;
  vec2 toB = uAt - home;
  float far = length(toB * vec2(0.72, 1.0));
  vec2 dir = normalize(toB);
  // rest: point at the button, breathe in rings that close in on it, and lean away from the pointer
  float ring = 0.5 + 0.5 * sin(far * 0.0135 + uTime * 1.5 + aSeed.w * 0.7);
  vec2 fm = home - uMouse;
  float near = exp(-dot(fm, fm) / 16000.0);
  vec2 pos = home + normalize(fm + 0.001) * near * 26.0 + dir * ring * 7.0;
  float len = mix(2.5, 11.0, ring * ring) + near * 7.0;
  float wid = mix(2.2, 3.4, ring);
  float a = mix(0.28, 1.0, ring) ;
  // leave room for the words in the middle
  vec2 e = (home - uAt - vec2(0.0, 92.0)) / vec2(min(uRes.x * 0.5, 430.0), 225.0);
  float clear_ = smoothstep(0.75, 1.35, length(e));
  a *= mix(clear_, 1.0, uShow);

  // laps round the button
  float member = step(aSeed.w, 0.34);
  float join = io((uPull * 1.5 - aSeed.z * 0.5)) * member;
  vec2 op, ot;
  float gap = 12.0 + pow(aSeed.y, 2.0) * 46.0;
  pill(aSeed.x + uTime * mix(0.09, 0.035, aSeed.y), gap, op, ot);
  op += uAt;
  // they swing in rather than fly straight
  vec2 mid = vec2(-toB.y, toB.x) * 0.35 * sin(join * 3.14159);
  pos = mix(pos, op, join) + mid * member;
  dir = normalize(mix(dir, ot, join) + 0.0001);
  len = mix(len, 7.0 + 9.0 * (1.0 - aSeed.y), join);
  wid = mix(wid, 3.0, join);
  a = mix(a, 1.0 - aSeed.y * 0.45, join);

  // the click: out in all directions, falling a little, then into the word, then home again
  if (uBurst >= 0.0) {
    float t = uBurst;
    float ang = aSeed.x * TAU + aSeed.y;
    vec2 v = vec2(cos(ang), sin(ang) * 0.8 + 0.25);
    float reach = (0.18 + 0.62 * sqrt(aSeed.z)) * max(uRes.x, uRes.y * 1.1);
    float out_ = 1.0 - exp(-t * 3.4);
    vec2 bp = uAt + v * reach * out_ - vec2(0.0, 60.0 * t * t);
    float go = io(t / 0.16);
    vec2 bd = normalize(v * exp(-t * 3.4) * 4.0 + vec2(sin(t * 5.0 + q), cos(t * 6.0 + q * 2.0)) * 0.5);
    float form = io((t - 0.75 - aSeed.w * 0.5) / 1.0);
    float leave = io((t - 4.3 - aSeed.w * 0.6) / 1.3);
    vec2 wp = uWordAt + aWord.xy + vec2(sin(uTime * 1.3 + q), cos(uTime * 1.1 + q * 2.0)) * 0.9;
    vec2 rest = mix(bp, home, io((t - 1.0) / 1.6));
    vec2 tp = mix(rest, mix(bp, wp, form), aWord.z);
    vec2 rp = pos; vec2 rd = dir; float rl = len; float ra = a; float rw = wid;
    vec2 hop = mix(vec2(bd), vec2(cos(q * 3.0), sin(q * 3.0)), form);
    pos = mix(mix(rp, tp, go), rp, leave);
    dir = normalize(mix(mix(rd, hop, go), rd, leave) + 0.0001);
    len = mix(mix(rl, mix(6.0 + 26.0 * exp(-t * 3.0), aWord.z > 0.5 ? 3.0 : 5.0, form), go), rl, leave);
    wid = mix(mix(rw, mix(3.6, aWord.z > 0.5 ? 4.4 : 2.4, form), go), rw, leave);
    a = mix(mix(ra, mix(1.0, aWord.z > 0.5 ? 1.0 : 0.35, form), go), ra, leave);
  }

  // colour runs round the page, so neighbours belong together
  float h = fract(atan(home.y - uAt.y, home.x - uAt.x) / TAU + 0.12 + aSeed.y * 0.13 + uTime * 0.008);
  float k = h * 4.0;
  // in the word it runs from left to right instead
  float inWord = uBurst >= 0.0 ? aWord.z * io((uBurst - 0.9) / 1.0) * (1.0 - io((uBurst - 4.3) / 1.0)) : 0.0;
  float kw = clamp(aWord.x / min(uRes.x * 0.86, 900.0) + 0.5 + (aSeed.y - 0.5) * 0.16, 0.0, 1.0) * 3.0;
  vec3 c = k < 1.0 ? mix(uC0, uC1, smoothstep(0.3, 0.7, k)) : k < 2.0 ? mix(uC1, uC2, smoothstep(0.3, 0.7, k - 1.0)) : k < 3.0 ? mix(uC2, uC3, smoothstep(0.3, 0.7, k - 2.0)) : mix(uC3, uC0, smoothstep(0.3, 0.7, k - 3.0));
  vec3 cw = kw < 1.0 ? mix(uC0, uC1, kw) : kw < 2.0 ? mix(uC1, uC2, smoothstep(0.35, 0.65, kw - 1.0)) : mix(uC2, uC3, kw - 2.0);
  vCol = mix(c, cw, inWord);
  vA = a;
  vSize = vec2(len, wid);
  vec2 b = position.xy * (vec2(len, 0.0) + wid + 2.0);
  vP = b;
  vec2 w = pos + dir * b.x + vec2(-dir.y, dir.x) * b.y;
  gl_Position = vec4(w / (uRes * 0.5), 0.0, 1.0);
}`,C=`
precision highp float;
uniform float uDpr;
varying vec2 vP;
varying vec3 vCol;
varying float vA;
varying vec2 vSize;
void main() {
  vec2 q = vec2(max(abs(vP.x) - vSize.x * 0.5, 0.0), vP.y);
  float d = length(q) - vSize.y * 0.5;
  float a = clamp(0.5 - d * uDpr, 0.0, 1.0) * vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol, a);
}`,w={paper:{label:`彩纸`,bg:`#fbfaf7`,fg:`#1d1c1a`,sub:`#57534c`,btn:`#1d1c1a`,btnFg:`#fff`,c:[`#ff5a3c`,`#ffb020`,`#3f7bff`,`#8a4dff`]},sea:{label:`海风`,bg:`#eef6f6`,fg:`#0f3440`,sub:`#44636b`,btn:`#0f5c6e`,btnFg:`#fff`,c:[`#0f8a94`,`#3bb7a5`,`#2a6fd6`,`#74b8e8`]},night:{label:`夜色`,bg:`#12131c`,fg:`#f5f3ee`,sub:`#a9aabb`,btn:`#f5f3ee`,btnFg:`#12131c`,c:[`#ff7a59`,`#ffd166`,`#62b6ff`,`#b18cff`]}};function T(e,t,n,r){let i=new Float32Array(r*3),a=e.trim()||`欢迎`,o=document.createElement(`canvas`),s=o.width=1e3,c=o.height=420,l=o.getContext(`2d`,{willReadFrequently:!0});l.textAlign=`center`,l.textBaseline=`middle`;let u=e=>`800 ${e}px "PingFang SC", "Microsoft YaHei UI", "Inter", system-ui, sans-serif`;l.font=u(300);let d=Math.min(330,282e3/l.measureText(a).width);l.font=u(d),l.fillText(a,s/2,c/2);let f=l.getImageData(0,0,s,c).data,p=0;for(let e=3;e<f.length;e+=16)f[e]>128&&p++;let m=Math.sqrt(p*4/(r*.86)),h=[];for(let e=0,t=0;t<c;t+=m*.866,e++)for(let n=e%2*m*.5;n<s;n+=m)f[(Math.floor(t)*s+Math.floor(n))*4+3]>128&&h.push([n,t]);for(let e=h.length-1;e>0;e--){let t=Math.floor(Math.random()*(e+1));[h[e],h[t]]=[h[t],h[e]]}let g=Math.min(t*.86/l.measureText(a).width,n*.42/d);for(let e=0;e<Math.min(r,h.length);e++)i.set([(h[e][0]-s/2)*g,(c/2-h[e][1])*g,1],e*3);return i}function E({shared:e,word:t,tone:n}){let{size:r,viewport:i}=f(),a=r.width<760?3200:6400,{geo:o,mat:s}=(0,b.useMemo)(()=>{let e=new m;e.setAttribute(`position`,new d([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3)),e.setIndex([0,1,2,0,2,3]),e.instanceCount=a;let t=new Float32Array(a*2),r=new Float32Array(a*4);for(let e=0;e<a;e++){t[e*2]=(e+.5)*.7548776662%1-.5,t[e*2+1]=(e+.5)*.5698402909%1-.5;for(let t=0;t<4;t++)r[e*4+t]=Math.random()}e.setAttribute(`aHome`,new u(t,2)),e.setAttribute(`aSeed`,new u(r,4)),e.setAttribute(`aWord`,new u(new Float32Array(a*3),3));let i=()=>({value:new c}),o=e=>({value:new l(...y(w[n].c[e]))});return{geo:e,mat:new p({uniforms:{uRes:i(),uPill:i(),uAt:i(),uWordAt:i(),uMouse:{value:new c(9999,9999)},uTime:{value:3},uPull:{value:0},uBurst:{value:-1},uShow:{value:0},uDpr:{value:1},uC0:o(0),uC1:o(1),uC2:o(2),uC3:o(3)},vertexShader:S,fragmentShader:C,transparent:!0,depthTest:!1,depthWrite:!1})}},[a]);(0,b.useEffect)(()=>()=>(o.dispose(),s.dispose()),[o,s]),(0,b.useEffect)(()=>{let e=o.attributes.aWord;e.copyArray(T(t,r.width,r.height,a)),e.needsUpdate=!0},[o,t,r,a]);let g=(0,b.useMemo)(()=>new l,[]);return h((t,a)=>{let o=Math.min(a,1/30),c=s.uniforms,l=e.current;c.uTime.value+=o,l.pull+=(l.want-l.pull)*(1-Math.exp(-o*(l.want?2.6:1.7))),c.uRes.value.set(r.width,r.height),c.uDpr.value=i.dpr,c.uPill.value.set(...l.pill),c.uAt.value.set(...l.at),c.uWordAt.value.set(0,r.width<760?30:20),c.uMouse.value.lerp(g.set(l.mouse[0],l.mouse[1],0),Math.abs(c.uMouse.value.x)>5e3?1:1-Math.exp(-o*10)),c.uPull.value=_?1:l.pull;let u=l.clicked?(performance.now()-l.clicked)/1e3:-1;u>6.4&&(l.clicked=0),c.uBurst.value=l.clicked?u:-1,c.uShow.value=l.show;let d=1-Math.exp(-o*5);[c.uC0,c.uC1,c.uC2,c.uC3].forEach((e,t)=>e.value.lerp(g.set(...y(w[n].c[t])),d))}),(0,x.jsx)(`mesh`,{geometry:o,material:s,frustumCulled:!1})}function D(){let[e,t]=(0,b.useState)(`paper`),[n,c]=(0,b.useState)(`欢迎`),[l,u]=(0,b.useState)(!1),d=(0,b.useRef)(null),f=(0,b.useRef)(null),p=(0,b.useRef)({pull:0,want:0,at:[0,0],pill:[200,60],mouse:[9999,9999],clicked:0,show:0}),m=a(0),h=a(0),_=i(m,{stiffness:220,damping:16}),y=i(h,{stiffness:220,damping:16}),S=(0,b.useRef)(0);(0,b.useEffect)(()=>{let e=p.current;S.current=performance.now()+1200;let t=t=>{let n=d.current.getBoundingClientRect(),r=f.current.getBoundingClientRect();e.mouse=[t.clientX-n.left-n.width/2,n.height/2-(t.clientY-n.top)];let i=t.clientX-(r.left+r.width/2),a=t.clientY-(r.top+r.height/2),o=Math.hypot(Math.max(0,Math.abs(i)-r.width/2),Math.max(0,Math.abs(a)-r.height/2));e.want=+(o<130),S.current=performance.now()+5e3;let s=+(o<46);m.set(i*.22*s),h.set(a*.28*s)},n=()=>(e.mouse=[9999,9999],e.want=0,m.set(0),h.set(0));addEventListener(`pointermove`,t),document.addEventListener(`pointerleave`,n);let r=0,i=()=>{let t=d.current.getBoundingClientRect(),n=f.current.getBoundingClientRect();e.at=[n.left+n.width/2-t.left-t.width/2+_.get(),t.height/2-(n.top+n.height/2-t.top)-y.get()],e.pill=[n.width,n.height];let a=performance.now()-S.current;a>0&&(e.want=+(a%8e3<4600)),r=requestAnimationFrame(i)};return i(),()=>{cancelAnimationFrame(r),removeEventListener(`pointermove`,t),document.removeEventListener(`pointerleave`,n)}},[m,h,_,y]);let C=(0,b.useRef)([]);(0,b.useEffect)(()=>()=>C.current.forEach(clearTimeout),[]);let T=()=>{let e=p.current;e.clicked||(e.clicked=performance.now(),S.current=performance.now()+9e3,e.want=0,u(!0),r(0,1,{duration:.5,onUpdate:t=>e.show=t}),C.current.push(window.setTimeout(()=>{u(!1),r(1,0,{duration:1.2,onUpdate:t=>e.show=t})},5e3)))},D=w[e];return(0,x.jsxs)(`div`,{ref:d,className:`stage mct`,"data-night":e===`night`||void 0,style:{"--bg":D.bg,"--fg":D.fg,"--fg-2":D.sub,"--b":D.btn,"--bf":D.btnFg},children:[(0,x.jsx)(`style`,{children:O}),(0,x.jsx)(g,{flat:!0,dpr:[1,2],gl:{antialias:!1,alpha:!0,premultipliedAlpha:!0},children:(0,x.jsx)(E,{shared:p,word:n,tone:e})}),(0,x.jsxs)(`div`,{className:`mct-mid`,"data-gone":l||void 0,children:[(0,x.jsxs)(`h1`,{children:[`看到这儿了`,(0,x.jsx)(`br`,{}),`就差点一下`]}),(0,x.jsx)(`p`,{children:`不用绑卡，不用装东西，三十秒就能用上。`}),(0,x.jsx)(`span`,{ref:f,className:`mct-slot`,children:(0,x.jsx)(s.button,{className:`mct-btn`,style:{x:_,y},whileTap:{scale:.94},onClick:T,children:`免费开始`})})]}),(0,x.jsx)(o,{children:l&&(0,x.jsx)(s.p,{className:`mct-after`,initial:{opacity:0,y:12},animate:{opacity:1,y:0,transition:{delay:1.7,duration:.6}},exit:{opacity:0},children:`门已经开了，随便坐。`})}),(0,x.jsx)(`div`,{className:`overlay`,children:(0,x.jsxs)(`div`,{className:`dock`,children:[(0,x.jsx)(v,{value:e,onChange:t,items:Object.keys(w).map(e=>({value:e,label:w[e].label}))}),(0,x.jsx)(`span`,{className:`dock-sep`}),(0,x.jsxs)(`label`,{className:`mct-word`,children:[(0,x.jsx)(`span`,{children:`炸开后拼成`}),(0,x.jsx)(`input`,{value:n,maxLength:6,onChange:e=>c(e.target.value),onKeyDown:e=>e.key===`Enter`&&!e.nativeEvent.isComposing&&T(),"aria-label":`拼成的字`})]})]})})]})}var O=`
.mct { overflow: hidden; background: var(--bg); color: var(--fg); transition: background .6s, color .6s; }
.mct[data-night] { --glass: rgba(60,62,84,.5); --glass-line: rgba(255,255,255,.1); }
.mct canvas { pointer-events: none; }
.mct-mid { position: absolute; left: 0; right: 0; top: 50%; display: flex; flex-direction: column; align-items: center; padding: 0 24px; transform: translateY(-52%); text-align: center; transition: opacity .35s; pointer-events: none; }
.mct-mid[data-gone] { opacity: 0; }
.mct-mid h1 { margin: 0; font: 600 clamp(42px, 5.6vw, 82px)/1.08 var(--display); letter-spacing: -.04em; }
.mct-mid p { margin: 20px 0 0; font-size: 17px; line-height: 1.6; color: var(--fg-2); }
.mct-slot { display: inline-block; margin-top: 84px; }
.mct-btn { display: block; height: 64px; padding: 0 44px; border: 0; border-radius: 32px; background: var(--b); color: var(--bf); font: 600 19px/1 var(--sans); cursor: pointer; pointer-events: auto; transition: background .4s, color .4s; }
.mct-mid[data-gone] .mct-btn { pointer-events: none; }
.mct-btn:focus-visible { outline: 3px solid color-mix(in srgb, var(--b) 45%, transparent); outline-offset: 4px; }
.mct-after { position: absolute; left: 0; right: 0; top: calc(50% + min(24vh, 190px)); margin: 0; text-align: center; font-size: 17px; color: var(--fg-2); }
.mct-word { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 4px 0 12px; color: var(--fg-2); font: 500 13px/1 var(--sans); white-space: nowrap; }
.mct-word input { width: 92px; height: 28px; padding: 0 10px; border: 0; border-radius: 14px; outline: none; background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); font: 500 13px/28px var(--sans); }
.mct-word input:focus { box-shadow: 0 0 0 1.5px var(--fg); }
@media (max-width: 760px) {
  .mct-mid h1 { font-size: 40px; }
  .mct-mid p { font-size: 15px; }
  .mct-slot { margin-top: 64px; }
  .mct .seg { padding: 0 10px; }
  .mct-word { gap: 8px; padding-left: 6px; }
  .mct-word input { width: 72px; font-size: 16px; }
}
`;export{D as default};