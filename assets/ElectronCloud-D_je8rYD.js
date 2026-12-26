import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{i as r,r as i}from"./index-BFwfr_Xp.js";import{E as a,On as o,P as s,T as c,h as l,in as u,q as d,u as f}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as p}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as m}from"./iso-CZs2huui.js";import{t as h}from"./Seg-CSJd-HoZ.js";import{t as g}from"./OrbitControls-Bun1RTcF.js";import{t as _}from"./BigLabel-BNXVzJj7.js";import{t as v}from"./fit-Ca8Sv9V4.js";import{a as y,c as b,i as x,l as S,n as C,r as w,s as T,t as E}from"./orbitalModel-D56E-Xdz.js";var D=e(t(),1),O=n(),k=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,A=k?46e3:84e3,j=`#ff7a52`,M=`#59b8ff`,N=`#07080f`,P=`
uniform float uTime, uMorph, uSize, uCut, uPhase;
uniform vec3 uFace;
attribute vec3 aFrom;
attribute vec2 aAmpFrom;
attribute vec2 aAmp;
attribute float aSeed;
varying float vS;
varying float vA;
void main() {
  float k = clamp((uMorph - aSeed * 0.5) / 0.5, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(aFrom, position, k);
  // travelling points swing round the axis on their way
  float w = sin(k * 3.14159) * (0.5 + aSeed);
  p.xz = mat2(cos(w), sin(w), -sin(w), cos(w)) * p.xz;
  vec2 amp = mix(aAmpFrom, aAmp, k);
  // |a + b e^{iωt}|², relative to the largest it can get
  float dens = amp.x * amp.x + amp.y * amp.y + 2.0 * amp.x * amp.y * cos(uPhase);
  vS = amp.x + amp.y * cos(uPhase);
  // each measurement lives for a few seconds
  float life = fract(uTime * (0.16 + 0.2 * fract(aSeed * 71.7)) + aSeed * 37.0);
  float blink = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.55, 1.0, life));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  // section: only a slab through the nucleus that always faces the viewer
  float slab = 1.0 - smoothstep(0.09, 0.2, abs(dot(wp.xyz, uFace)));
  vA = dens * (0.35 + 0.65 * blink) * mix(1.0, slab * 3.0, uCut);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.7 + 0.6 * fract(aSeed * 13.3)) * mix(1.0, 1.15, uCut) / -mv.z;
  if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,F=`
