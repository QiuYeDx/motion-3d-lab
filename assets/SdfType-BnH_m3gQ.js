import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{O as i,r as a}from"./index-BFwfr_Xp.js";import{B as o,Dt as s,E as c,H as l,On as u,P as d,Tt as f,Xt as p,_t as m,at as h,et as g,h as _,in as v,u as y}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as b}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as x}from"./iso-CZs2huui.js";import{t as S}from"./Seg-CSJd-HoZ.js";import{a as C}from"./isoWarmup-DLZfwdYq.js";import{t as w}from"./PerformanceMonitor-rp4LGGht.js";import{t as T}from"./BigLabel-BNXVzJj7.js";var E=e(t(),1),D=6.4,O=3.2,k=0x56bc75e2d63100000;function A(e,t,n,r,i,a,o){a[0]=0,o[0]=-0x56bc75e2d63100000,o[1]=k,i[0]=e[t];for(let s=1,c=0,l=0;s<r;s++){i[s]=e[t+s*n];let r=s*s;do{let e=a[c];l=(i[s]-i[e]+r-e*e)/(s-e)/2}while(l<=o[c]&&--c>-1);c++,a[c]=s,o[c]=l,o[c+1]=k}for(let s=0,c=0;s<r;s++){for(;o[c+1]<s;)c++;let r=a[c];e[t+s*n]=i[r]+(s-r)*(s-r)}}function j(e,t,n){let r=Math.max(t,n),i=new Float64Array(r),a=new Uint16Array(r),o=new Float64Array(r+1);for(let r=0;r<t;r++)A(e,r,t,n,i,a,o);for(let r=0;r<n;r++)A(e,r*t,1,t,i,a,o)}var M=`"SF Pro Display", "Inter", "Helvetica Neue", "Arial Black", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`,N=null,P=204800;function F(e,t,n){let r=e.getImageData(0,0,640,320).data,i=new Float64Array(P).fill(k),a=new Float64Array(P);for(let e=0;e<P;e++){let t=r[e*4+3]/255;if(t!==0){if(t===1)i[e]=0,a[e]=k;else{let n=.5-t;i[e]=n>0?n*n:0,a[e]=n<0?n*n:0}}}j(i,640,320),j(a,640,320);let o=D/640;for(let e=0;e<320;e++)for(let r=0;r<640;r++){let s=e*640+r;t[((319-e)*640+r)*4+n]=Math.min(9,(Math.sqrt(i[s])-Math.sqrt(a[s]))*o)}}function I(e,t,n,r){let i=new Float32Array(640),a=(t,r,a)=>{let o=0,s=n=>e[t+Math.min(a-1,Math.max(0,n))*r];for(let e=-n;e<=n;e++)o+=s(e);for(let e=0;e<a;e++)i[e]=o/(n*2+1),o+=s(e+n+1)-s(e-n);for(let n=0;n<a;n++)e[t+n*r]=i[n]};for(let e=0;e<r;e++){for(let e=0;e<320;e++)a(e*640*4+t,4,640);for(let e=0;e<640;e++)a(e*4+t,2560,320)}}function L(e){let t=e.getImageData(0,0,640,320).data,n=(e,n)=>n>=0&&n<320&&e>=0&&e<640&&t[(n*640+e)*4+3]>127,r=e=>{let t=Math.sin(e*78.233+11.7)*43758.5453;return t-Math.floor(t)};for(let t=14,i=0;t<626;i++){let a=4.5+r(i)*4.5,o=[];for(let e=319;e>0;e--)n(t,e)&&!n(t,e+1)&&o.push(e);if(o.length){let n=o[r(i+50)<.72?0:Math.floor(r(i+90)*o.length)],s=16+r(i+20)**1.6*78,c=a*2.6,l=n-5;e.beginPath(),e.moveTo(t-c,l),e.bezierCurveTo(t-a,l+6,t-a*.72,l+16,t-a*.66,n+s*.7),e.lineTo(t-a*.66,n+s),e.lineTo(t+a*.66,n+s),e.lineTo(t+a*.66,n+s*.7),e.bezierCurveTo(t+a*.72,l+16,t+a,l+6,t+c,l),e.fill(),e.beginPath(),e.arc(t,n+s,a,0,Math.PI*2),e.fill()}t+=Math.round(17+r(i+7)*20)}}function R(e,t){N??=document.createElement(`canvas`),N.width=640,N.height=320;let n=N.getContext(`2d`,{willReadFrequently:!0});n.clearRect(0,0,640,320),n.textAlign=`center`,n.textBaseline=`alphabetic`,n.font=`900 200px ${M}`;let r=n.measureText(e),i=r.actualBoundingBoxLeft+r.actualBoundingBoxRight||1,a=r.actualBoundingBoxAscent+r.actualBoundingBoxDescent||1;n.font=`900 ${Math.min(111360/i,35840/a)}px ${M}`,r=n.measureText(e),n.fillStyle=`#000`,n.fillText(e,320+(r.actualBoundingBoxLeft-r.actualBoundingBoxRight)/2,160+(r.actualBoundingBoxAscent-r.actualBoundingBoxDescent)/2),F(n,t,0);for(let e=0;e<P;e++)t[e*4+2]=t[e*4];L(n),F(n,t,1),I(t,0,1,2),I(t,1,1,3),I(t,2,4,3)}var z=`
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,B=`
precision highp float;
varying vec2 vNdc;
uniform sampler2D tA;
uniform sampler2D tB;
uniform float uMorph;      // 0 word A … 1 word B
uniform float uPuff;       // weights of the looks; plain extrusion is what is left
uniform float uMelt;
uniform float uSlice;
uniform float uTime;
uniform float uYaw;
uniform float uPx;         // world size of a pixel at distance 1
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uCam;
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uChrome;
uniform vec3 uBgTop;
uniform vec3 uBgLow;

