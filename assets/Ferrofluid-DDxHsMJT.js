import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{O as i,r as a}from"./index-BFwfr_Xp.js";import{Dn as o,Ht as s,On as c,P as l,ft as u,in as d,kn as f,u as p}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as m}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as h}from"./iso-CZs2huui.js";import{t as g}from"./Seg-CSJd-HoZ.js";import{a as _}from"./isoWarmup-DLZfwdYq.js";var v=e(t(),1),y=n(),b=3,x=2.55,S=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760?300:520,C=[{value:`black`,label:`墨黑`,body:`#050506`,sheen:`#ffffff`},{value:`blue`,label:`深蓝`,body:`#03104a`,sheen:`#a9c4ff`},{value:`red`,label:`酒红`,body:`#4a0310`,sheen:`#ffc2b8`}],w=[{value:`drift`,label:`游走`},{value:`beat`,label:`脉动`},{value:`still`,label:`静置`}],T=`
uniform vec4 uMag[${b}];    // x, z, strength, lattice angle
uniform float uTime;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
/** one peak per hexagonal cell: 1 at the tip, 0 at the rim, concave like a drawn-out drop */
float peaks(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5;
  vec2 q = dot(a, a) < dot(b, b) ? a : b;
  float d = clamp(1.0 - length(q) / 0.545, 0.0, 1.0);
  return d * d * (0.42 + 0.58 * d);
}
/** liquid surface above the dish floor at p; < 0 where the floor is dry */
float surface(vec2 p) {
  float dry = 1.0, spikes = 0.0;
  for (int i = 0; i < ${b}; i++) {
    vec4 m = uMag[i];
    vec2 q = p - m.xy;
    float r2 = dot(q, q), s = m.z;
    if (s < 0.004) continue;
    float w = 0.62 + 0.24 * s;
    float g = exp(-r2 / (w * w));
    // puddles run together like drops: what stays dry is what every one of them leaves dry
    dry *= 1.0 - g * min(0.92, 0.42 + 0.5 * s);
    // field on the liquid: spikes only above a threshold, denser and taller towards the middle
    float f = s * exp(-r2 / (0.62 * w * w * 1.25));
    float a = smoothstep(0.16, 0.95, f);
    float pitch = mix(4.3, 5.6, smoothstep(0.3, 1.3, s));
    vec2 l = rot(q, m.w) * pitch * (1.0 - 0.10 * sqrt(r2));
    float pk = peaks(l + 0.0001);
    spikes = max(spikes, pk * a * (0.24 + 0.52 * f));
  }
  float mound = 0.40 * (1.0 - dry) - 0.075;
  float body = mound + 0.006 * sin(p.x * 3.1 + uTime * 1.1) * sin(p.y * 2.7 - uTime * 0.9);
  return body + spikes * smoothstep(-0.03, 0.10, mound);
}
`,E=`
${T}
varying vec3 vW;
varying vec3 vN;
varying float vH;
void main() {
  vec2 p = position.xy;
  float e = 0.0065;
  float h = surface(p), hx = surface(p + vec2(e, 0.0)), hz = surface(p + vec2(0.0, e));
  vH = h;
  vN = normalize(vec3(h - hx, e, h - hz));
  vec4 w = modelMatrix * vec4(p.x, max(h, -0.02), p.y, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,D=`
