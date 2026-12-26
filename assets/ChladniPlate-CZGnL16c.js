import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{t as i}from"./use-transform-CYA4qwjp.js";import{O as a,r as o}from"./index-BFwfr_Xp.js";import{$t as s,B as c,Dn as l,E as u,H as d,P as f,T as p,Tt as m,_t as h,at as g,et as _,ft as v,h as y,in as b,q as x,u as S}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as C}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as w}from"./iso-CZs2huui.js";import{t as T}from"./Seg-CSJd-HoZ.js";import{a as E}from"./isoWarmup-DLZfwdYq.js";import{t as D}from"./BigLabel-BNXVzJj7.js";var O=e(t(),1),k={square:[[0,2,-1],[2,2,1],[0,4,-1],[2,4,1],[2,4,-1],[0,6,1],[4,6,-1],[2,6,1],[2,8,-1],[4,8,1],[6,8,-1],[4,10,-1]].map(([e,t,n])=>({f:34*(e*e+t*t),label:`${e}·${t}`,a:e,b:t,sign:n})).sort((e,t)=>e.f-t.f),round:[[0,7.0156],[3,8.0152],[6,7.5013],[4,9.2824],[0,10.1735],[5,10.5199],[8,9.6474],[6,11.7349],[3,11.3459],[0,13.3237],[8,14.1155],[12,13.8788]].map(([e,t])=>({f:17.5*t*t,label:`${e}⌀`,a:e,b:t,sign:1})).sort((e,t)=>e.f-t.f)};k.square.forEach((e,t,n)=>{t&&Math.abs(e.f-n[t-1].f)<60&&(e.f=n[t-1].f+170)});var A=4300;function j(e,t){let n=0;for(let r=0;r<48;r++){let i=(r+.5)/48*Math.PI;n+=Math.cos(e*i-t*Math.sin(i))}return n/48}function M(e){return k[e].map(t=>{let n=new Float32Array(16641),{a:r,b:i,sign:a}=t;if(e===`square`){let e=new Float32Array(129),t=new Float32Array(129);for(let n=0;n<129;n++){let a=n/128-.5;e[n]=Math.cos(r*Math.PI*a),t[n]=Math.cos(i*Math.PI*a)}for(let r=0;r<129;r++)for(let i=0;i<129;i++)n[r*129+i]=e[i]*t[r]+a*t[i]*e[r]}else{let e=new Float32Array(162);for(let t=0;t<162;t++)e[t]=j(r,i*t/160);for(let t=0;t<129;t++)for(let i=0;i<129;i++){let a=i/128*2-1,o=t/128*2-1,s=Math.min(1,Math.hypot(a,o))*160,c=Math.floor(s),l=e[c]+(e[c+1]-e[c])*(s-c);n[t*129+i]=l*Math.cos(r*Math.atan2(o,a))}}let o=1e-6;for(let e=0;e<n.length;e++)o=Math.max(o,Math.abs(n[e]));for(let e=0;e<n.length;e++)n[e]/=o;return n})}var N={};function P(e,t,n){let r=N[e]??=M(e),i=k[e];n.fill(0);let a=0;for(let e=0;e<i.length;e++){let o=26+i[e].f*.012,s=(t-i[e].f)/o,c=1/(1+s*s);if(c<.004)continue;a=Math.max(a,c);let l=r[e];for(let e=0;e<n.length;e++)n[e]+=l[e]*c}return a}function F(e,t){let n=k[e],r=0;for(let e=1;e<n.length;e++)Math.abs(n[e].f-t)<Math.abs(n[r].f-t)&&(r=e);return r}var I=n(),L=4e4,R=2,z=.055,B=`#0d0f15`,V=128,H=`
uniform sampler2D tField;
uniform float uDisp;    // displacement amplitude, plate units
uniform float uPhase;
float field(vec2 p) { return texture2D(tField, (p * 0.5 + 0.5) * ${(V/129).toFixed(6)} + ${(.5/129).toFixed(6)}).r; }
`,U=`
${H}
attribute float aDrop;
varying vec3 vPos;
varying vec3 vN;
varying vec2 vP;
varying float vSide;
void main() {
  vec2 p = position.xz;
  float h = field(p) * uDisp * uPhase;
  float e = 0.02;
  float hx = (field(p + vec2(e, 0.0)) - field(p - vec2(e, 0.0))) * uDisp * uPhase / (2.0 * e);
  float hy = (field(p + vec2(0.0, e)) - field(p - vec2(0.0, e))) * uDisp * uPhase / (2.0 * e);
  vSide = length(normal.xz);
  vN = normalize(mat3(modelMatrix) * (vSide > 0.5 ? normal : normalize(vec3(-hx, 1.0, -hy))));
  vP = p;
  vec4 w = modelMatrix * vec4(p.x, h - aDrop, p.y, 1.0);
  vPos = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,W=`
