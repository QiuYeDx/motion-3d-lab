import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{r}from"./index-BFwfr_Xp.js";import{A as i,Dn as a,E as o,On as s,P as c,Q as l,Qt as u,T as d,Tt as f,Vt as p,dn as m,h,in as g,jt as _,on as v,st as y,u as b,w as x,z as S}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as C}from"./react-three-fiber.esm-DYJHDjUA.js";import{t as w}from"./BufferGeometryUtils-wC5B9uva.js";import{n as T}from"./iso-CZs2huui.js";import{t as E}from"./Seg-CSJd-HoZ.js";import{t as D}from"./BigLabel-BNXVzJj7.js";var O=e(t(),1),k=6.4,A=[[`cow`,-1.6,.6,1,1],[`cow`,-.5,1.6,1,.92],[`cow`,.9,.9,1,1.05],[`cow`,1.9,1.9,1,.9],[`cow`,2.9,-.6,1,1],[`bale`,.2,-.8,.8,1],[`bale`,-2.5,-.4,.8,.9],[`bale`,3.6,1,.8,1.1],[`tree`,-3.4,1.5,2,1],[`tree`,4.3,-1.6,2,1.15],[`tree`,1.7,-2.6,2,.9],[`truck`,-1.2,-1.9,3,1],[`barn`,3.2,-3,5,1]];function j(e=0){return{x:new Float32Array(16),z:new Float32Array(16),tx:0,tz:0,hand:!1,t:0,power:.7,force:3,flash:0,next:2,fx:0,fz:-4,things:A.map(([t,n,r,i,a],o)=>({kind:t,hx:n+e,hz:r,x:n+e,y:0,z:r,mode:`ground`,a:0,r:1,h:0,t:0,vx:0,vy:0,vz:0,rx:0,ry:o*1.7,rz:0,spin:1+o%3*.6,weight:i,size:a}))}}var M=(e,t)=>(.17+.62*e**1.3+1.7*e**5)*(.42+.95*t);function N(e,t,n){e.t+=t;let r=e.force===1?.32:e.force===3?.72:1.15;e.power+=(r-e.power)*(1-Math.exp(-t*.9)),e.hand||(e.tx=n+Math.sin(e.t*.23)*2.3+Math.sin(e.t*.61)*.7,e.tz=Math.sin(e.t*.31+1)*1.7-.2);let i=e.tx-e.x[0],a=e.tz-e.z[0],o=Math.hypot(i,a),s=Math.min(o*1.6,2.3)*t;o>1e-4&&(e.x[0]+=i/o*s,e.z[0]+=a/o*s);for(let n=1;n<16;n++){let r=n/15,i=Math.sin(e.t*1.5-r*5.2)*.075+Math.sin(e.t*.7+r*3)*.05,a=Math.cos(e.t*1.2-r*4.4)*.075,o=1-Math.exp(-t*10);e.x[n]+=(e.x[n-1]+i-e.x[n])*o,e.z[n]+=(e.z[n-1]+a-e.z[n])*o}e.flash*=Math.exp(-t*5.5),e.next-=t,e.next<0&&(e.next=e.flash>.2||Math.sin(e.t*91)>.2?2.2+(Math.sin(e.t*13)+1)*2.2:.13,e.flash=1,e.fx=e.x[15]+Math.sin(e.t*37)*4.5,e.fz=-2.5+Math.sin(e.t*53)*3.5);let c=(e,t)=>{let n=Math.min(14.999,Math.max(0,e)*15),r=Math.floor(n);return t[r]+(t[r+1]-t[r])*(n-r)};for(let n of e.things)if(n.t+=t,n.mode===`ground`){let t=Math.hypot(n.x-e.x[0],n.z-e.z[0]),r=e.power*1.5-n.weight*.17,i=Math.max(0,1-t/(.75+e.power*.55));n.rz=Math.sin(e.t*31+n.hx*9)*i*.12,i>.12&&r>.12&&(n.mode=`orbit`,n.t=0,n.a=Math.atan2(n.z-e.z[0],n.x-e.x[0]),n.r=Math.max(.35,t),n.h=.02)}else if(n.mode===`orbit`){let r=.72-n.weight*.075+.1*Math.sin(n.hx*3);n.h+=(r-n.h)*(1-Math.exp(-t*.42))+Math.sin(e.t*1.3+n.hz)*t*.03;let i=M(n.h,e.power)*1.12+.34+.07*n.weight;n.r+=(i-n.r)*(1-Math.exp(-t*2.2));let a=(3.1+e.power*1.6)/(.55+n.r);n.a+=a*t;let o=n.x,s=n.y,l=n.z;if(n.x=c(n.h,e.x)+Math.cos(n.a)*n.r,n.z=c(n.h,e.z)+Math.sin(n.a)*n.r,n.y=n.h*k,n.vx=(n.x-o)/t,n.vy=(n.y-s)/t,n.vz=(n.z-l)/t,n.rx+=t*1.7*n.spin,n.ry+=t*2.3*n.spin,n.rz+=t*1.1*n.spin,n.t>9+n.hx+n.weight||e.power*1.5<n.weight*.17){n.mode=`fall`;let e=Math.hypot(n.vx,n.vz)||1,t=Math.min(1,3.2/e);n.vx*=t,n.vz*=t,n.vy=1.2}}else if(n.mode===`fall`)n.vy-=t*5.2,n.x+=n.vx*t,n.y+=n.vy*t,n.z+=n.vz*t,n.rx+=t*2*n.spin,n.rz+=t*1.5*n.spin,n.y<=0&&(n.y=0,Math.abs(n.vy)>1.2?(n.vy=Math.abs(n.vy)*.28,n.vx*=.4,n.vz*=.4):(n.mode=`back`,n.t=0));else{let e=1-Math.exp(-t*5),r=e=>e-Math.round(e/(Math.PI*2))*Math.PI*2;if(n.rx=r(n.rx)*(1-e),n.rz=r(n.rz)*(1-e),n.t>1.2){let i=n.hx-n.x,a=n.hz-n.z,o=Math.hypot(i,a),s=Math.min(o,t*1.1);o>.02?(n.x+=i/o*s,n.z+=a/o*s,n.ry+=r(Math.atan2(i,a)-Math.PI/2-n.ry)*e,n.y=Math.abs(Math.sin(n.t*9))*.05):(n.mode=`ground`,n.y=0)}}}var P=n(),F=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,I=F?34e3:72e3,L=F?[130,90]:[230,150],R=[{value:1,label:`F1`,name:`一根细绳`,sub:`贴着地面扫过去，只卷得动牛和草垛`},{value:3,label:`F3`,name:`风柱成形`,sub:`树连根拔起，卡车也离了地`},{value:5,label:`F5`,name:`整座谷仓`,sub:`最强的一级，地上几乎什么都留不住`}],z=`
uniform float uTime, uPower, uSize, uFlash;
uniform vec2 uCore[16];
uniform vec3 uBolt;
const float PI2 = 6.2831853;
vec2 core(float h) {
  float f = clamp(h, 0.0, 0.9999) * ${15 .toFixed(1)};
  int i = int(f);
  return mix(uCore[i], uCore[i + 1], fract(f));
}
float girth(float h) { return (0.17 + 0.62 * pow(h, 1.3) + 1.7 * pow(h, 5.0)) * (0.42 + 0.95 * uPower); }
vec3 flashAt(vec3 p) { vec3 d = p - uBolt; return vec3(0.75, 0.85, 1.0) * uFlash * exp(-dot(d, d) * 0.09); }
`,B=`
${z}
attribute vec4 aD;   // height, angle, how far out, random
attribute float aK;  // 0 funnel, 1 debris round the foot, 2 cloud base
varying vec4 vC;
void main() {
  float rnd = aD.w, ang = aD.y * PI2;
  vec3 p; vec3 col; float a, dotSize = 2.6;
  vec3 sun = normalize(vec3(0.85, 0.25, 0.45));
  if (aK < 0.5) {
    float h = fract(aD.x + uTime * (0.045 + 0.05 * rnd) * (0.7 + 0.5 * uPower));
    float shell = 0.80 + 0.36 * aD.z * aD.z + 0.10 * sin(h * 26.0 - uTime * 3.1 + aD.y * PI2);
    float r = girth(h) * shell;
    float w = (4.6 + 2.0 * uPower) / (0.34 + girth(h));
    ang += uTime * w + h * 7.0;
    vec2 c = core(h);
    vec2 n = vec2(cos(ang), sin(ang));
    p = vec3(c.x + n.x * r, h * ${k.toFixed(1)}, c.y + n.y * r);
    // spiral bands of thicker dust climb the wall
    float band = 0.5 + 0.5 * sin(ang * 2.0 - h * 34.0 - uTime * 2.0);
    float l = max(0.0, dot(vec3(n.x, 0.25, n.y), sun));
    float back = smoothstep(-0.2, 0.9, n.y);
    col = mix(vec3(0.20, 0.23, 0.26), vec3(1.0, 0.80, 0.54), l * l);
    col = mix(col, vec3(0.50, 0.56, 0.58), smoothstep(0.55, 1.0, h) * 0.6);
    dotSize += 2.6 * h;
    a = (0.07 + 0.26 * band * band) * mix(0.35, 1.0, back) * smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.92, 1.0, h) * 0.7);
    a *= 0.75 + 0.5 * l;
  } else if (aK < 1.5) {
    // thrown out at the foot, falls back in
    float t = fract(aD.x + uTime * (0.22 + 0.16 * rnd));
    float r = (0.14 + 1.0 * aD.z + 0.7 * t) * (0.45 + 0.85 * uPower);
    ang += uTime * (3.4 / (0.35 + r)) + t * 2.0;
    vec2 c = core(0.03);
    vec2 n = vec2(cos(ang), sin(ang));
    float y = sin(t * 3.1416) * (0.16 + 0.72 * rnd * rnd) * (0.35 + 0.9 * uPower) * (1.2 - 0.6 * aD.z);
    p = vec3(c.x + n.x * r, y + 0.02, c.y + n.y * r);
    float l = max(0.0, dot(vec3(n.x, 0.4, n.y), sun));
    col = mix(vec3(0.26, 0.20, 0.15), vec3(1.0, 0.76, 0.46), l);
    a = 0.20 * sin(t * 3.1416) * (0.35 + 0.8 * uPower);
    dotSize = 2.7;
  } else {
    // the cloud it hangs from: a slow wheel, lumpy underneath
    float r = 0.9 + 8.6 * sqrt(aD.z);
    ang += uTime * 0.75 / (0.5 + r * 0.55);
    vec2 c = core(1.0);
    p = vec3(c.x * (1.0 - smoothstep(1.5, 7.0, r) * 0.7) + cos(ang) * r, 0.0, c.y + sin(ang) * r * 0.82 - 0.8);
    float lump = sin(p.x * 1.3 + uTime * 0.12) * sin(p.z * 1.6 - uTime * 0.1) + 0.5 * sin(p.x * 3.1 + p.z * 2.3);
    p.y = ${k.toFixed(1)} + 0.02 - 0.55 * exp(-r * 0.7) + 0.24 * lump + 0.75 * aD.x * aD.x + 0.03 * r;
    float lit = smoothstep(0.4, 1.0, 0.5 + 0.09 * p.x) * (0.5 - 0.5 * lump * 0.6);
    col = mix(vec3(0.17, 0.205, 0.235), vec3(0.66, 0.54, 0.43), lit);
    a = 0.26 * (1.0 - smoothstep(6.5, 9.5, r));
    dotSize = 13.0;
  }
  col += flashAt(p) * 1.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * dotSize * (0.7 + 0.8 * rnd) / -mv.z;
  vC = vec4(col, a);
}`,V=`
varying vec4 vC;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 2.6) * (1.0 - smoothstep(0.7, 1.0, d)); gl_FragColor = vec4(vC.rgb, a * vC.a); }`,H=`
${z}
attribute float aR;
varying vec4 vC;
void main() {
  vec3 p = position;
  vec2 c = core(0.0), d = p.xz - c;
  float r = length(d), reach = 1.1 + 1.6 * uPower;
  float g = exp(-pow(r / reach, 2.0));
  // drawn round and in, lifted near the foot
  float tw = g * (1.3 + 0.5 * uPower) * (0.6 + 0.5 * sin(uTime * 2.2 + aR * 20.0));
  d = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * d * (1.0 - 0.25 * g);
  p.xz = c + d;
  float gust = sin(p.x * 1.1 + uTime * 1.9) * sin(p.z * 1.4 - uTime * 1.3);
  p.y += 0.035 * gust + g * g * 0.30 * aR * uPower;
  float field = step(0.0, sin(p.x * 0.55 + 1.0) * sin(p.z * 0.75 + 0.4));
  vec3 col = mix(vec3(0.27, 0.31, 0.20), vec3(0.58, 0.46, 0.25), field) * (0.65 + 0.5 * aR + 0.35 * gust);
  col *= 0.7 + 0.055 * p.x;
  col = mix(col, vec3(1.0, 0.74, 0.44), g * 0.55);
  col += flashAt(vec3(p.x, 3.0, p.z)) * 0.55;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (1.15 + 0.8 * aR) / -mv.z;
  vC = vec4(col, 0.9 * (1.0 - smoothstep(12.0, 21.0, -mv.z)));
}`,U=`
uniform float uFlash;
uniform vec2 uAt;
uniform float uHorizon;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float y = vUv.y - uHorizon;
  // a strip of clear evening under a dark green-grey deck
  vec3 deck = mix(vec3(0.175, 0.215, 0.230), vec3(0.070, 0.092, 0.108), smoothstep(0.0, 0.6, y));
  vec3 strip = mix(vec3(0.86, 0.58, 0.33), vec3(0.34, 0.33, 0.29), smoothstep(0.0, 0.17, y));
  strip *= 0.42 + 0.75 * smoothstep(0.1, 1.0, vUv.x);
  vec3 c = mix(strip, deck, smoothstep(0.02, 0.30, y));
  c = y < 0.0 ? mix(mix(strip * 0.55, vec3(0.13, 0.13, 0.10), smoothstep(0.0, -0.045, y)), vec3(0.055, 0.058, 0.050), smoothstep(-0.02, -0.33, y)) : c;
  vec2 d = vUv - uAt;
  c += vec3(0.42, 0.50, 0.62) * uFlash * exp(-dot(d, d) * 7.0) * smoothstep(-0.05, 0.25, y);
  c += (h(gl_FragCoord.xy) - 0.5) / 180.0;
  gl_FragColor = vec4(c, 1.0);
}`;function W(e){let t=[],n=(e,n)=>{let r=e.index?e.toNonIndexed():e;r.deleteAttribute(`uv`);let i=new c(n);r.setAttribute(`color`,new d(Float32Array.from({length:r.attributes.position.count*3},(e,t)=>[i.r,i.g,i.b][t%3]),3)),t.push(r)},r=(e,t,r,i,a,o,s)=>n(new x(e,t,r).translate(i,a,o),s);if(e===`cow`){n(new i(.1,.18,6,14).rotateZ(Math.PI/2).scale(1,1.05,.95).translate(0,.24,0),`#f4efe6`),n(new m(.065,12,10).scale(1.2,.9,.5).translate(-.06,.28,.075),`#3a3030`),n(new m(.06,12,10).scale(1.1,1,.5).translate(.09,.25,-.078),`#3a3030`),n(new m(.05,12,10).scale(1.1,.5,1).translate(.03,.335,.02),`#3a3030`),r(.13,.1,.1,.245,.33,0,`#f4efe6`),r(.05,.075,.085,.32,.315,0,`#e9a79a`);for(let e of[-.07,.07]){r(.03,.025,.05,.2,.375,e,`#3a3030`);for(let t of[-.1,.1])r(.035,.16,.035,t,.08,e*.75,`#e4dccf`)}r(.015,.14,.015,-.2,.22,0,`#3a3030`)}else if(e===`bale`)n(new S(.14,.14,.2,18).rotateX(Math.PI/2).translate(0,.14,0),`#d8b05c`);else if(e===`tree`){n(new S(.035,.055,.36,8).translate(0,.18,0),`#7a5a44`);for(let[e,t,r,i]of[[0,.55,0,.21],[.13,.44,.05,.14],[-.12,.46,-.04,.15],[.02,.73,0,.14]])n(new y(i,1).translate(e,t,r),`#5f7a48`)}else if(e===`truck`){r(.5,.1,.22,0,.13,0,`#c4452f`),r(.17,.14,.2,.07,.25,0,`#c4452f`),r(.13,.09,.205,.085,.255,0,`#24303a`),r(.22,.07,.02,-.14,.21,.1,`#c4452f`),r(.22,.07,.02,-.14,.21,-.1,`#c4452f`);for(let e of[-.15,.16])for(let t of[-.11,.11])n(new S(.06,.06,.04,14).rotateX(Math.PI/2).translate(e,.06,t),`#1f2226`)}else{r(.8,.42,.6,0,.21,0,`#a93c2c`),n(new l(new v([[-.36,0],[-.26,.2],[0,.34],[.26,.2],[.36,0]].map(([e,t])=>new a(e,t))),{depth:.88,bevelEnabled:!1}).translate(0,0,-.44).rotateY(Math.PI/2).translate(0,.42,0),`#5d646b`),r(.02,.26,.24,.405,.13,0,`#f2ebdd`);for(let e of[-.18,.18])r(.12,.12,.02,e,.25,.305,`#f2ebdd`)}let o=w(t);return o.computeVertexNormals(),o}function G({storm:e,ptr:t}){let n=h(e=>e.camera),r=(0,O.useRef)([]),i=(0,O.useRef)(null),c=(0,O.useMemo)(()=>{let e={uTime:{value:0},uPower:{value:.7},uSize:{value:1},uFlash:{value:0},uCore:{value:Array.from({length:16},()=>new a)},uBolt:{value:new s}},t=new o,n=new Float32Array(I*4),r=new Float32Array(I);for(let e=0;e<I;e++){let t=e/I;r[e]=t<.62?0:t<.78?1:2,n.set([(r[e],Math.random()),Math.random(),Math.random(),Math.random()],e*4)}t.setAttribute(`position`,new d(new Float32Array(I*3),3)),t.setAttribute(`aD`,new d(n,4)),t.setAttribute(`aK`,new d(r,1));let[i,c]=L,l=new Float32Array(i*c*3),f=new Float32Array(i*c);for(let e=0;e<i*c;e++){let t=5.4-17*(Math.floor(e/i)/c)**1.25;l.set([(e%i/i-.5+(Math.random()-.5)/i)*(13+(5.4-t)*1.25),0,t+(Math.random()-.5)*.09],e*3),f[e]=Math.random()}let m=new o;m.setAttribute(`position`,new d(l,3)),m.setAttribute(`aR`,new d(f,1));let h=t=>new g({vertexShader:t,fragmentShader:V,uniforms:e,transparent:!0,depthWrite:!1}),v=new g({vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,fragmentShader:U,depthTest:!1,depthWrite:!1,uniforms:{uFlash:e.uFlash,uAt:{value:new a(.6,.8)},uHorizon:{value:.33}}}),y=Object.fromEntries([`cow`,`barn`,`tree`,`truck`,`bale`].map(e=>[e,W(e)]));return{u:e,g:t,pg:m,dust:h(B),plain:h(H),sky:v,kinds:y,farm:new _({vertexColors:!0}),ray:new u,ground:new p(new s(0,1,0),0),v:new s,warm:!1}},[]);return(0,O.useEffect)(()=>()=>[c.g,c.pg,c.dust,c.plain,c.sky,c.farm,...Object.values(c.kinds)].forEach(e=>e.dispose()),[c]),b((o,s)=>{let l=T||F?0:1.1;if(!c.warm){c.warm=!0,e.x.fill(l);for(let t=0;t<(T?540:260);t++)N(e,1/60,l);T&&(e.flash=.55)}let u=Math.min(s,1/30);t.on?(c.ray.setFromCamera(new a(t.x,t.y),n),c.ray.ray.intersectPlane(c.ground,c.v)&&(e.hand=!0,e.tx=f.clamp(c.v.x,-5,6),e.tz=f.clamp(c.v.z,-4.5,2.4))):e.hand=!1,T||N(e,Math.max(u,.001),l);let d=c.u;d.uTime.value=e.t,d.uPower.value=e.power,d.uFlash.value=e.flash,d.uBolt.value.set(e.fx,k-.2,e.fz);for(let t=0;t<16;t++)d.uCore.value[t].set(e.x[t],e.z[t]);d.uSize.value=27*o.viewport.dpr*(o.size.height/900)*(F?1.2:1),e.things.forEach((e,t)=>{let n=r.current[t];n.position.set(e.x,e.y,e.z),n.rotation.set(e.rx,e.ry,e.rz),n.scale.setScalar(e.size*.86)}),i.current.position.copy(d.uBolt.value),i.current.intensity=e.flash*90;let p=o.size.width<760,m=n,h=Math.max(1,(p?.62:1.3)/(o.size.width/o.size.height));m.position.set(Math.sin(e.t*.07)*.35,1.45,(T?10.6:11.2)*h),m.lookAt(0,T?3:p?2.2:3.05,0),m.updateMatrixWorld(),c.v.set(0,0,-60).project(m),c.sky.uniforms.uHorizon.value=c.v.y*.5+.5,c.v.copy(d.uBolt.value).project(m),c.sky.uniforms.uAt.value.set(c.v.x*.5+.5,c.v.y*.5+.5)}),(0,P.jsxs)(P.Fragment,{children:[(0,P.jsx)(`hemisphereLight`,{args:[`#8a9aa6`,`#5a4632`,1.7]}),(0,P.jsx)(`directionalLight`,{position:[8,3,4],intensity:2.6,color:`#ffc98a`}),(0,P.jsx)(`pointLight`,{ref:i,color:`#cfe0ff`,intensity:0,distance:14,decay:1.4}),(0,P.jsx)(`mesh`,{material:c.sky,frustumCulled:!1,renderOrder:-3,children:(0,P.jsx)(`planeGeometry`,{args:[2,2]})}),(0,P.jsx)(`points`,{geometry:c.pg,material:c.plain,frustumCulled:!1,renderOrder:1}),e.things.map((e,t)=>(0,P.jsx)(`mesh`,{ref:e=>void(r.current[t]=e),geometry:c.kinds[e.kind],material:c.farm},t)),(0,P.jsx)(`points`,{geometry:c.g,material:c.dust,frustumCulled:!1,renderOrder:2})]})}function K(){let e=(0,O.useMemo)(()=>j(T||F?0:1.1),[]),t=(0,O.useMemo)(()=>({x:0,y:0,on:!1}),[]),[n,i]=(0,O.useState)(3),a=R.find(e=>e.value===n),o=e=>{t.x=e.clientX/window.innerWidth*2-1,t.y=1-e.clientY/window.innerHeight*2,t.on=!e.target.closest(`.dock`)};return(0,P.jsxs)(`div`,{className:`stage tor`,onPointerMove:o,onPointerDown:o,onPointerUp:e=>{e.pointerType!==`mouse`&&(t.on=!1)},onPointerLeave:()=>t.on=!1,children:[(0,P.jsx)(`style`,{children:q}),(0,P.jsx)(C,{flat:!0,dpr:[1,2],camera:{fov:42,near:.1,far:80},gl:{antialias:!0,alpha:!1},children:(0,P.jsx)(G,{storm:e,ptr:t})}),(0,P.jsxs)(`div`,{className:`overlay`,children:[(0,P.jsx)(D,{id:String(n),meta:`${I.toLocaleString()} 粒尘土 · 越细的地方转得越快`,title:a.name,sub:a.sub}),(0,P.jsx)(`div`,{className:`dock`,children:(0,P.jsx)(E,{items:R,value:n,onChange:t=>{e.force=t,i(t)}})}),(0,P.jsx)(r.p,{className:`hint`,initial:{opacity:0},animate:{opacity:1},transition:{delay:1},children:`鼠标指到哪儿，它就走到哪儿`})]})]})}var q=`
.tor { background: #10161a; touch-action: none; }
.tor canvas { display: block; }
.tor .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: rgba(12, 16, 18, .6); }
`;export{K as default};