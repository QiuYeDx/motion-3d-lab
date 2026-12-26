import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{t as i}from"./use-motion-value-C8St-fsU.js";import{r as a}from"./index-BFwfr_Xp.js";import{B as o,Dn as s,E as c,Ft as l,O as u,On as d,Ot as f,P as p,Qt as m,T as h,Tt as g,Xt as _,_t as v,dn as y,et as b,h as x,in as S,jn as C,kn as w,rn as T,tt as E,u as D}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as O}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as k}from"./iso-CZs2huui.js";import{t as A}from"./Seg-CSJd-HoZ.js";import{t as j}from"./BigLabel-BNXVzJj7.js";import{o as M}from"./orbitalModel-D56E-Xdz.js";var N=e(t(),1),P=1.18,F=2.36,I=1.7,L=2048,R=[{to:1.239,name:`D 环`,say:`薄得几乎看不见，再往里就是大气了`},{to:1.527,name:`C 环`,say:`像一层纱，隔着它能看见土星`},{to:1.951,name:`B 环`,say:`最亮也最密，光都透不过去`},{to:2.027,name:`卡西尼缝`,say:`三百多年前就被看见了，里面其实还有一点冰`},{to:2.209,name:`A 环`,say:`外圈这道亮环，边缘齐得像裁过`},{to:2.219,name:`恩克缝`,say:`小卫星“潘”住在这道缝里，缝就是它扫出来的`},{to:2.272,name:`A 环外缘`,say:`再往外就散了`},{to:2.33,name:`F 环`,say:`细细一根，被两颗小卫星夹着走`}],z=e=>R.find(t=>e<t.to)??R[R.length-1],B=e=>{let t=t=>{let n=Math.sin(t*127.1+e*311.7)*43758.5453;return n-Math.floor(n)};return e=>{let n=Math.floor(e),r=e-n,i=r*r*(3-2*r);return t(n)*(1-i)+t(n+1)*i}},V=B(1),H=B(2),ee=B(3),U=e=>.5*V(e*42)+.3*H(e*130)+.2*ee(e*390),W=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function G(e){let t=U(e);return e<1.239?.012*W(1.16,1.23,e)*(.4+t):e<1.527?(.06+.16*W(1.24,1.52,e))*(.35+1.3*t)+(Math.abs(e-1.293)<.004||Math.abs(e-1.45)<.006?.3:0):e<1.951?(.75+1.2*W(1.53,1.68,e))*(.38+1.25*t)*W(1.527,1.533,e):e<2.027?.1*(.3+1.2*t)*W(1.957,1.966,e)+.02:e<2.272?Math.abs(e-2.214)<.0052||Math.abs(e-2.2655)<.0016?.004:(.72-.25*W(2.03,2.13,e))*(.62+.72*t)*W(2.027,2.031,e):.35*Math.exp(-(((e-2.326)/.005)**2))}function te(){let e=new Float32Array(L*4);for(let t=0;t<L;t++){let n=P+(t+.5)/L*1.18,r=G(n),i=U(n+7),a;if(n<1.527)a=[.42,.37,.32];else if(n<1.951){let e=W(1.53,1.75,n);a=[.74+.22*e,.6+.24*e,.43+.25*e]}else a=n<2.027?[.5,.46,.42]:n<2.3?[.74,.68,.6]:[.8,.78,.76];let o=.78+.42*i;e.set([r,a[0]*o,a[1]*o,a[2]*o],t*4)}return e}function ne(e,t){let n=new Float64Array(2049);for(let e=0;e<L;e++){let t=P+(e+.5)/L*1.18;n[e+1]=n[e]+t*(1-Math.exp(-1.5*G(t)))}let r=new Float32Array(e);for(let i=0;i<e;i++){let a=(i+t())/e*n[L],o=0,s=L;for(;s-o>1;){let e=o+s>>1;n[e]<=a?o=e:s=e}r[i]=P+(o+(a-n[o])/(n[s]-n[o]||1))/L*1.18}return r}var K=`
#define R_IN ${P.toFixed(3)}
#define R_OUT ${F.toFixed(3)}
#define GM ${I.toFixed(3)}
uniform sampler2D tRing;
vec4 ringAt(float r) { return textureLod(tRing, vec2((r - R_IN) / (R_OUT - R_IN), 0.5), 0.0) * step(R_IN, r) * step(r, R_OUT); }
`,re=`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,ie=`
#define GM ${I.toFixed(3)}
uniform sampler2D tHome;
varying vec2 vUv;
void main() {
  vec4 h = textureLod(tHome, vUv, 0.0);
  float v = sqrt(GM / h.x), c = cos(h.y), s = sin(h.y);
  gl_FragColor = vec4(c * h.x, -s * h.x, -s * v, -c * v);
}`,ae=`
#define GM ${I.toFixed(3)}
uniform sampler2D tState, tHome;
uniform vec4 uMoon[4];     // x, z, GM of the moon, softening
uniform float uDt, uHeal;
varying vec2 vUv;
void main() {
  vec4 s = textureLod(tState, vUv, 0.0);
  float home = textureLod(tHome, vUv, 0.0).x;
  // drift – kick – drift keeps orbits closed for hours
  vec2 p = s.xy + s.zw * uDt * 0.5;
  float r = length(p);
  vec2 a = -GM * p / (r * r * r);
  for (int k = 0; k < 4; k++) {
    vec2 d = p - uMoon[k].xy;
    float q = dot(d, d) + uMoon[k].w * uMoon[k].w;
    a -= uMoon[k].z * d / (q * sqrt(q));
  }
  vec2 v = s.zw + a * uDt;
  // neighbours bumping into each other wear down whatever is not a circle
  vec2 e = p / r, t = vec2(e.y, -e.x);
  float vr = dot(v, e), vt = dot(v, t), vc = sqrt(GM / r);
  float k = 1.0 - exp(-uDt * 0.30);
  // with no moon about, every grain slowly finds its way back to where it started
  float want = uHeal * clamp((home - r) * 0.9, -0.12, 0.12);
  vr += (want - vr) * mix(k, 1.0 - exp(-uDt * 1.6), uHeal);
  vt += (vc - vt) * mix(k, 1.0 - exp(-uDt * 1.6), uHeal);
  v = e * vr + t * vt;
  p += v * uDt * 0.5;
  // whatever is thrown into the planet or far away starts again from home
  r = length(p);
  if (r < 1.04 || r > 3.6) {
    float an = atan(-p.y, p.x), c = cos(an), sn = sin(an), vv = sqrt(GM / home);
    p = vec2(c, -sn) * home;
    v = vec2(-sn, -c) * vv;
  }
  gl_FragColor = vec4(p, v);
}`,q=`
uniform vec3 uSun;
#define SQ 1.1086
/** 1 in sunlight, 0 behind the (slightly flattened) planet */
float sunlit(vec3 p) {
  vec3 q = p * vec3(1.0, SQ, 1.0), s = normalize(uSun * vec3(1.0, SQ, 1.0));
  float along = dot(q, s);
  float d = length(q - s * along);
  return along > 0.0 ? 1.0 : smoothstep(0.985, 1.012, d);
}`,oe=`
${K}
${q}
uniform sampler2D tState, tHome;
uniform float uPx, uSize, uMin;
varying vec3 vCol;
varying float vA, vBig;
varying vec3 vL;
void main() {
  vec4 s = textureLod(tState, position.xy, 0.0);
  vec4 h = textureLod(tHome, position.xy, 0.0);
  float thick = 0.0035;
  vec3 p = vec3(s.x, (h.z - 0.5) * thick * (0.4 + h.w), s.y);
  vec4 ring = ringAt(h.x);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float sz = uSize * (0.45 + 1.3 * h.w * h.w * h.w) * uPx / -mv.z;
  float want = max(sz, uMin);
  vA = min(1.0, (sz * sz) / (want * want));
  gl_PointSize = min(want, 46.0) + step(3.0, want);
  vBig = smoothstep(4.0, 7.0, want);
  gl_Position = projectionMatrix * mv;
  vec3 V = normalize(cameraPosition - p);
  float lit = sunlit(p);
  // on the sunny face light comes back; on the other it has to get through, so dense rings turn dark
  float same = step(0.0, V.y * uSun.y);
  float t = ring.x;
  float through = exp(-t * 1.3) * (0.35 + 1.1 * min(1.0, t * 5.0));
  float ahead = pow(max(0.0, dot(-V, uSun)), 6.0);
  float dust = exp(-t * 3.0);
  float b = mix(through * 0.62, 0.10 + 0.62 * (1.0 - exp(-t * 1.25)), same) + ahead * dust * 1.5;
  vCol = ring.yzw * ring.yzw * 1.25 * b * (0.82 + 0.4 * h.z) * (0.022 + lit);
  // planetshine on the part that lies in shadow or close in
  vCol += ring.yzw * vec3(0.9, 0.75, 0.5) * 0.02 * smoothstep(2.4, 1.2, length(p));
  vL = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
  if (h.x > 2.29) vA *= 0.9;
}`,se=`
varying vec3 vCol;
varying float vA, vBig;
varying vec3 vL;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  q.y = -q.y;
  float d = dot(q, q);
  if (d > 1.0) discard;
  // up close each point is a lump of ice with its own day side
  vec3 n = vec3(q, sqrt(1.0 - d));
  float s = mix(1.0, 0.12 + 1.15 * max(0.0, dot(n, vL)), vBig);
  float a = vA * mix(1.0, 1.0 - smoothstep(0.80, 1.0, d), vBig);
  vec3 c = vCol * s;
  c = pow(1.0 - exp(-c * 1.45), vec3(0.4545));
  gl_FragColor = vec4(c, a);
}`,ce=`
varying vec3 vP, vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  vN = normalize(position * vec3(1.0, 1.1086, 1.0));
  gl_Position = projectionMatrix * viewMatrix * w;
}`,le=`
${K}
${q}
uniform float uTime;
varying vec3 vP, vN;
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float ns(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  float lat = asin(clamp(N.y, -1.0, 1.0)), lon = atan(N.z, N.x);
  // soft bands, each drifting at its own speed; three-fold seams avoided by using cos/sin of longitude
  float wob = ns(vec2(cos(lon) * 3.0 + lat * 14.0, sin(lon) * 3.0 + uTime * 0.02)) - 0.5;
  float l = lat + wob * 0.018;
  float b = 0.5 + 0.22 * sin(l * 9.0 + 0.6) + 0.14 * sin(l * 23.0 + 1.7) + 0.09 * sin(l * 51.0) + 0.05 * sin(l * 97.0 + 0.4);
  vec3 c = mix(vec3(0.60, 0.42, 0.22), vec3(0.96, 0.80, 0.53), smoothstep(0.1, 0.9, b));
  c = mix(c, vec3(0.98, 0.88, 0.66), 0.55 * exp(-pow(lat * 5.5, 2.0)));
  c = mix(c, vec3(0.55, 0.56, 0.50), 0.55 * smoothstep(0.85, 1.35, abs(lat)));
  // the six-sided jet stream round the north pole
  float pr = 1.5708 - lat, hx = cos(mod(lon + uTime * 0.05, 1.0472) - 0.5236);
  float edge = pr * hx / 0.2;
  c = mix(c, c * vec3(0.70, 0.62, 0.50), smoothstep(1.06, 0.98, edge) * 0.6);
  c *= 1.0 - 0.35 * exp(-pow((edge - 1.0) * 11.0, 2.0)) * step(0.0, lat);
  float nl = dot(N, uSun);
  float day = smoothstep(-0.05, 0.22, nl) * (0.25 + 0.75 * max(nl, 0.0));
  // stripes of shadow the rings throw on it
  float t = -vP.y / uSun.y;
  float sh = 1.0;
  if (t > 0.0) {
    float r = length((vP + uSun * t).xz);
    sh = exp(-ringAt(r).x * 1.6);
  }
  float nv = max(dot(N, V), 0.0);
  vec3 col = c * day * sh * (0.35 + 0.65 * pow(nv, 0.45)) * 1.25;
  // light scattered back from the rings keeps the night side from being quite black
  col += c * vec3(0.55, 0.52, 0.48) * 0.030 * smoothstep(0.75, 0.0, abs(lat)) * (0.3 + 0.7 * nv);
  // sunlight bent round the edge when we look from behind
  float rim = pow(1.0 - nv, 5.0);
  col += vec3(1.0, 0.72, 0.42) * rim * smoothstep(-0.35, 0.25, nl) * (0.10 + 1.4 * pow(max(0.0, dot(-V, uSun)), 4.0));
  col = pow(1.0 - exp(-col * 1.45), vec3(0.4545));
  col += (h1(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`,J=n(),Y=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760,X=Y?380:620,Z=X*X,Q=new d(-.72,.36,.52).normalize(),ue=[{value:`far`,label:`俯瞰`},{value:`skim`,label:Y?`贴环`:`贴着环飞`},{value:`back`,label:`背光`},{value:`moon`,label:Y?`跟卫星`:`跟着卫星`}],de={far:[`土星环`,`宽得能并排摆下五个地球，厚度却只有几十米`],skim:[`贴着环飞`,`凑近了才看出来，环是一颗颗分开的冰`],back:[`从背后看`,`太阳在土星那一边：密的环变暗，稀薄的反而亮起来`],moon:[`跟着卫星`,`里侧的冰跑得比它快，外侧的比它慢，中间被它扫出一条空道`]},$=e=>3*I*((e?.075:.042)/2)**3,fe=e=>Math.sqrt(I/e**3);function pe({ctl:e,onHover:t,onMoons:n}){let r=x(e=>e.gl),i=(0,N.useRef)([]),a=(0,N.useRef)(null),p=(0,N.useMemo)(()=>{let e=M(11),t=ne(Z,e),n=new Float32Array(Z*4);for(let n=Z-1;n>0;n--){let r=Math.floor(e()*(n+1)),i=t[n];t[n]=t[r],t[r]=i}for(let r=0;r<Z;r++)n.set([t[r],e()*Math.PI*2,e(),e()],r*4);let r=new o(n,X,X,_,E);r.needsUpdate=!0;let i=new o(te(),L,1,_,E);i.minFilter=i.magFilter=v,i.needsUpdate=!0;let a=e=>Object.fromEntries(Object.entries(e).map(([e,t])=>[e,{value:t}])),s=(e,t)=>new S({vertexShader:re,fragmentShader:e,uniforms:a(t),depthTest:!1,depthWrite:!1}),p=s(ie,{tHome:r}),g=s(ae,{tState:null,tHome:r,uMoon:Array.from({length:4},()=>new w(9,9,0,1)),uDt:0,uHeal:0}),x=new S({vertexShader:oe,fragmentShader:se,uniforms:a({tState:null,tHome:r,tRing:i,uSun:Q,uPx:1,uSize:Y?.0068:.0047,uMin:1}),transparent:!0,depthWrite:!1}),D=new S({vertexShader:ce,fragmentShader:le,uniforms:a({tRing:i,uSun:Q,uTime:0})}),O=new c,k=new Float32Array(Z*3);for(let e=0;e<Z;e++)k[e*3]=(e%X+.5)/X,k[e*3+1]=(Math.floor(e/X)+.5)/X;O.setAttribute(`position`,new h(k,3));let A=()=>new C(X,X,{type:E,minFilter:l,magFilter:l,depthBuffer:!1}),j=new c;j.setAttribute(`position`,new b([-1,-1,0,3,-1,0,-1,3,0],3)),j.setAttribute(`uv`,new b([0,0,2,0,0,2],2));let N=new f(j,p);N.frustumCulled=!1;let P=new y(1,56,40),F=P.attributes.position,I=new d;for(let e=0;e<F.count;e++){I.fromBufferAttribute(F,e);let t=1+.09*Math.sin(I.x*3.1+1)*Math.sin(I.y*3.7+I.z*2)+.035*Math.sin(I.z*7+I.x*5)*Math.sin(I.y*6+2);F.setXYZ(e,I.x*t*1.12,I.y*t*.86,I.z*t)}P.computeVertexNormals();let R=new Float32Array(7800),z=new Float32Array(7800);for(let t=0;t<2600;t++){let n=e()*2-1,r=e()*Math.PI*2,i=Math.sqrt(1-n*n);R.set([Math.cos(r)*i*60,n*60,Math.sin(r)*i*60],t*3);let a=.12+.88*e()**7;z.set(e()<.3?[a,a*.86,a*.7]:[a*.82,a*.9,a],t*3)}let B=new c;return B.setAttribute(`position`,new h(R,3)),B.setAttribute(`color`,new h(z,3)),{home:r,ring:i,seed:p,move:g,grain:x,planet:D,pts:O,tri:j,rock:P,stars:B,quad:N,scene:new T().add(N),flat:new u,a:A(),b:A(),started:!1,t:0,heal:0,cam:{az:.5,el:.36,d:11,at:new d,init:!1},ray:new m,v:new d,hover:null,n:-1}},[]);return(0,N.useEffect)(()=>()=>[p.home,p.ring,p.seed,p.move,p.grain,p.planet,p.pts,p.tri,p.rock,p.stars,p.a,p.b].forEach(e=>e.dispose()),[p]),D((o,c)=>{let l=Math.min(c,1/30),u=r.getRenderTarget(),f=e=>{p.quad.material=e,r.setRenderTarget(p.b),r.render(p.scene,p.flat),[p.a,p.b]=[p.b,p.a]},m=p.move.uniforms,h=t=>{e.moons.forEach(e=>{e.on+=Math.sign(e.to-e.on)*Math.min(Math.abs(e.to-e.on),t*.7),e.a+=fe(e.r)*t});for(let t=0;t<4;t++){let n=e.moons[t];n?m.uMoon.value[t].set(Math.cos(n.a)*n.r,-Math.sin(n.a)*n.r,n.m*n.on,n.r*Math.cbrt(n.m/(3*I))*.38):m.uMoon.value[t].set(9,9,0,1)}m.uDt.value=t,m.uHeal.value=p.heal,m.tState.value=p.a.texture,f(p.move)};if(!p.started&&(p.started=!0,f(p.seed),k))for(let e=0;e<1500;e++)h(1/60);let _=!e.moons.some(e=>e.to>0);p.heal+=(+!!_-p.heal)*(1-Math.exp(-l*1.5)),k||(p.t+=l,h(l/2),h(l/2));for(let t=e.moons.length-1;t>=0;t--)e.moons[t].to===0&&e.moons[t].on<=0&&e.moons.splice(t,1);r.setRenderTarget(u),p.grain.uniforms.tState.value=p.a.texture,p.planet.uniforms.uTime.value=p.t;let v=o.camera,{width:y,height:b}=o.size,x=y<760,S=p.cam,C=y/b,w=Math.max(1,(x?.98:1.5)/C),T=e.moons.find(e=>e.to>0),E=Math.atan2(Q.x,Q.z),D=0,O=0,A=0,j=p.v.set(0,0,0),M=k?`far`:e.view;M===`far`?(D=E+.95+p.t*.02,O=.4,A=(k?7.6:8.3)*w):M===`skim`?(D=E+1.25+p.t*.045,O=.075,j.set(Math.sin(D)*1.95,0,Math.cos(D)*1.95),A=1.15*(x?1.5:1),D+=.55):M===`back`?(D=E+Math.PI+.42+Math.sin(p.t*.1)*.16,O=-.24,A=8.2*w):T&&(j.set(Math.cos(T.a)*T.r,0,-Math.sin(T.a)*T.r),D=Math.atan2(j.x,j.z)-.75,O=.52,A=1.15*(x?1.5:1)),D+=e.spin.get(),O=g.clamp(O+e.tilt.get(),-1.35,1.35),A*=e.zoom.get();let N=S.init&&!k?1-Math.exp(-l*2.6):1;S.init=!0,S.az+=Math.atan2(Math.sin(D-S.az),Math.cos(D-S.az))*N,S.el+=(O-S.el)*N,S.d*=(A/S.d)**+N,S.at.lerp(j,M===`moon`?1-Math.exp(-l*7):N),v.position.set(Math.sin(S.az)*Math.cos(S.el)*S.d,Math.sin(S.el)*S.d,Math.cos(S.az)*Math.cos(S.el)*S.d).add(S.at);let P=v.position.length();P<1.5&&v.position.multiplyScalar(1.5/P),v.lookAt(S.at),v.setViewOffset(y,b,0,k?0:b*(x?.08:.045),y,b),v.updateMatrixWorld();let F=b*o.viewport.dpr/(2*Math.tan(g.degToRad(v.fov/2)));p.grain.uniforms.uPx.value=F,p.grain.uniforms.uMin.value=o.viewport.dpr*1.5;let L=e=>{p.ray.setFromCamera(new s(e.x,e.y),v);let{origin:t,direction:n}=p.ray.ray,r=-t.y/n.y;if(!(r>0))return null;let i=t.clone().addScaledVector(n,r),a=new d(1,1.1086,1),o=t.clone().multiply(a),c=n.clone().multiply(a),l=c.dot(c),u=o.dot(c),f=u*u-l*(o.dot(o)-1);if(f>0&&(-u-Math.sqrt(f))/l>0&&(-u-Math.sqrt(f))/l<r)return null;let m=Math.hypot(i.x,i.z);return m>1.18&&m<2.36?{r:m,a:Math.atan2(-i.z,i.x)}:null},R=e.at?L(e.at):null,z=R?R.r:null;(z===null!=(p.hover===null)||z&&p.hover&&Math.abs(z-p.hover)>.002)&&(p.hover=z,t(z));let B=a.current,V=B.material;if(z&&B.scale.setScalar(z),V.opacity+=((z?.75:0)-V.opacity)*(1-Math.exp(-l*10)),B.visible=V.opacity>.01,e.click){let t=L(e.click);if(e.click=null,t){let n=e.moons.filter(e=>e.to>0);n.length>=3&&(n[0].to=0),e.moons.length<4&&e.moons.push({r:g.clamp(t.r,1.26,2.33),a:t.a,m:$(e.heavy),on:0,to:1})}}i.current.forEach((t,n)=>{let r=e.moons[n];t.visible=!!r,r&&(t.position.set(Math.cos(r.a)*r.r,0,-Math.sin(r.a)*r.r),t.rotation.y=r.a,t.scale.setScalar(r.r*Math.cbrt(r.m/(3*I))*.42*r.on+1e-4))});let H=e.moons.filter(e=>e.to>0).length;H!==p.n&&(p.n=H,n(H))}),(0,J.jsxs)(J.Fragment,{children:[(0,J.jsx)(`points`,{geometry:p.stars,frustumCulled:!1,children:(0,J.jsx)(`pointsMaterial`,{vertexColors:!0,size:1.7,sizeAttenuation:!1,depthWrite:!1,toneMapped:!1})}),(0,J.jsx)(`mesh`,{material:p.planet,scale:[1,.902,1],children:(0,J.jsx)(`sphereGeometry`,{args:[1,128,96]})}),[0,1,2,3].map(e=>(0,J.jsx)(`mesh`,{ref:t=>void(i.current[e]=t),geometry:p.rock,visible:!1,children:(0,J.jsx)(`meshStandardMaterial`,{color:`#e9e2d6`,roughness:.95})},e)),(0,J.jsx)(`directionalLight`,{position:Q.clone().multiplyScalar(10),intensity:3.4,color:`#fff3df`}),(0,J.jsx)(`ambientLight`,{intensity:.12}),(0,J.jsx)(`points`,{geometry:p.pts,material:p.grain,frustumCulled:!1,renderOrder:2}),(0,J.jsxs)(`mesh`,{ref:a,"rotation-x":-Math.PI/2,renderOrder:3,visible:!1,children:[(0,J.jsx)(`ringGeometry`,{args:[.9975,1.0025,220]}),(0,J.jsx)(`meshBasicMaterial`,{color:`#8fd3ff`,transparent:!0,opacity:0,side:2,depthWrite:!1,toneMapped:!1})]})]})}function me(){let[e,t]=(0,N.useState)(`far`),[n,o]=(0,N.useState)(!0),[s,c]=(0,N.useState)(null),[l,u]=(0,N.useState)(1),d=i(0),f=i(0),m=i(1),h=(0,N.useMemo)(()=>({view:`far`,spin:d,tilt:f,zoom:m,moons:[{r:2.125,a:.4,m:$(!0),on:0,to:1}],heavy:!0,click:null,at:null}),[d,f,m]),g=(0,N.useRef)(!1),_=e=>{e===`moon`&&!h.moons.some(e=>e.to>0)&&h.moons.length<4&&h.moons.push({r:2.125,a:0,m:$(h.heavy),on:0,to:1}),h.view=e,t(e),r(d,0,{duration:1.2}),r(f,0,{duration:1.2}),r(m,1,{duration:1.2})};(0,N.useEffect)(()=>{if(k)return;let e=[`far`,`moon`,`skim`,`back`],t=0,n=setInterval(()=>{g.current||_(e[++t%4])},13e3);return()=>clearInterval(n)},[]);let v=(0,N.useRef)(null),y=e=>({x:e.clientX/window.innerWidth*2-1,y:1-e.clientY/window.innerHeight*2}),b=e=>{let t=v.current;t?.id===e.pointerId&&(v.current=null,t.far<6?h.click=y(e):r(d,d.get(),{type:`inertia`,velocity:d.getVelocity(),power:.35,timeConstant:450}))},x=s?z(s):null,[S,C]=x?[x.name,x.say]:de[e],w=s?(14.88*(s/2.3267)**1.5).toFixed(1):null;return(0,J.jsxs)(`div`,{className:`stage sat`,onPointerDown:e=>{e.target.closest(`.dock`)||(g.current=!0,v.current={x:e.clientX,y:e.clientY,id:e.pointerId,far:0},e.currentTarget.setPointerCapture(e.pointerId))},onPointerMove:e=>{let t=v.current;if(h.at=t||e.target.closest(`.dock`)||e.pointerType===`touch`?null:y(e),t?.id!==e.pointerId)return;let n=e.clientX-t.x,r=e.clientY-t.y;t.far+=Math.hypot(n,r),d.set(d.get()-n*.006),f.set(Math.max(-1.5,Math.min(1.5,f.get()+r*.005))),t.x=e.clientX,t.y=e.clientY},onPointerUp:b,onPointerCancel:()=>void(v.current=null),onPointerLeave:()=>void(h.at=null),onWheel:e=>{g.current=!0,m.set(Math.max(.35,Math.min(1.9,m.get()*Math.exp(e.deltaY*.0012))))},children:[(0,J.jsx)(`style`,{children:he}),(0,J.jsx)(O,{flat:!0,dpr:[1,2],camera:{fov:32,near:.02,far:140},gl:{antialias:!0,alpha:!1},onCreated:({scene:e})=>void(e.background=new p(`#04050a`)),children:(0,J.jsx)(pe,{ctl:h,onHover:c,onMoons:u})}),(0,J.jsxs)(`div`,{className:`overlay`,children:[(0,J.jsx)(`div`,{className:`sat-shade`}),(0,J.jsx)(j,{id:x?x.name:e,meta:w?`离土星中心 ${Math.round(s*60268).toLocaleString(`en-US`)} 公里 · ${w} 小时一圈`:`${Z.toLocaleString(`en-US`)} 颗冰粒，${l?`${l} 颗小卫星`:`没有卫星`}`,title:S,sub:C}),(0,J.jsxs)(`div`,{className:`dock`,children:[(0,J.jsx)(A,{items:ue,value:e,onChange:e=>{g.current=!0,_(e)}}),(0,J.jsx)(`span`,{className:`dock-sep`}),(0,J.jsx)(`button`,{className:`seg`,"aria-pressed":n,onClick:()=>{h.heavy=!n,o(!n),h.moons.forEach(e=>e.m=$(!n))},children:(0,J.jsx)(`span`,{children:n?`大卫星`:`小卫星`})}),(0,J.jsx)(`button`,{className:`seg`,disabled:!l,onClick:()=>{g.current=!0,h.moons.forEach(e=>e.to=0),e===`moon`&&_(`far`)},children:(0,J.jsx)(`span`,{children:Y?`收走`:`收走卫星`})})]}),(0,J.jsx)(a.p,{className:`hint`,initial:{opacity:0},animate:{opacity:1},transition:{delay:1},children:`点一下环，放一颗小卫星 · 拖动旋转`})]})]})}var he=`
.sat { background: #04050a; cursor: grab; touch-action: none; }
.sat:active { cursor: grabbing; }
.sat canvas { display: block; }
.sat-shade { position: absolute; left: 0; bottom: 0; width: min(900px, 100%); height: 460px; pointer-events: none; background: radial-gradient(farthest-side at 18% 78%, rgba(4,5,10,.86) 0%, rgba(4,5,10,.62) 45%, rgba(4,5,10,0) 100%); }
.sat .seg:disabled { opacity: .4; }
@media (max-width: 760px) { .sat .dock .seg { padding: 0 9px; font-size: 13px; } }
`;export{me as default};