${H}
uniform float uTint;
uniform float uRound;
varying vec3 vPos;
varying vec3 vN;
varying vec2 vP;
varying float vSide;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vPos);
  // brushed finish: straight grain on the square plate, turned grain on the round one
  float r = length(vP);
  float along = mix(vP.y, r, uRound);
  float grain = hash(vec2(floor(along * 420.0), 3.0)) * 0.6 + hash(vec2(floor(along * 1100.0), 7.0)) * 0.4;
  vec3 t = normalize(mix(vec3(1.0, 0.0, 0.0), vec3(-vP.y, 0.0, vP.x) / max(r, 1e-3), uRound));
  vec3 l1 = normalize(vec3(-0.55, 0.75, -0.5));
  vec3 l2 = normalize(vec3(0.8, 0.5, 0.35));
  vec3 h1 = normalize(l1 + v), h2 = normalize(l2 + v);
  float a1 = dot(t, h1), a2 = dot(t, h2);
  float s1 = pow(max(1.0 - a1 * a1, 0.0), 60.0) * pow(max(dot(n, h1), 0.0), 5.0);
  float s2 = pow(max(1.0 - a2 * a2, 0.0), 90.0) * pow(max(dot(n, h2), 0.0), 8.0);
  vec3 col = vec3(0.017, 0.020, 0.030) * (0.75 + 0.5 * grain) * (0.55 + 0.6 * max(dot(n, l1), 0.0));
  col += vec3(0.26, 0.33, 0.50) * s1 * (0.045 + 0.09 * grain);
  col += vec3(0.60, 0.42, 0.26) * s2 * (0.05 + 0.10 * grain);
  // which way each patch is swinging: warm up, cool down
  float f = field(vP);
  vec3 swing = f > 0.0 ? vec3(0.85, 0.30, 0.10) : vec3(0.08, 0.32, 0.80);
  col += swing * smoothstep(0.06, 1.0, abs(f)) * uTint;
  if (vSide > 0.5) col = vec3(0.10, 0.12, 0.16) * (0.5 + 0.9 * max(dot(n, l2), 0.0));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,G=`
${H}
uniform float uScale;   // px per world unit at distance 1
uniform float uSize;
attribute float aSeed;
varying float vSeed;
varying float vLift;
void main() {
  float h = field(position.xz) * uDisp * uPhase;
  float s = uSize * (0.7 + 0.6 * aSeed);
  vec4 w = modelMatrix * vec4(position.x, h + position.y, position.z, 1.0);
  w.y += s * 0.45;
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, s * uScale / -mv.z);
  vSeed = aSeed;
  vLift = position.y;
}`,K=`
varying float vSeed;
varying float vLift;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  vec3 n = vec3(q.x, -q.y, sqrt(1.0 - d));
  float l = 0.42 + 0.75 * max(dot(n, normalize(vec3(-0.5, 0.75, 0.45))), 0.0);
  vec3 a = vec3(0.78, 0.52, 0.25), b = vec3(0.98, 0.84, 0.60), c = vec3(0.60, 0.36, 0.18);
  vec3 col = mix(a, b, smoothstep(0.15, 0.7, vSeed));
  col = mix(col, c, step(0.93, fract(vSeed * 17.0)));
  gl_FragColor = vec4(col * l * (1.0 + min(vLift * 2.0, 0.35)), 1.0);
  #include <colorspace_fragment>
}`;function q(e){let t=[],n=[],r=[],i=[],a=[];if(e===`square`){for(let e=0;e<=96;e++)for(let i=0;i<=96;i++)t.push(i/96*2-1,0,e/96*2-1),n.push(0,1,0),r.push(0);for(let e=0;e<96;e++)for(let t=0;t<96;t++){let n=e*97+t;i.push(n,n+96+1,n+1,n+1,n+96+1,n+96+2)}for(let e=0;e<4;e++)for(let t=0;t<96;t++){let n=t/96*2-1;a.push(e===0?[n,1]:e===1?[1,-n]:e===2?[-n,-1]:[-1,n])}}else{t.push(0,0,0),n.push(0,1,0),r.push(0);for(let e=1;e<=48;e++)for(let i=0;i<144;i++){let a=i/144*Math.PI*2;t.push(Math.cos(a)*e/48,0,Math.sin(a)*e/48),n.push(0,1,0),r.push(0)}for(let e=0;e<144;e++){let t=(e+1)%144;i.push(0,1+t,1+e);for(let n=0;n<47;n++){let r=1+n*144;i.push(r+e,r+t,r+144+e,r+t,r+144+t,r+144+e)}}for(let e=0;e<144;e++){let t=-(e/144)*Math.PI*2;a.push([Math.cos(t),Math.sin(t)])}}let o=t.length/3;a.forEach(([e,s],c)=>{let[l,u]=a[(c+1)%a.length],d=-(u-s),f=l-e,p=Math.hypot(d,f)||1;for(let i of[0,z/R])t.push(e,0,s,l,0,u),n.push(d/p,0,f/p,d/p,0,f/p),r.push(i,i);let m=o+c*4;i.push(m,m+2,m+1,m+1,m+2,m+3)});let s=new u;return s.setAttribute(`position`,new _(t,3)),s.setAttribute(`normal`,new _(n,3)),s.setAttribute(`aDrop`,new _(r,1)),s.setIndex(i),s}function J({pos:e,vel:t},n,r){for(let i=0;i<L;i++){let a=0,o=0;do a=Math.random()*2-1,o=Math.random()*2-1;while(n===`round`&&a*a+o*o>.97);e[i*3]=a*.985,e[i*3+1]=r*(.15+Math.random()),e[i*3+2]=o*.985,t[i*3]=t[i*3+1]=t[i*3+2]=0}}function Y({pos:e,vel:t,hold:n},r,i){let{field:a,finger:o,kind:s}=r,c=s===`round`,l=0,u=o.x-o.px,d=o.y-o.py;for(let r=0,s=0;r<L;r++,s+=3){let f=e[s],p=e[s+1],m=e[s+2];if(p>0)t[s+1]-=5.2*i,f+=t[s]*i,m+=t[s+2]*i,p+=t[s+1]*i,p<=0&&(p=0);else{let e=(f+1)*.5*V+.5|0,o=(m+1)*.5*V+.5|0,c=o*129+e,u=a[c],d=u<0?-u:u;if(d>n[r]&&Math.random()<i*(12+60*d)){let n=u<0?-1:1,r=e>0&&e<V?(a[c+1]-a[c-1])*n:0,i=o>0&&o<V?(a[c+129]-a[c-129])*n:0,f=.12+d*.75;t[s]=(Math.random()-.5)*f-r*1.5,t[s+2]=(Math.random()-.5)*f-i*1.5,t[s+1]=.18+d*(.45+Math.random()*.55),p=1e-4,l++}}if(o.on){let e=f-o.x,n=m-o.y,r=e*e+n*n;if(r<.03){let i=Math.sqrt(r)+1e-4,a=(.175-i)*.5;f+=e/i*a+u*.35,m+=n/i*a+d*.35,p<=0&&(p=1e-4,t[s+1]=Math.random()*.35,t[s]=e/i*.12,t[s+2]=n/i*.12)}}if(c){let e=Math.sqrt(f*f+m*m);e>.985&&(f*=.982/e,m*=.982/e,t[s]*=-.4,t[s+2]*=-.4)}else(f>.985||f<-.985)&&(f=f>0?.982:-.982,t[s]*=-.4),(m>.985||m<-.985)&&(m=m>0?.982:-.982,t[s+2]*=-.4);e[s]=f,e[s+1]=p,e[s+2]=m}return o.px=o.x,o.py=o.y,l/L}function X({ctl:e}){return S(({camera:t,size:n,clock:r})=>{let i=t,a=n.width<760,o=e.tilt.get(),s=n.width/n.height,c=m.lerp(.56,1.5,o),l=m.lerp(.62+(w?0:Math.sin(r.elapsedTime*.12)*.12),0,o),u=m.lerp(11.4,10.4,o)*Math.max(1,(a?.98:1.3)/s);i.position.set(Math.sin(l)*Math.cos(c)*u,Math.sin(c)*u,Math.cos(l)*Math.cos(c)*u),i.lookAt(0,-.25*(1-o),0);let d=a||w?0:.13,f=w?0:a?.13:.075;i.setViewOffset(n.width,n.height,-d*n.width,f*n.height,n.width,n.height)},-1),null}function Z({ctl:e}){let t=y(e=>e.gl),n=(0,O.useRef)(null),r=(0,O.useRef)(null),i=(0,O.useRef)(null);E();let a=(0,O.useMemo)(()=>{let e=new Uint16Array(16641),t=new c(e,129,129,s,g);t.minFilter=t.magFilter=h;let n={tField:{value:t},uDisp:{value:0},uPhase:{value:0}},r={pos:new Float32Array(L*3),vel:new Float32Array(L*3),hold:Float32Array.from({length:L},()=>.012+Math.random()**2.2*.2)},i=new u,a=new p(r.pos,3);return a.setUsage(x),i.setAttribute(`position`,a),i.setAttribute(`aSeed`,new p(Float32Array.from({length:L},()=>Math.random()),1)),{half:e,tex:t,sand:r,geo:i,attr:a,plates:{square:q(`square`),round:q(`round`)},plateMat:new b({vertexShader:U,fragmentShader:W,side:2,uniforms:{...n,uTint:{value:0},uRound:{value:0}}}),sandMat:new b({vertexShader:G,fragmentShader:K,uniforms:{...n,uScale:{value:1},uSize:{value:.0175}}}),lastF:-1,lastKind:``,t:0}},[]);(0,O.useEffect)(()=>()=>{a.tex.dispose(),a.geo.dispose(),a.plates.square.dispose(),a.plates.round.dispose(),a.plateMat.dispose(),a.sandMat.dispose()},[a]),S(({camera:o,size:s},c)=>{let l=Math.min(c,1/30),u=e.freq.get();if(u!==a.lastF||e.kind!==a.lastKind){let t=e.kind!==a.lastKind;e.strength=P(e.kind,u,e.field);for(let t=0;t<a.half.length;t++)a.half[t]=d.toHalfFloat(e.field[t]);if(a.tex.needsUpdate=!0,a.lastF=u,a.lastKind=e.kind,t&&(r.current.geometry=a.plates[e.kind],a.plateMat.uniforms.uRound.value=+(e.kind===`round`),J(a.sand,e.kind,w?0:.5),w))for(let t=0;t<260;t++)Y(a.sand,e,1/40)}e.scatter&&(e.scatter=!1,J(a.sand,e.kind,.7));let f=e.slow.get(),p=Y(a.sand,e,l*(1-f*.45));e.hush+=(Math.min(1,p*6)-e.hush)*(1-Math.exp(-l*6)),a.attr.needsUpdate=!0,a.t+=l;let h=a.plateMat.uniforms;h.uDisp.value=.005+f*.085,h.uPhase.value=f>.02?Math.sin(a.t*3.4):Math.random()*2-1,h.uTint.value=.012+f*.15;let g=o;a.sandMat.uniforms.uScale.value=s.height*t.getPixelRatio()/(2*Math.tan(m.degToRad(g.fov/2)));let _=Math.max(.001,e.grow.get());n.current.scale.setScalar(R*_);let v=e.field[8320];i.current.position.y=v*h.uDisp.value*h.uPhase.value*R;let y=e.audio;if(y){let t=y.ctx.currentTime;y.osc.frequency.setTargetAtTime(u,t,.02),y.tone.gain.setTargetAtTime(e.sound?.012+.03*e.strength:0,t,.05),y.hiss.gain.setTargetAtTime(e.sound?e.hush*.05:0,t,.05)}});let o=t=>{let n=e.finger,r=t.point.x/R,i=t.point.z/R;n.on||(n.px=r,n.py=i),n.x=r,n.y=i,n.on=!0},l=()=>e.finger.on=!1;return(0,I.jsxs)(I.Fragment,{children:[(0,I.jsxs)(`group`,{ref:n,children:[(0,I.jsx)(`mesh`,{ref:r,geometry:a.plates.square,material:a.plateMat,frustumCulled:!1}),(0,I.jsx)(`points`,{geometry:a.geo,material:a.sandMat,frustumCulled:!1})]}),(0,I.jsxs)(`mesh`,{"rotation-x":-Math.PI/2,onPointerMove:o,onPointerDown:o,onPointerOut:l,onPointerUp:e=>e.pointerType!==`mouse`&&l(),children:[(0,I.jsx)(`planeGeometry`,{args:[4,4]}),(0,I.jsx)(`meshBasicMaterial`,{colorWrite:!1,depthWrite:!1,transparent:!0})]}),(0,I.jsxs)(`group`,{ref:i,children:[(0,I.jsxs)(`mesh`,{"position-y":.03,children:[(0,I.jsx)(`cylinderGeometry`,{args:[.075,.085,.06,6]}),(0,I.jsx)(`meshStandardMaterial`,{color:`#d9a55b`,metalness:.55,roughness:.35})]}),(0,I.jsxs)(`mesh`,{"position-y":.004,children:[(0,I.jsx)(`cylinderGeometry`,{args:[.13,.13,.014,32]}),(0,I.jsx)(`meshStandardMaterial`,{color:`#8d95a6`,metalness:.5,roughness:.4})]})]}),(0,I.jsx)(ee,{})]})}function ee(){let e=(0,O.useMemo)(()=>new v([[0,.62],[.2,.62],[.24,.56],[.52,.5],[.6,.42],[.6,.1],[.68,.04],[.72,0]].map(([e,t])=>new l(e,t)),64),[]);return(0,I.jsxs)(`group`,{"position-y":-1.5,children:[(0,I.jsx)(`mesh`,{geometry:e,children:(0,I.jsx)(`meshStandardMaterial`,{color:`#2a303d`,metalness:.35,roughness:.5})}),(0,I.jsxs)(`mesh`,{"position-y":.3,children:[(0,I.jsx)(`cylinderGeometry`,{args:[.606,.606,.05,64]}),(0,I.jsx)(`meshStandardMaterial`,{color:`#f0b35a`,emissive:`#d98a2c`,emissiveIntensity:.6,roughness:.5})]}),(0,I.jsxs)(`mesh`,{"position-y":1.02,children:[(0,I.jsx)(`cylinderGeometry`,{args:[.05,.05,.86,20]}),(0,I.jsx)(`meshStandardMaterial`,{color:`#aab2c2`,metalness:.6,roughness:.3})]}),(0,I.jsxs)(`mesh`,{"rotation-x":-Math.PI/2,children:[(0,I.jsx)(`circleGeometry`,{args:[7,64]}),(0,I.jsx)(`shaderMaterial`,{transparent:!0,depthWrite:!1,vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`varying vec2 vUv; void main(){
            float r = length(vUv - 0.5) * 2.0;
            float glow = exp(-r * r * 11.0) * 0.12;
            float contact = 1.0 - exp(-pow(r * 8.2, 2.0));
            gl_FragColor = vec4(vec3(0.42, 0.46, 0.60) * glow * contact, 1.0 - smoothstep(0.5, 1.0, r));
            gl_FragColor.rgb += vec3(0.0040, 0.0047, 0.0074);
            #include <colorspace_fragment>
          }`})]})]})}var Q=e=>(Math.sqrt(e)-Math.sqrt(90))/(Math.sqrt(A)-Math.sqrt(90)),$=e=>(Math.sqrt(90)+e*(Math.sqrt(A)-Math.sqrt(90)))**2,te=e=>Math.min(1,Math.max(0,e));function ne({ctl:e,kind:t,mode:n,onUser:r,onPick:a}){let s=(0,O.useRef)(null),c=(0,O.useRef)(null),l=i(e.freq,e=>`${Q(e)*100}%`);(0,O.useEffect)(()=>{let t=e=>c.current&&(c.current.textContent=Math.round(e).toLocaleString(`en-US`));return t(e.freq.get()),e.freq.on(`change`,t)},[e]);let u=(0,O.useMemo)(()=>{let e=`M0 40`;for(let n=0;n<=240;n++){let r=$(n/240),i=0;for(let e of k[t]){let t=(r-e.f)/(26+e.f*.012);i=Math.max(i,1/(1+t*t))}e+=` L${(n/240*600).toFixed(1)} ${(40-i*32).toFixed(1)}`}return`${e} L600 40 Z`},[t]),d=(0,O.useRef)(!1),f=t=>{let n=s.current.getBoundingClientRect();e.freq.stop(),e.freq.set($(te((t-n.left)/n.width)))};return(0,I.jsxs)(`div`,{className:`chl-tuner`,children:[(0,I.jsxs)(`div`,{className:`chl-read`,children:[(0,I.jsx)(`b`,{ref:c}),(0,I.jsx)(`span`,{children:`Hz`})]}),(0,I.jsxs)(`div`,{ref:s,className:`chl-track`,role:`slider`,"aria-label":`频率`,"aria-valuemin":90,"aria-valuemax":A,"aria-valuenow":Math.round(k[t][n].f),tabIndex:0,onKeyDown:e=>{if(e.altKey)return;let r=e.key===`ArrowRight`?1:e.key===`ArrowLeft`?-1:0;r&&a((n+r+k[t].length)%k[t].length)},onPointerDown:e=>{r(),d.current=!0,e.currentTarget.setPointerCapture(e.pointerId),f(e.clientX)},onPointerMove:e=>{d.current&&(r(),f(e.clientX))},onPointerUp:()=>d.current=!1,onPointerCancel:()=>d.current=!1,children:[(0,I.jsx)(`svg`,{viewBox:`0 0 600 40`,preserveAspectRatio:`none`,"aria-hidden":!0,children:(0,I.jsx)(`path`,{d:u})}),k[t].map((e,t)=>(0,I.jsx)(`i`,{className:t===n?`on`:``,style:{left:`${Q(e.f)*100}%`}},t)),(0,I.jsx)(o.div,{className:`chl-head`,style:{left:l}})]})]})}var re=[{value:`square`,label:`方板`},{value:`round`,label:`圆板`}];function ie(){let e=new AudioContext,t=e.createOscillator(),n=e.createGain();n.gain.value=0,t.connect(n).connect(e.destination),t.start();let r=e.createBuffer(1,e.sampleRate,e.sampleRate),i=r.getChannelData(0);for(let e=0;e<i.length;e++)i[e]=Math.random()*2-1;let a=e.createBufferSource();a.buffer=r,a.loop=!0;let o=e.createBiquadFilter();o.type=`highpass`,o.frequency.value=5200;let s=e.createGain();return s.gain.value=0,a.connect(o).connect(s).connect(e.destination),a.start(),{ctx:e,osc:t,tone:n,hiss:s}}function ae(){let e=w?7:2,t=(0,O.useMemo)(()=>({kind:`square`,freq:a(k.square[e].f),slow:a(0),tilt:a(w?.3:0),grow:a(1),field:new Float32Array(16641),strength:1,finger:{on:!1,x:9,y:9,px:9,py:9},scatter:!1,hush:0,audio:null,sound:!1}),[e]),[n,i]=(0,O.useState)(`square`),[s,c]=(0,O.useState)(e),[l,u]=(0,O.useState)(!1),[d,p]=(0,O.useState)(!1),[m,h]=(0,O.useState)(!1),g=(0,O.useRef)(-1e9),_=(0,O.useRef)(null),v=()=>{g.current=performance.now(),_.current?.stop()},[y,b]=(0,O.useState)(!1);(0,O.useEffect)(()=>t.freq.on(`change`,e=>{let n=F(t.kind,e),r=k[t.kind][n].f;c(n),b(Math.abs(e-r)>26+r*.012)}),[t]);let x=e=>{_.current?.stop(),_.current=r(t.freq,k[t.kind][e].f,{duration:1.3,ease:[.65,0,.35,1]})},S=e=>{e!==t.kind&&(v(),i(e),r(t.grow,0,{duration:.22,ease:[.5,0,.9,.5]}).then(()=>{t.kind=e,t.freq.set(k[e][3].f),c(3),r(t.grow,1,{type:`spring`,stiffness:190,damping:19})}))};(0,O.useEffect)(()=>void r(t.slow,+!!l,{duration:.7,ease:[.4,0,.2,1]}),[t,l]),(0,O.useEffect)(()=>{w||r(t.tilt,+!!d,{type:`spring`,stiffness:55,damping:16})},[t,d]),(0,O.useEffect)(()=>{if(w)return;let e=performance.now(),n=setInterval(()=>{let n=performance.now();if(n-g.current<14e3||n-e<6500||document.hidden)return;e=n;let r=k[t.kind].length;x((F(t.kind,t.freq.get())+1)%r)},400);return()=>{clearInterval(n),_.current?.stop(),t.audio?.ctx.close(),t.audio=null}},[t]);let E=()=>{let e=!m;e&&(t.audio??=ie(),t.audio.ctx.resume()),t.sound=e,h(e)},A=k[n][s];return(0,I.jsxs)(`div`,{className:`stage chl`,style:{background:B},children:[(0,I.jsx)(`style`,{children:oe}),(0,I.jsxs)(C,{dpr:[1,2],camera:{fov:30,near:.5,far:60},gl:{antialias:!0,alpha:!1},onCreated:({scene:e})=>void(e.background=new f(B)),children:[(0,I.jsx)(X,{ctl:t}),(0,I.jsx)(`hemisphereLight`,{args:[`#9fb0d8`,`#1a1410`,.9]}),(0,I.jsx)(`directionalLight`,{position:[-4,6,-3],intensity:1.5,color:`#cfdcff`}),(0,I.jsx)(`directionalLight`,{position:[5,3,4],intensity:1.3,color:`#ffcf9a`}),(0,I.jsx)(Z,{ctl:t})]}),(0,I.jsxs)(`div`,{className:`overlay`,children:[(0,I.jsx)(D,{id:`${n}${s}`,meta:`${n===`square`?`方板`:`圆板`} · 第 ${String(s+1).padStart(2,`0`)} / ${k[n].length} 个共振峰`,title:`${Math.round(A.f).toLocaleString(`en-US`)} Hz`,sub:y?`偏离共振，花纹会散；往峰上调`:`沙子从振动处跳开，聚到不动的节线上`}),(0,I.jsx)(ne,{ctl:t,kind:n,mode:s,onUser:v,onPick:e=>(v(),x(e))}),(0,I.jsxs)(`div`,{className:`dock`,children:[(0,I.jsx)(T,{items:re,value:n,onChange:S}),(0,I.jsx)(`span`,{className:`dock-sep`}),(0,I.jsxs)(`button`,{className:`seg`,"aria-pressed":l,onClick:()=>u(e=>!e),children:[l&&(0,I.jsx)(o.span,{layoutId:`chl-slow`,className:`seg-bg`}),(0,I.jsx)(`span`,{children:`慢动作`})]}),(0,I.jsxs)(`button`,{className:`seg`,"aria-pressed":d,onClick:()=>p(e=>!e),children:[d&&(0,I.jsx)(o.span,{layoutId:`chl-top`,className:`seg-bg`}),(0,I.jsx)(`span`,{children:`俯视`})]}),(0,I.jsxs)(`button`,{className:`seg`,"aria-pressed":m,onClick:E,children:[m&&(0,I.jsx)(o.span,{layoutId:`chl-sound`,className:`seg-bg`}),(0,I.jsx)(`span`,{children:`声音`})]}),(0,I.jsx)(`span`,{className:`dock-sep`}),(0,I.jsx)(`button`,{className:`seg`,onClick:()=>t.scatter=!0,children:(0,I.jsx)(`span`,{children:`重新撒沙`})})]}),(0,I.jsx)(`p`,{className:`hint`,children:`划过金属板拨开沙子`})]})]})}var oe=`
.chl canvas { display: block; touch-action: none; }
.chl .big-label { bottom: 168px; }
.chl .big-label h1 { font-variant-numeric: tabular-nums; }
.chl-tuner {
  position: absolute; left: 50%; bottom: 80px; transform: translateX(-50%);
  width: min(720px, calc(100% - 32px)); display: flex; align-items: center; gap: 18px;
  padding: 8px 20px 8px 18px; border-radius: 18px; background: var(--glass);
  box-shadow: inset 0 0 0 1px var(--glass-line);
  backdrop-filter: blur(16px) saturate(1.3); -webkit-backdrop-filter: blur(16px) saturate(1.3);
}
.chl-read { flex: none; width: 82px; display: flex; align-items: baseline; justify-content: flex-end; gap: 5px; }
.chl-read b { font: 600 20px/1 var(--display); font-variant-numeric: tabular-nums; color: #f3dcae; }
.chl-read span { font: 500 11px/1 var(--mono); color: var(--fg-2); }
.chl-track { position: relative; flex: 1; height: 44px; cursor: ew-resize; touch-action: none; outline: none; border-radius: 8px; }
.chl-track:focus-visible { box-shadow: 0 0 0 2px rgba(243, 220, 174, .5); }
.chl-track svg { position: absolute; inset: 0 0 6px; width: 100%; height: 38px; }
.chl-track path { fill: rgba(240, 214, 162, .2); stroke: rgba(240, 214, 162, .55); stroke-width: 1; vector-effect: non-scaling-stroke; }
.chl-track i { position: absolute; bottom: 0; width: 3px; height: 3px; margin-left: -1.5px; border-radius: 50%; background: rgba(255,255,255,.35); transition: background .2s, transform .2s; }
.chl-track i.on { background: #f3dcae; transform: scale(1.8); }
.chl-head { position: absolute; top: 0; bottom: 6px; width: 2px; margin-left: -1px; border-radius: 1px; background: #fff; box-shadow: 0 0 12px rgba(255, 220, 160, .9); pointer-events: none; }
@media (max-width: 760px) {
  .chl .big-label { bottom: 156px; }
  .chl .big-label h1 { font-size: 38px; }
  .chl-tuner { gap: 12px; padding: 6px 14px 6px 12px; bottom: 74px; }
  .chl-read { width: 66px; }
  .chl-read b { font-size: 17px; }
  .chl .dock .seg { padding: 0 9px; }
}
`;export{ae as default};