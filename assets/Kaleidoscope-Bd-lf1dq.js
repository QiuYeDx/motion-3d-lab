import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{O as i,r as a}from"./index-BFwfr_Xp.js";import{Dn as o,E as s,O as c,On as l,Ot as u,P as d,at as f,ct as p,et as m,h,in as g,jn as _,lt as v,q as y,rn as b,u as x,yt as S}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as C}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as w}from"./iso-CZs2huui.js";import{t as T}from"./Seg-CSJd-HoZ.js";import{a as E}from"./isoWarmup-DLZfwdYq.js";var D=e(t(),1),O=n(),k=74,A=`#0c0a14`,j=[{value:`tri`,label:`三镜`,note:`三面镜子围成三角，图案向四面八方铺满`},{value:`six`,label:`六瓣`,note:`两面镜子夹 30°，正好映出六瓣`},{value:`ten`,label:`十瓣`,note:`夹角收到 18°，瓣更窄更密`}],M=[{value:`glass`,label:`碎玻璃`},{value:`petal`,label:`花瓣`},{value:`bead`,label:`珠子`}],N={glass:[`#ff4d3d`,`#ff9a2e`,`#ffd23f`,`#22b573`,`#1ba7d8`,`#3557e8`,`#8a3ff0`,`#ff5fa2`],petal:[`#ff7f9c`,`#ffb3a1`,`#ffd9a0`,`#c8e6a0`,`#8fd3c4`,`#f45d7a`,`#d98ae0`,`#fff0c8`],bead:[`#e8343f`,`#f2b01e`,`#0fa3a3`,`#1f5fd0`,`#f27a24`,`#6b3fc4`,`#29a34a`,`#f0f0ea`]};function P(e,t,n,r){for(let i of e){i.vx+=t*r,i.vy+=n*r;let e=Math.exp(-r*1.4);i.vx*=e,i.vy*=e,i.w*=Math.exp(-r*2.2),i.x+=i.vx*r,i.y+=i.vy*r,i.a+=i.w*r}for(let t=0;t<3;t++)for(let t=0;t<e.length;t++){let n=e[t];for(let r=t+1;r<e.length;r++){let t=e[r],i=t.x-n.x,a=t.y-n.y,o=(n.r+t.r)*.62,s=i*i+a*a;if(s>=o*o||s<1e-9)continue;let c=Math.sqrt(s),l=i/c,u=a/c,d=(o-c)*.42;n.x-=l*d,n.y-=u*d,t.x+=l*d,t.y+=u*d;let f=(t.vx-n.vx)*l+(t.vy-n.vy)*u,p=-(t.vx-n.vx)*u+(t.vy-n.vy)*l;f<0&&(n.vx+=l*f*.55,n.vy+=u*f*.55,t.vx-=l*f*.55,t.vy-=u*f*.55),n.w+=p*.5,t.w+=p*.5}let r=Math.hypot(n.x,n.y),i=1-n.r*.55;if(r>i){let e=n.x/r,t=n.y/r;n.x=e*i,n.y=t*i;let a=n.vx*e+n.vy*t,o=-n.vx*t+n.vy*e;a>0&&(n.vx-=e*a*1.25,n.vy-=t*a*1.25),n.vx+=t*o*.12,n.vy-=e*o*.12,n.w-=o*.9}}}var F=`
attribute vec4 aPose;    // x, y, angle, radius
attribute vec4 aLook;    // rgb, seed
varying vec2 vP;
varying vec3 vC;
varying float vS;
varying float vA;
void main() {
  vP = position.xy * 1.15;
  vC = aLook.rgb;
  vS = aLook.a;
  vA = aPose.z;
  float c = cos(aPose.z), s = sin(aPose.z);
  vec2 p = mat2(c, s, -s, c) * vP * aPose.w + aPose.xy;
  gl_Position = vec4(p, 0.0, 1.0);
}`,I=`
uniform vec3 uFill;      // weights: glass, petal, bead
varying vec2 vP;
varying vec3 vC;
varying float vS;
varying float vA;
float poly(vec2 p, float n, float skew) {
  p.x *= 1.0 + skew;
  float a = atan(p.x, p.y), k = 6.2831853 / n;
  return cos(floor(0.5 + a / k) * k - a) * length(p) - 0.62;
}
void main() {
  vec2 p = vP;
  // chips: triangles, quads and long splinters
  float g = vS < 0.34 ? poly(p, 3.0, 0.15) : (vS < 0.7 ? poly(p, 4.0, 0.5 * fract(vS * 9.0)) : max(abs(p.x) - 0.92, abs(p.y + p.x * 0.12) - 0.17));
  // petals: a drop with a notch
  float w = 0.52 * sqrt(max(0.0, 1.0 - p.y * p.y)) * (0.78 - 0.36 * p.y);
  float f = max(abs(p.x) - w, abs(p.y) - 0.98);
  f = max(f, 0.10 - length(p - vec2(0.0, 1.0)));
  // beads and rings
  float r = length(p);
  float b = vS < 0.72 ? r - 0.74 : abs(r - 0.66) - 0.17;
  float d = g * uFill.x + f * uFill.y + b * uFill.z;
  float e = fwidth(d);
  float cov = 1.0 - smoothstep(-e, e, d);
  if (cov < 0.002) discard;
  float edge = smoothstep(-0.16, 0.0, d);
  // light through coloured glass: thicker towards the rim, a bright facet that stays put while the piece turns
  vec3 c = pow(vC, vec3(1.15));
  c = mix(c, c * c * 0.62, edge * (0.75 - 0.3 * uFill.y));
  vec2 l = mat2(cos(vA), -sin(vA), sin(vA), cos(vA)) * vec2(-0.5, 0.62);
  float facet = uFill.x * smoothstep(0.0, 0.03, dot(p, normalize(l)) - 0.12) * 0.22;
  float lens = uFill.z * exp(-dot(p - l * 0.42, p - l * 0.42) * 16.0) * 1.1;
  float vein = uFill.y * 0.16 * smoothstep(0.35, 1.0, abs(sin(p.x * 13.0 / (0.35 + 0.65 * w)))) * (1.0 - edge);
  c = c * (1.0 + facet - vein) + lens * (c + 0.25);
  gl_FragColor = vec4(mix(vec3(1.0), c, cov), 1.0);
}`,L=`varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,R=`
precision highp float;
uniform sampler2D tCell;
uniform float uAngle;
uniform float uAspect;
uniform vec2 uCentre;
uniform float uZoom;
uniform float uMix;
uniform float uFolds;
uniform float uTime;
varying vec2 vUv;
vec3 cell(vec2 p, float n) {
  // each bounce splits the colours a hair further
  float k = 1.0 + 0.0010 * n;
  vec3 c;
  c.r = texture2D(tCell, p * k * 0.5 + 0.5).r;
  c.g = texture2D(tCell, p * 0.5 + 0.5).g;
  c.b = texture2D(tCell, p / k * 0.5 + 0.5).b;
  return c;
}
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

