import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{r}from"./index-BFwfr_Xp.js";import{Dn as i,E as a,Ht as o,O as s,On as c,Ot as l,Qt as u,T as d,_t as f,at as p,ct as m,dn as h,et as g,h as _,in as v,jn as y,kn as ee,lt as b,q as te,rn as ne,u as x,z as S}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as C}from"./react-three-fiber.esm-DYJHDjUA.js";import{t as w}from"./BufferGeometryUtils-wC5B9uva.js";import{n as T}from"./iso-CZs2huui.js";import{t as E}from"./Seg-CSJd-HoZ.js";import{n as D}from"./glsl-CWQmPFgc.js";var O=e(t(),1),k=n(),A=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,j=A?3e4:72e3,M=A?420:900,N={x:15,z0:-19,z1:7.5},P=[{value:`morning`,label:`清晨`,top:`#86b8cd`,low:`#f1e6cf`,sun:`#fff3cf`,root:`#24483c`,mid:`#4c7f60`,tip:`#96ba86`,sheen:`#dbe6bf`,at:[-.55,.3,-.78],haze:.85},{value:`noon`,label:`正午`,top:`#4f9fd6`,low:`#dff0ee`,sun:`#ffffff`,root:`#1f4a22`,mid:`#4a8730`,tip:`#93bd45`,sheen:`#e2eb9a`,at:[.35,.82,-.45],haze:.4},{value:`dusk`,label:`日落`,top:`#5b5f9c`,low:`#ffbd86`,sun:`#ffdf9e`,root:`#2b2c2c`,mid:`#6b5a30`,tip:`#c98a40`,sheen:`#ffd58a`,at:[.42,.16,-.9],haze:.6}],F=(e,t)=>1.15*Math.sin(e*.16+.9)*Math.sin(t*.13+1.1)+.4*Math.sin(e*.33-t*.21)+.09*-Math.min(0,t+4)*(1+.35*Math.sin(e*.2+1.3)),I=`
float land(vec2 p) {
  return 1.15 * sin(p.x * 0.16 + 0.9) * sin(p.y * 0.13 + 1.1) + 0.4 * sin(p.x * 0.33 - p.y * 0.21) - 0.09 * min(0.0, p.y + 4.0) * (1.0 + 0.35 * sin(p.x * 0.2 + 1.3));
}`,L=`
uniform float uTime, uWind, uHaze;
uniform vec3 uTop, uLow, uSun, uAt, uRoot, uMid, uTip, uSheen;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
vec3 skyAt(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uLow, uTop, 1.0 - exp(-h * 4.2));
  float s = max(dot(d, normalize(uAt)), 0.0);
  c = mix(c, uSun, pow(s, 24.0) * 0.55 + pow(s, 5.0) * 0.22);
  return c;
}
vec3 haze(vec3 c, vec3 w) {
  vec3 v = w - cameraPosition; float d = length(v);
  vec3 dir = v / d; dir.y = 0.04;
  return mix(c, skyAt(normalize(dir)), clamp(1.0 - exp(-pow(d * 0.052, 2.2) * uHaze), 0.0, 0.94));
}`,R=`
${I}
uniform sampler2D tFlat;
/** x: gust 0 … 1, y: flutter −1 … 1 */
vec2 wind(vec2 p) {
  vec2 q = p - vec2(1.0, 0.28) * uTime * 2.6;
  float g = vn(q * vec2(0.16, 0.26)) * 0.65 + vn(q * vec2(0.42, 0.6) + 7.0) * 0.35;
  g = smoothstep(0.36, 0.78, g);
  return vec2(g, sin(uTime * 5.2 + p.x * 3.1 + p.y * 2.3) * (0.35 + 0.65 * g));
}
vec3 flatAt(vec2 p) { return texture2D(tFlat, vec2((p.x + ${N.x.toFixed(1)}) / ${(N.x*2).toFixed(1)}, (p.y - (${N.z0.toFixed(1)})) / ${(N.z1-N.z0).toFixed(1)})).rgb; }
/** where a stem of height h rooted at p is at fraction t; also gives how flat it lies */
vec3 stem(vec2 p, float h, float t, float lean, float stiff, out float down, out float gust) {
  vec2 w = wind(p);
  gust = w.x * uWind;
  vec3 f = flatAt(p);
  down = clamp(f.z, 0.0, 1.0);
  vec2 dir = normalize(vec2(1.0, 0.28));
  vec2 off = dir * (0.12 + 0.95 * gust + 0.10 * w.y * uWind) * stiff + vec2(cos(lean), sin(lean)) * 0.28;
  off = mix(off, normalize(f.xy + 1e-4) * 1.55, down);
  float b = min(length(off), 1.6);
  // bend along an arc so the length is kept
  float a = b * t;
  vec2 d = off / max(b, 1e-4);
  float s = b < 1e-3 ? t : sin(a) / b, c = b < 1e-3 ? 0.0 : (1.0 - cos(a)) / b;
  return vec3(p.x + d.x * c * h, land(p) + s * h * mix(1.0, 0.75, down), p.y + d.y * c * h);
}`,re=`
${L}
${R}
attribute vec4 aBlade;   // x, z, height, turn
attribute vec2 aVar;
varying vec3 vW;
varying vec3 vC;
void main() {
  float t = position.y, down, gust;
  vec3 c = stem(aBlade.xy, aBlade.z, t, aBlade.w * 3.0, 0.75 + 0.5 * aVar.x, down, gust);
  float near = length(vec3(aBlade.x, c.y, aBlade.y) - cameraPosition);
  // blades face the camera more the further away they are, and widen so the hill stays closed
  vec3 v = normalize(cameraPosition - c);
  vec3 side = normalize(mix(vec3(cos(aBlade.w), 0.0, sin(aBlade.w)), normalize(cross(vec3(0.0, 1.0, 0.0), v)), smoothstep(3.0, 9.0, near) * 0.8 + 0.1));
  float w = (0.017 + 0.0042 * near) * (0.7 + 0.6 * aVar.y) * (1.0 - t * t * 0.96);
  vec3 p = c + side * position.x * w;
  vW = p;
  vec3 sun = normalize(uAt);
  vec3 col = mix(uRoot, uMid, smoothstep(0.0, 0.5, t));
  col = mix(col, uTip, smoothstep(0.35, 1.0, t) * (0.65 + 0.35 * aVar.x));
  col *= 0.82 + 0.34 * vn(aBlade.xy * 0.45) + 0.12 * (aVar.y - 0.5);
  // seen against the sun a blade glows; bent by a gust it shows its pale back
  float thru = pow(max(dot(-v, sun), 0.0), 3.0) * smoothstep(0.1, 0.9, t);
  col += uSun * uTip * thru * 0.42;
  col = mix(col, uSheen, gust * smoothstep(0.35, 1.0, t) * (0.20 + 0.18 * aVar.x));
  col *= mix(1.0, 0.80, down * (1.0 - t * 0.5));
  vC = col;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,z=`