const vec2 EXT = vec2(${(D/2).toFixed(2)}, ${(O/2).toFixed(2)});
const float FLOOR = -1.2;

float hash(float n) { return fract(sin(n * 91.17) * 43758.5453); }
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

/** 2D distance to the current word */
float word(vec2 p) {
  vec2 q = clamp(p, -EXT * 0.985, EXT * 0.985);
  vec2 uv = q / (EXT * 2.0) + 0.5;
  vec3 f;
  if (uMorph < 0.001) f = textureLod(tA, uv, 0.0).rgb;
  else if (uMorph > 0.999) f = textureLod(tB, uv, 0.0).rgb;
  else {
    float w = sin(3.14159 * uMorph);
    vec2 wob = vec2(sin(p.y * 5.0 + uTime * 3.0), cos(p.x * 4.0 - uTime * 2.6)) * 0.02 * w;
    f = mix(textureLod(tA, uv + wob, 0.0).rgb, textureLod(tB, uv + wob, 0.0).rgb, uMorph) - 0.05 * w;
  }
  // blending towards the dripping field makes the drips grow out of the edge, tip last
  float d = mix(mix(f.r, f.b - 0.012, uPuff), f.g, 1.0 - pow(1.0 - uMelt, 2.2));
  return d + length(p - q);
}

float map(vec3 p) {
  float cut = -1.0;
  if (uSlice > 0.001) {
    // horizontal slabs, each sliding and turning on its own
    const float N = 6.0;                         // slabs per unit
    float id = floor(p.y * N);
    float ph = id * 0.36 - uTime * 1.1;
    float a = sin(ph) * 0.2 * uSlice;
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    p.x += sin(ph * 0.7 + 1.3) * 0.1 * uSlice;
    cut = abs(fract(p.y * N) - 0.5) / N - (0.5 - 0.11 * uSlice) / N;
  }
  float d2 = word(p.xy);
  // one rounded extrusion does for all looks: fat radius and no depth = balloon, thin radius and depth = block
  float r = mix(0.028, 0.2, uPuff);
  r = mix(r, 0.075, uMelt);
  float h = mix(0.27, 0.05, uPuff);
  h = mix(h, 0.15, uMelt);
  if (uPuff > 0.001) r += 0.012 * sin(uTime * 1.7 + p.x * 1.2) * uPuff;
  vec2 w = vec2(d2 + r, abs(p.z) - h);
  float d = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - r;
  d = max(d, cut);
  if (uMelt > 0.001) {
    // the puddle it all runs into
    float edge = 0.95 + 0.13 * sin(p.x * 2.7 + 1.0) + 0.08 * sin(p.x * 5.1 + p.z * 4.0);
    float f = (length(p.xz * vec2(0.37, 1.3)) - edge * uMelt) * 0.6;
    vec2 q = vec2(f + 0.05, abs(p.y - FLOOR));
    float pool = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - 0.05 * uMelt;
    d = max(smin(d, pool, 0.14), FLOOR - p.y);
  }
  return d;
}

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}

