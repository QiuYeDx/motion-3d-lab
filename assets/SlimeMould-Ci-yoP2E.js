import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{i as r,r as i}from"./index-BFwfr_Xp.js";import{B as a,Dn as o,E as s,Ft as c,O as l,Ot as u,T as d,Wt as f,Xt as p,_t as m,at as h,et as g,h as _,in as v,jn as y,kn as b,q as x,rn as S,tt as C,u as w}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as T}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as E}from"./iso-CZs2huui.js";import{t as D}from"./Seg-CSJd-HoZ.js";var O=e(t(),1),k=`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,A=`
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`,j=`
precision highp float;
uniform sampler2D tAgents, tTrail, tLight, tFood;
uniform vec2 uField;
uniform float uTick, uReach, uCount, uReset;
uniform vec4 uArea;   // centre, half size of the ground worth searching (texels)
varying vec2 vUv;
${A}
float smell(vec2 p) {
  vec2 uv = p / uField;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return -40.0;
  // a road can only smell so good: that keeps two roads from always becoming one
  float s = min(texture2D(tTrail, uv).r, 26.0);
  vec2 o = max(abs(p - uArea.xy) - uArea.zw, 0.0);
  return s - texture2D(tLight, uv).r * 60.0 - min(120.0, length(o) * 0.8);
}
void main() {
  vec4 a = texture2D(tAgents, vUv);
  vec2 id = gl_FragCoord.xy;
  float r1 = hash(id + fract(uTick * 0.137) * 911.0), r2 = hash(id.yx + fract(uTick * 0.091) * 577.0);
  // now and then an agent starts again from a piece of food: that is the flow that keeps every road in use
  bool born = uReset > 0.5 || r1 < 0.0016;
  if (born) {
    float k = floor(hash(id * 1.7 + r2 * 91.0) * uCount);
    vec4 f = texture2D(tFood, vec2((k + 0.5) / 64.0, 0.5));
    float d = hash(id + 7.7 + r2) * 6.2831853;
    float rr = sqrt(hash(id + 3.1)) * (4.0 + 5.0 * uReset);
    gl_FragColor = vec4(f.xy * uField + vec2(cos(d), sin(d)) * rr, d, a.w);
    return;
  }
  float explorer = step(hash(id * 0.71), 0.06);
  float sa = mix(0.46, 0.7, explorer), ra = mix(0.42, 0.7, explorer);
  float h = a.z;
  float c = smell(a.xy + vec2(cos(h), sin(h)) * uReach);
  float l = smell(a.xy + vec2(cos(h + sa), sin(h + sa)) * uReach);
  float r = smell(a.xy + vec2(cos(h - sa), sin(h - sa)) * uReach);
  if (c < l && c < r) h += r2 < 0.5 ? ra : -ra;
  else if (l > r && l > c) h += ra;
  else if (r > l && r > c) h -= ra;
  h += (r1 - 0.5) * mix(0.10, 0.5, explorer);
  vec2 q = a.xy + vec2(cos(h), sin(h)) * 1.15;
  if (q.x < 2.0 || q.y < 2.0 || q.x > uField.x - 2.0 || q.y > uField.y - 2.0) {
    q = clamp(q, vec2(2.0), uField - 2.0);
    h += 2.2 + r2 * 1.9;
  }
  gl_FragColor = vec4(q, mod(h, 6.2831853), a.w);
}`,M=`
uniform sampler2D tAgents;
uniform vec2 uField;
void main() {
  vec4 a = texture2D(tAgents, position.xy);
  gl_Position = vec4(a.xy / uField * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}`,N=`
uniform float uAmount;
void main() { gl_FragColor = vec4(uAmount, 0.0, 0.0, 1.0); }`,P=`
attribute float aOn;
uniform vec2 uField;
varying float vOn;
void main() { vOn = aOn; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = aOn > 0.0 ? 22.0 : 0.0; }`,F=`
varying float vOn;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vOn * 1.5 * max(0.0, 1.0 - d * d), 0.0, 0.0, 1.0); }`,I=`
precision highp float;
uniform sampler2D tTrail, tLight;
uniform vec2 uField;
varying vec2 vUv;
void main() {
  vec2 e = 1.0 / uField;
  float s = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture2D(tTrail, vUv + vec2(float(x), float(y)) * e).r;
  float c = texture2D(tTrail, vUv).r;
  float v = mix(c, s / 9.0, 0.62) * 0.9;
  v *= 1.0 - 0.35 * min(1.0, texture2D(tLight, vUv).r);
  // slow history for the eye: veins that carry more for longer stand out
  float slow = mix(texture2D(tTrail, vUv).g, v, 0.05);
  gl_FragColor = vec4(v, slow, 0.0, 1.0);
}`,L=`
precision highp float;
uniform sampler2D tLight;
uniform vec4 uStroke;   // from, to (field px)
uniform float uOn, uRad, uFade;
uniform vec2 uField;
varying vec2 vUv;
void main() {
  float v = texture2D(tLight, vUv).r * uFade;
  if (uOn > 0.5) {
    vec2 p = vUv * uField, a = uStroke.xy, b = uStroke.zw - uStroke.xy;
    float t = clamp(dot(p - a, b) / max(dot(b, b), 1e-4), 0.0, 1.0);
    v = max(v, 1.0 - smoothstep(uRad * 0.55, uRad, length(p - a - b * t)));
  }
  gl_FragColor = vec4(v, 0.0, 0.0, 1.0);
}`,R=`
precision highp float;
uniform sampler2D tTrail, tLight;
uniform vec2 uField;
uniform float uTime, uPx;
varying vec2 vUv;
${A}
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
float body(vec2 uv) {
  vec2 t = texture2D(tTrail, uv).rg;
  return 1.0 - exp(-max(0.0, mix(t.r, t.g, 0.72) - 1.1) * 0.115);
}
void main() {
  vec2 e = 1.0 / uField, p = vUv * uField;
  float h = body(vUv);
  float hx = body(vUv + vec2(e.x, 0.0)) - body(vUv - vec2(e.x, 0.0));
  float hy = body(vUv + vec2(0.0, e.y)) - body(vUv - vec2(0.0, e.y));
  float sh = body(vUv + vec2(-3.0, 4.0) * e);
  vec3 n = normalize(vec3(-hx, -hy, 0.34));
  // agar: dark, wet, a little cloudy
  float cloud = vn(p * 0.012) * 0.6 + vn(p * 0.05) * 0.3 + vn(p * 0.6) * 0.1;
  vec2 q = vUv - vec2(0.64, 0.56);
  vec3 agar = mix(vec3(0.050, 0.056, 0.042), vec3(0.135, 0.140, 0.095), exp(-dot(q, q) * 3.2)) * (0.8 + 0.4 * cloud);
  agar *= 1.0 - 0.45 * smoothstep(0.1, 0.7, sh) * (1.0 - smoothstep(0.05, 0.4, h));
  // a thin film of slime left behind where it has searched
  float film = smoothstep(0.02, 0.9, texture2D(tTrail, vUv).g * 0.32);
  agar = mix(agar, vec3(0.27, 0.225, 0.075), film * 0.55);
  // veins: ochre at the edge, egg-yolk where they swell; the plasma inside pulses back and forth
  float pulse = 0.5 + 0.5 * sin(uTime * 2.1 + vn(p * 0.02) * 9.0);
  vec3 thin = vec3(0.62, 0.40, 0.07), mid = vec3(0.95, 0.70, 0.10), thick = vec3(1.0, 0.90, 0.36);
  vec3 vein = h < 0.5 ? mix(thin, mid, h * 2.0) : mix(mid, thick, h * 2.0 - 1.0);
  float lit = max(0.0, dot(n, normalize(vec3(-0.5, 0.65, 0.6))));
  vein *= 0.42 + 0.72 * lit + 0.10 * pulse * h;
  float spec = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.5, 1.0)))), 42.0);
  vein += vec3(1.0, 0.97, 0.82) * spec * 0.55 * smoothstep(0.2, 0.6, h);
  vec3 col = mix(agar, vein, smoothstep(0.05, 0.26, h));
  // light on the dish
  float li = texture2D(tLight, vUv).r;
  col += vec3(0.60, 0.70, 0.86) * li * (0.30 + 0.10 * cloud) * (1.0 - 0.5 * h);
  col += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`,z=`