uniform vec3 uBody;
uniform vec3 uSheen;
varying vec3 vW;
varying vec3 vN;
varying float vH;
/** the room the liquid mirrors: a bright ceiling panel, a window on the left, a dark floor */
vec3 room(vec3 r) {
  float up = r.y;
  vec3 c = mix(vec3(0.045, 0.045, 0.05), vec3(0.30, 0.31, 0.33), smoothstep(-0.1, 0.9, up));
  vec2 t = r.xz / max(up, 0.05);
  float ceil1 = (1.0 - smoothstep(0.42, 0.50, abs(t.x + 0.25))) * (1.0 - smoothstep(1.2, 1.35, abs(t.y + 0.1))) * step(0.05, up);
  float ceil2 = (1.0 - smoothstep(0.10, 0.14, abs(t.x - 1.05))) * (1.0 - smoothstep(1.5, 1.7, abs(t.y))) * step(0.05, up);
  vec2 s = r.zy / max(-r.x, 0.05);
  float win = (1.0 - smoothstep(0.55, 0.62, abs(s.x - 0.1))) * smoothstep(0.02, 0.08, s.y) * (1.0 - smoothstep(0.75, 0.85, s.y)) * step(0.05, -r.x);
  return c + vec3(1.0, 0.99, 0.97) * (ceil1 * 2.3 + win * 1.5) + vec3(0.92, 0.95, 1.0) * ceil2 * 1.7;
}
void main() {
  if (vH < 0.0) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float nv = max(dot(n, v), 0.0);
  float f = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
  vec3 r = reflect(-v, n);
  vec3 env = room(r);
  // spikes shade the valleys between them
  float ao = 0.35 + 0.65 * smoothstep(0.02, 0.42, vH + 0.25 * n.y);
  vec3 col = uBody * (0.6 + 0.8 * max(n.y, 0.0)) + env * mix(vec3(1.0), uSheen, 0.75) * (0.10 + f * 0.95) * ao;
  // where the film gets thin the dish glimmers through as a warm rim
  float rim = 1.0 - smoothstep(0.0, 0.02, vH);
  col = mix(col, vec3(0.20, 0.14, 0.09), rim * 0.55);
  col = col / (1.0 + max(col - 0.75, 0.0) * 0.6);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,O=`
${T}
varying vec3 vW;
void main() {
  vec2 p = vW.xz;
  float h = surface(p);
  // look for liquid towards the light and all around: shadow and occlusion
  float sh = 0.0, ao = 0.0;
  for (int i = 1; i < 9; i++) {
    float k = float(i) * 0.055;
    sh = max(sh, smoothstep(0.0, 0.12, surface(p + vec2(-0.62, 0.48) * k) - k * 0.62));
    float a = float(i) * 0.785;
    ao += smoothstep(-0.05, 0.12, surface(p + vec2(cos(a), sin(a)) * 0.13));
  }
  float r = length(p) / ${x.toFixed(2)};
  vec3 col = mix(vec3(0.90, 0.89, 0.87), vec3(0.80, 0.79, 0.775), smoothstep(0.3, 1.0, r));
  // tiny scale marks on the glaze
  float rings = abs(fract(length(p) * 2.0) - 0.5);
  col *= 1.0 - 0.05 * smoothstep(0.485, 0.497, rings);
  col *= 1.0 - 0.52 * sh;
  col *= 1.0 - 0.055 * ao;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,k=new c;function A({ctl:e}){_();let t=(0,v.useMemo)(()=>{let t=new s(2,2,S,S),n=t.attributes.position;for(let e=0;e<n.count;e++){let t=n.getX(e),r=n.getY(e);n.setXY(e,t*Math.sqrt(1-r*r/2)*x,r*Math.sqrt(1-t*t/2)*x)}let r={uMag:{value:Array.from({length:b},()=>new f)},uTime:{value:0}};return{g:t,shared:r,liquid:new d({vertexShader:E,fragmentShader:D,side:2,uniforms:{...r,uBody:{value:new l(e.tint.body)},uSheen:{value:new l(e.tint.sheen)}}}),floor:new d({vertexShader:`varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:O,uniforms:r}),bowl:new u([[2.53,-.02],[2.65,.03],[2.79,.16],[2.8699999999999997,.34],[2.9299999999999997,.37],[2.98,.33],[2.9299999999999997,.12],[2.75,-.12],[1.5,-.2],[1.45,-.32]].map(([e,t])=>new o(e,t)),128),t:0,m:Array.from({length:b},(e,t)=>({x:t-1,z:0,vx:0,vz:0,s:0,vs:0,a:t*.7})),warmed:!1,c:new l}},[]);(0,v.useEffect)(()=>()=>{t.g.dispose(),t.bowl.dispose(),t.liquid.dispose(),t.floor.dispose()},[t]);let n=n=>{t.t+=n;let r=t.t,i=e.touch;t.m.forEach((a,o)=>{let s=0,c=0,l=0;if(o===0&&i.on)s=i.x,c=i.z,l=1+i.press*.55;else if(e.play===`still`){let e=o/b*Math.PI*2+.5;s=Math.cos(e)*.55,c=Math.sin(e)*.55,l=i.on?.1:.14}else if(e.play===`beat`){let e=Math.max(0,Math.sin(r*2.6+o*1.9))**3,t=o*2.1+r*.12;s=o?Math.cos(t)*1.35:0,c=o?Math.sin(t)*1.35:0,l=o?.3+e*.55:.35+e*1.05}else{let e=r*(.34+o*.07)+o*Math.PI*2/b,t=1+.45*Math.sin(r*.31+o*2);s=Math.cos(e)*t,c=Math.sin(e)*t*.92,l=.62+.34*Math.sin(r*.62+o*2.2),i.on&&(l*=.45)}l*=e.field*e.power.get();let u=Math.hypot(s,c),d=1.8299999999999998;u>d&&(s*=d/u,c*=d/u),a.vx+=((s-a.x)*38-a.vx*8.5)*n,a.vz+=((c-a.z)*38-a.vz*8.5)*n,a.vs+=((l-a.s)*90-a.vs*9)*n,a.x+=a.vx*n,a.z+=a.vz*n,a.s=Math.max(0,a.s+a.vs*n),a.a+=n*.12*(o%2?-1:1),t.shared.uMag.value[o].set(a.x,a.z,a.s,a.a)}),t.shared.uTime.value=r};p((r,i)=>{if(!t.warmed){t.warmed=!0;for(let e=0;e<(h?330:90);e++)n(1/60)}let a=Math.min(i,1/30);h||(n(a/2),n(a/2));let o=1-Math.exp(-a*5);t.liquid.uniforms.uBody.value.lerp(t.c.set(e.tint.body),o),t.liquid.uniforms.uSheen.value.lerp(t.c.set(e.tint.sheen),o)});let i=t=>{k.copy(t.point),e.touch.on=!0,e.touch.x=k.x,e.touch.z=k.z},a=t=>r(e.touch.press,t,{type:`spring`,stiffness:200,damping:16,onUpdate:t=>e.touch.press=t});return(0,y.jsxs)(`group`,{children:[(0,y.jsx)(`mesh`,{"position-y":-.012,"rotation-x":-Math.PI/2,material:t.floor,children:(0,y.jsx)(`circleGeometry`,{args:[2.57,128]})}),(0,y.jsx)(`mesh`,{geometry:t.g,material:t.liquid,frustumCulled:!1}),(0,y.jsx)(`mesh`,{geometry:t.bowl,castShadow:!0,receiveShadow:!0,children:(0,y.jsx)(`meshStandardMaterial`,{color:`#f4f2ee`,roughness:.32,side:2})}),(0,y.jsxs)(`mesh`,{"rotation-x":-Math.PI/2,"position-y":.12,onPointerMove:i,onPointerDown:e=>{i(e),a(1)},onPointerUp:t=>{a(0),t.pointerType!==`mouse`&&(e.touch.on=!1)},onPointerOut:()=>{a(0),e.touch.on=!1},children:[(0,y.jsx)(`circleGeometry`,{args:[2.8499999999999996,64]}),(0,y.jsx)(`meshBasicMaterial`,{colorWrite:!1,depthWrite:!1,transparent:!0})]}),(0,y.jsxs)(`mesh`,{"rotation-x":-Math.PI/2,"position-y":-.32,receiveShadow:!0,children:[(0,y.jsx)(`planeGeometry`,{args:[40,40]}),(0,y.jsx)(`shadowMaterial`,{transparent:!0,opacity:.2,color:`#3a3630`})]})]})}function j(){let e=(0,v.useRef)({x:0,y:0});return p(({camera:t,size:n,pointer:r},i)=>{let a=t,o=n.width<760,s=1-Math.exp(-Math.min(i,.05)*2.5);e.current.x+=((h||o?0:r.x)-e.current.x)*s,e.current.y+=((h||o?0:r.y)-e.current.y)*s;let c=(h?9.8:11.8)*Math.max(1,(o?.9:1.4)/(n.width/n.height)),l=.62+e.current.y*.05,u=.16+e.current.x*.1;a.position.set(Math.sin(u)*Math.cos(l)*c,Math.sin(l)*c,Math.cos(u)*Math.cos(l)*c),a.lookAt(0,.05,0),a.setViewOffset(n.width,n.height,o||h?0:-.18*n.width,(h?0:o?.17:.03)*n.height,n.width,n.height)},-1),null}function M(){let[e,t]=(0,v.useState)(`drift`),[n,r]=(0,v.useState)(`black`),[o,s]=(0,v.useState)(1),c=(0,v.useMemo)(()=>({play:`drift`,power:i(1),field:1,touch:{on:!1,x:0,z:0,press:0},tint:C[0]}),[]);return(0,v.useEffect)(()=>void(c.field=o),[c,o]),(0,y.jsxs)(`div`,{className:`stage fer`,children:[(0,y.jsx)(`style`,{children:N}),(0,y.jsxs)(m,{shadows:`percentage`,dpr:[1,2],camera:{fov:30,near:.5,far:60},gl:{antialias:!0,alpha:!0},children:[(0,y.jsx)(j,{}),(0,y.jsx)(`hemisphereLight`,{args:[`#ffffff`,`#d9d4cb`,1.9]}),(0,y.jsx)(`directionalLight`,{position:[-5,8,4],intensity:1.7,castShadow:!0,"shadow-mapSize":[2048,2048],"shadow-camera-left":-5,"shadow-camera-right":5,"shadow-camera-top":5,"shadow-camera-bottom":-5,"shadow-radius":5,"shadow-bias":-5e-4}),(0,y.jsx)(A,{ctl:c})]}),(0,y.jsxs)(`div`,{className:`overlay`,children:[(0,y.jsxs)(a.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,y.jsx)(`div`,{className:`scrim`}),(0,y.jsxs)(`h1`,{children:[`磁铁一靠近，`,(0,y.jsx)(`br`,{}),`液体就竖起刺`]}),(0,y.jsx)(`p`,{children:`油里悬浮着纳米级的磁性颗粒。磁场够强时，平整的液面不再稳定，会裂成一片六角排列的尖峰：磁场越强，刺越高、越密。把鼠标移进盘子，它就是盘底的那块磁铁。`})]}),(0,y.jsxs)(`div`,{className:`dock`,children:[(0,y.jsx)(g,{items:w,value:e,onChange:e=>{c.play=e,t(e)}}),(0,y.jsx)(`span`,{className:`dock-sep`}),(0,y.jsxs)(`label`,{className:`fer-field`,children:[`磁场`,(0,y.jsx)(`input`,{type:`range`,min:.4,max:1.5,step:.01,value:o,onChange:e=>s(Number(e.target.value)),"aria-label":`磁场强度`})]}),(0,y.jsx)(`span`,{className:`dock-sep`}),(0,y.jsx)(g,{items:C,value:n,onChange:e=>{c.tint=C.find(t=>t.value===e),r(e)}})]}),(0,y.jsx)(`p`,{className:`hint`,children:`在盘子里移动 · 按住加强`})]})]})}var N=`
.fer { background: radial-gradient(110% 90% at 66% 36%, #f7f6f3 0%, #e9e8e4 54%, #d5d2cb 100%); }
.fer canvas { display: block; touch-action: none; }
.fer .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.fer .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.fer .scrim { --soft-bg: #eeece8; }
.fer-field { display: inline-flex; align-items: center; gap: 10px; padding: 0 8px; font: 500 13px/1 var(--sans); color: var(--fg-2); white-space: nowrap; }
.fer-field input { width: 104px; height: 34px; margin: 0; accent-color: #1d1c1a; cursor: pointer; }
@media (max-width: 760px) {
  .fer .hero-copy h1 { font-size: 30px; }
  .fer .hero-copy p { font-size: 14px; line-height: 1.65; margin-top: 12px; }
  .fer .dock { left: 16px; right: 16px; transform: none; }
  .fer .dock .seg { padding: 0 10px; flex: none; }
  .fer-field input { width: 72px; }
}
`;export{M as default};