vec2 box(vec3 ro, vec3 rd, vec3 c, vec3 b) {
  vec3 m = 1.0 / rd;
  vec3 n = m * (ro - c);
  vec3 k = abs(m) * b;
  vec3 a = -n - k, z = -n + k;
  return vec2(max(max(a.x, a.y), a.z), min(min(z.x, z.y), z.z));
}

/** the photo studio the letters mirror: a cream room with softboxes */
vec3 studio(vec3 r) {
  vec3 c = mix(uBgLow * 0.62, uBgTop * 1.0, smoothstep(-0.5, 0.7, r.y));
  float top = smoothstep(0.55, 0.72, r.y) * (1.0 - smoothstep(0.55, 0.75, abs(r.x)));
  float side = smoothstep(0.62, 0.70, -r.x) * smoothstep(-0.25, -0.1, r.y) * (1.0 - smoothstep(0.5, 0.62, r.y));
  float dark = smoothstep(0.55, 0.75, r.x) * smoothstep(-0.6, 0.0, r.y);
  c = mix(c, c * 0.35, dark * 0.8);
  c *= 1.0 - 0.45 * smoothstep(0.1, 0.0, abs(r.y + 0.08)) * uChrome;
  return c + vec3(1.0, 0.98, 0.95) * (top * 1.5 + side * 1.1);
}

vec3 rotY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }

vec3 shade(vec3 p, vec3 rd, float t, vec3 L) {
  vec3 n = normalAt(p, max(0.011, t * uPx));
  float ao = clamp(0.35 + 0.65 * map(p + n * 0.16) / 0.16, 0.0, 1.0) * clamp(0.5 + 0.5 * map(p + n * 0.45) / 0.45, 0.0, 1.0);
  float dif = max(dot(n, L), 0.0);
  float wrap = dif * 0.7 + 0.3 * max(dot(n, L) * 0.5 + 0.5, 0.0);
  vec3 base = mix(uColA, uColB, smoothstep(-2.4, 2.4, p.x + p.y * 0.8));
  // reflections stay put while the word turns: look them up in the camera's frame
  vec3 r = rotY(reflect(rd, n), -uYaw);
  float f = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  vec3 env = studio(r);
  vec3 plastic = base * (wrap * 1.15 + 0.30 + 0.16 * max(-n.y, 0.0)) * mix(vec3(1.0), base + 0.35, 0.35);
  plastic = plastic * ao + env * (0.045 + 0.6 * f) * (0.4 + 0.6 * ao);
  vec3 chrome = pow(env, vec3(1.35)) * mix(vec3(1.0), base * 1.5, 0.5) * (0.45 + 0.55 * ao);
  return mix(plastic, chrome, uChrome);
}