attribute float aOn;
attribute float aSeed;
uniform float uSize;
varying float vOn;
varying float vSeed;
void main() { vOn = aOn; vSeed = aSeed; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = aOn > 0.0 ? uSize * (1.0 + 0.6 * (1.0 - aOn)) : 0.0; }`,B=`
varying float vOn;
varying float vSeed;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float a = vSeed * 6.28;
  p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
  vec2 q = p * vec2(1.35, 1.95 + 0.25 * sin(vSeed * 40.0));
  float d = length(q) + 0.05 * sin(atan(q.y, q.x) * 5.0 + vSeed * 20.0);
  float shape = 1.0 - smoothstep(0.86, 0.95, d);
  float shadow = 1.0 - smoothstep(0.6, 1.25, length(q - vec2(0.12, 0.2)));
  float crease = exp(-pow(q.y * 9.0 - 0.8 * sin(q.x * 2.0), 2.0)) * (1.0 - smoothstep(0.5, 0.8, abs(q.x)));
  vec3 c = mix(vec3(0.97, 0.91, 0.77), vec3(0.80, 0.68, 0.47), smoothstep(0.2, 0.95, d));
  c = mix(c, vec3(0.70, 0.56, 0.36), crease * 0.32);
  float al = max(shape, shadow * 0.55) * vOn;
  gl_FragColor = vec4(mix(vec3(0.02), c, shape), al);
}`,V=n(),H=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,U=H?300:500,W=64,G=[{value:`tokyo`,label:`东京圈`},{value:`ring`,label:`圆环`},{value:`scatter`,label:`散落`}],K={tokyo:`燕麦按东京周边 36 座城市的位置摆好。2010 年，真正的黏菌这样长出过一张和铁路网很像的图`,ring:`十二片围一圈，正中再放一片：看它选环线、辐条，还是都要一点`,scatter:`随便撒了一把，每次都不一样`},q=[{value:`fine`,label:`细密`,reach:8},{value:`mid`,label:`适中`,reach:13},{value:`wide`,label:`疏阔`,reach:21}],J=[[139.76,35.68,`东京`],[139.62,35.46,`横滨`],[140.12,35.61,`千叶`],[139.62,35.91,`大宫`],[139.34,35.66,`八王子`],[139.44,35.54],[139.36,35.44],[139.16,35.26,`小田原`],[139.35,35.33],[139.49,35.34],[139.67,35.28,`横须贺`],[139.49,35.91],[139.39,36.15,`熊谷`],[139.01,36.32,`高崎`],[139.06,36.39],[139.88,36.56,`宇都宫`],[139.8,36.31],[139.7,36.19],[140.08,36.08],[140.47,36.37,`水户`],[140.2,36.08],[139.97,35.86],[140.32,35.78,`成田`],[140.83,35.73,`铫子`],[140.37,35.56],[140.29,35.43],[139.93,35.38],[140.25,35.15],[139.87,35,`馆山`],[139.28,35.79],[138.94,35.61],[138.57,35.66,`甲府`],[138.93,35.31],[139.07,35.1],[140.65,36.6,`日立`],[139.55,35.7]];function Y(e,t){let n=window.innerWidth/window.innerHeight,r=E?.42:H?.45*Math.min(1,n/.6):.395,i=E||H?.5:.655,a=E?.5:H?.63:.535;return H?[i-.02+e*.4,a+t*.43*n]:[i+e*r/n,a+t*r]}function X(e){let t=(e,t)=>{let[n,r]=Y(e,t);return{x:n,y:r,seed:Math.random(),on:0,to:1,extra:!1}};if(e===`tokyo`){let e=J.map(([e,t,n])=>({x:(e-139.7)/1.02*.9,y:(t-35.82)/.86,name:n}));return{flakes:e.map(e=>t(e.x,e.y)),cities:e.flatMap(e=>e.name?[{u:Y(e.x,e.y)[0],v:Y(e.x,e.y)[1],name:e.name}]:[])}}if(e===`ring`)return{flakes:[t(0,0),...Array.from({length:12},(e,n)=>t(Math.cos(n/12*Math.PI*2)*.92,Math.sin(n/12*Math.PI*2)*.92))],cities:[]};let n=[];for(let e=0;e<900&&n.length<20;e++){let e=t((Math.random()*2-1)*(H?.95:1.1),Math.random()*2-1);n.every(t=>Math.hypot((t.x-e.x)*(window.innerWidth/window.innerHeight),t.y-e.y)>.13)&&n.push(e)}return{flakes:n,cities:[]}}function Z({ctl:e}){let t=_(e=>e.gl),n=_(e=>e.size),r=_(e=>e.viewport.dpr),i=(0,O.useMemo)(()=>{let e=H?1:Math.min(.72,1040/window.innerWidth),t=Math.round(window.innerWidth*e),n=Math.round(window.innerHeight*e),r=(e,t,n,r)=>new y(e,t,{type:n,minFilter:r,magFilter:r,depthBuffer:!1,generateMipmaps:!1}),i=[0,1].map(()=>r(U,U,C,c)),_=[0,1].map(()=>r(t,n,h,m)),w=[0,1].map(()=>r(t>>1,n>>1,h,m)),T=new o(t,n),E=new a(new Float32Array(256),W,1,p,C),D=e=>Object.fromEntries(Object.entries(e).map(([e,t])=>[e,{value:t}])),O=(e,t,n,r={})=>new v({vertexShader:e,fragmentShader:t,uniforms:D(n),depthTest:!1,depthWrite:!1,toneMapped:!1,...r}),A={transparent:!0,blending:5,blendSrc:201,blendDst:201},V={agent:O(k,j,{tAgents:null,tTrail:null,tLight:null,tFood:E,uField:T,uTick:0,uReach:13,uCount:1,uReset:0,uArea:new b}),deposit:O(M,N,{tAgents:null,uField:T,uAmount:1},A),scent:O(P,F,{uField:T},A),spread:O(k,I,{tTrail:null,tLight:null,uField:T}),light:O(k,L,{tLight:null,uStroke:new b,uOn:0,uRad:H?34:46,uFade:1,uField:T}),show:O(k,R,{tTrail:null,tLight:null,uField:T,uTime:0,uPx:1}),flake:O(z,B,{uSize:20},{transparent:!0})},G=new s;G.setAttribute(`position`,new g([-1,-1,0,3,-1,0,-1,3,0],3)),G.setAttribute(`uv`,new g([0,0,2,0,0,2],2));let K=new s,q=new Float32Array(U*U*3);for(let e=0;e<U*U;e++)q[e*3]=(e%U+.5)/U,q[e*3+1]=(Math.floor(e/U)+.5)/U;K.setAttribute(`position`,new d(q,3));let J=new s;J.setAttribute(`position`,new d(new Float32Array(192),3).setUsage(x)),J.setAttribute(`aOn`,new d(new Float32Array(W),1).setUsage(x)),J.setAttribute(`aSeed`,new d(new Float32Array(W),1).setUsage(x));let Y=e=>{e.frustumCulled=!1;let t=new S;return t.add(e),t},X=new u(G,V.show);return{W:t,H:n,agents:i,trail:_,light:w,food:E,M:V,tri:G,pts:K,fg:J,quad:X,sQuad:Y(X),sDep:Y(new f(K,V.deposit)),sScent:Y(new f(J,V.scent)),sFlake:Y(new f(J,V.flake)),cam:new l,reset:-1,tick:0,ready:!1,idle:0}},[]);return(0,O.useEffect)(()=>{let e=!1,n=new S;(e=>n.add(new u(i.tri,e)))(i.M.show),n.add(new f(i.fg,i.M.flake));let r=new S;for(let e of[i.M.agent,i.M.spread,i.M.light])r.add(new u(i.tri,e));r.add(new f(i.pts,i.M.deposit),new f(i.fg,i.M.scent));let a=t.getRenderTarget(),o=[t.compileAsync(n,i.cam)];return t.setRenderTarget(i.trail[0]),o.push(t.compileAsync(r,i.cam)),t.setRenderTarget(a),Promise.all(o).catch(()=>{}).then(()=>{e||(i.ready=!0)}),()=>{e=!0}},[t,i]),(0,O.useEffect)(()=>()=>{[...i.agents,...i.trail,...i.light,i.food,i.tri,i.pts,i.fg,...Object.values(i.M)].forEach(e=>e.dispose())},[i]),w((a,o)=>{if(!i.ready)return;let s=Math.min(o,1/20),{M:c}=i,l=(e,n)=>{i.quad.material=e,t.setRenderTarget(n),t.render(i.sQuad,i.cam)},u=e.flakes;for(let e of u)e.on+=Math.sign(e.to-e.on)*Math.min(Math.abs(e.to-e.on),s*2.6);for(let e=u.length-1;e>=0;e--)u[e].to===0&&u[e].on<=0&&u.splice(e,1);let d=u.filter(e=>e.to>0),f=i.food.image.data;d.forEach((e,t)=>{f[t*4]=e.x,f[t*4+1]=e.y}),i.food.needsUpdate=!0;let{position:p,aOn:m,aSeed:h}=i.fg.attributes;for(let e=0;e<W;e++){let t=u[e];m.setX(e,t?t.on:0),t&&(p.setXYZ(e,t.x,t.y,0),h.setX(e,t.seed))}for(let e of[p,m,h])e.needsUpdate=!0;let g=t.autoClear;t.autoClear=!1;let _=e.stroke;c.light.uniforms.tLight.value=i.light[0].texture,c.light.uniforms.uOn.value=+!!_.on,c.light.uniforms.uFade.value=Math.exp(-s/7),c.light.uniforms.uStroke.value.set(_.x0*i.W,_.y0*i.H,_.x1*i.W,_.y1*i.H),_.x0=_.x1,_.y0=_.y1,l(c.light,i.light[1]),i.light.reverse();let v=i.reset!==e.reset;i.reset=e.reset;let y=v&&E?900:v?1:3;for(let n=0;n<y;n++){i.tick++;let r=c.agent.uniforms;r.tAgents.value=i.agents[0].texture,r.tTrail.value=i.trail[0].texture,r.tLight.value=i.light[0].texture,r.uTick.value=i.tick,r.uReach.value=e.reach*(i.H/640);let[a,o]=Y(0,0),[s,u]=Y(1.06,1.06);r.uArea.value.set(a*i.W,o*i.H,(s-a)*i.W,(u-o)*i.H),r.uCount.value=Math.max(1,d.length),r.uReset.value=v&&n===0?1:0,l(c.agent,i.agents[1]),i.agents.reverse(),t.setRenderTarget(i.trail[0]),v&&n===0&&t.clear(!0,!1,!1),c.deposit.uniforms.tAgents.value=i.agents[0].texture,c.deposit.uniforms.uAmount.value=H?1.5:1,t.render(i.sDep,i.cam),t.render(i.sScent,i.cam),c.spread.uniforms.tTrail.value=i.trail[0].texture,c.spread.uniforms.tLight.value=i.light[0].texture,l(c.spread,i.trail[1]),i.trail.reverse()}if(c.show.uniforms.tTrail.value=i.trail[0].texture,c.show.uniforms.tLight.value=i.light[0].texture,c.show.uniforms.uTime.value+=s,c.flake.uniforms.uSize.value=(H?18:24)*r*Math.max(.8,Math.min(1.2,n.height/900)),l(c.show,null),t.render(i.sFlake,i.cam),t.autoClear=g,i.idle+=s,i.idle>8&&!E){i.idle=0;let[t,n]=Y((Math.random()*2-1)*1.05,Math.random()*2-1);u.every(e=>Math.hypot(e.x-t,e.y-n)>.07)&&e.drop(t,n,!0)}},1),null}function Q(){let[e,t]=(0,O.useState)(`tokyo`),[n,a]=(0,O.useState)(`mid`),[o,s]=(0,O.useState)(`food`),[c,l]=(0,O.useState)([]),u=(0,O.useMemo)(()=>{let e={flakes:[],reset:0,reach:13,tool:`food`,stroke:{on:!1,x0:0,y0:0,x1:0,y1:0},drop:(t,n,r)=>{let i=e.flakes.filter(e=>e.extra&&e.to>0);i.length>7&&(i[0].to=0),e.flakes.length<W&&e.flakes.push({x:t,y:n,seed:Math.random(),on:0,to:1,extra:r})}};return e},[]),d=e=>{let n=X(e);u.flakes=n.flakes,u.reset++,l(n.cities),t(e)};(0,O.useEffect)(()=>{d(`tokyo`)},[]);let f=e=>[e.clientX/window.innerWidth,1-e.clientY/window.innerHeight],p=(0,O.useRef)(null);return(0,V.jsxs)(`div`,{className:`stage sli sli-${o}`,onPointerDown:e=>{if(e.target.closest(`.dock`))return;p.current={id:e.pointerId,x:e.clientX,y:e.clientY},e.currentTarget.setPointerCapture(e.pointerId);let[t,n]=f(e);o===`light`?u.stroke={on:!0,x0:t,y0:n,x1:t,y1:n}:u.drop(t,n,!0)},onPointerMove:e=>{let t=p.current;if(t?.id!==e.pointerId)return;let[n,r]=f(e);o===`light`?(u.stroke.x1=n,u.stroke.y1=r):Math.hypot(e.clientX-t.x,e.clientY-t.y)>70&&(t.x=e.clientX,t.y=e.clientY,u.drop(n,r,!0))},onPointerUp:()=>{p.current=null,u.stroke.on=!1},onPointerCancel:()=>{p.current=null,u.stroke.on=!1},children:[(0,V.jsx)(`style`,{children:$}),(0,V.jsx)(T,{linear:!0,flat:!0,dpr:[1,2],gl:{antialias:!1,alpha:!1},children:(0,V.jsx)(Z,{ctl:u})}),(0,V.jsxs)(`div`,{className:`overlay`,children:[!E&&(0,V.jsx)(r,{children:e===`tokyo`&&c.map((e,t)=>(0,V.jsx)(i.span,{className:`sli-city`,style:{left:`${e.u*100}%`,top:`${(1-e.v)*100}%`},initial:{opacity:0},animate:{opacity:1},exit:{opacity:0},transition:{delay:.6+t*.04,duration:.5},children:e.name},e.name))}),(0,V.jsxs)(i.div,{className:`hero-copy`,initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.8,delay:.15,ease:[.23,1,.32,1]},children:[(0,V.jsx)(`div`,{className:`scrim`}),(0,V.jsxs)(`h1`,{children:[`没有大脑，`,(0,V.jsx)(`br`,{}),`也能修好路网`]}),(0,V.jsxs)(`p`,{className:`sli-text`,children:[(U*U).toLocaleString(),` 个颗粒各走各的，只会做一件事：闻到哪边味道浓，就往哪边拐一点。走的人多的路越来越粗，没人走的自己消失。`]}),(0,V.jsx)(`div`,{className:`sli-note`,children:(0,V.jsx)(r,{mode:`popLayout`,initial:!1,children:(0,V.jsx)(i.p,{initial:{opacity:0,y:6,filter:`blur(4px)`},animate:{opacity:1,y:0,filter:`blur(0px)`},exit:{opacity:0,y:-6,filter:`blur(4px)`},transition:{duration:.35,ease:[.23,1,.32,1]},children:K[e]},e)})})]}),(0,V.jsxs)(`div`,{className:`dock`,children:[(0,V.jsx)(D,{items:G,value:e,onChange:d}),(0,V.jsx)(`span`,{className:`dock-sep`}),(0,V.jsx)(D,{items:[{value:`food`,label:`放燕麦`},{value:`light`,label:`照光`}],value:o,onChange:s}),(0,V.jsx)(`span`,{className:`dock-sep sli-wide`}),(0,V.jsx)(`span`,{className:`sli-wide`,children:(0,V.jsx)(D,{items:q,value:n,onChange:e=>{u.reach=q.find(t=>t.value===e).reach,a(e)}})})]}),(0,V.jsx)(`p`,{className:`hint`,children:o===`food`?`点一下放一片燕麦`:`按住拖动，光会把它赶开`})]})]})}var $=`
.sli { background: #14140c; touch-action: none; }
.sli-food { cursor: copy; }
.sli-light { cursor: crosshair; }
.sli canvas { display: block; }
.sli .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.sli .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.sli .scrim { --soft-bg: #14150e; }
.sli-note { min-height: 64px; }
.sli-note p { margin-top: 18px; font-size: 13.5px; line-height: 1.6; color: #f0d07a; }
.sli-city { position: absolute; transform: translate(12px, -50%); padding: 3px 6px; border-radius: 5px; font: 500 12px/1 var(--sans); color: #fdf6df; background: rgba(16, 16, 9, .62); pointer-events: none !important; white-space: nowrap; }
.sli .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: rgba(16,16,9,.7); }
.sli-wide { display: inline-flex; }
@media (max-width: 760px) {
  .sli .hero-copy h1 { font-size: 28px; }
  .sli .hero-copy h1 br, .sli-text { display: none; }
  .sli-note p { margin-top: 10px; font-size: 13px; }
  .sli-wide { display: none !important; }
  .sli-city { font-size: 11px; transform: translate(9px, -50%); }
  .sli .dock .seg { padding: 0 11px; flex: none; }
}
`;export{Q as default};