vec3 three(vec2 p) {
  // an equilateral tube, inradius h: reflect at whichever wall we are behind
  const float h = 0.44;
  float n = 0.0, seam = 1e3;
  for (int i = 0; i < 14; i++) {
    float worst = 0.0; vec2 wn = vec2(0.0);
    for (int k = 0; k < 3; k++) {
      float a = float(k) * 2.0943951 + 1.5707963;
      vec2 m = vec2(cos(a), sin(a));
      float o = dot(p, m) - h;
      if (o > worst) { worst = o; wn = m; }
    }
    if (worst <= 0.0) break;
    p -= 2.0 * worst * wn;
    n += 1.0;
  }
  for (int k = 0; k < 3; k++) {
    float a = float(k) * 2.0943951 + 1.5707963;
    seam = min(seam, h - dot(p, vec2(cos(a), sin(a))));
  }
  return cell(p, n) * pow(0.865, n) * (0.70 + 0.30 * smoothstep(0.0, 0.012, seam));
}
vec3 two(vec2 p) {
  float r = length(p), k = 3.14159265 / uFolds;
  float a = atan(p.y, p.x);
  float n = floor(abs(a) / k);
  a = abs(mod(a + k, 2.0 * k) - k);
  float seam = min(a, k - a) * r;
  // past the rim the polished tube wall mirrors the cell once more
  float ring = floor(r);
  float rr = mod(ring, 2.0) < 0.5 ? r - ring : 1.0 - (r - ring);
  rr = min(rr, 0.985);
  vec3 c = cell(rr * vec2(cos(a), sin(a)), n + ring * 3.0);
  float rim = smoothstep(0.0, 0.012, abs(r - floor(r + 0.5))) ;
  return c * pow(0.955, n) * pow(0.42, ring) * (0.72 + 0.28 * smoothstep(0.0, 0.007, seam)) * (r > 0.5 ? mix(0.25, 1.0, rim) : 1.0);
}
void main() {
  vec2 p = (vUv * vec2(uAspect, 1.0) - uCentre) * uZoom;
  vec3 col = vec3(0.0);
  vec2 q = rot(p, -uAngle);
  if (uMix < 0.999) col += three(q) * (1.0 - uMix);
  if (uMix > 0.001) col += two(q) * uMix;
  float r = length(p);
  col *= mix(1.0, 0.16, smoothstep(0.75, 2.5, r));
  col += vec3(1.0, 0.92, 0.8) * exp(-r * r * 3.5) * 0.05;
  col = col / (1.0 + max(col - 0.8, 0.0) * 0.6);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,z=new d;function B({ctl:e}){let t=h(e=>e.gl);E();let n=(0,D.useMemo)(()=>{let t=new _(1400,1400,{type:f,samples:4,depthBuffer:!1,generateMipmaps:!0,minFilter:S});t.texture.anisotropy=4;let n=Array.from({length:k},(e,t)=>{let n=Math.sqrt((t+.5)/k)*.86,r=t*2.39996;return{x:Math.cos(r)*n,y:Math.sin(r)*n,vx:0,vy:0,a:t*1.7,w:0,r:.225-t/k*.125+.02*Math.sin(t*7.7)}}),r=new v;r.setAttribute(`position`,new m([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)),r.setIndex([0,1,2,0,2,3]);let i=new p(new Float32Array(296),4);i.setUsage(y);let a=new p(new Float32Array(296),4);r.setAttribute(`aPose`,i),r.setAttribute(`aLook`,a);for(let t=0;t<k;t++)z.set(N[e.fill][t%8]),a.setXYZW(t,z.r,z.g,z.b,t*.6180339%1);let h=new g({vertexShader:F,fragmentShader:I,uniforms:{uFill:{value:new l(1,0,0)}},depthTest:!1,depthWrite:!1,transparent:!0,blending:5,blendSrc:208,blendDst:200}),x=new u(r,h);x.frustumCulled=!1;let C=new b;C.add(x);let w=new g({vertexShader:L,fragmentShader:R,depthTest:!1,depthWrite:!1,uniforms:{tCell:{value:t.texture},uAngle:{value:0},uAspect:{value:1},uCentre:{value:new o},uZoom:{value:1},uMix:{value:0},uFolds:{value:6},uTime:{value:0}}}),T=new s;return T.setAttribute(`position`,new m([-1,-1,0,3,-1,0,-1,3,0],3)),{rt:t,pieces:n,geo:r,pose:i,look:a,pieceMat:h,scene:C,cam:new c,view:w,quad:T,clear:new d,t:0,ready:!1}},[]);return(0,D.useEffect)(()=>()=>{n.rt.dispose(),n.geo.dispose(),n.quad.dispose(),n.pieceMat.dispose(),n.view.dispose()},[n]),x(({size:r},i)=>{let a=Math.min(i,1/30);if(n.t+=a,!e.held&&!w){let t=Math.max(0,Math.sin(n.t*.75))**2*.42*e.auto;e.auto=Math.min(1,e.auto+a*.4),e.auto>0&&e.angle.set(e.angle.get()+t*a)}let o=e.angle.get();if(e.shake>0){for(let t of n.pieces)t.vx+=(Math.random()-.5)*6*e.shake,t.vy+=(Math.random()-.5)*6*e.shake,t.w+=(Math.random()-.5)*16*e.shake;e.shake=0}let s=n.ready?2:w?260:90,c=n.ready?a/2:1/60;n.ready=!0;for(let e=0;e<s;e++)P(n.pieces,-Math.sin(o)*2.6,-Math.cos(o)*2.6,c);let l=1-Math.exp(-a*6);n.pieces.forEach((t,r)=>{n.pose.setXYZW(r,t.x,t.y,t.a,t.r),z.set(N[e.fill][r%8]),n.look.setXYZ(r,n.look.getX(r)+(z.r-n.look.getX(r))*l,n.look.getY(r)+(z.g-n.look.getY(r))*l,n.look.getZ(r)+(z.b-n.look.getZ(r))*l)}),n.pose.needsUpdate=n.look.needsUpdate=!0;let u=n.pieceMat.uniforms.uFill.value;u.x+=(+(e.fill===`glass`)-u.x)*l,u.y+=(+(e.fill===`petal`)-u.y)*l,u.z+=(+(e.fill===`bead`)-u.z)*l;let d=t.getRenderTarget();t.getClearColor(n.clear);let f=t.getClearAlpha();t.setRenderTarget(n.rt),t.setClearColor(`#fff3df`,1),t.clear(!0,!1,!1),t.render(n.scene,n.cam),t.setRenderTarget(d),t.setClearColor(n.clear,f);let p=n.view.uniforms,m=r.width/r.height,h=r.width<760;p.uAngle.value=o,p.uAspect.value=m,p.uCentre.value.set(w||h?0:m*.34,w?0:h?.3:.06),p.uZoom.value=w?1.12:h?2.1:1.16,p.uMix.value=e.mix.get(),p.uFolds.value=e.folds.get(),p.uTime.value=n.t}),(0,O.jsx)(`mesh`,{geometry:n.quad,material:n.view,frustumCulled:!1})}function V(){let[e,t]=(0,D.useState)(`tri`),[n,o]=(0,D.useState)(`glass`),s=(0,D.useMemo)(()=>({angle:i(.3),held:!1,mirror:`tri`,fill:`glass`,mix:i(0),folds:i(6),shake:0,auto:1}),[]),c=(0,D.useRef)(null),l=(0,D.useRef)(null),u=(0,D.useRef)(null),d=e=>{t(e),s.mirror=e,r(s.mix,e===`tri`?0:1,{duration:.7,ease:[.4,0,.2,1]}),e!==`tri`&&(s.mix.get()<.05?s.folds.set(e===`six`?6:10):r(s.mix,0,{duration:.28}).then(()=>{s.mirror!==`tri`&&(s.folds.set(s.mirror===`six`?6:10),r(s.mix,1,{duration:.45}))}))},f=e=>{let t=c.current.getBoundingClientRect(),n=t.width<760,r=t.left+t.width/2+(n?0:.17*t.width),i=t.top+t.height/2-(n?.15:.03)*t.height;return Math.atan2(-(e.clientY-i),e.clientX-r)},p=e=>{l.current?.id===e.pointerId&&(l.current=null,s.held=!1,s.auto=-1.6,u.current=r(s.angle,s.angle.get(),{type:`inertia`,velocity:s.angle.getVelocity(),power:.4,timeConstant:500}))},m=j.find(t=>t.value===e).note;return(0,O.jsxs)(`div`,{ref:c,className:`stage kal`,style:{background:A},onPointerDown:e=>{e.target.closest(`.dock`)||(u.current?.stop(),s.held=!0,l.current={id:e.pointerId,a:f(e)},e.currentTarget.setPointerCapture(e.pointerId))},onPointerMove:e=>{let t=l.current;if(!t||t.id!==e.pointerId)return;let n=f(e),r=n-t.a;r-=Math.PI*2*Math.round(r/(Math.PI*2)),t.a=n,s.angle.set(s.angle.get()+r)},onPointerUp:p,onPointerCancel:p,children:[(0,O.jsx)(`style`,{children:H}),(0,O.jsx)(C,{flat:!0,dpr:[1,2],gl:{antialias:!1,alpha:!1},children:(0,O.jsx)(B,{ctl:s})}),(0,O.jsxs)(`div`,{className:`overlay`,children:[(0,O.jsxs)(a.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,O.jsx)(`div`,{className:`scrim`}),(0,O.jsxs)(`p`,{className:`kicker`,children:[(0,O.jsx)(`i`,{}),`万花筒 · Kaleidoscope`]}),(0,O.jsxs)(`h1`,{children:[`转一下，`,(0,O.jsx)(`br`,{}),`就再也回不去`]}),(0,O.jsx)(`p`,{children:`镜筒那头是一只小圆盒，几十片彩色玻璃在里面按重力翻滚、互相挤开。镜子把其中一角反复折射，每反射一次就暗一点。`}),(0,O.jsx)(`p`,{className:`kal-note`,children:m})]}),(0,O.jsxs)(`div`,{className:`dock`,children:[(0,O.jsx)(T,{items:j,value:e,onChange:d}),(0,O.jsx)(`span`,{className:`dock-sep`}),(0,O.jsx)(T,{items:M,value:n,onChange:e=>{s.fill=e,o(e)}}),(0,O.jsx)(`span`,{className:`dock-sep`}),(0,O.jsx)(`button`,{className:`seg`,onClick:()=>s.shake=1,children:(0,O.jsx)(`span`,{children:`摇一摇`})})]}),(0,O.jsx)(`p`,{className:`hint`,children:`拖动转动镜筒`})]})]})}var H=`
.kal { cursor: grab; touch-action: none; }
.kal:active { cursor: grabbing; }
.kal canvas { display: block; }
.kal .hero-copy { pointer-events: none; width: min(400px, calc(100% - 48px)); }
.kal .hero-copy .kicker i { background: #ff7a59; }
.kal .scrim { left: -200px; right: -180px; height: 680px; background: radial-gradient(closest-side, ${A} 0%, ${A}e8 48%, ${A}88 74%, transparent 100%); }
.kal-note { font-size: 13.5px !important; color: var(--fg) !important; }
.kal .dock { background: rgba(12, 10, 20, .78); }
.kal .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: ${A}d0; }
@media (max-width: 760px) {
  .kal .hero-copy h1 { font-size: 30px; }
  .kal .hero-copy > p:not(.kicker):not(.kal-note) { display: none; }
  .kal .hero-copy .kicker { margin-bottom: 12px; }
  .kal-note { margin-top: 12px !important; }
  .kal .scrim { height: 420px; }
  .kal .dock .seg { padding: 0 9px; }
}
`;export{V as default};