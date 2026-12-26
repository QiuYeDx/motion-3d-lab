import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{t as i}from"./use-motion-value-C8St-fsU.js";import{E as a,J as o,K as s,Lt as c,On as l,P as u,T as d,Tt as f,h as p,in as m,st as h,u as g,vn as _,w as v}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as y}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as b}from"./iso-CZs2huui.js";import{t as x}from"./Seg-CSJd-HoZ.js";import{t as S}from"./BigLabel-BNXVzJj7.js";import{t as C}from"./fit-Ca8Sv9V4.js";var w=e(t(),1),T=n(),E=30,D=[{zh:`正四面体`,en:`Tetrahedron`,faces:`V4 · E6 · F4`,make:()=>new _(1),dual:0},{zh:`立方体`,en:`Cube`,faces:`V8 · E12 · F6`,make:()=>new v(1,1,1),dual:2},{zh:`正八面体`,en:`Octahedron`,faces:`V6 · E12 · F8`,make:()=>new c(1),dual:1},{zh:`正十二面体`,en:`Dodecahedron`,faces:`V20 · E30 · F12`,make:()=>new s(1),dual:4},{zh:`正二十面体`,en:`Icosahedron`,faces:`V12 · E30 · F20`,make:()=>new h(1).rotateY(Math.PI/2),dual:3}],O=[1/3,1/Math.sqrt(3),1/Math.sqrt(3),.794654,.794654],k=2.55;function A(e){let t=new o(e.make(),1).attributes.position.array,n=0;for(let e=0;e<t.length;e+=3)n=Math.max(n,Math.hypot(t[e],t[e+1],t[e+2]));let r=[],i=[];for(let e=0;e<t.length;e+=6)r.push(new l(t[e],t[e+1],t[e+2]).divideScalar(n)),i.push(new l(t[e+3],t[e+4],t[e+5]).divideScalar(n));for(;r.length<E;)r.push(new l),i.push(new l);return{a:r,b:i,n:t.length/6}}var j=D.map(A),M=`
#define MAX_EDGES ${E}
uniform vec3 uA0[MAX_EDGES];
uniform vec3 uA1[MAX_EDGES];
uniform vec3 uB0[MAX_EDGES];
uniform vec3 uB1[MAX_EDGES];
uniform float uNA;
uniform float uNB;
uniform float uProg;
uniform float uTime;
uniform float uSize;
uniform float uScale;
uniform vec3 uColA;
uniform vec3 uColB;
attribute vec4 aRand;
varying vec3 vColor;
varying float vAlpha;

vec3 onEdge(vec3 a, vec3 b, float t) { return mix(a, b, t); }

void main() {
  // most particles stream along an edge, a few sit on the vertices as glowing nodes
  bool node = aRand.z < 0.07;
  float t = node ? step(0.5, aRand.w) : fract(aRand.y + uTime * (0.05 + aRand.w * 0.09));
  int ia = int(floor(aRand.x * uNA));
  int ib = int(floor(aRand.x * uNB));
  vec3 pa = onEdge(uA0[ia], uA1[ia], t);
  vec3 pb = onEdge(uB0[ib], uB1[ib], t);
  float delay = aRand.x * 0.4;
  float k = clamp((uProg - delay) / 0.6, 0.0, 1.0);
  float e = k < 0.5 ? 4.0 * k * k * k : 1.0 - pow(-2.0 * k + 2.0, 3.0) / 2.0;
  vec3 p = mix(pa, pb, e);
  float flight = sin(e * 3.14159);
  p *= 1.0 + flight * 0.35 * (aRand.w - 0.3);
  p += (node ? 0.012 : 0.006) * vec3(sin(aRand.y * 90.0), cos(aRand.w * 70.0), sin(aRand.x * 50.0));
  p *= uScale;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (node ? 2.4 : 0.6 + aRand.w * 0.7) / -mv.z;
  vColor = mix(uColA, uColB, node ? 1.0 : t * 0.6 + flight * 0.4);
  vAlpha = (node ? 0.9 : 0.55) * mix(0.35, 1.0, smoothstep(-11.0, -6.0, mv.z));
}
`,N=`
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = (a * a * a + 0.12 * a) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`;function P({solid:e,count:t,scale:n,flip:o=!1,weight:s=1,colors:c}){let l=p(e=>e.viewport.dpr),f=i(1),h=(0,w.useRef)(null),_=(0,w.useRef)(e),v=(0,w.useMemo)(()=>{let e=new a,n=new Float32Array(t*4);for(let e=0;e<n.length;e++)n[e]=Math.random()*.9999;return e.setAttribute(`position`,new d(new Float32Array(t*3),3)),e.setAttribute(`aRand`,new d(n,4)),e},[t]),y=(0,w.useMemo)(()=>{let t=j[e];return new m({vertexShader:M,fragmentShader:N,transparent:!0,depthWrite:!1,blending:2,uniforms:{uA0:{value:t.a.map(e=>e.clone())},uA1:{value:t.b.map(e=>e.clone())},uB0:{value:t.a.map(e=>e.clone())},uB1:{value:t.b.map(e=>e.clone())},uNA:{value:t.n},uNB:{value:t.n},uProg:{value:1},uTime:{value:0},uSize:{value:30},uScale:{value:n},uColA:{value:new u(c[0])},uColB:{value:new u(c[1])}}})},[]);return(0,w.useEffect)(()=>{if(_.current===e)return;let t=y.uniforms,n=j[_.current],i=j[e];t.uA0.value.forEach((e,t)=>e.copy(n.a[t])),t.uA1.value.forEach((e,t)=>e.copy(n.b[t])),t.uB0.value.forEach((e,t)=>e.copy(i.a[t])),t.uB1.value.forEach((e,t)=>e.copy(i.b[t])),t.uNA.value=n.n,t.uNB.value=i.n,_.current=e,h.current?.stop(),f.set(0),h.current=r(f,1,{duration:2.2,ease:`linear`})},[e,y,f]),g((e,t)=>{let r=y.uniforms;r.uTime.value=e.clock.elapsedTime,r.uProg.value=f.get(),r.uSize.value=62*s*l*(e.size.height/900),r.uScale.value+=(n-r.uScale.value)*(1-Math.exp(-Math.min(t,.05)*3))}),(0,T.jsx)(`points`,{geometry:v,material:y,frustumCulled:!1,scale:o?-1:1})}function F({solid:e,scale:t,flip:n=!1,color:r}){let i=(0,w.useRef)(null),a=(0,w.useMemo)(()=>({geos:D.map(e=>{let t=e.make().toNonIndexed(),n=t.attributes.position,r=0;for(let e=0;e<n.count;e++)r=Math.max(r,Math.hypot(n.getX(e),n.getY(e),n.getZ(e)));return t.scale(1/r,1/r,1/r),t.computeVertexNormals(),t}),mat:new m({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uC:{value:new u(r)},uOn:{value:1}},vertexShader:`varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }`,fragmentShader:`uniform vec3 uC; uniform float uOn; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
          float sheen = pow(max(0.0, sin(dot(vP, vec3(1.7, 2.3, 1.1)) * 1.6 + f * 3.0)), 8.0);
          gl_FragColor = vec4(uC * (0.025 + 0.20 * pow(f, 2.2) + 0.05 * sheen) * uOn, 1.0);
        }`}),shown:e,on:1,s:t}),[]);return(0,w.useEffect)(()=>()=>(a.geos.forEach(e=>e.dispose()),a.mat.dispose()),[a]),g((r,o)=>{let s=Math.min(o,.05);a.on+=(a.shown===e?1:-1)*s*(a.shown===e?.7:4),a.on<=0&&a.shown!==e&&(a.shown=e,a.on=-.9,i.current.geometry=a.geos[e]),a.on=Math.min(1,a.on),a.s+=(t-a.s)*(1-Math.exp(-s*3)),a.mat.uniforms.uOn.value=Math.max(0,a.on),i.current.scale.setScalar(a.s*(n?-1:1))}),(0,T.jsx)(`mesh`,{ref:i,geometry:a.geos[e],material:a.mat,frustumCulled:!1})}function I({yaw:e,pitch:t,children:n}){let r=(0,w.useRef)(null),i=C(),a=(0,w.useRef)(0);return g((n,i)=>{b||(a.current+=Math.min(i,.05)),r.current.rotation.set(.32+t.get()+Math.sin(a.current*.21)*.16,.5+e.get()+a.current*.17,0)}),(0,T.jsx)(`group`,{ref:r,scale:i,children:n})}function L(){let[e,t]=(0,w.useState)(b?3:0),[n,a]=(0,w.useState)(!0),o=typeof window<`u`&&window.innerWidth<760,s=i(0),c=i(0),l=(0,w.useRef)(null),d=(0,w.useRef)([]);(0,w.useEffect)(()=>{if(!n||b)return;let e=setInterval(()=>t(e=>(e+1)%D.length),4800);return()=>clearInterval(e)},[n]);let p=D[e],m=O[e];return(0,T.jsxs)(`div`,{className:`stage`,style:{background:`#0d080e`,cursor:`grab`,touchAction:`none`},onPointerDown:e=>{e.target.closest(`.dock`)||(d.current.forEach(e=>e.stop()),l.current={id:e.pointerId,x:e.clientX,y:e.clientY},e.currentTarget.setPointerCapture(e.pointerId))},onPointerMove:e=>{let t=l.current;t&&t.id===e.pointerId&&(s.set(s.get()+(e.clientX-t.x)*.007),c.set(f.clamp(c.get()+(e.clientY-t.y)*.006,-1.5,1.1)),t.x=e.clientX,t.y=e.clientY)},onPointerUp:e=>{l.current?.id===e.pointerId&&(l.current=null,d.current=[r(s,s.get(),{type:`inertia`,velocity:s.getVelocity(),power:.5,timeConstant:700}),r(c,0,{type:`spring`,stiffness:14,damping:7,velocity:c.getVelocity()})])},onPointerCancel:()=>l.current=null,children:[(0,T.jsx)(y,{dpr:[1,2],camera:{position:[0,0,8.5],fov:42},gl:{antialias:!0,alpha:!1},onCreated:({scene:e})=>void(e.background=new u(`#0d080e`)),children:(0,T.jsxs)(I,{yaw:s,pitch:c,children:[(0,T.jsx)(F,{solid:e,scale:k,color:`#ff7a4f`}),(0,T.jsx)(F,{solid:p.dual,scale:k*m,flip:e===0,color:`#7a6bff`}),(0,T.jsx)(P,{solid:e,count:o?22e3:46e3,scale:k,colors:[`#ff6a3d`,`#ffe2b8`]}),(0,T.jsx)(P,{solid:p.dual,count:o?1e4:2e4,scale:k*m,flip:e===0,weight:.8,colors:[`#6a5bff`,`#d8d2ff`]}),(0,T.jsx)(P,{solid:e,count:o?5e3:9e3,scale:k*m*m,weight:.62,colors:[`#ff4f8b`,`#ffd3e2`]})]})}),(0,T.jsxs)(`div`,{className:`overlay`,children:[(0,T.jsx)(S,{id:String(e),meta:`${String(e+1).padStart(2,`0`)} / 05 · 角点落在外层的面心上`,title:p.zh,sub:`${p.en} ↔ ${D[p.dual].en}`,aside:p.faces}),(0,T.jsxs)(`div`,{className:`dock`,children:[(0,T.jsx)(x,{items:D.map((e,t)=>({value:t,label:e.zh})),value:e,onChange:e=>{t(e),a(!1)}}),(0,T.jsx)(`span`,{className:`dock-sep`}),(0,T.jsx)(`button`,{className:`seg`,"aria-pressed":n,onClick:()=>a(e=>!e),children:(0,T.jsx)(`span`,{children:n?`暂停`:`播放`})})]}),(0,T.jsx)(`p`,{className:`hint`,children:`拖动旋转`})]})]})}export{L as default};