uniform vec3 uPlus, uMinus;
uniform float uGain;
varying float vS;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = exp(-d * d * 3.2) * (1.0 - smoothstep(0.75, 1.0, d));
  vec3 c = mix(uMinus, uPlus, smoothstep(-0.12, 0.12, vS));
  gl_FragColor = vec4(c * a * vA * uGain, 1.0);
}`;function I({orb:e,partner:t,cut:n,spin:r}){let i=v(.92),p=l(e=>e.viewport.dpr),h=`${e.n},${e.l},${e.m},${+!!t}`,g=(0,D.useMemo)(()=>{let e=new a,t=e=>new c(new Float32Array(A*e),e).setUsage(d);return e.setAttribute(`position`,t(3)),e.setAttribute(`aFrom`,t(3)),e.setAttribute(`aAmp`,t(2)),e.setAttribute(`aAmpFrom`,t(2)),e.setAttribute(`aSeed`,new c(Float32Array.from({length:A},()=>Math.random()),1)),{geo:e,mat:new u({vertexShader:P,fragmentShader:F,transparent:!0,depthTest:!1,depthWrite:!1,blending:2,uniforms:{uTime:{value:0},uMorph:{value:0},uSize:{value:1},uCut:{value:0},uPhase:{value:0},uGain:{value:k?.2:.46},uFace:{value:new o(0,0,1)},uPlus:{value:new s(j)},uMinus:{value:new s(M)}}}),key:``}},[]);(0,D.useEffect)(()=>()=>(g.geo.dispose(),g.mat.dispose()),[g]),(0,D.useEffect)(()=>{if(g.key===h)return;let n=g.geo.attributes,r=n.position.array,i=n.aFrom.array,a=n.aAmp.array,o=n.aAmpFrom.array,s=n.aSeed.array;if(g.key){let e=g.mat.uniforms.uMorph.value;for(let t=0;t<A;t++){let n=Math.min(1,Math.max(0,(e-s[t]*.5)/.5));n=n*n*(3-2*n);for(let e=t*3;e<t*3+3;e++)i[e]+=(r[e]-i[e])*n;for(let e=t*2;e<t*2+2;e++)o[e]+=(a[e]-o[e])*n}}if(S(e,t,A,2,{pos:r,amp:a}),!g.key)for(let e=0;e<A*3;e++)i[e]=r[e]*.04;g.key=h;for(let e of[`position`,`aFrom`,`aAmp`,`aAmpFrom`])n[e].needsUpdate=!0;g.mat.uniforms.uMorph.value=+!!m},[g,h,e,t]);let _=(0,D.useRef)(null);return f((e,t)=>{let i=Math.min(t,1/30),a=g.mat.uniforms;a.uTime.value+=i,a.uMorph.value=Math.min(1,a.uMorph.value+i/1.9),a.uCut.value+=(+!!n-a.uCut.value)*(1-Math.exp(-i*5)),a.uPhase.value+=i*2.4,a.uSize.value=27*p*(e.size.height/900)*(k?1.5:1),a.uFace.value.set(e.camera.position.x,0,e.camera.position.z).normalize(),r&&!m&&(_.current.rotation.y+=i*.22)}),(0,O.jsxs)(`group`,{ref:_,scale:i,children:[(0,O.jsx)(`points`,{geometry:g.geo,material:g.mat,frustumCulled:!1}),(0,O.jsxs)(`mesh`,{children:[(0,O.jsx)(`sphereGeometry`,{args:[.022,16,12]}),(0,O.jsx)(`meshBasicMaterial`,{color:`#ffffff`})]})]})}function L(e,t){e.width=e.height=56;let n=e.getContext(`2d`),r=n.createImageData(56,56),i=y(t)*1.55+1.2,a=new Float32Array(3136),o=0;for(let e=0;e<56;e++)for(let n=0;n<56;n++){let r=((n+.5)/56-.5)*2*i,s=(.5-(e+.5)/56)*2*i,c=Math.hypot(r,s),l=b(t,c,s/(c||1),r<0?Math.PI:0)*Math.sqrt(c+.4);a[e*56+n]=l,o=Math.max(o,Math.abs(l))}let c=new s(j).convertLinearToSRGB(),l=new s(M).convertLinearToSRGB();for(let e=0;e<3136;e++){let t=Math.min(1,Math.abs(a[e])/o*1.25),n=a[e]>0?c:l;r.data.set([n.r*255,n.g*255,n.b*255,t**1.15*255],e*4)}n.putImageData(r,0,0)}function R({n:e,l:t}){let n=(0,D.useRef)(null);return(0,D.useEffect)(()=>L(n.current,{n:e,l:t,m:0}),[e,t]),(0,O.jsx)(`canvas`,{ref:n,"aria-hidden":!0})}var z=[`球形，四面八方一样`,`哑铃，两瓣反相`,`四叶花，或哑铃套一只环`,`六到八瓣，层层相间`],B=[{n:3,l:2,m:0},{n:4,l:3,m:2},{n:2,l:1,m:0},{n:4,l:2,m:2},{n:3,l:1,m:0},{n:4,l:3,m:0}];function V(){let[e,t]=(0,D.useState)(m?{n:4,l:2,m:0}:B[0]),[n,a]=(0,D.useState)(!0),[o,c]=(0,D.useState)(!1),[l,u]=(0,D.useState)(!1);(0,D.useEffect)(()=>{if(!n||m)return;let e=0,r=setInterval(()=>t(B[++e%B.length]),7e3);return()=>clearInterval(r)},[n]);let d=(0,D.useMemo)(()=>l?T(e):null,[l,e]),f=e=>{a(!1),t(e)},v=e=>`${e.n}${E[e.l]}`,b=e.n-1;return(0,O.jsxs)(`div`,{className:`stage elc`,style:{background:N},children:[(0,O.jsx)(`style`,{children:H}),(0,O.jsxs)(p,{dpr:[1,2],camera:{position:[0,1.5,7.6],fov:42},gl:{antialias:!1,alpha:!1},onCreated:({scene:e})=>void(e.background=new s(N)),children:[(0,O.jsx)(I,{orb:e,partner:d,cut:o,spin:!o}),(0,O.jsx)(g,{enablePan:!1,minDistance:3.4,maxDistance:12,enableDamping:!0})]}),(0,O.jsxs)(`div`,{className:`overlay`,children:[(0,O.jsx)(_,{id:`${v(e)}${e.m}${l}`,meta:l?`两个状态同时存在，电子云来回晃动`:`${A.toLocaleString()} 次“测量” · 橙与蓝是波函数的正负`,title:l?`${v(e)} + ${v(d)}`:`${v(e)} 轨道`,sub:l?`每晃一下，就在往外送一份 ${Math.abs(x(e.n)-x(d.n)).toFixed(1)} eV 的光`:`${z[e.l]}`}),(0,O.jsxs)(`div`,{className:`elc-side`,children:[(0,O.jsx)(`div`,{className:`elc-grid`,role:`group`,"aria-label":`选择轨道`,children:[4,3,2,1].map(t=>(0,O.jsxs)(`div`,{className:`elc-row`,children:[(0,O.jsxs)(`em`,{children:[`n=`,t]}),w.filter(e=>e.n===t).map(n=>{let r=e.n===t&&e.l===n.l;return(0,O.jsxs)(`button`,{"aria-pressed":r,"aria-label":`${t}${E[n.l]} 轨道`,onClick:()=>f({n:t,l:n.l,m:0}),children:[r&&(0,O.jsx)(i.i,{layoutId:`elc-on`,transition:{type:`spring`,stiffness:460,damping:38}}),(0,O.jsx)(R,{n:t,l:n.l}),(0,O.jsxs)(`span`,{children:[t,E[n.l]]})]},n.l)})]},t))}),(0,O.jsxs)(`dl`,{className:`elc-facts`,children:[(0,O.jsxs)(`div`,{children:[(0,O.jsx)(`dt`,{children:`能量`}),(0,O.jsxs)(`dd`,{children:[x(e.n).toFixed(2),` eV`]})]}),(0,O.jsxs)(`div`,{children:[(0,O.jsx)(`dt`,{children:`平均离核`}),(0,O.jsxs)(`dd`,{children:[(y(e)*.529).toFixed(1),` Å`]})]}),(0,O.jsxs)(`div`,{children:[(0,O.jsx)(`dt`,{children:`节面`}),(0,O.jsx)(`dd`,{children:b?`${b} 个，电子从不出现`:`没有`})]})]})]}),(0,O.jsxs)(`div`,{className:`dock`,children:[(0,O.jsx)(r,{mode:`popLayout`,initial:!1,children:e.l>0&&(0,O.jsxs)(i.div,{className:`elc-ms`,initial:{opacity:0},animate:{opacity:1},exit:{opacity:0},transition:{duration:.2},children:[(0,O.jsx)(h,{items:C[e.l].map(e=>({value:e.m,label:e.name})),value:e.m,onChange:t=>f({...e,m:t})}),(0,O.jsx)(`span`,{className:`dock-sep`})]},e.l)}),(0,O.jsxs)(`button`,{className:`seg`,"aria-pressed":o,onClick:()=>c(e=>!e),children:[o&&(0,O.jsx)(i.span,{layoutId:`elc-cut`,className:`seg-bg`}),(0,O.jsx)(`span`,{children:`剖面`})]}),(0,O.jsxs)(`button`,{className:`seg`,"aria-pressed":l,onClick:()=>{a(!1),u(e=>!e)},children:[l&&(0,O.jsx)(i.span,{layoutId:`elc-mix`,className:`seg-bg`}),(0,O.jsx)(`span`,{children:`叠加`})]}),(0,O.jsx)(`button`,{className:`seg`,onClick:()=>a(e=>!e),children:(0,O.jsx)(`span`,{children:n?`停止轮播`:`轮播`})})]}),(0,O.jsx)(`p`,{className:`hint`,children:`拖动旋转 · 滚轮拉近`})]})]})}var H=`
.elc-side { position: absolute; right: 28px; top: 50%; transform: translateY(-54%); display: grid; gap: 20px; }
.elc-grid { display: grid; gap: 4px; }
.elc-row { display: flex; align-items: center; gap: 4px; }
.elc-row em { width: 38px; font: 500 12px/1 var(--mono, ui-monospace, monospace); font-style: normal; color: var(--fg-2); }
.elc-row button { position: relative; width: 54px; height: 66px; padding: 4px; border: 0; border-radius: 12px; background: none; cursor: pointer; display: grid; justify-items: center; align-content: space-between; color: var(--fg-2); }
.elc-row button i { position: absolute; inset: 0; border-radius: 12px; background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
.elc-row button canvas { position: relative; width: 42px; height: 42px; opacity: .75; transition: opacity .2s; }
.elc-row button:hover canvas, .elc-row button[aria-pressed='true'] canvas { opacity: 1; }
.elc-row button span { position: relative; font: 500 12px/1 var(--sans); }
.elc-row button[aria-pressed='true'] { color: var(--fg); }
.elc-row button:focus-visible { outline: 2px solid rgba(255,255,255,.6); outline-offset: 1px; }
.elc-facts { display: grid; gap: 9px; margin: 0 0 0 42px; font-size: 13px; }
.elc-facts div { display: grid; grid-template-columns: 66px 1fr; }
.elc-facts dt { color: var(--fg-2); }
.elc-facts dd { margin: 0; font-variant-numeric: tabular-nums; }
.elc-ms { display: flex; align-items: center; }
@media (max-width: 760px) {
  .elc-side { left: 12px; right: 12px; top: 64px; transform: none; }
  .elc-facts, .elc-row em { display: none; }
  .elc-grid { display: flex; flex-direction: row-reverse; justify-content: space-between; gap: 0; }
  .elc-row { gap: 0; }
  .elc-row button { width: 36px; height: 48px; padding: 3px; border-radius: 9px; }
  .elc-row button canvas { width: 28px; height: 28px; }
  .elc-row button span { font-size: 11px; }
  .elc .dock .seg { padding: 0 9px; flex: none; font-size: 12.5px; }
}
`;export{V as default};