${L}
varying vec3 vW;
varying vec3 vC;
void main() { gl_FragColor = vec4(haze(vC, vW), 1.0); }`,ie=`
${L}
${R}
attribute vec4 aBlade;
attribute vec3 aTint;
varying vec3 vW;
varying vec3 vC;
void main() {
  float down, gust;
  vec3 top = stem(aBlade.xy, aBlade.z, 1.0, aBlade.w, 0.8, down, gust);
  vec3 low = stem(aBlade.xy, aBlade.z, 0.8, aBlade.w, 0.8, down, gust);
  vec3 up = normalize(mix(top - low, vec3(0.0, 0.35, 1.0), 0.35)), x = normalize(cross(up, vec3(0.3, 0.1, 1.0))), z = cross(x, up);
  float near = length(top - cameraPosition), s = 0.036 + 0.0052 * near;
  vec3 p = top + (x * position.x + up * position.y + z * position.z) * s;
  vW = p;
  vec3 v = normalize(cameraPosition - p);
  float heart = step(length(position.xz), 0.36);
  vec3 col = mix(aTint, vec3(0.98, 0.76, 0.20) * (aTint.g < 0.4 ? 0.25 : 1.0), heart) * (0.86 + 0.14 * uSun);
  col += aTint * uSun * pow(max(dot(-v, normalize(uAt)), 0.0), 3.0) * 0.25;
  vC = mix(col, col * uLow * 1.15, 0.35);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,ae=`
${L}
varying vec3 vD;
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vD);
  vec3 c = skyAt(d);
  float s = max(dot(d, normalize(uAt)), 0.0);
  c = mix(c, uSun, smoothstep(0.9988, 0.9992, s) * 0.95);
  if (d.y > 0.01) {
    vec2 q = d.xz / (d.y + 0.14) * 0.9 + vec2(uTime * 0.022, 0.0);
    float n = fbm(q * vec2(0.9, 1.5)), m = fbm(q * vec2(0.9, 1.5) + vec2(0.10, 0.16));
    float k = smoothstep(0.50, 0.74, n) * smoothstep(0.01, 0.12, d.y);
    vec3 cl = mix(mix(uLow, vec3(1.0), 0.65), mix(uTop, uLow, 0.45), clamp((m - n) * 3.0 + 0.32, 0.0, 1.0));
    c = mix(c, cl + uSun * pow(s, 6.0) * 0.12, k * 0.86);
  }
  gl_FragColor = vec4(c, 1.0);
}`,oe=`
uniform sampler2D tFlat;
uniform vec4 uSeg;
uniform float uOn, uFade, uRad;
varying vec2 vUv;
void main() {
  vec3 v = texture2D(tFlat, vUv).rgb;
  v.z = max(0.0, v.z * uFade - 0.0006);
  if (uOn > 0.5) {
    vec2 p = vec2(mix(${(-N.x).toFixed(1)}, ${N.x.toFixed(1)}, vUv.x), mix(${N.z0.toFixed(1)}, ${N.z1.toFixed(1)}, vUv.y));
    vec2 a = uSeg.xy, b = uSeg.zw - a;
    float t = clamp(dot(p - a, b) / max(dot(b, b), 1e-5), 0.0, 1.0);
    vec2 o = p - a - b * t;
    float k = 1.0 - smoothstep(uRad * 0.35, uRad, length(o));
    // away from the path and a little along it
    vec2 dir = normalize(normalize(o + 1e-4) * 0.8 + (dot(b, b) > 1e-6 ? normalize(b) : vec2(0.0)) * 0.6 + 1e-4);
    if (k > v.z) v = vec3(mix(v.xy, dir, 0.7), k);
  }
  gl_FragColor = vec4(v, 1.0);
}`,se=`varying vec3 vW; varying vec3 vN; attribute vec3 color; varying vec3 vC; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; gl_Position = projectionMatrix * viewMatrix * w; }`,ce=`
${L}
varying vec3 vW; varying vec3 vN; varying vec3 vC;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), s = normalize(uAt);
  float l = 0.5 + 0.5 * dot(n, s);
  vec3 c = vC * (mix(uTop, uLow, 0.6) * 0.46 + uSun * (0.34 + 0.42 * l * l)) + vC * uLow * 0.12 * max(n.y, 0.0);
  gl_FragColor = vec4(haze(c, vW), 1.0);
}`;function B(e){let t=e.map(([e,t])=>{let n=e.index?e.toNonIndexed():e;for(let e of Object.keys(n.attributes))e!==`position`&&e!==`normal`&&n.deleteAttribute(e);let[r,i,a]=D(t);return n.setAttribute(`color`,new d(Float32Array.from({length:n.attributes.position.count*3},(e,t)=>[r,i,a][t%3]),3)),n});return w(t)}var V=(e,t,n,r,i=r,a=r,o=18)=>new h(1,o,Math.round(o*.7)).scale(r,i,a).translate(e,t,n);function H({ctl:e}){let t=_(e=>e.gl),n=_(e=>e.scene),r=_(e=>e.camera),h=(0,O.useRef)(!1),C=(0,O.useRef)(null),w=(0,O.useRef)(null),E=(0,O.useRef)(null),I=(0,O.useMemo)(()=>{let t=P[e.hour],n=e=>({value:new c(...D(e))}),r={uTime:{value:0},uWind:{value:1},uHaze:{value:t.haze},uTop:n(t.top),uLow:n(t.low),uSun:n(t.sun),uAt:{value:new c(...t.at).normalize()},uRoot:n(t.root),uMid:n(t.mid),uTip:n(t.tip),uSheen:n(t.sheen)},i=()=>new y(256,256,{type:p,minFilter:f,magFilter:f,depthBuffer:!1}),h=[i(),i()],_={...r,tFlat:{value:h[0].texture}},x=new b,C=[0,.3,.55,.78],w=[];C.forEach(e=>w.push(-1,e,0,1,e,0)),w.push(0,1,0),x.setAttribute(`position`,new g(w,3));let T=[];for(let e=0;e<3;e++)T.push(e*2,e*2+1,e*2+2,e*2+1,e*2+3,e*2+2);T.push(6,7,8),x.setIndex(T);let E=(e,t,n)=>{let r=new Float32Array(e*4);for(let i=0;i<e;){let e=t+(25-t)*Math.random()**+n,a=(Math.random()-.5)*1.5,o=Math.sin(a)*e,s=7.4-Math.cos(a)*e;Math.abs(o)>N.x||s<N.z0||(r.set([o,s,0,0],i*4),i++)}return r},O=E(j,.9,1.45),k=new Float32Array(j*2);for(let e=0;e<j;e++){let t=.5+.5*Math.sin(O[e*4]*1.9)*Math.sin(O[e*4+1]*2.3+1);O[e*4+2]=.42+.34*Math.random()+.2*t,O[e*4+3]=Math.random()*Math.PI*2,k[e*2]=Math.random(),k[e*2+1]=Math.random()}x.setAttribute(`aBlade`,new m(O,4)),x.setAttribute(`aVar`,new m(k,2)),x.instanceCount=j;let I=(e,t,n={})=>new v({vertexShader:e,fragmentShader:t,uniforms:_,side:2,toneMapped:!1,...n}),R=new b,H=[];for(let e=0;e<40;e++){let t=e=>.55+.45*Math.abs(Math.cos(e*2.5)),n=e/40*Math.PI*2,r=(e+1)/40*Math.PI*2,i=(e,n)=>[Math.cos(e)*t(e)*n,.22*n*t(e),Math.sin(e)*t(e)*n];H.push(0,.1,0,...i(n,.36),...i(r,.36),...i(n,.36),...i(n,1),...i(r,1),...i(n,.36),...i(r,1),...i(r,.36))}R.setAttribute(`position`,new g(H,3));let U=E(M,2.6,1),W=new Float32Array(M*3),G=[`#ffffff`,`#fff6da`,`#ef5a45`,`#f7c948`,`#b9a2ee`].map(D);for(let e=0;e<M;e++){let t=Math.sin(U[e*4]*.7+2)+Math.sin(U[e*4+1]*.9);U[e*4+2]=.66+Math.random()*.26,U[e*4+3]=Math.random()*6,W.set(G[Math.random()<.6?t>.5?2:t<-.6?4:0:Math.floor(Math.random()*4)],e*3)}R.setAttribute(`aBlade`,new m(U,4)),R.setAttribute(`aTint`,new m(W,3)),R.instanceCount=M;let K=new o(N.x*2+26,40,90,70).rotateX(-Math.PI/2).translate(0,0,-10),q=K.attributes.position;for(let e=0;e<q.count;e++)q.setY(e,F(q.getX(e),q.getZ(e))-.02);K.computeVertexNormals();let le=I(`varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,`${L} varying vec3 vW; void main() { vec3 c = mix(uRoot, uMid, 0.35 + 0.3 * vn(vW.xz * 0.5)); gl_FragColor = vec4(haze(c, vW), 1.0); }`),ue=I(se,ce),de=B([[new S(.1,.2,1.7,10).translate(0,.85,0),`#7a5a44`],[new S(.05,.08,.9,8).rotateZ(-.8).translate(.35,1.6,0),`#7a5a44`],...[[0,2.5,0,.95],[.8,2.15,.1,.7],[-.8,2.2,0,.72],[.35,3.05,-.1,.7],[-.4,2.95,.15,.68],[.1,2,.5,.65]].map(([e,t,n,r])=>[V(e,t,n,r,r*.86,r),`#6f9a4e`])]),J=`#e9dccb`,fe=B([[V(0,.3,-.08,.2,.2,.28),J],[V(0,.52,.17,.145,.14,.16),J],[V(0,.36,-.36,.08),`#ffffff`],[V(.075,.56,.28,.022,.026,.022,10),`#2a211d`],[V(-.075,.56,.28,.022,.026,.022,10),`#2a211d`],[V(0,.505,.325,.022,.016,.016,10),`#e58f86`]]),pe=B([[V(.07,.2,0,.046,.2,.03),J],[V(-.07,.2,0,.046,.2,.03),J],[V(.07,.2,.018,.026,.155,.018),`#eeb3a4`],[V(-.07,.2,.018,.026,.155,.018),`#eeb3a4`]]),Y=(e,t,n)=>{let r=new a;return r.setAttribute(`position`,new g([...e,...t,...n],3)),r.computeVertexNormals(),r},me=[0,.85,0],he=[.6,.2,0],X=[0,-.85,0],ge=[-.6,.2,0],Z=[0,.2,.12],_e=B([[Y(me,Z,he),`#f0573f`],[Y(me,ge,Z),`#ffd166`],[Y(ge,X,Z),`#f0573f`],[Y(he,Z,X),`#ffd166`]]),Q=new a;Q.setAttribute(`position`,new d(new Float32Array(246),3).setUsage(te)),Q.setAttribute(`normal`,new d(Float32Array.from({length:246},(e,t)=>+(t%3==2)),3)),Q.setAttribute(`color`,new d(Float32Array.from({length:246},(e,t)=>D(`#f0573f`)[t%3]),3));let ve=[];for(let e=0;e<40;e++)ve.push(e*2,e*2+1,e*2+2,e*2+1,e*2+3,e*2+2);Q.setIndex(ve);let ye=I(`varying vec3 vD; void main() { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vD = (inverse(viewMatrix) * vec4(v.xyz, 0.0)).xyz; gl_Position = vec4(position.xy, 0.99999, 1.0); }`,ae,{depthWrite:!1}),be=new v({vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:oe,depthTest:!1,depthWrite:!1,toneMapped:!1,uniforms:{tFlat:{value:null},uSeg:{value:new ee},uOn:{value:0},uFade:{value:1},uRad:{value:.8}}}),$=new l(new o(2,2),be);return $.frustumCulled=!1,{u:_,flat:h,blade:x,grass:I(re,z),pg:R,petals:I(ie,z),ground:K,soil:le,thing:ue,tree:de,bunny:fe,ear:pe,kiteGeo:_e,tailGeo:Q,sky:ye,stamp:be,quad:$,off:new ne().add($),cam:new s,ray:new u,hand:{x:0,z:0,on:!1},hop:{x:A?.3:2.2,z:1.5,tx:3,tz:.5,yaw:0,t:0,rest:1.4,peek:0,y:0},kx:0,warm:!1,c:new c}},[]);(0,O.useEffect)(()=>{let e=!1,i=requestAnimationFrame(()=>{let i=t.getRenderTarget();t.setRenderTarget(null);let a=[t.compileAsync(n,r)];t.setRenderTarget(I.flat[0]),a.push(t.compileAsync(I.off,I.cam)),t.setRenderTarget(i),Promise.all(a).catch(()=>{}).then(()=>{e||(h.current=!0)})});return()=>{e=!0,cancelAnimationFrame(i)}},[t,n,r,I]),(0,O.useEffect)(()=>()=>[I.flat[0],I.flat[1],I.blade,I.grass,I.pg,I.petals,I.ground,I.soil,I.thing,I.tree,I.bunny,I.ear,I.kiteGeo,I.tailGeo,I.sky,I.stamp,I.quad.geometry].forEach(e=>e.dispose()),[I]);let R=(e,n,r,i,a,o,s)=>{let c=I.stamp.uniforms;c.tFlat.value=I.flat[0].texture,c.uSeg.value.set(e,n,r,i),c.uOn.value=+!!o,c.uFade.value=s,c.uRad.value=a,t.setRenderTarget(I.flat[1]),t.render(I.off,I.cam),I.flat.reverse(),I.u.tFlat.value=I.flat[0].texture},H=n=>{let a=I.u.uTime.value+=n,o=t.autoClear;t.autoClear=!1;let s=I.hand.x,c=I.hand.z,l=!1;if(e.ptr.on){I.ray.setFromCamera(new i(e.ptr.x,e.ptr.y),r);let{origin:t,direction:n}=I.ray.ray;for(let e=1;e<30;e+=.12){let r=t.x+n.x*e,i=t.z+n.z*e;if(t.y+n.y*e<F(r,i)+.2){s=r,c=i,l=Math.abs(r)<N.x&&i>N.z0;break}}}let u=Math.hypot(s-I.hand.x,c-I.hand.z);R(I.hand.on&&u<4?I.hand.x:s,I.hand.on&&u<4?I.hand.z:c,s,c,.95,l,Math.exp(-n/4.5)),I.hand={x:s,z:c,on:l};let d=I.hop;if((e.ptr.on?Math.min(l?Math.hypot(s-d.x,c-d.z):9,I.ray.ray.distanceToPoint(I.c.set(d.x,F(d.x,d.z)+.4,d.z))*1.6):9)<1.7&&d.rest>0){let e=Math.atan2(d.x-s,d.z-c)+(Math.random()-.5);d.tx=d.x+Math.sin(e)*4,d.tz=d.z+Math.cos(e)*3,d.rest=0}let f=A||T?[-.8,.8]:[-.4,5.2];if(d.tx=Math.min(f[1],Math.max(f[0],d.tx)),d.tz=Math.min(A?.8:3,Math.max(-3.5,d.tz)),d.rest>0)d.rest-=n,d.peek+=(1-d.peek)*(1-Math.exp(-n*6)),d.y*=Math.exp(-n*12),d.rest<=0&&(d.tx=f[0]+Math.random()*(f[1]-f[0]),d.tz=-3+Math.random()*5.6);else{d.peek+=(0-d.peek)*(1-Math.exp(-n*8));let e=d.tx-d.x,t=d.tz-d.z,r=Math.hypot(e,t);if(r<.12)d.rest=1.8+Math.random()*2.4;else{let i=Math.min(r,n*2.5),a=d.x,o=d.z;d.x+=e/r*i,d.z+=t/r*i;let s=Math.atan2(e,t);d.yaw+=Math.atan2(Math.sin(s-d.yaw),Math.cos(s-d.yaw))*(1-Math.exp(-n*9)),d.t+=n*2.7,d.y=Math.abs(Math.sin(d.t*Math.PI))*.42,R(a,o,d.x,d.z,.5,!0,1)}}t.autoClear=o;let p=C.current;p.position.set(d.x,F(d.x,d.z)+d.y+d.peek*.3,d.z),p.rotation.set(d.rest>0?-.2*d.peek:Math.cos(d.t*Math.PI)*.3*Math.sign(Math.sin(d.t*Math.PI)),d.yaw+(d.rest>0?Math.sin(a*1.3)*.5*d.peek:0),0),w.current.rotation.x=d.rest>0?.05+Math.sin(a*3.1)*.05:-.9};return x((i,a)=>{if(!I.warm){I.warm=!0;for(let e of I.flat)t.setRenderTarget(e),t.clear();t.setRenderTarget(null)}if(!h.current)return;let o=Math.min(a,1/30);T?(I.u.uTime.value=14.2,I.hop.x=.9,I.hop.z=2.2,I.hop.yaw=.3,I.hop.rest=5,I.hop.peek=1,H(1e-4)):H(o),t.setRenderTarget(null);let s=P[e.hour],c=1-Math.exp(-o*1.8),l=(e,t)=>e.lerp(I.c.set(...D(t)),c);l(I.u.uTop.value,s.top),l(I.u.uLow.value,s.low),l(I.u.uSun.value,s.sun),l(I.u.uRoot.value,s.root),l(I.u.uMid.value,s.mid),l(I.u.uTip.value,s.tip),l(I.u.uSheen.value,s.sheen),I.u.uAt.value.lerp(I.c.set(...s.at),c).normalize(),I.u.uHaze.value+=(s.haze-I.u.uHaze.value)*c,I.u.uWind.value+=(e.wind-I.u.uWind.value)*c;let u=I.u.uTime.value,d=I.u.uWind.value,f=E.current,p=(A?-.4:T?.7:3.3)+Math.sin(u*.31)*.7+Math.sin(u*.83)*.22*d,m=(A?3.9:4.5)+Math.sin(u*.47)*.32+Math.sin(u*1.3)*.13*d;f.position.set(p,m,-4),f.rotation.set(-.35,.25,-.5+Math.sin(u*.9)*.16*d);let g=I.tailGeo.attributes.position;for(let e=0;e<=40;e++){let t=e/40,n=Math.sin(t*9-u*3.4)*.16*(.25+t)*(.5+d*.6)-t*.15,r=-.85-t*1.9,i=(e%8<4?.055:.014)*(1-t*.3);g.setXYZ(e*2,n-i,r,Math.cos(t*8-u*3)*.1*t),g.setXYZ(e*2+1,n+i,r,Math.cos(t*8-u*3)*.1*t)}g.needsUpdate=!0;let _=i.size.width<760,v=r,y=T?0:Math.sin(u*.13)*.16;v.position.set(y,F(0,7.4)+1.62,7.4),v.lookAt(y*.4,F(0,7.4)+(_?.55:1.2),-2),v.updateMatrixWorld(),t.render(n,r)},1),(0,k.jsxs)(k.Fragment,{children:[(0,k.jsx)(`mesh`,{material:I.sky,frustumCulled:!1,renderOrder:-2,children:(0,k.jsx)(`planeGeometry`,{args:[2,2]})}),(0,k.jsx)(`mesh`,{geometry:I.ground,material:I.soil}),(0,k.jsx)(`mesh`,{geometry:I.blade,material:I.grass,frustumCulled:!1}),(0,k.jsx)(`mesh`,{geometry:I.pg,material:I.petals,frustumCulled:!1}),(0,k.jsx)(`mesh`,{geometry:I.tree,material:I.thing,position:[A||T?2.6:6.4,F(A||T?2.6:6.4,-12)-.1,-12],scale:1.15}),(0,k.jsxs)(`group`,{ref:C,scale:1.05,children:[(0,k.jsx)(`mesh`,{geometry:I.bunny,material:I.thing}),(0,k.jsx)(`group`,{ref:w,position:[0,.6,.12],children:(0,k.jsx)(`mesh`,{geometry:I.ear,material:I.thing})})]}),(0,k.jsxs)(`group`,{ref:E,scale:A?.62:1,children:[(0,k.jsx)(`mesh`,{geometry:I.kiteGeo,material:I.thing}),(0,k.jsx)(`mesh`,{geometry:I.tailGeo,material:I.thing,frustumCulled:!1})]})]})}var U=[{value:.22,label:`无风`},{value:1,label:`微风`},{value:1.7,label:`大风`}];function W(){let e=(0,O.useMemo)(()=>({hour:1,wind:1,ptr:{x:0,y:0,on:!1,t:0}}),[]),[t,n]=(0,O.useState)(`noon`),[i,a]=(0,O.useState)(1),o=t=>Object.assign(e.ptr,{x:t.clientX/window.innerWidth*2-1,y:1-t.clientY/window.innerHeight*2,on:!t.target.closest(`.dock`)}),s=t===`dusk`;return(0,k.jsxs)(`div`,{className:`stage wgr wgr-${t}`,onPointerMove:o,onPointerDown:o,onPointerUp:t=>{t.pointerType!==`mouse`&&(e.ptr.on=!1)},onPointerLeave:()=>e.ptr.on=!1,children:[(0,k.jsx)(`style`,{children:G}),(0,k.jsx)(C,{linear:!0,flat:!0,dpr:[1,1.75],camera:{fov:A?58:46,near:.1,far:80},gl:{antialias:!0,alpha:!1},children:(0,k.jsx)(H,{ctl:e})}),(0,k.jsxs)(`div`,{className:`overlay`,children:[(0,k.jsxs)(r.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,k.jsx)(`div`,{className:`scrim`}),(0,k.jsxs)(`h1`,{children:[`风看不见，`,(0,k.jsx)(`br`,{}),`草看得见`]}),(0,k.jsxs)(`p`,{children:[j.toLocaleString(),` 根草叶各自弯腰，一阵风从坡上滚过去，就翻出一道浅色的浪。在草里划一道，倒下的过会儿又站起来。`]})]}),(0,k.jsxs)(`div`,{className:`dock`,children:[(0,k.jsx)(E,{items:P,value:t,onChange:t=>{e.hour=P.findIndex(e=>e.value===t),n(t)}}),(0,k.jsx)(`span`,{className:`dock-sep`}),(0,k.jsx)(E,{items:U,value:i,onChange:t=>{e.wind=t,a(t)}})]}),(0,k.jsx)(`p`,{className:`hint`,children:s?`逆着光，草叶会透亮`:`草里有只兔子，靠近它就跑`})]})]})}var G=`
.wgr { background: #cfe6ee; touch-action: none; }
.wgr canvas { display: block; }
.wgr .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; bottom: auto; top: 118px; transform: none; }
.wgr .hero-copy h1 { font-size: clamp(38px, 4.4vw, 64px); }
.wgr .hero-copy p { color: #24402f; }
.wgr .scrim { --soft-bg: #dcecf1; opacity: .8; }
.wgr-dusk .scrim { --soft-bg: #f3cba6; }
.wgr .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: rgba(255,255,255,.62); }
@media (max-width: 760px) {
  .wgr .hero-copy { top: 84px; bottom: auto; transform: none; }
  .wgr .hero-copy h1 { font-size: 32px; }
  .wgr .hero-copy h1 br { display: none; }
  .wgr .hero-copy p { margin-top: 10px; font-size: 13.5px; line-height: 1.6; }
  .wgr .dock .seg { padding: 0 10px; flex: none; }
}
`;export{W as default};