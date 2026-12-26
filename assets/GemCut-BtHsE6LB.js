import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{O as i,i as a,r as o}from"./index-BFwfr_Xp.js";import{B as s,Dt as c,E as l,Et as u,Jt as d,On as f,T as p,Tt as m,X as h,Xt as g,in as _,q as v,tt as y,u as b}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as x}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as S}from"./iso-CZs2huui.js";import{t as C}from"./Seg-CSJd-HoZ.js";import{a as w}from"./isoWarmup-DLZfwdYq.js";var T=e(t(),1),E=Math.PI/180;function D(e,t,n,r){let i=[Math.sin(t*E)*Math.cos(e*E),n*Math.cos(t*E),Math.sin(t*E)*Math.sin(e*E)];return[...i,i[0]*r[0]+i[1]*r[1]+i[2]*r[2]]}var O=(e,t,n)=>[Math.cos(e*E)*t,n,Math.sin(e*E)*t];function k(){let e=.025,t=[],n=34.5,r=e+(1-.57)*Math.tan(n*E);t.push([0,1,0,r]);for(let i=0;i<8;i++){t.push(D(i*45,n,1,O(i*45,1,e)));let a=.7162*(1/Math.cos(22.5*E));t.push(D(i*45+22.5,21.5,1,O(i*45+22.5,a,r+(e-r)*.34))),t.push(D(i*45,40.75,-1,O(i*45,1,-.025)))}for(let n=0;n<16;n++){let r=11.25+n*22.5;t.push(D(r,41.5,1,O(r,1,e))),t.push(D(r,42.1,-1,O(r,1,-.025))),t.push([Math.cos(r*E),0,Math.sin(r*E),1])}return t}function A(){let e=[],t=.03,n=Array.from({length:8},(e,t)=>({az:t*45,r:t%4==0?1.12:t%4==2?.82:1.09})),r=(r,i)=>{for(let{az:a,r:o}of n){let n=o,s=r*t;for(let[t,o]of i)e.push(D(a,t,r,O(a,n,s))),n-=o,s+=r*o*Math.tan(t*E)}};r(1,[[52,.1],[42,.11],[30,.12]]),r(-1,[[56,.15],[47,.2],[39,.3]]);let i=t+.1*Math.tan(52*E)+.11*Math.tan(42*E)+.12*Math.tan(30*E);e.push([0,1,0,i]);for(let{az:t,r}of n)e.push([Math.cos(t*E),0,Math.sin(t*E),r]);return e}function j(){let e=[[0,-1,0,.2]],t=(e,t,n=1)=>{let r=[Math.sin(t*E)*Math.cos(e*E),Math.cos(t*E),Math.sin(t*E)*Math.sin(e*E)];return[...r,Math.hypot(r[0]*1.04,r[1]*.62,r[2]*1.04)*n-.12*r[1]]};for(let n=0;n<6;n++)e.push(t(n*60,17,.985));for(let n=0;n<12;n++)e.push(t(15+n*30,41));for(let n=0;n<12;n++)e.push(t(n*30,61));for(let n=0;n<12;n++)e.push(t(15+n*30,84));return e}function M(){let e=[],t=[.02,-.05,.04,-.02,.06,-.04];for(let n=0;n<6;n++)e.push([Math.cos(n*60*E),0,Math.sin(n*60*E),.66+t[n]]),e.push(D(n*60,52,1,O(n*60,.66,.62+t[(n*5+1)%6]*3))),e.push(D(n*60,52,-1,O(n*60,.66,-.66-t[(n*5+3)%6]*3)));return e}var N=[{id:`brilliant`,label:`圆钻`,note:`57 个刻面，角度算好了让光全从台面回来`,planes:k()},{id:`emerald`,label:`祖母绿切`,note:`一级级平行的台阶，闪得少，但看得深`,planes:A()},{id:`rose`,label:`玫瑰切`,note:`平底圆顶，烛光年代的切法，光很柔`,planes:j()},{id:`rough`,label:`原石`,note:`还没有切过，光进去了多半从别处漏走`,planes:M()}],P=Math.max(...N.map(e=>e.planes.length));function F(e,t,n){let r=1e9,i=0;for(let a=0;a<e.length;a++){let o=e[a],s=o[0]*n[0]+o[1]*n[1]+o[2]*n[2];if(s<=1e-6)continue;let c=(o[3]-(o[0]*t[0]+o[1]*t[1]+o[2]*t[2]))/s;c<r&&(r=c,i=a)}return[Math.max(0,r),i]}function I(e,t,n){let r=-(e[0]*t[0]+e[1]*t[1]+e[2]*t[2]),i=1-n*n*(1-r*r);if(i<0)return null;let a=n*r-Math.sqrt(i);return[n*e[0]+a*t[0],n*e[1]+a*t[1],n*e[2]+a*t[2]]}function L(e,t,n,r){let i=-1e9,a=1e9,o=-1;for(let r=0;r<e.length;r++){let s=e[r],c=s[0]*n[0]+s[1]*n[1]+s[2]*n[2],l=(s[3]-(s[0]*t[0]+s[1]*t[1]+s[2]*t[2]))/c;c<0?l>i&&(i=l,o=r):l<a&&(a=l)}if(o<0||i>=a)return null;let s=[t[0]+n[0]*i,t[1]+n[1]*i,t[2]+n[2]*i],c=I(n,e[o],1/r);if(!c)return null;let l=1;for(let t=0;t<5;t++){let[t,n]=F(e,s,c);s=[s[0]+c[0]*t,s[1]+c[1]*t,s[2]+c[2]*t];let i=e[n],a=[-i[0],-i[1],-i[2],0],o=I(c,a,r);if(o)return{o:s,d:o,k:l};let u=2*(c[0]*i[0]+c[1]*i[1]+c[2]*i[2]);c=[c[0]-u*i[0],c[1]-u*i[1],c[2]-u*i[2]],l*=.93}return null}var R=n(),z=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,B=z?5:7,V=-1.42,H=z?150:300,U=[{id:`diamond`,label:`钻石`,ior:2.417,fire:.044,soak:[.02,.012,0],name:`折射率 2.42，色散最强`},{id:`sapphire`,label:`蓝宝石`,ior:1.77,fire:.018,soak:[2.3,1.15,.1],name:`折射率 1.77，越厚越蓝`},{id:`ruby`,label:`红宝石`,ior:1.77,fire:.018,soak:[.06,2.3,1.45],name:`折射率 1.77，铬让它发红`},{id:`emerald`,label:`祖母绿`,ior:1.58,fire:.014,soak:[1.75,.16,1.05],name:`折射率 1.58，光更容易漏走`}],W=[-.46,.84,.28],G=`
precision highp float;
uniform sampler2D tPlanes;   // row 0: this cut, row 1: the one before
uniform int uCount;
uniform vec3 uEye, uSoak, uIor;
uniform mat4 uUnproject;
uniform mat3 uTurn;          // stone → world
uniform float uLift, uScale, uTime, uSpin, uPx;
varying vec2 vUv;
vec4 plane(int i) { return texelFetch(tPlanes, ivec2(i, 0), 0); }
float box(vec2 p, vec2 b, float s) { vec2 q = abs(p) - b; return 1.0 - smoothstep(-s, s, max(q.x, q.y)); }
/** the jeweller's room: dark, a few lamps with hard edges, a pale table */
vec3 room(vec3 d) {
  vec3 c = mix(vec3(0.055, 0.065, 0.085), vec3(0.17, 0.19, 0.24), smoothstep(-0.2, 0.9, d.y));
  if (d.y > 0.02) {
    vec2 p = d.xz / (d.y + 0.12);
    c += vec3(1.0, 0.985, 0.95) * 3.1 * box(p - vec2(-0.62, 0.30), vec2(0.34, 0.23), 0.015);
    c += vec3(0.86, 0.93, 1.0) * 1.9 * box(p - vec2(1.05, -0.35), vec2(0.20, 0.72), 0.015);
    c += vec3(1.0, 0.95, 0.88) * 1.5 * box(p - vec2(0.15, -1.55), vec2(0.95, 0.16), 0.015);
    // a string of small bulbs: these make the sparks
    float a = atan(p.y, p.x) * 3.8197, r = length(p);
    vec2 q = vec2((fract(a) - 0.5) * r * 0.262, r - 2.35);
    c += vec3(1.0, 0.93, 0.82) * 6.5 * (1.0 - smoothstep(0.055, 0.075, length(q)));
  } else c = mix(c, vec3(0.30, 0.32, 0.36), smoothstep(0.0, -0.5, d.y));
  return c;
}
float fresnel(float c, float n1, float n2) {
  float s2 = (n1 / n2) * (n1 / n2) * (1.0 - c * c);
  if (s2 >= 1.0) return 1.0;
  float t = sqrt(1.0 - s2);
  float a = (n1 * c - n2 * t) / (n1 * c + n2 * t), b = (n1 * t - n2 * c) / (n1 * t + n2 * c);
  return 0.5 * (a * a + b * b);
}
/** one colour's way through the stone */
vec3 inside(vec3 o, vec3 d, float ior) {
  vec3 sum = vec3(0.0);
  vec3 left = vec3(1.0);
  for (int b = 0; b < ${B}; b++) {
    float t = 1e6; vec3 n = vec3(0.0);
    for (int i = 0; i < ${P}; i++) {
      if (i >= uCount) break;
      vec4 p = plane(i);
      float c = dot(p.xyz, d);
      if (c > 1e-5) { float s = (p.w - dot(p.xyz, o)) / c; if (s < t) { t = s; n = p.xyz; } }
    }
    t = max(t, 0.0);
    o += d * t;
    left *= exp(-uSoak * t);
    float f = fresnel(dot(d, n), ior, 1.0);
    if (f < 0.999) sum += left * (1.0 - f) * room(uTurn * refract(d, -n, ior));
    left *= f;
    d = reflect(d, n);
    if (max(left.r, max(left.g, left.b)) < 0.02) break;
  }
  return sum + left * 0.10;
}
vec3 table(vec3 p) {
  float r = length(p.xz * vec2(1.0, 1.0));
  vec3 c = mix(vec3(0.060, 0.070, 0.095), vec3(0.0085, 0.0105, 0.0175), smoothstep(0.2, 8.5, length(p.xz - vec2(0.3, 0.4))));
  // soft shadow under the stone, falling away from the lamp
  vec2 q = p.xz - vec2(0.62, -0.38);
  c *= 1.0 - 0.62 * exp(-dot(q, q) * 0.62);
  return c;
}
vec3 finish(vec3 col) {
  col = col / (1.0 + max(col - 0.82, 0.0) * 0.55);
  float v = length(vUv - 0.5);
  col *= 1.0 - 0.22 * v * v;
  return pow(max(col, 0.0), vec3(1.0 / 2.2));
}
void main() {
  vec4 w = uUnproject * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(w.xyz / w.w - uEye);
  float tf = (${V.toFixed(2)} - uEye.y) / rd.y;
  vec3 far = mix(vec3(0.0085, 0.0105, 0.0175), vec3(0.018, 0.022, 0.034), smoothstep(0.0, 0.5, rd.y));
  vec3 col = tf > 0.0 ? mix(table(uEye + rd * tf), far, smoothstep(9.0, 24.0, tf)) : far;

#ifdef TABLE
  gl_FragColor = vec4(finish(col), 1.0);
  return;
#endif
  float cover = 0.0;
  vec3 o = (uEye - vec3(0.0, uLift, 0.0)) * uTurn / uScale, d = rd * uTurn;
  float tn = -1e6, tx = 1e6; vec3 n = vec3(0.0);
  for (int i = 0; i < ${P}; i++) {
    if (i >= uCount) break;
    vec4 p = plane(i);
    float c = dot(p.xyz, d), s = (p.w - dot(p.xyz, o)) / c;
    if (c < 0.0) { if (s > tn) { tn = s; n = p.xyz; } } else tx = min(tx, s);
  }
  if (tx > tn && tn > 0.0) {
    vec3 p = o + d * tn;
    float c = -dot(n, d);
    vec3 g;
    vec3 a = inside(p, refract(d, n, 1.0 / uIor.r), uIor.r);
    vec3 b = inside(p, refract(d, n, 1.0 / uIor.g), uIor.g);
    vec3 e = inside(p, refract(d, n, 1.0 / uIor.b), uIor.b);
    g = vec3(a.r, b.g, e.b);
    float f = fresnel(c, 1.0, uIor.g);
    g = g * (1.0 - f) + room(uTurn * reflect(d, n)) * f;
    // the outline, smoothed by how thin the stone is there
    col = g;
    cover = smoothstep(0.0, 0.016 * uPx, (tx - tn) * c);
  }
  if (cover <= 0.0) discard;
  gl_FragColor = vec4(finish(col), cover);
}`;function K({ctl:e}){w();let t=(0,T.useMemo)(()=>{let t=new Float32Array(P*4),n=new s(t,P,1,g,y),r=U[e.stone],i=new _({vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,fragmentShader:G,depthWrite:!1,depthTest:!1,toneMapped:!1,uniforms:{tPlanes:{value:n},uCount:{value:0},uEye:{value:new f},uSoak:{value:new f(...r.soak)},uIor:{value:new f(r.ior,r.ior,r.ior)},uUnproject:{value:new c},uTurn:{value:new u},uLift:{value:.15},uScale:{value:1.28},uTime:{value:0},uSpin:{value:0},uPx:{value:1}}});i.transparent=!0;let a=new _({vertexShader:i.vertexShader,fragmentShader:G,defines:{TABLE:1},uniforms:i.uniforms,depthTest:!1,depthWrite:!1,toneMapped:!1}),o=H*3,m=new l;return m.setAttribute(`position`,new p(new Float32Array(o*3),3).setUsage(v)),m.setAttribute(`aC`,new p(new Float32Array(o*3),3).setUsage(v)),{data:t,tex:n,mat:i,table:a,g:m,flecks:new _({transparent:!0,depthTest:!1,depthWrite:!1,blending:2,uniforms:{uSize:{value:1}},vertexShader:`uniform float uSize; attribute vec3 aC; varying vec3 vC; void main() { vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize / -mv.z; vC = aC; }`,fragmentShader:`varying vec3 vC; void main() { vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, 3.4); float d = length(q); gl_FragColor = vec4(vC * exp(-d * d * 3.2) * (1.0 - smoothstep(0.8, 1.0, d)), 1.0); }`}),start:Array.from({length:H},(e,t)=>{let n=Math.sqrt((t+.5)/H)*1.12;return[Math.cos(t*2.39996)*n,Math.sin(t*2.39996)*n]}),cut:-1,t:0,grow:1,next:0,m:new c,e:new h,q:new d,ior:r.ior,fire:r.fire}},[]);return(0,T.useEffect)(()=>()=>[t.tex,t.mat,t.table,t.g,t.flecks].forEach(e=>e.dispose()),[t]),b(({camera:n,size:r,viewport:i},a)=>{let o=Math.min(a,1/30);S||(t.t+=o);let s=t.mat.uniforms;t.cut<0?(t.cut=e.cut,t.grow=+!!S,c(t.cut)):t.cut===e.cut?t.grow=Math.min(1,t.grow+o*2.1):(t.grow-=o*4.5,t.grow<=0&&(t.grow=0,t.cut=e.cut,c(t.cut)));function c(e){let n=N[e].planes;n.forEach((e,n)=>t.data.set(e,n*4)),t.tex.needsUpdate=!0,s.uCount.value=n.length}let l=1-(1-t.grow)**3,u=U[e.stone],p=1-Math.exp(-o*3.2);t.ior+=(u.ior-t.ior)*p,t.fire+=(u.fire*e.fire-t.fire)*p,s.uIor.value.set(t.ior-t.fire*.5,t.ior,t.ior+t.fire*.62),s.uSoak.value.lerp(new f(...u.soak),p);let m=e.spin.get()+t.t*.22+(1-l)*2.4,h=N[t.cut].id===`rough`;t.e.set((S?.5:.42)+e.tilt.get()+Math.sin(t.t*.5)*.06,0,h?.42:.16+Math.sin(t.t*.37)*.05,`XZY`),t.q.setFromEuler(t.e).multiply(new d().setFromAxisAngle(new f(0,1,0),m)),t.m.makeRotationFromQuaternion(t.q),s.uTurn.value.setFromMatrix4(t.m);let g=.18+Math.sin(t.t*.8)*.04,_=Math.max(.001,l)*(h?.95:1.08);s.uLift.value=g,s.uScale.value=_;let v=n;s.uEye.value.copy(v.position),s.uUnproject.value.copy(v.projectionMatrixInverse).premultiply(v.matrixWorld),s.uPx.value=900/r.height/i.dpr;let y=t.m.elements,b=[y[0],y[4],y[8],y[1],y[5],y[9],y[2],y[6],y[10]],x=e=>[b[0]*e[0]+b[3]*e[1]+b[6]*e[2],b[1]*e[0]+b[4]*e[1]+b[7]*e[2],b[2]*e[0]+b[5]*e[1]+b[8]*e[2]],C=e=>[b[0]*e[0]+b[1]*e[1]+b[2]*e[2],b[3]*e[0]+b[4]*e[1]+b[5]*e[2],b[6]*e[0]+b[7]*e[1]+b[8]*e[2]],w=x([-W[0],-W[1],-W[2]]),T=N[t.cut].planes,E=t.g.attributes.position,D=t.g.attributes.aC,O=s.uSoak.value,k=0;for(let e=0;e<H;e++){let[n,r]=t.start[e],i=x([W[0]*4+n*.877-r*.25,W[1]*4+n*.48+r*.18,W[2]*4+r*.95]);for(let e=0;e<3;e++){let t=L(T,i,w,[s.uIor.value.x,s.uIor.value.y,s.uIor.value.z][e]);if(!t)continue;let n=C(t.o),r=C(t.d);if(r[1]>-.12)continue;let a=(V-(n[1]*_+g))/r[1],o=n[0]*_+r[0]*a,c=n[2]*_+r[2]*a,u=Math.hypot(o,c);if(u>7)continue;let d=.26*t.k*l*(1-u/7)/(1+a*.35),f=[Math.exp(-O.x*.9),Math.exp(-O.y*.9),Math.exp(-O.z*.9)][e];E.setXYZ(k,o,V,c),D.setXYZ(k,e===0?d*f:0,e===1?d*f:0,e===2?d*f:0),k++}}t.g.setDrawRange(0,k),E.needsUpdate=D.needsUpdate=!0,t.flecks.uniforms.uSize.value=.4*r.height*i.dpr}),(0,R.jsxs)(R.Fragment,{children:[(0,R.jsx)(`mesh`,{material:t.table,frustumCulled:!1,renderOrder:-1,children:(0,R.jsx)(`planeGeometry`,{args:[2,2]})}),(0,R.jsx)(`points`,{geometry:t.g,material:t.flecks,frustumCulled:!1,renderOrder:1}),(0,R.jsx)(`mesh`,{material:t.mat,frustumCulled:!1,renderOrder:2,children:(0,R.jsx)(`planeGeometry`,{args:[2,2]})})]})}function q(){return b(({camera:e,size:t})=>{let n=e,r=t.width<760,i=(S?6:7)*Math.max(1,(r?.82:1.4)/(t.width/t.height));n.position.set(0,.36*i,.93*i),n.lookAt(0,-.22,0),n.setViewOffset(t.width,t.height,r||S?0:-.18*t.width,(S?0:r?.17:.03)*t.height,t.width,t.height),n.updateMatrixWorld()},-1),null}function J(){let e=(0,T.useMemo)(()=>({cut:0,stone:0,fire:1.6,spin:i(0),tilt:i(0),held:!1}),[]),[t,n]=(0,T.useState)(N[0].id),[s,c]=(0,T.useState)(U[0].id),[l,u]=(0,T.useState)(1.6),d=(0,T.useRef)(null),f=(0,T.useRef)(null),p=N.find(e=>e.id===t),h=U.find(e=>e.id===s);return(0,R.jsxs)(`div`,{className:`stage gem`,onPointerDown:e=>{e.target.closest(`.dock`)||(f.current?.stop(),d.current={id:e.pointerId,x:e.clientX,y:e.clientY},e.currentTarget.setPointerCapture(e.pointerId))},onPointerMove:t=>{d.current?.id===t.pointerId&&(e.spin.set(e.spin.get()+(t.clientX-d.current.x)*.008),e.tilt.set(m.clamp(e.tilt.get()+(t.clientY-d.current.y)*.006,-1.3,1.1)),d.current.x=t.clientX,d.current.y=t.clientY)},onPointerUp:t=>{d.current?.id===t.pointerId&&(d.current=null,f.current=r(e.spin,e.spin.get(),{type:`inertia`,velocity:e.spin.getVelocity(),power:.5,timeConstant:800}))},onPointerCancel:()=>d.current=null,children:[(0,R.jsx)(`style`,{children:Y}),(0,R.jsxs)(x,{flat:!0,dpr:[1,1.75],camera:{fov:30,near:.1,far:60},gl:{antialias:!1,alpha:!1},children:[(0,R.jsx)(q,{}),(0,R.jsx)(K,{ctl:e})]}),(0,R.jsxs)(`div`,{className:`overlay`,children:[(0,R.jsxs)(o.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,R.jsx)(`div`,{className:`scrim`}),(0,R.jsxs)(`h1`,{children:[`把光关进去，`,(0,R.jsx)(`br`,{}),`再从正面放出来`]}),(0,R.jsx)(`p`,{className:`gem-text`,children:`光进了宝石，碰到刻面角度太斜就出不去，只能一次次反射，直到从台面射出来。红绿蓝拐弯的程度差一点点，走远了就散成彩色。`}),(0,R.jsx)(`div`,{className:`gem-note`,children:(0,R.jsx)(a,{mode:`popLayout`,initial:!1,children:(0,R.jsxs)(o.p,{initial:{opacity:0,y:6,filter:`blur(4px)`},animate:{opacity:1,y:0,filter:`blur(0px)`},exit:{opacity:0,y:-6,filter:`blur(4px)`},transition:{duration:.35,ease:[.23,1,.32,1]},children:[(0,R.jsx)(`b`,{children:p.label}),p.note,(0,R.jsx)(`br`,{}),(0,R.jsx)(`b`,{children:h.label}),h.name]},t+s)})})]}),(0,R.jsxs)(`div`,{className:`dock`,children:[(0,R.jsx)(C,{items:N.map(e=>({value:e.id,label:e.label})),value:t,onChange:t=>{e.cut=N.findIndex(e=>e.id===t),n(t)}}),(0,R.jsx)(`span`,{className:`dock-sep`}),U.map((t,n)=>(0,R.jsx)(`button`,{className:`gem-dot gem-${t.id}`,"aria-label":t.label,"aria-pressed":s===t.id,title:t.label,onClick:()=>{e.stone=n,c(t.id)}},t.id)),(0,R.jsx)(`span`,{className:`dock-sep gem-wide`}),(0,R.jsxs)(`label`,{className:`gem-range gem-wide`,children:[`火彩`,(0,R.jsx)(`input`,{type:`range`,min:0,max:5,step:.05,value:l,"aria-label":`色散强度`,onChange:t=>{e.fire=Number(t.target.value),u(e.fire)}})]})]}),(0,R.jsx)(`p`,{className:`hint`,children:`拖动转动宝石`})]})]})}var Y=`
.gem { background: #1a1f2a; cursor: grab; touch-action: none; }
.gem:active { cursor: grabbing; }
.gem canvas { display: block; }
.gem .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.gem .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.gem .scrim { --soft-bg: #1f2430; }
.gem-note { min-height: 70px; }
.gem-note p { margin-top: 20px; font-size: 13.5px; line-height: 1.8; }
.gem-note b { margin-right: 10px; font-weight: 600; color: var(--fg); }
.gem-dot { width: 26px; height: 26px; margin: 0 4px; padding: 0; border: 0; border-radius: 50%; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255,255,255,.3); transition: box-shadow .2s, transform .2s; }
.gem-dot[aria-pressed='true'] { box-shadow: 0 0 0 2px #161a24, 0 0 0 4px #fff; }
.gem-dot:focus-visible { outline: 2px solid #fff; outline-offset: 5px; }
.gem-diamond { background: linear-gradient(135deg, #fff, #b9c6da 55%, #eef3fb); }
.gem-sapphire { background: linear-gradient(135deg, #6d9bff, #1b3fb5 60%, #3f74ee); }
.gem-ruby { background: linear-gradient(135deg, #ff7d8c, #b3122e 60%, #e93a55); }
.gem-emerald { background: linear-gradient(135deg, #7fe0a6, #0f7a48 60%, #2fb574); }
.gem-range { display: inline-flex; align-items: center; gap: 10px; padding: 0 8px; font: 500 13px/1 var(--sans); color: var(--fg-2); white-space: nowrap; }
.gem-range input { width: 104px; height: 34px; margin: 0; accent-color: #9fc3ff; cursor: pointer; }
@media (max-width: 760px) {
  .gem .hero-copy h1 { font-size: 26px; white-space: nowrap; }
  .gem .hero-copy h1 br, .gem-text { display: none; }
  .gem-note p { margin-top: 8px; font-size: 13px; }
  .gem-wide { display: none !important; }
  .gem .dock .seg { padding: 0 8px; flex: none; }
  .gem-dot { width: 24px; height: 24px; margin: 0 3px; }
}
`;export{J as default};