void main() {
  vec4 v = uInvProj * vec4(vNdc, 1.0, 1.0);
  vec3 rd = normalize(mat3(uCamWorld) * (v.xyz / v.w));
  vec3 ro = uCam;
  vec3 L = normalize(rotY(vec3(-0.45, 0.85, 0.62), uYaw));

  vec3 bg = mix(uBgLow, uBgTop, smoothstep(-0.75, 0.9, vNdc.y));
  vec3 col = bg;

  // floor: only a shadow on the backdrop
  if (rd.y < 0.0) {
    float tf = (FLOOR - ro.y) / rd.y;
    vec3 p = ro + rd * tf;
    if (dot(p.xz, p.xz) < 40.0) {
      float sh = 1.0;
      vec2 b = box(p, L, vec3(0.0, -0.05, 0.0), vec3(3.3, 1.5, 0.6));
      if (b.x < b.y && b.y > 0.0) {
        float t = max(b.x, 0.02);
        for (int i = 0; i < 26; i++) {
          float d = map(p + L * t);
          sh = min(sh, 5.5 * d / t + 0.12);
          t += clamp(d * 0.8, 0.03, 0.3);
          if (sh < 0.02 || t > b.y) break;
        }
        sh = clamp(sh, 0.0, 1.0);
        sh = sh * sh * (3.0 - 2.0 * sh);
      }
      float contact = clamp(map(p + vec3(0.0, 0.02, 0.0)) / 0.5, 0.0, 1.0);
      float fade = 1.0 - smoothstep(3.0, 6.0, length(p.xz));
      vec3 tint = mix(uColA, vec3(0.35, 0.3, 0.3), 0.55 + 0.3 * uChrome);
      col *= mix(vec3(1.0), mix(tint, vec3(1.0), 0.42), (1.0 - sh) * 0.75 * fade);
      col *= mix(0.72, 1.0, mix(1.0, contact, fade));
    }
  }

  vec2 b = box(ro, rd, vec3(0.0, -0.05, 0.0), vec3(3.4, 1.55, 0.95 + 1.4 * uSlice));
  if (b.x < b.y && b.y > 0.0) {
    float t = max(b.x, 0.0);
    float k = mix(0.9, 0.55, uSlice);   // warped space: shorter steps
    float best = 1e3, tb = t;
    bool hit = false;
    for (int i = 0; i < 96; i++) {
      float d = map(ro + rd * t);
      float px = t * uPx;
      if (d < px * 0.35) { hit = true; break; }
      if (d / px < best) { best = d / px; tb = t; }
      t += d * k;
      if (t > b.y) break;
    }
    // rays that miss by less than a pixel still get part of the surface they grazed: a smooth outline
    if (!hit) t = tb;
    float cov = hit ? 1.0 : clamp(1.15 - best, 0.0, 1.0);
    if (cov > 0.0) col = mix(col, shade(ro + rd * t, rd, t, L), cov);
  }
  col = col / (1.0 + max(col - 0.85, 0.0) * 0.55);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,V=n(),H=[{value:`extrude`,label:`挤出`,word:`MOTION`,sub:`给平面的距离场一个厚度，再磨圆边角`},{value:`puff`,label:`充气`,word:`气球`,sub:`把圆角半径加大，笔画就鼓成气球`},{value:`melt`,label:`融化`,word:`MELT`,sub:`再算一张带滴痕的距离场，慢慢混过去`},{value:`slice`,label:`切片`,word:`SLICE`,sub:`横着切成薄片，每片各自滑动、转动`}],U=[{id:`coral`,label:`珊瑚`,a:`#ff3d24`,b:`#ff9a3c`,top:`#f6f0e6`,low:`#e9ddcd`,chrome:0},{id:`indigo`,label:`靛蓝`,a:`#2b35e0`,b:`#8a6bff`,top:`#eef0f7`,low:`#d5daea`,chrome:0},{id:`chrome`,label:`液态铬`,a:`#a9b2c0`,b:`#dfe3ea`,top:`#f0efec`,low:`#cfcdc8`,chrome:1}],W=8,G=new d;function K({ctl:e}){let t=_(e=>e.gl),n=(0,E.useRef)(0),r=(0,E.useRef)(x?2:0);C();let i=(0,E.useMemo)(()=>{let t=new Float32Array(819200),n=[0,1].map(()=>{let e=new Uint16Array(819200),t=new o(e,640,320,p,h);return t.minFilter=t.magFilter=m,{half:e,tex:t}}),r=e.skin,i=new v({vertexShader:z,fragmentShader:B,depthTest:!1,depthWrite:!1,uniforms:{tA:{value:n[0].tex},tB:{value:n[1].tex},uMorph:{value:0},uPuff:{value:0},uMelt:{value:0},uSlice:{value:0},uTime:{value:0},uYaw:{value:0},uPx:{value:.001},uInvProj:{value:new s},uCamWorld:{value:new s},uCam:{value:new u},uColA:{value:new d(r.a)},uColB:{value:new d(r.b)},uChrome:{value:r.chrome},uBgTop:{value:new d(r.top)},uBgLow:{value:new d(r.low)}}}),a=(e,r)=>{R(r,t);let{half:i,tex:a}=n[e];for(let e=0;e<i.length;e++)e%4<3&&(i[e]=l.toHalfFloat(t[e]));a.needsUpdate=!0};a(0,x?H[1].word:H[0].word);let f=new c;return f.setAttribute(`position`,new g([-1,-1,0,3,-1,0,-1,3,0],3)),{slots:n,mat:i,geo:f,load:a}},[e]);return(0,E.useLayoutEffect)(()=>void(e.load=i.load),[e,i]),(0,E.useEffect)(()=>()=>{i.slots.forEach(e=>e.tex.dispose()),i.mat.dispose(),i.geo.dispose()},[i]),y(({camera:a,size:o,pointer:s},c)=>{let l=Math.min(c,1/30);r.current+=l;let u=a,d=o.width<760,p=o.width/o.height,m=Math.tan(f.degToRad(u.fov/2)),h=Math.max(O*.86,D*(d?.96:1.08)/p)/(2*m)+.6;n.current+=((x||d?0:s.x)-n.current)*(1-Math.exp(-l*3));let g=(x?.36:Math.sin(r.current*.45)*.3)+e.yaw.get()-n.current*.16,_=f.clamp(.17+e.pitch.get(),.02,1.1);u.position.set(Math.sin(g)*Math.cos(_)*h,Math.sin(_)*h-.1,Math.cos(g)*Math.cos(_)*h),u.lookAt(0,-.14,0),u.setViewOffset(o.width,o.height,0,(x?0:d?.1:.06)*o.height,o.width,o.height),u.updateMatrixWorld();let v=i.mat.uniforms;v.uInvProj.value.copy(u.projectionMatrixInverse),v.uCamWorld.value.copy(u.matrixWorld),v.uCam.value.copy(u.position),v.uYaw.value=g,v.uPx.value=2*m/(o.height*t.getPixelRatio()),v.uTime.value=r.current,v.uMorph.value=e.morph.get(),v.uPuff.value=e.puff.get(),v.uMelt.value=e.melt.get(),v.uSlice.value=e.slice.get(),v.uChrome.value=e.chrome.get();let y=1-Math.exp(-l*5),b=e.skin;v.uColA.value.lerp(G.set(b.a),y),v.uColB.value.lerp(G.set(b.b),y),v.uBgTop.value.lerp(G.set(b.top),y),v.uBgLow.value.lerp(G.set(b.low),y)}),(0,V.jsx)(`mesh`,{geometry:i.geo,material:i.mat,frustumCulled:!1})}function q(){let e=x?`puff`:`extrude`,t=(0,E.useMemo)(()=>({puff:i(+!!x),melt:i(0),slice:i(0),morph:i(0),chrome:i(0),yaw:i(0),pitch:i(0),skin:U[0],load:()=>{}}),[]),[n,o]=(0,E.useState)(e),[s,c]=(0,E.useState)(`coral`),[l,u]=(0,E.useState)(``),[d,p]=(0,E.useState)(1.5),m=(0,E.useRef)(-1e9),h=(0,E.useRef)(e),g=(0,E.useRef)(``),_=(0,E.useRef)({slot:0,word:x?H[1].word:H[0].word,busy:!1,next:null}),v=e=>{let n=_.current;n.busy?n.next=e:e!==n.word&&(n.busy=!0,n.word=e,n.slot=+(n.slot===0),t.load(n.slot,e),r(t.morph,n.slot,{duration:.95,ease:[.6,0,.25,1]}).then(()=>{n.busy=!1;let e=n.next;n.next=null,e!==null&&v(e)}))},y=e=>{h.current=e,o(e);for(let n of[`puff`,`melt`,`slice`]){let i=n===e;r(t[n],+!!i,i&&n===`melt`?{duration:3.2,ease:[.3,0,.3,1]}:{type:`spring`,stiffness:70,damping:n===`puff`&&i?9:17})}g.current||v(H.find(t=>t.value===e).word)},C=e=>{m.current=performance.now();let t=[...e].slice(0,W).join(``);u(t),g.current=t.trim(),v(g.current||H.find(e=>e.value===h.current).word)},D=e=>{m.current=performance.now(),c(e),t.skin=U.find(t=>t.id===e),r(t.chrome,t.skin.chrome,{duration:.7,ease:[.4,0,.2,1]})};(0,E.useEffect)(()=>{if(x)return;let e=performance.now(),t=setInterval(()=>{let t=performance.now();if(t-m.current<14e3||t-e<6200||document.hidden)return;e=t;let n=H.findIndex(e=>e.value===h.current);y(H[(n+1)%H.length].value)},400);return()=>clearInterval(t)},[]);let O=(0,E.useRef)(null),k=(0,E.useRef)(null),A=H.find(e=>e.value===n),j=U.find(e=>e.id===s);return(0,V.jsxs)(`div`,{className:`stage sdt`,style:{background:`linear-gradient(${j.top}, ${j.low})`},onPointerDown:e=>{e.target.closest(`.dock`)||(m.current=performance.now(),k.current?.stop(),t.pitch.stop(),O.current={id:e.pointerId,x:e.clientX,y:e.clientY},e.currentTarget.setPointerCapture(e.pointerId))},onPointerMove:e=>{let n=O.current;n&&n.id===e.pointerId&&(t.yaw.set(t.yaw.get()-(e.clientX-n.x)*.006),t.pitch.set(f.clamp(t.pitch.get()+(e.clientY-n.y)*.004,-.15,.9)),n.x=e.clientX,n.y=e.clientY)},onPointerUp:e=>{if(O.current?.id!==e.pointerId)return;O.current=null;let n=t.yaw.getVelocity();t.yaw.set(t.yaw.get()-Math.PI*2*Math.round(t.yaw.get()/(Math.PI*2))),k.current=r(t.yaw,0,{type:`spring`,stiffness:26,damping:7,velocity:n}),r(t.pitch,0,{type:`spring`,stiffness:40,damping:12})},onPointerCancel:()=>O.current=null,children:[(0,V.jsx)(`style`,{children:J}),(0,V.jsxs)(b,{dpr:d,camera:{fov:30,near:.1,far:60},gl:{antialias:!1,alpha:!1},children:[(0,V.jsx)(w,{onDecline:()=>p(e=>Math.max(.75,e-.25))}),(0,V.jsx)(K,{ctl:t})]}),(0,V.jsxs)(`div`,{className:`overlay`,children:[(0,V.jsx)(T,{id:n,meta:`文字 → 距离场 → 光线步进`,title:A.label,sub:A.sub}),(0,V.jsxs)(`div`,{className:`dock`,children:[(0,V.jsx)(S,{items:H,value:n,onChange:e=>{m.current=performance.now(),y(e)}}),(0,V.jsx)(`span`,{className:`dock-sep`}),U.map(e=>(0,V.jsxs)(`button`,{className:`sdt-skin`,"aria-label":e.label,title:e.label,"aria-pressed":s===e.id,onClick:()=>D(e.id),children:[s===e.id&&(0,V.jsx)(a.span,{layoutId:`sdt-ring`,className:`sdt-ring`,transition:{type:`spring`,stiffness:520,damping:38}}),(0,V.jsx)(`i`,{style:{background:`linear-gradient(135deg, ${e.a}, ${e.b})`}})]},e.id)),(0,V.jsx)(`span`,{className:`dock-sep`}),(0,V.jsx)(`input`,{className:`sdt-input`,value:l,maxLength:W,placeholder:`输入你的词`,"aria-label":`输入你的词`,onChange:e=>C(e.target.value)})]}),(0,V.jsx)(`p`,{className:`hint`,children:`拖动转动文字`})]})]})}var J=`
.sdt { cursor: grab; touch-action: none; }
.sdt:active { cursor: grabbing; }
.sdt canvas { display: block; }
.sdt .big-label h1 { font-size: clamp(32px, 3.4vw, 48px); }
.sdt-skin { position: relative; flex: none; width: 32px; height: 34px; padding: 0; border: 0; background: none; cursor: pointer; display: grid; place-items: center; }
.sdt-skin i { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); }
.sdt-ring { position: absolute; left: 3px; top: 4px; width: 26px; height: 26px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--fg); }
.sdt-input {
  width: 116px; height: 34px; padding: 0 14px; border: 0; border-radius: 999px; outline: none;
  background: color-mix(in srgb, var(--fg) 6%, transparent); color: var(--fg); font: 500 13px/1 var(--sans);
}
.sdt-input:focus { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--fg) 45%, transparent); }
.sdt-input::placeholder { color: var(--fg-2); }
@media (max-width: 760px) {
  .sdt .dock { left: 16px; right: 16px; transform: none; }
  .sdt .dock .seg { padding: 0 10px; flex: none; }
  .sdt-input { flex: none; width: 104px; font-size: 16px; }
}
`;export{q as default};