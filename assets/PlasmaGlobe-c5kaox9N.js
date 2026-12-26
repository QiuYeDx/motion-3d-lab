import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{O as i,i as a,r as o}from"./index-BFwfr_Xp.js";import{B as s,Dn as c,On as l,P as u,Xt as d,ct as f,et as p,ft as m,h,in as g,lt as _,nt as v,tt as y,u as b}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as x}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as S}from"./iso-CZs2huui.js";import{t as C}from"./Seg-CSJd-HoZ.js";import{r as w,t as T}from"./dist-MqZpsBRl.js";import{t as E}from"./glsl-CWQmPFgc.js";var D=e(t(),1),O=n(),k=1.5,A=34,j=3,M=72,N=`#07050e`,P=[{id:`xenon`,label:`氖氙`,note:`最常见的配方：蓝紫的弧身，落点泛粉`,inner:`#6a4dff`,outer:`#ff4f9a`,haze:`#4a1f9e`},{id:`argon`,label:`氩`,note:`细而密的冷紫色，边缘发蓝`,inner:`#3f6bff`,outer:`#a98bff`,haze:`#1c2f9a`},{id:`neon`,label:`氖`,note:`霓虹灯的橙红，弧身更粗`,inner:`#ff3d1f`,outer:`#ffa24a`,haze:`#8a2008`},{id:`krypton`,label:`氪`,note:`偏绿的冷白，像极光`,inner:`#1fd69a`,outer:`#c4ffe6`,haze:`#0b5a4a`}],F=[{value:12,label:`疏`},{value:22,label:`中`},{value:34,label:`密`}],I=`
uniform sampler2D tArc;     // row 0: landing direction + intensity, row 1: seed, attraction, -, -
uniform float uTime;
uniform float uWidth;
attribute vec2 aId;         // arc, branch (0 = trunk)
varying float vT;
varying float vS;
varying float vI;
varying float vHot;
${E}

vec3 path(float t, vec3 dir, float seed, float pull, float branch) {
  // the foot on the electrode sits a little off the landing direction, so arcs curve
  vec3 k = vec3(seed * 17.0, seed * 31.0, seed * 7.0);
  vec3 foot = normalize(dir + 0.75 * vec3(snoise(k + uTime * 0.11), snoise(k.yzx + uTime * 0.13), snoise(k.zxy - uTime * 0.12)));
  float s = t * t * (3.0 - 2.0 * t);
  vec3 d = normalize(mix(foot, dir, s));
  vec3 p = d * mix(0.2, ${(k*.985).toFixed(3)}, t);
  float env = sin(3.14159 * t);
  // slow billow travelling outwards, then a fine fast crackle
  vec3 q = d * 1.15 + k + vec3(0.0, 0.0, t * 1.7 - uTime * 0.55);
  p += vec3(snoise(q), snoise(q + 19.1), snoise(q + 47.7)) * env * (0.24 - 0.09 * pull);
  vec3 c = vec3(t * 9.0, seed * 50.0, uTime * 2.6);
  p += vec3(snoise(c), snoise(c + 7.7), snoise(c + 13.3)) * env * 0.032;
  p.y += env * 0.17 * (1.0 - abs(dir.y)) * (1.0 - 0.5 * pull);
  if (branch > 0.5) {
    // a branch leaves the trunk part-way and lands nearby
    float b0 = 0.42 + 0.17 * branch;
    float u = clamp((t - b0) / (1.0 - b0), 0.0, 1.0);
    vec3 bk = k + branch * 5.3;
    vec3 off = vec3(snoise(bk + uTime * 0.23), snoise(bk.yzx - uTime * 0.2), snoise(bk.zxy + uTime * 0.21));
    p += off * u * u * 0.55 + vec3(snoise(c * 1.3 + 3.0), snoise(c * 1.3 + 9.0), snoise(c * 1.3 + 21.0)) * u * 0.05;
  }
  float l = length(p);
  return p * min(1.0, ${(k*.985).toFixed(3)} / l);
}

void main() {
  vec4 a = texture2D(tArc, vec2((aId.x + 0.5) / ${A.toFixed(1)}, 0.25));
  vec4 b = texture2D(tArc, vec2((aId.x + 0.5) / ${A.toFixed(1)}, 0.75));
  float branch = aId.y;
  float t0 = branch > 0.5 ? 0.42 + 0.17 * branch : 0.0;
  float t = mix(t0, 1.0, position.x);
  vec3 dir = normalize(a.xyz);
  vec3 p = path(t, dir, b.x, b.y, branch);
  // central difference over a longish step: the crackle must not flip the ribbon's side vector
  vec3 p1 = path(max(t - 0.02, t0), dir, b.x, b.y, branch);
  vec3 p2 = path(min(t + 0.02, 1.0), dir, b.x, b.y, branch);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 mv1 = modelViewMatrix * vec4(p1, 1.0);
  vec4 mv2 = modelViewMatrix * vec4(p2, 1.0);
  vec2 tan2 = normalize(mv2.xy / -mv2.z - mv1.xy / -mv1.z + 1e-6);
  float flick = 0.82 + 0.18 * snoise(vec3(uTime * 7.0, b.x * 90.0, branch));
  vI = a.w * flick * (branch > 0.5 ? 0.42 * smoothstep(0.0, 0.12, position.x) : 1.0);
  // gathered arcs share their first stretch: without this the bundle burns out near the electrode
  vI *= mix(1.0, (0.2 + 0.6 * smoothstep(0.15, 0.6, t) - 0.35 * smoothstep(0.7, 1.0, t)) * (branch > 0.5 ? 0.3 : 1.0), b.y);
  // … and again when the bundle points straight at the viewer
  vec3 dv = normalize(mat3(modelViewMatrix) * dir);
  vI *= 1.0 - 0.6 * b.y * smoothstep(0.55, 1.0, dv.z);
  float w = uWidth * (branch > 0.5 ? 0.55 : 1.0) * (0.75 + 0.45 * b.y);
  w *= 1.0 + 0.7 * smoothstep(0.9, 1.0, t) + 0.5 * (1.0 - smoothstep(0.0, 0.15, t));
  mv.xy += vec2(-tan2.y, tan2.x) * position.y * w;
  vT = t;
  vS = position.y;
  vHot = b.y;
  gl_Position = projectionMatrix * mv;
}`,L=`
uniform vec3 uInner;
uniform vec3 uOuter;
uniform float uPower;
varying float vT;
varying float vS;
varying float vI;
varying float vHot;
void main() {
  float s = vS * vS;
  float edge = 1.0 - smoothstep(0.7, 1.0, abs(vS));
  float core = exp(-s * 230.0);
  float mid = exp(-s * 38.0);
  float halo = exp(-s * 5.0) * edge;
  vec3 tint = mix(uInner, uOuter, smoothstep(0.35, 1.0, vT));
  vec3 col = tint * (halo * 0.13 + mid * 0.75) + mix(tint, vec3(1.0), 0.72) * core * (1.1 + vHot * 0.2);
  gl_FragColor = vec4(col * vI * uPower, 1.0);
}`,R=`
uniform sampler2D tArc;
attribute float aArc;
varying vec2 vUv;
varying float vI;
void main() {
  vec4 a = texture2D(tArc, vec2((aArc + 0.5) / ${A.toFixed(1)}, 0.25));
  vec4 b = texture2D(tArc, vec2((aArc + 0.5) / ${A.toFixed(1)}, 0.75));
  vec3 n = normalize(a.xyz);
  vec3 u = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(n, u);
  float s = 0.2 + 0.12 * b.y;
  vUv = position.xy;
  vI = a.w * (1.0 - 0.8 * b.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(n * ${(k*.99).toFixed(3)} + (u * position.x + v * position.y) * s, 1.0);
}`,z=`
uniform vec3 uOuter;
uniform float uPower;
varying vec2 vUv;
varying float vI;
void main() {
  float d = dot(vUv, vUv);
  float a = (exp(-d * 9.0) * 0.55 + exp(-d * 60.0)) * 0.7 * (1.0 - smoothstep(0.7, 1.0, d));
  gl_FragColor = vec4(uOuter * a * vI * uPower, 1.0);
}`,B=`
varying vec3 vN;
varying vec3 vW;
void main() {
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,V=`
uniform vec3 uHaze;
uniform vec3 uOuter;
uniform vec3 uTouch;
uniform float uTouchOn;
uniform float uPower;
varying vec3 vN;
varying vec3 vW;
float panel(vec3 r, vec3 c, vec3 u, vec3 v, vec2 s, float soft) {
  float k = dot(r, c);
  if (k <= 0.0) return 0.0;
  vec3 p = r / k - c;
  vec2 q = abs(vec2(dot(p, u), dot(p, v))) - s;
  return (1.0 - smoothstep(-soft, soft, max(q.x, q.y)));
}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float nv = max(dot(n, v), 0.0);
  float f = 0.03 + 0.97 * pow(1.0 - nv, 4.0);
  vec3 r = reflect(-v, n);
  vec3 col = uHaze * (0.10 * nv + 0.55 * pow(1.0 - nv, 2.2)) * uPower;
  // a tall softbox on the left and a faint strip on the right
  vec3 c1 = normalize(vec3(-0.75, 0.5, 0.55));
  vec3 u1 = normalize(cross(c1, vec3(0.0, 1.0, 0.0)));
  col += vec3(0.62, 0.70, 1.0) * panel(r, c1, u1, cross(u1, c1), vec2(0.12, 0.40), 0.13) * 0.09;
  vec3 c2 = normalize(vec3(0.9, 0.15, 0.1));
  vec3 u2 = normalize(cross(c2, vec3(0.0, 1.0, 0.0)));
  col += vec3(1.0, 0.75, 0.85) * panel(r, c2, u2, cross(u2, c2), vec2(0.05, 0.6), 0.05) * 0.10;
  col += vec3(0.30, 0.34, 0.55) * f * 0.55;
  // the glass lights up under a fingertip
  float d = distance(normalize(vW), uTouch);
  col += mix(uOuter, vec3(1.0), 0.25) * (exp(-d * d * 60.0) * 0.22 + smoothstep(0.02, 0.0, abs(d - 0.16)) * 0.22) * uTouchOn * uPower;
  gl_FragColor = vec4(col, 1.0);
}`,H=new l,U=new l,W=new u;function G({ctl:e}){let t=(0,D.useRef)(null),n=(0,D.useRef)(null),i=(0,D.useMemo)(()=>{let t=new Float32Array(272),n=new s(t,A,2,d,y),r=e.gas,i={tArc:{value:n},uTime:{value:0},uInner:{value:new u(r.inner)},uOuter:{value:new u(r.outer)},uHaze:{value:new u(r.haze)},uPower:{value:1}},a=new _,o=[],c=[];for(let e=0;e<=M;e++)o.push(e/M,-1,0,e/M,1,0),e<M&&c.push(e*2,e*2+1,e*2+2,e*2+1,e*2+3,e*2+2);a.setAttribute(`position`,new p(o,3)),a.setIndex(c);let m=[];for(let e=0;e<A;e++)for(let t=0;t<j;t++)m.push(e,t);a.setAttribute(`aId`,new f(new Float32Array(m),2));let h=new _;h.setAttribute(`position`,new p([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)),h.setIndex([0,1,2,0,2,3]),h.setAttribute(`aArc`,new f(Float32Array.from({length:A},(e,t)=>t),1));let v=(e,t,n={},r=2)=>new g({vertexShader:e,fragmentShader:t,uniforms:{...i,...n},transparent:!0,depthWrite:!1,blending:2,side:r});return{data:t,tex:n,shared:i,strip:a,spot:h,arcs:Array.from({length:A},(e,t)=>{let n=1-(t+.5)/A*2,r=t*2.39996,i=Math.sqrt(1-n*n);return{d:new l(Math.cos(r)*i,n,Math.sin(r)*i),v:new l,i:0,life:Math.random()*6,pull:0,seed:t*.6180339%1}}),arcMat:v(I,L,{uWidth:{value:.13}}),spotMat:v(R,z),glassMat:v(B,V,{uTouch:{value:new l(0,0,1)},uTouchOn:{value:0}},0),t:0,ghost:0,touchOn:0,warmed:!1}},[]);(0,D.useEffect)(()=>()=>{i.tex.dispose(),i.strip.dispose(),i.spot.dispose();for(let e of[i.arcMat,i.spotMat,i.glassMat])e.dispose()},[i]);let a=t=>{i.t+=t;let{touch:n}=e,r=n.on;if(!r&&(S||performance.now()-e.lastUser>5e3)){i.ghost+=t;let e=S?3:i.ghost%11;if(e>2&&e<7.5){r=!0;let e=S?.75:i.ghost*.42+.4;H.set(Math.sin(e)*.8,.28+.42*Math.sin(i.ghost*.53),Math.abs(Math.cos(e))*.8+.25).normalize(),n.p.lerp(H,1-Math.exp(-t*5)).normalize()}}else n.on&&(i.ghost=0);i.touchOn+=(+!!r-i.touchOn)*(1-Math.exp(-t*7));let a=e.count,o=Math.round(a*.62),s=i.arcs.map((e,t)=>t).slice(0,a);r&&s.sort((e,t)=>i.arcs[t].d.dot(n.p)+i.arcs[t].pull*.6-i.arcs[e].d.dot(n.p)-i.arcs[e].pull*.6);let c=new Uint8Array(A);if(r)for(let e=0;e<o;e++)c[s[e]]=1;for(let e=0;e<A;e++){let o=i.arcs[e],s=c[e]===1;o.pull+=(+!!s-o.pull)*(1-Math.exp(-t*(s?5:2.4))),o.life-=t,H.set(0,0,0);for(let t=0;t<a;t++){if(t===e)continue;U.subVectors(o.d,i.arcs[t].d);let n=U.lengthSq()+.004;H.addScaledVector(U,.055*(1-.97*Math.min(o.pull,i.arcs[t].pull))/n)}let l=i.t*.35+o.seed*40;if(H.x+=Math.sin(l*1.3+o.seed*9)*.55,H.y+=Math.sin(l*1.1+2)*.4+.24,H.z+=Math.cos(l*.9+o.seed*5)*.55,o.pull>.01){let t=e*2.4+i.t*1.4,r=.05+.055*(e*7%5)*.4;U.set(Math.cos(t)*r,Math.sin(t)*r,Math.sin(t*1.7)*r).add(n.p).sub(o.d),H.multiplyScalar(1-o.pull*.9).addScaledVector(U,46*o.pull)}if(o.v.addScaledVector(H,t),o.v.multiplyScalar(Math.exp(-t*(2.2+8*o.pull))),o.d.addScaledVector(o.v,t).normalize(),o.pull<.1&&(o.d.y>.93&&o.life<3||o.life<0)){o.life=4+Math.random()*7;let e=Math.random()*1.5-.95,t=Math.random()*Math.PI*2,n=Math.sqrt(Math.max(0,1-e*e));o.d.set(Math.cos(t)*n,e,Math.sin(t)*n),o.v.set(0,0,0),o.i=0}let u=e<a?(r?s?.62:.42:.85)*(.75+.5*o.seed):0;o.i+=(u-o.i)*(1-Math.exp(-t*6));let d=e*4;i.data[d]=o.d.x,i.data[d+1]=o.d.y,i.data[d+2]=o.d.z,i.data[d+3]=o.i;let f=(A+e)*4;i.data[f]=o.seed,i.data[f+1]=o.pull}i.tex.needsUpdate=!0};b((r,o)=>{let s=Math.min(o,1/30);if(!i.warmed){i.warmed=!0;for(let e=0;e<90;e++)a(1/30)}a(s);let c=i.shared,l=1-Math.exp(-s*3.5);c.uInner.value.lerp(W.set(e.gas.inner),l),c.uOuter.value.lerp(W.set(e.gas.outer),l),c.uHaze.value.lerp(W.set(e.gas.haze),l),c.uTime.value=i.t;let u=e.power.get();c.uPower.value=u,i.glassMat.uniforms.uTouch.value.copy(e.touch.p),i.glassMat.uniforms.uTouchOn.value=i.touchOn;let d=.9+.1*Math.sin(i.t*31)*Math.sin(i.t*17);t.current&&(t.current.color.copy(c.uInner.value).lerp(c.uOuter.value,.45),t.current.intensity=15*u*d,t.current.position.copy(e.touch.p).multiplyScalar(.7*i.touchOn)),n.current&&n.current.material.color.copy(c.uInner.value).lerp(W.set(`#ffffff`),.35).multiplyScalar(.9*u*d)});let o=t=>{e.lastUser=performance.now(),e.touch.on=!0,e.touch.p.copy(t.object.worldToLocal(H.copy(t.point))).normalize()},c=()=>{e.touch.on=!1,r(e.power,1,{type:`spring`,stiffness:90,damping:16})};return(0,O.jsxs)(`group`,{children:[(0,O.jsx)(`pointLight`,{ref:t,decay:1.6,distance:16}),(0,O.jsxs)(`mesh`,{ref:n,children:[(0,O.jsx)(`sphereGeometry`,{args:[.21,40,28]}),(0,O.jsx)(`meshBasicMaterial`,{toneMapped:!1})]}),(0,O.jsxs)(`mesh`,{"position-y":-.92,children:[(0,O.jsx)(`cylinderGeometry`,{args:[.085,.13,1.45,24]}),(0,O.jsx)(`meshStandardMaterial`,{color:`#1b1726`,roughness:.35,metalness:.3})]}),(0,O.jsx)(`mesh`,{geometry:i.strip,material:i.arcMat,frustumCulled:!1,renderOrder:1}),(0,O.jsx)(`mesh`,{geometry:i.spot,material:i.spotMat,frustumCulled:!1,renderOrder:2}),(0,O.jsx)(`mesh`,{material:i.glassMat,renderOrder:3,onPointerMove:o,onPointerDown:t=>{o(t),r(e.power,1.5,{type:`spring`,stiffness:240,damping:15})},onPointerUp:t=>{r(e.power,1,{type:`spring`,stiffness:90,damping:16}),t.pointerType!==`mouse`&&c()},onPointerOut:c,children:(0,O.jsx)(`sphereGeometry`,{args:[k,96,64]})})]})}function K(){let e=(0,D.useMemo)(()=>({body:new m((e=>e.map(([e,t])=>new c(e,t)))([[0,-1.33],[.6,-1.34],[.66,-1.36],[.7,-1.43],[.7,-1.52],[.78,-1.66],[.98,-1.95],[1.06,-2.12],[1.08,-2.24],[1.04,-2.3],[0,-2.3]]),96)}),[]);return(0,O.jsxs)(`group`,{children:[(0,O.jsx)(`mesh`,{geometry:e.body,children:(0,O.jsx)(`meshStandardMaterial`,{color:`#15121d`,roughness:.34,metalness:.25,side:2})}),(0,O.jsxs)(`mesh`,{"position-y":-1.47,"rotation-x":Math.PI/2,children:[(0,O.jsx)(`torusGeometry`,{args:[.705,.028,16,120]}),(0,O.jsx)(`meshStandardMaterial`,{color:`#cdbfe6`,roughness:.22,metalness:.85})]}),(0,O.jsxs)(`mesh`,{position:[0,-2.02,1.01],"rotation-x":-.55,children:[(0,O.jsx)(`cylinderGeometry`,{args:[.1,.1,.05,32]}),(0,O.jsx)(`meshStandardMaterial`,{color:`#2a2438`,roughness:.3,metalness:.5})]}),(0,O.jsxs)(`mesh`,{"position-y":-2.3,"rotation-x":-Math.PI/2,children:[(0,O.jsx)(`circleGeometry`,{args:[14,96]}),(0,O.jsx)(`meshStandardMaterial`,{color:`#2a2433`,roughness:.42,metalness:.1})]})]})}function q(){let e=(0,D.useRef)(0),t=(0,D.useRef)(0),{width:n,height:r}=h(e=>e.size);return b(({camera:i,pointer:a},o)=>{let s=i,c=n<760,l=1-Math.exp(-Math.min(o,.05)*3);e.current+=((S?0:a.x)-e.current)*l,t.current+=((S?0:a.y)-t.current)*l;let u=9*Math.max(1,(c?.62:1.15)/(n/r)),d=e.current*.16;s.position.set(Math.sin(d)*u,.75+t.current*.35,Math.cos(d)*u),s.lookAt(0,-.42,0),s.setViewOffset(n,r,c||S?0:-.19*n,(S?0:c?.15:.02)*r,n,r)}),null}function J(){let[e,t]=(0,D.useState)(`xenon`),[n,s]=(0,D.useState)(22),c=(0,D.useMemo)(()=>({touch:{on:!1,p:new l(.6,.35,.72).normalize()},power:i(1),count:22,gas:P[0],lastUser:-3500}),[]),d=P.find(t=>t.id===e);return(0,D.useEffect)(()=>{c.gas=d,c.power.set(.35);let e=r(c.power,1,{type:`spring`,stiffness:130,damping:11});return()=>e.stop()},[c,d]),(0,D.useEffect)(()=>void(c.count=n),[c,n]),(0,O.jsxs)(`div`,{className:`stage plg`,style:{background:N},children:[(0,O.jsx)(`style`,{children:Y}),(0,O.jsxs)(x,{dpr:[1,2],camera:{fov:32,near:.5,far:60},gl:{antialias:!1,alpha:!1},onCreated:({scene:e})=>{e.background=new u(N),e.fog=new v(N,9,20)},children:[(0,O.jsx)(q,{}),(0,O.jsx)(`directionalLight`,{position:[-5,5,5],intensity:.5,color:`#b8c4ff`}),(0,O.jsx)(`directionalLight`,{position:[5,1,-4],intensity:.55,color:`#ffb7d4`}),(0,O.jsx)(G,{ctl:c}),(0,O.jsx)(K,{}),(0,O.jsx)(w,{multisampling:4,children:(0,O.jsx)(T,{mipmapBlur:!0,intensity:.62,luminanceThreshold:.34,luminanceSmoothing:.35,radius:.72})})]}),(0,O.jsxs)(`div`,{className:`overlay`,children:[(0,O.jsxs)(o.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,O.jsx)(`div`,{className:`scrim`}),(0,O.jsxs)(`p`,{className:`kicker`,children:[(0,O.jsx)(`i`,{style:{background:d.outer,boxShadow:`0 0 12px ${d.outer}`}}),`Plasma globe`]}),(0,O.jsxs)(`h1`,{children:[`手贴上来，`,(0,O.jsx)(`br`,{}),`电弧就找过来`]}),(0,O.jsx)(`p`,{children:`球里是低压稀有气体。高频高压把它击穿成一根根电弧，热气托着它们往上飘；手指让玻璃那一侧更容易导电，电弧便聚成一束。按住会更亮。`}),(0,O.jsx)(`div`,{className:`plg-note`,children:(0,O.jsx)(a,{mode:`popLayout`,initial:!1,children:(0,O.jsxs)(o.p,{initial:{opacity:0,y:6,filter:`blur(4px)`},animate:{opacity:1,y:0,filter:`blur(0px)`},exit:{opacity:0,y:-6,filter:`blur(4px)`},transition:{duration:.35,ease:[.23,1,.32,1]},children:[(0,O.jsx)(`i`,{style:{background:`linear-gradient(90deg, ${d.inner}, ${d.outer})`}}),d.note]},e)})})]}),(0,O.jsxs)(`div`,{className:`dock`,children:[(0,O.jsx)(C,{items:P.map(e=>({value:e.id,label:e.label})),value:e,onChange:t}),(0,O.jsx)(`span`,{className:`dock-sep`}),(0,O.jsx)(`span`,{className:`plg-lbl`,children:`电弧`}),(0,O.jsx)(C,{items:F,value:n,onChange:s})]}),(0,O.jsx)(`p`,{className:`hint`,children:`指向玻璃球 · 按住加压`})]})]})}var Y=`
.plg canvas { display: block; touch-action: none; }
.plg .hero-copy { pointer-events: none; }
.plg .scrim { --soft-bg: ${N}; }
.plg-note { min-height: 24px; }
.plg-note p { display: flex; align-items: center; gap: 12px; margin-top: 22px; font-size: 13.5px; color: var(--fg); }
.plg-note i { flex: none; width: 44px; height: 3px; border-radius: 2px; }
.plg-lbl { font: 500 12px/1 var(--sans); color: var(--fg-2); margin: 0 2px 0 8px; white-space: nowrap; }
@media (max-width: 760px) {
  .plg .hero-copy h1 { font-size: 32px; }
  .plg .hero-copy > p:not(.kicker) { display: none; }
  .plg-note p { margin-top: 14px; }
  .plg .dock .seg { padding: 0 11px; }
}
`;export{J as default};