import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{r}from"./index-BFwfr_Xp.js";import{E as i,P as a,T as o,Wt as s,h as c,in as l,pt as u,q as d,u as f}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as p}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as m}from"./iso-CZs2huui.js";import{t as h}from"./Seg-CSJd-HoZ.js";import{t as g}from"./OrbitControls-Bun1RTcF.js";import{t as _}from"./BigLabel-BNXVzJj7.js";import{t as v}from"./fit-Ca8Sv9V4.js";var y=e(t(),1),b=n(),x=[{zh:`洛伦兹`,en:`Lorenz`,eq:`σ=10  ρ=28  β=8/3`,dt:.0048,f:(e,t,n,r)=>{r[0]=10*(t-e),r[1]=e*(28-n)-t,r[2]=e*t-8/3*n},map:(e,t,n,r)=>{r[0]=e*.11,r[1]=(n-25)*.1,r[2]=t*.1},seed:[.1,0,0],cool:`#ff8a3c`,hot:`#ff3f7f`},{zh:`相泽`,en:`Aizawa`,eq:`a=.95 b=.7 c=.6 d=3.5`,dt:.011,f:(e,t,n,r)=>{r[0]=(n-.7)*e-3.5*t,r[1]=3.5*e+(n-.7)*t,r[2]=.6+.95*n-n*n*n/3-(e*e+t*t)*(1+.25*n)+.1*n*e*e*e},map:(e,t,n,r)=>{r[0]=e*1.6,r[1]=(n-.6)*1.6,r[2]=t*1.6},seed:[.1,0,0],cool:`#2f8cff`,hot:`#c98bff`},{zh:`托马斯`,en:`Thomas`,eq:`x' = sin y − bx,  b=0.208`,dt:.055,f:(e,t,n,r)=>{let i=.208186;r[0]=Math.sin(t)-i*e,r[1]=Math.sin(n)-i*t,r[2]=Math.sin(e)-i*n},map:(e,t,n,r)=>{r[0]=e*.56,r[1]=t*.56,r[2]=n*.56},seed:[.1,.3,.2],cool:`#1fc98f`,hot:`#e8f06a`},{zh:`哈尔沃森`,en:`Halvorsen`,eq:`a = 1.89`,dt:.0045,f:(e,t,n,r)=>{r[0]=-1.89*e-4*t-4*n-t*t,r[1]=-1.89*t-4*n-4*e-n*n,r[2]=-1.89*n-4*e-4*t-e*e},map:(e,t,n,r)=>{r[0]=(e+2.5)*.3,r[1]=(t+2.5)*.3,r[2]=(n+2.5)*.3},seed:[-1.48,-1.51,2.04],cool:`#ff5a3c`,hot:`#ffd08a`},{zh:`若斯勒`,en:`Rössler`,eq:`a=.2  b=.2  c=5.7`,dt:.022,f:(e,t,n,r)=>{r[0]=-t-n,r[1]=e+.2*t,r[2]=.2+n*(e-5.7)},map:(e,t,n,r)=>{r[0]=e*.24,r[1]=(n-6)*.14,r[2]=t*.24},seed:[1,1,0],cool:`#5b6bff`,hot:`#ff6fd0`},{zh:`达德拉斯`,en:`Dadras`,eq:`a=3 b=2.7 c=1.7 d=2 e=9`,dt:.0065,f:(e,t,n,r)=>{r[0]=t-3*e+2.7*t*n,r[1]=1.7*t-e*n+n,r[2]=2*e*t-9*n},map:(e,t,n,r)=>{r[0]=e*.19,r[1]=n*.19,r[2]=t*.19},seed:[1.1,2.1,-2],cool:`#13b9d6`,hot:`#ff9a5a`}],S=typeof window<`u`&&window.innerWidth<760?6e4:13e4,C=420,w=[0,0,0],T=[0,0,0];function E(e,t,n){return e.f(t[0],t[1],t[2],w),e.f(t[0]+w[0]*n*.5,t[1]+w[1]*n*.5,t[2]+w[2]*n*.5,T),t[0]+=T[0]*n,t[1]+=T[1]*n,t[2]+=T[2]*n,Math.hypot(T[0],T[1],T[2])}var D=new Map;function O(e){let t=D.get(e);if(t)return t;let n=new Float32Array(S*4),r=[...e.seed],i=[0,0,0];for(let t=0;t<4e3;t++)E(e,r,e.dt);let a=1e-6;for(let t=0;t<S;t++){E(e,r,e.dt*.5);let o=E(e,r,e.dt*.5);e.map(r[0],r[1],r[2],i),n[t*4]=i[0],n[t*4+1]=i[1],n[t*4+2]=i[2],n[t*4+3]=o,a=Math.max(a,o)}for(let e=0;e<S;e++)n[e*4+3]=Math.min(1,n[e*4+3]/a*1.5);return D.set(e,n),n}var k=`
uniform float uTime;
uniform float uMorph;
uniform float uDim;
uniform vec3 uCool;
uniform vec3 uHot;
attribute vec4 aFrom;
attribute vec4 aTo;
attribute float aI;
varying vec3 vCol;
vec4 at() {
  // the thread is re-strung from one end to the other
  float k = clamp((uMorph - aI * 0.55) / 0.45, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec4 p = mix(aFrom, aTo, k);
  p.xyz += sin(k * 3.14159) * 0.5 * sin(aI * vec3(911.0, 733.0, 577.0) + uTime);
  return p;
}
float comet() { return fract(aI * ${(S/C).toFixed(3)} - uTime * 0.42); }
`,A=`
${k}
void main() {
  vec4 p = at();
  vec4 mv = modelViewMatrix * vec4(p.xyz, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = comet();
  float depth = smoothstep(-10.5, -5.0, mv.z);
  vec3 c = mix(uCool, uHot, pow(p.w, 1.3));
  vCol = c * (0.055 + 0.62 * pow(f, 9.0)) * mix(0.25, 1.25, depth) * uDim;
}`,j=`varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.0); }`,M=`
${k}
uniform float uSize;
void main() {
  vec4 p = at();
  vec4 mv = modelViewMatrix * vec4(p.xyz, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = comet();
  // of all samples only the few at the tip of a comet are drawn
  float on = step(0.955, f);
  gl_PointSize = on * uSize * (0.35 + 0.65 * smoothstep(0.955, 1.0, f)) / -mv.z;
  if (on < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vCol = mix(mix(uCool, uHot, p.w), vec3(1.0), 0.45) * smoothstep(-10.5, -5.0, mv.z) * uDim;
}`,N=`
varying vec3 vCol;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-d * d * 5.0) * (1.0 - smoothstep(0.8, 1.0, d));
  gl_FragColor = vec4(vCol * a * 0.42, 1.0);
}`;function P({idx:e,dim:t}){let n=c(e=>e.viewport.dpr),r=v(.95),d=(0,y.useMemo)(()=>{let t=new i,n=O(x[e]);t.setAttribute(`position`,new o(new Float32Array(S*3),3)),t.setAttribute(`aFrom`,new o(n.slice(),4)),t.setAttribute(`aTo`,new o(n.slice(),4)),t.setAttribute(`aI`,new o(Float32Array.from({length:S},(e,t)=>t/S),1));let r={uTime:{value:0},uMorph:{value:1},uDim:{value:1},uSize:{value:60},uCool:{value:new a(x[e].cool)},uHot:{value:new a(x[e].hot)}},c=(e,t)=>new l({vertexShader:e,fragmentShader:t,uniforms:r,transparent:!0,depthWrite:!1,depthTest:!1,blending:2}),d=new u(t,c(A,j)),f=new s(t,c(M,N));return d.frustumCulled=f.frustumCulled=!1,{geo:t,uniforms:r,line:d,heads:f,cool:new a(x[e].cool),hot:new a(x[e].hot),cur:e}},[]);return(0,y.useEffect)(()=>()=>{d.geo.dispose(),d.line.material.dispose(),d.heads.material.dispose()},[d]),(0,y.useEffect)(()=>{if(d.cur===e)return;d.cur=e;let t=d.geo.attributes.aFrom,n=d.geo.attributes.aTo,r=t.array,i=n.array,a=d.uniforms.uMorph.value;for(let e=0;e<S;e++){let t=Math.min(1,Math.max(0,(a-e/S*.55)/.45));t=t*t*(3-2*t);for(let n=e*4;n<e*4+4;n++)r[n]+=(i[n]-r[n])*t}i.set(O(x[e])),t.needsUpdate=n.needsUpdate=!0,d.uniforms.uMorph.value=0,d.cool.set(x[e].cool),d.hot.set(x[e].hot)},[e,d]),f((e,r)=>{let i=Math.min(r,1/30),a=d.uniforms;a.uTime.value+=i,a.uMorph.value=Math.min(1,a.uMorph.value+i/2.6);let o=1-Math.exp(-i*2.5);a.uCool.value.lerp(d.cool,o),a.uHot.value.lerp(d.hot,o),a.uDim.value+=((t?.3:1)-a.uDim.value)*o,a.uSize.value=46*n*(e.size.height/900)}),(0,b.jsxs)(`group`,{scale:r,children:[(0,b.jsx)(`primitive`,{object:d.line}),(0,b.jsx)(`primitive`,{object:d.heads})]})}var F=620,I=[`#ffffff`,`#ffd23f`];function L({idx:e,read:t}){let n=c(e=>e.viewport.dpr),r=v(.95),s=(0,y.useMemo)(()=>I.map(e=>{let t=new i;return t.setAttribute(`position`,new o(new Float32Array(F*3),3).setUsage(d)),t.setAttribute(`aAge`,new o(Float32Array.from({length:F},(e,t)=>t/619),1)),{geo:t,mat:new l({transparent:!0,depthTest:!1,depthWrite:!1,blending:2,uniforms:{uC:{value:new a(e)},uSize:{value:1}},vertexShader:`uniform float uSize; attribute float aAge; varying float vA;
            void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vA = aAge;
              gl_PointSize = uSize * (aAge > 0.998 ? 5.5 : 0.35 + 1.1 * aAge) / -mv.z; }`,fragmentShader:`uniform vec3 uC; varying float vA;
            void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.8, 1.0, d));
              gl_FragColor = vec4(uC * a * (vA > 0.998 ? 1.3 : vA * vA * 0.55), 1.0); }`})}}),[]);(0,y.useEffect)(()=>()=>s.forEach(e=>(e.geo.dispose(),e.mat.dispose())),[s]);let u=(0,y.useRef)({s:[],t:0,a:null}),p=(0,y.useMemo)(()=>[0,0,0],[]);return f((r,i)=>{let a=Math.min(i,1/30),o=u.current,c=x[e];if(o.t+=a,o.a!==c||o.t>17){o.a=c,o.t=0;let e=[...c.seed],t=4e3+Math.floor(Math.random()*6e3);for(let n=0;n<t;n++)E(c,e,c.dt);o.s=[[...e],[e[0]+1e-4,e[1],e[2]]],s.forEach(({geo:e},t)=>{c.map(...o.s[t],p);let n=e.attributes.position.array;for(let e=0;e<F;e++)n.set(p,e*3)})}let l=Math.max(1,Math.round(a*260));if(s.forEach(({geo:e,mat:t},i)=>{let a=e.attributes.position.array;a.copyWithin(0,l*3);for(let e=0;e<l;e++)E(c,o.s[i],c.dt),c.map(...o.s[i],p),a.set(p,(F-l+e)*3);e.attributes.position.needsUpdate=!0,t.uniforms.uSize.value=34*n*(r.size.height/900)}),t.current){let[e,n]=o.s,r=Math.hypot(e[0]-n[0],e[1]-n[1],e[2]-n[2]);t.current.textContent=r<.01?r.toExponential(1):r.toFixed(r<1?3:1)}}),(0,b.jsx)(`group`,{scale:r,children:s.map((e,t)=>(0,b.jsx)(`points`,{geometry:e.geo,material:e.mat,frustumCulled:!1},t))})}function R(){let[e,t]=(0,y.useState)(0),[n,i]=(0,y.useState)(!0),[o,s]=(0,y.useState)(!1),c=(0,y.useRef)(null);(0,y.useEffect)(()=>{if(!n||o||m)return;let e=setInterval(()=>t(e=>(e+1)%x.length),8e3);return()=>clearInterval(e)},[n,o]);let l=x[e];return(0,b.jsxs)(`div`,{className:`stage`,style:{background:`#08070c`},children:[(0,b.jsxs)(p,{dpr:[1,2],camera:{position:[1.6,.9,7.1],fov:45},gl:{antialias:!0,alpha:!1},onCreated:({scene:e})=>void(e.background=new a(`#08070c`)),children:[(0,b.jsx)(P,{idx:e,dim:o}),o&&(0,b.jsx)(L,{idx:e,read:c}),(0,b.jsx)(g,{enablePan:!1,minDistance:3,maxDistance:11,autoRotate:!m,autoRotateSpeed:.7,enableDamping:!0})]}),(0,b.jsxs)(`div`,{className:`overlay`,children:[(0,b.jsx)(_,{id:o?`pair`:String(e),meta:o?`${l.zh} · 起点相差 0.0001`:`${S.toLocaleString()} 步 · 一条不相交的线`,title:o?`蝴蝶效应`:l.zh,sub:o?`白与黄几乎同时出发，几秒后各走各的`:l.en,aside:o?void 0:l.eq}),o&&(0,b.jsxs)(r.p,{className:`att-gap`,initial:{opacity:0},animate:{opacity:1},children:[`两点距离 `,(0,b.jsx)(`span`,{ref:c})]}),(0,b.jsxs)(`div`,{className:`dock`,children:[(0,b.jsx)(h,{items:x.map((e,t)=>({value:t,label:e.zh})),value:e,onChange:e=>{t(e),i(!1)}}),(0,b.jsx)(`span`,{className:`dock-sep`}),(0,b.jsxs)(`button`,{className:`seg`,"aria-pressed":o,onClick:()=>s(e=>!e),children:[o&&(0,b.jsx)(r.span,{layoutId:`att-pair`,className:`seg-bg`}),(0,b.jsx)(`span`,{children:`蝴蝶效应`})]}),(0,b.jsx)(`button`,{className:`seg`,disabled:o,onClick:()=>i(e=>!e),style:{opacity:o?.4:1},children:(0,b.jsx)(`span`,{children:n?`暂停`:`播放`})})]}),(0,b.jsx)(`p`,{className:`hint`,children:`拖动旋转 · 滚轮拉近`})]}),(0,b.jsx)(`style`,{children:`
        .att-gap { position: absolute; right: 24px; top: 72px; margin: 0; font: 500 13px/1 var(--sans); color: var(--fg-2); pointer-events: none !important; }
        .att-gap span { display: inline-block; min-width: 92px; margin-left: 8px; font: 600 24px/1 var(--display); font-variant-numeric: tabular-nums; color: #ffd23f; }
        @media (max-width: 760px) {
          .att-gap { right: 16px; top: 66px; }
          .att-gap span { min-width: 70px; font-size: 18px; }
        }
      `})]})}export{R as default};