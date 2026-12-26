import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{O as i,i as a,r as o}from"./index-BFwfr_Xp.js";import{At as s,Dn as c,Dt as l,Jt as u,Nt as d,On as f,Ot as p,Qt as m,Yt as h,ft as g,h as _,j as v,kt as y,u as b,ut as x}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as S}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as C}from"./iso-CZs2huui.js";import{t as w}from"./Seg-CSJd-HoZ.js";import{n as T}from"./studioEnv-CzttJXBA.js";var E=e(t(),1),D=[[0,.09],[.5,.08],[.52,0],[.64,0],[.67,.1],[.74,.16],[1.02,.27],[1.28,.47],[1.47,.74],[1.58,1.04],[1.625,1.28]],O=[[1.6,1.325],[1.555,1.3],[1.515,1.05],[1.4,.78],[1.21,.53],[.95,.345],[.6,.235],[.25,.2],[0,.195]];function k(e){let t=(e,t)=>new v(e.map(([e,t])=>new f(e,t,0)),!1,`centripetal`).getPoints(t).map(e=>new c(Math.max(0,e.x),e.y)),n=D.slice(0,5).map(([e,t])=>new c(e,t)),r=t(D.slice(4),e),i=t([D[D.length-1],...O],e);return[...n,...r.slice(1),...i.slice(1)]}var A=(e=176,t=26)=>new g(k(t),e);function j(e,t,n){let r=t*5.999+4,i=Math.floor(r),a=r-i,[o,s]=D[i],[c,l]=D[Math.min(10,i+1)],u=o+(c-o)*a-.03;return n.set(Math.sin(e)*u,s+(l-s)*a+.02,Math.cos(e)*u)}function M(e,t){let n=[],r=new f;for(let i=0;n.length<15;i++){n.length===0?r.set(0,.14,0):j(t()*Math.PI*2,.12+.88*Math.sqrt(t()),r);let a=(.26+.24*r.distanceTo(e))*.985**(i/6);n.every(e=>e.distanceTo(r)>a)&&n.push(r.clone())}return n}var N=`
uniform vec3 uSeeds[45];
uniform int uCur;
uniform float uApart;
varying vec3 vP;
varying float vId;
vec3 tri(vec3 p) { return abs(fract(p) - 0.5) * 2.0; }
/** a broken edge is never smooth */
vec3 rough(vec3 p) {
  return p + 0.075 * (tri(p.yzx * 1.7 + 0.13) - 0.5) + 0.032 * (tri(p.zxy * 4.9 + 0.37) - 0.5) + 0.010 * (tri(p.yzx * 15.0) - 0.5);
}
/** x: shard, y: distance to its border */
vec2 shard(vec3 p, int layer) {
  float d1 = 1e9, best = 0.0;
  vec3 s1 = vec3(0.0);
  for (int i = 0; i < 15; i++) {
    vec3 s = uSeeds[layer * 15 + i];
    float d = dot(p - s, p - s);
    if (d < d1) { d1 = d; best = float(i); s1 = s; }
  }
  float b = 1e9;
  for (int i = 0; i < 15; i++) {
    vec3 s = uSeeds[layer * 15 + i];
    float g = distance(s, s1);
    if (g > 1e-4) b = min(b, (dot(p - s, p - s) - d1) / (2.0 * g));
  }
  return vec2(best, b);
}
`,P=`varying vec3 vP;
varying float vId;
`;function F(){let e={uSeeds:{value:Array.from({length:45},()=>new f(99,99,99))},uCur:{value:0},uApart:{value:0},uCrack:{value:0},uGold:{value:new f},uHits:{value:Array.from({length:3},()=>new f)},uGlaze:{value:new f(1,0,0)}},t=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>\n${P}`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vP = position;
vId = float(gl_InstanceID);`)},n=new d({side:2,roughness:.2,clearcoat:.6,clearcoatRoughness:.12});n.onBeforeCompile=n=>{Object.assign(n.uniforms,e),t(n),n.fragmentShader=n.fragmentShader.replace(`#include <common>`,`#include <common>
${N}
uniform float uCrack;
uniform vec3 uGold;
uniform vec3 uHits[3];
uniform vec3 uGlaze;
float gGold, gLine, gClay, gRise;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + 1.0), f.x), f.y), f.z);
}
/** three glazes: tenmoku with hare's-fur streaks, celadon that pools, white with a cobalt line */
vec3 glaze(vec3 p) {
  float a = atan(p.x, p.z), y = p.y;
  float fur = n3(vec3(sin(a) * 62.0, y * 5.0, cos(a) * 62.0)) * 0.55 + n3(vec3(sin(a) * 130.0, y * 9.0, cos(a) * 130.0)) * 0.45;
  float low = smoothstep(1.32, 0.35, y);
  vec3 t = mix(vec3(0.012, 0.009, 0.010), vec3(0.21, 0.085, 0.030), smoothstep(0.46, 0.80, fur) * (1.0 - low * 0.85));
  t = mix(t, vec3(0.30, 0.15, 0.06), smoothstep(1.24, 1.32, y) * 0.9);
  vec3 c = mix(vec3(0.33, 0.50, 0.40), vec3(0.15, 0.33, 0.26), smoothstep(0.75, 0.2, y) * 0.8) * (0.94 + 0.1 * n3(p * 5.0));
  c = mix(c, vec3(0.62, 0.70, 0.58), smoothstep(1.27, 1.325, y) * 0.7);
  vec3 w = vec3(0.86, 0.85, 0.82);
  float wob = 0.012 * sin(a * 9.0) + 0.02 * (n3(vec3(sin(a) * 3.0, 0.0, cos(a) * 3.0)) - 0.5);
  float ln = 1.0 - smoothstep(0.012, 0.022, abs(y - 1.17 - wob));
  ln = max(ln, 0.9 - smoothstep(0.004, 0.010, abs(y - 1.115 - wob)));
  ln = max(ln, 1.0 - smoothstep(0.010, 0.018, abs(y - 0.36 - wob * 0.5)));
  w = mix(w, vec3(0.035, 0.09, 0.36) * (0.7 + 0.6 * fur), clamp(ln, 0.0, 1.0));
  return t * uGlaze.x + c * uGlaze.y + w * uGlaze.z;
}`).replace(`#include <color_fragment>`,`#include <color_fragment>
  vec3 q = rough(vP);
  vec2 cur = shard(q, uCur);
  if (uApart > 0.5 && abs(cur.x - vId) > 0.5) discard;
  gGold = 0.0; gLine = 0.0; gRise = 0.0;
  float wob = 0.7 + 0.75 * n3(vP * 7.0);
  for (int l = 0; l < 3; l++) {
    float g = uGold[l];
    if (g <= 0.0) continue;
    float b = l == uCur ? cur.y : shard(q, l).y;
    // gold is laid along the seams starting from the blow
    float on = smoothstep(0.0, 0.05, g * 1.15 - distance(vP, uHits[l]) / 3.4 - 0.05 * n3(vP * 9.0));
    float w = 0.0205 * wob * on;
    gGold = max(gGold, 1.0 - smoothstep(w * 0.82, w + 0.0015, b));
    gRise = max(gRise, on * sqrt(max(0.0, 1.0 - b * b / max(w * w, 1e-7))));
  }
  float run = smoothstep(0.0, 0.03, uCrack * 1.2 - distance(vP, uHits[uCur]) / 3.0);
  gLine = (1.0 - smoothstep(0.002, 0.0075, cur.y)) * run * (1.0 - gGold);
  gClay = gl_FrontFacing ? smoothstep(0.125, 0.10, vP.y + 0.03 * n3(vP * 6.0)) * step(0.3, length(vP.xz)) : 1.0;
  gLine *= 1.0 - uApart;
  vec3 clay = vec3(0.42, 0.24, 0.15) * (0.8 + 0.4 * n3(vP * 40.0));
  diffuseColor.rgb = mix(glaze(vP), clay, gClay);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015, 0.01, 0.008), gLine);
  if (gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.68, 0.22), gGold); else gGold = 0.0;`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
  roughnessFactor = mix(mix(roughnessFactor, 0.95, max(gClay, gLine)), 0.24 + 0.16 * n3(vP * 30.0), gGold);`).replace(`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
  metalnessFactor = mix(metalnessFactor, 0.82, gGold);`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
  {
    // the seam stands a little proud of the glaze
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
    float hx = dFdx(gRise), hy = dFdy(gRise);
    vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
    float det = dot(dx, r1);
    vec3 grad = sign(det) * (hx * r1 + hy * r2) * 0.0075;
    if (gGold > 0.0 && abs(det) > 1e-12) normal = normalize(abs(det) * normal - grad);
  }`).replace(`#include <clearcoat_normal_fragment_begin>`,`#include <clearcoat_normal_fragment_begin>
  clearcoatNormal = normal;`)};let r=new s({depthPacking:h,side:2});return r.onBeforeCompile=n=>{Object.assign(n.uniforms,e),t(n),n.fragmentShader=n.fragmentShader.replace(`#include <common>`,`#include <common>\n${N}`).replace(`#include <clipping_planes_fragment>`,`#include <clipping_planes_fragment>
  if (uApart > 0.5 && abs(shard(rough(vP), uCur).x - vId) > 0.5) discard;`)},{u:e,surface:n,depth:r}}var I=n(),L=[{value:`tenmoku`,label:`天目`,note:`黑釉里透出兔毫一样的细纹`},{value:`celadon`,label:`青瓷`,note:`釉厚的地方颜色更深，像一汪水`},{value:`white`,label:`白瓷`,note:`白釉上两道手画的青花线`}],R=[{pos:[0,7,2],size:[9,4],intensity:2.6},{pos:[-7,3,3],size:[2.4,7],intensity:3.2},{pos:[7,2,2],size:[1.6,7],intensity:1.5,color:`#fff0dc`},{pos:[0,1.5,9],size:[9,1.2],intensity:.9},{pos:[0,-6,0],size:[16,16],intensity:.75,color:`#efe4d2`}],z=new f(0,.62,0),B=(e,t)=>{let n=Math.sin(e*127.1+t*311.7)*43758.5453;return n-Math.floor(n)};function V({ctl:e,onUi:t}){let n=(0,E.useRef)(null),r=(0,E.useRef)(null),i=(0,E.useRef)(!1),a=_(e=>e.camera),o=(0,E.useMemo)(()=>{let e=A(),t=F(),n=new x(e,t.surface,15);n.customDepthMaterial=t.depth,n.castShadow=n.receiveShadow=!0,n.frustumCulled=!1;let r=new l;for(let e=0;e<15;e++)n.setMatrixAt(e,r);return{geo:e,M:t,mesh:n,proxy:new p(A(40,6),new y({side:2})),shards:Array.from({length:15},()=>({seed:new f,off:new f,axis:new f(0,1,0),angle:0,k:0,v:0,to:0,leave:0,ph:0})),phase:`whole`,t:0,clock:0,times:0,last:``,ray:new m,m:new l,q:new u,p:new f,one:new f(1,1,1),inv:new l}},[]);T(n,()=>void(i.current=!0),R),(0,E.useEffect)(()=>()=>{o.geo.dispose(),o.proxy.geometry.dispose(),o.proxy.material.dispose(),o.M.surface.dispose(),o.M.depth.dispose(),o.mesh.dispose()},[o]);let s=e=>o.phase===e,d=e=>{o.phase=e,o.t=0},h=e=>{let t=o.M.u,n=o.times%3;o.times++;let r=o.times*31+7,i=0,a=M(e,()=>B(r,i++));t.uCur.value=n,t.uGold.value.setComponent(n,0),t.uHits.value[n].copy(e),a.forEach((i,a)=>{t.uSeeds.value[n*15+a].copy(i);let s=o.shards[a];s.seed.copy(i);let c=Math.exp(-i.distanceTo(e)*.7);s.off.copy(i).sub(z).normalize().multiplyScalar(.26+c*.42+B(r,a+50)*.16),s.off.y=s.off.y*.7+.34+c*.26+i.y*.2,a===0&&s.off.set(0,0,0),s.axis.set(B(r,a+80)-.5,B(r,a+110)-.5,B(r,a+140)-.5).normalize(),s.angle=a===0?0:(.45+B(r,a+170)*.9)*(.6+c),s.k=s.v=s.to=0,s.leave=i.distanceTo(e)*.06,s.ph=B(r,a+200)*6}),t.uCrack.value=0,d(`crack`)},g=t=>{o.t+=t,o.clock+=t;let n=o.M.u;if(o.phase===`whole`){let i=o.times%3,a=n.uGold.value.getComponent(i);if(o.times>=3&&a>0&&o.t>1.6&&n.uGold.value.setComponent(i,Math.max(0,a-t*.6)),e.breakNow||o.t>(o.times?8.5:1.5)){let e=o.times*2.1+.5-r.current.rotation.y;h(new f(Math.sin(e)*1.55,1,Math.cos(e)*1.55))}}else if(o.phase===`crack`)n.uCrack.value=Math.min(1,o.t/.34),o.t>.42&&(n.uApart.value=1,o.shards.forEach(e=>e.to=1),d(`apart`));else if(o.phase===`apart`)o.shards.map((e,t)=>({f:e,y:e.seed.y+t*.001})).sort((e,t)=>e.y-t.y).forEach(({f:t},n)=>{t.to===1&&(o.t>3.4+n*.2||e.mendNow)&&(!e.mendNow||o.t>.35+n*.05)&&(t.to=0)}),o.t>.8&&o.shards.every(e=>e.to===0&&Math.abs(e.k)<.0015&&Math.abs(e.v)<.02)&&(o.shards.forEach(e=>e.k=e.v=0),n.uApart.value=0,e.mendNow=!1,d(`gold`));else{let e=n.uCur.value;n.uGold.value.setComponent(e,Math.min(1,o.t/2.6)),n.uCrack.value=1-Math.min(1,o.t/2.6),o.t>2.7&&d(`whole`)}e.breakNow=!1;for(let e of o.shards){if(e.to===1&&o.t<e.leave)continue;let[n,r]=e.to?[26,6.4]:[42,13];e.v+=((e.to-e.k)*n-e.v*r)*t,e.k+=e.v*t}};return b((n,l)=>{if(!i.current)return;let u=Math.min(l,1/30);if(C){if(!o.times){for(h(new f(.9,.9,1.25));!s(`whole`);)g(1/60);for(h(new f(-1.1,1,1));!s(`apart`)||o.t<1.5;)g(1/60);o.shards.forEach(e=>e.k*=.62)}}else g(u);if(r.current.rotation.y=e.spin.get()+(C?.2:o.clock*.12),e.tap){if(o.ray.setFromCamera(new c(e.tap.x,e.tap.y),a),e.tap=null,r.current.updateMatrixWorld(),o.inv.copy(r.current.matrixWorld).invert(),o.ray.ray.applyMatrix4(o.inv),o.phase===`whole`||o.phase===`gold`){let e=o.ray.intersectObject(o.proxy,!1)[0];e&&(o.phase===`gold`&&o.M.u.uGold.value.setComponent(o.M.u.uCur.value,1),h(e.point.clone()))}else if(o.phase===`apart`){let e=null,t=.42;for(let n of o.shards){if(!n.to)continue;let r=o.ray.ray.distanceToPoint(o.p.copy(n.seed).addScaledVector(n.off,n.k));r<t&&(t=r,e=n)}e&&(e.to=0)}}let d=o.M.u.uApart.value>.5;o.mesh.count=d?15:1,d?o.shards.forEach((e,t)=>{let n=e.k*.035*Math.sin(o.clock*1.5+e.ph);o.q.setFromAxisAngle(e.axis,e.angle*e.k+e.k*.06*Math.sin(o.clock*.9+e.ph*2)),o.m.compose(o.p.copy(e.seed).addScaledVector(e.off,e.k),o.q,o.one),o.m.elements[13]+=t?n:0,o.mesh.setMatrixAt(t,o.m.multiply(o.inv.makeTranslation(-e.seed.x,-e.seed.y,-e.seed.z)))}):o.mesh.setMatrixAt(0,o.m.identity()),o.mesh.instanceMatrix.needsUpdate=!0;let p=o.M.u.uGlaze.value,m=1-Math.exp(-u*4);for(let t=0;t<3;t++)p.setComponent(t,p.getComponent(t)+(+(e.glaze===t)-p.getComponent(t))*m);let _={phase:o.phase,left:o.shards.filter(e=>e.to).length,times:o.times},v=JSON.stringify(_);v!==o.last&&(o.last=v,t(_))}),(0,I.jsxs)(`group`,{ref:n,children:[(0,I.jsx)(`group`,{ref:r,children:(0,I.jsx)(`primitive`,{object:o.mesh})}),(0,I.jsxs)(`mesh`,{"rotation-x":-Math.PI/2,receiveShadow:!0,children:[(0,I.jsx)(`circleGeometry`,{args:[14,64]}),(0,I.jsx)(`shadowMaterial`,{transparent:!0,opacity:.34,color:`#4a3524`})]})]})}function H(){return b(({camera:e,size:t})=>{let n=e,r=t.width<760,i=(C?7.4:8.7)*Math.max(1,(r?1.04:1.4)/(t.width/t.height)),a=.46;n.position.set(0,Math.sin(a)*i+.75,Math.cos(a)*i),n.lookAt(0,.86,0),n.setViewOffset(t.width,t.height,r||C?0:-.19*t.width,(C?0:r?.15:.02)*t.height,t.width,t.height)},-1),null}function U(){let e=(0,E.useMemo)(()=>({spin:i(0),tap:null,glaze:0,breakNow:!1,mendNow:!1}),[]),[t,n]=(0,E.useState)({phase:`whole`,left:0,times:0}),[s,c]=(0,E.useState)(`tenmoku`),l=(0,E.useRef)(null),u=(0,E.useRef)(null),d=t.phase===`apart`?t.left?`还有 ${t.left} 片没归位，点一片让它先回去`:`最后一片正在合上`:t.phase===`crack`?`裂开了`:t.phase===`gold`?`漆里掺金，沿着裂缝描过去`:t.times?`修补过 ${t.times} 次，金线就是它的经历`:L.find(e=>e.value===s).note;return(0,I.jsxs)(`div`,{className:`stage kin`,onPointerDown:e=>{e.target.closest(`.dock`)||(u.current?.stop(),l.current={id:e.pointerId,x:e.clientX,far:0},e.currentTarget.setPointerCapture(e.pointerId))},onPointerMove:t=>{let n=l.current;n?.id===t.pointerId&&(n.far+=Math.abs(t.clientX-n.x),n.far>5&&e.spin.set(e.spin.get()+(t.clientX-n.x)*.008),n.x=t.clientX)},onPointerUp:t=>{let n=l.current;l.current=null,n?.id===t.pointerId&&(n.far<=5?e.tap={x:t.clientX/window.innerWidth*2-1,y:1-t.clientY/window.innerHeight*2}:u.current=r(e.spin,e.spin.get(),{type:`inertia`,velocity:e.spin.getVelocity(),power:.4,timeConstant:550}))},onPointerCancel:()=>l.current=null,children:[(0,I.jsx)(`style`,{children:W}),(0,I.jsxs)(S,{shadows:`percentage`,dpr:[1,2],camera:{fov:30,near:.5,far:60},gl:{antialias:!0,alpha:!0},onCreated:({gl:e})=>void(e.toneMapping=7),children:[(0,I.jsx)(H,{}),(0,I.jsx)(`directionalLight`,{position:[-4,8,4],intensity:1.5,color:`#fff3e0`,castShadow:!0,"shadow-mapSize":[2048,2048],"shadow-camera-left":-4,"shadow-camera-right":4,"shadow-camera-top":4,"shadow-camera-bottom":-4,"shadow-bias":-6e-4,"shadow-normalBias":.02,"shadow-radius":5}),(0,I.jsx)(V,{ctl:e,onUi:n})]}),(0,I.jsxs)(`div`,{className:`overlay`,children:[(0,I.jsxs)(o.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,I.jsx)(`div`,{className:`scrim`}),(0,I.jsxs)(`h1`,{children:[`碎过的地方，`,(0,I.jsx)(`br`,{}),`用金描出来`]}),(0,I.jsx)(`p`,{className:`kin-text`,children:`金缮不藏裂缝。碎片用大漆粘回去，再沿着缝撒上金粉，碎过几次都看得见。点一下碗，它就从你点的地方裂开。`}),(0,I.jsx)(`div`,{className:`kin-note`,children:(0,I.jsx)(a,{mode:`popLayout`,initial:!1,children:(0,I.jsx)(o.p,{initial:{opacity:0,y:6,filter:`blur(4px)`},animate:{opacity:1,y:0,filter:`blur(0px)`},exit:{opacity:0,y:-6,filter:`blur(4px)`},transition:{duration:.3,ease:[.23,1,.32,1]},children:d},t.phase===`apart`&&t.left?`apart`:d)})})]}),(0,I.jsxs)(`div`,{className:`dock`,children:[(0,I.jsx)(w,{items:L,value:s,onChange:t=>{e.glaze=L.findIndex(e=>e.value===t),c(t)}}),(0,I.jsx)(`span`,{className:`dock-sep`}),(0,I.jsx)(`button`,{className:`seg`,disabled:t.phase===`crack`||t.phase===`gold`,onClick:()=>t.phase===`apart`?e.mendNow=!0:e.breakNow=!0,children:(0,I.jsx)(`span`,{children:t.phase===`apart`?`都拼回去`:`打碎它`})})]}),(0,I.jsx)(`p`,{className:`hint`,children:`点碗打碎 · 点碎片归位 · 拖动旋转`})]})]})}var W=`
.kin { background: radial-gradient(100% 90% at 68% 44%, #f4efe5 0%, #e6dfd2 52%, #d0c6b5 100%); cursor: pointer; touch-action: none; }
.kin canvas { display: block; }
.kin .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.kin .hero-copy h1 { font-size: clamp(36px, 4.1vw, 60px); }
.kin .scrim { --soft-bg: #eae4d8; }
.kin-note { min-height: 46px; }
.kin-note p { margin-top: 18px; font-size: 14px; color: #8a5a12; }
.kin .dock .seg:disabled { opacity: .4; }
@media (max-width: 760px) {
  .kin .hero-copy h1 { font-size: 30px; }
  .kin .hero-copy h1 br { display: none; }
  .kin-text { display: none; }
  .kin-note p { margin-top: 8px; }
}
`;export{U as default};