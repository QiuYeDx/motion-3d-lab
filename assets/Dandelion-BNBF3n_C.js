import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./animate-J4Argp2O.js";import{t as i}from"./use-motion-value-C8St-fsU.js";import{i as a,r as o}from"./index-BFwfr_Xp.js";import{Dn as s,Dt as c,E as l,Jt as u,M as d,On as f,Qt as p,T as m,Tt as h,Vt as g,ct as _,dn as v,et as y,h as b,in as x,k as S,q as C,u as w,z as T}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as E}from"./react-three-fiber.esm-DYJHDjUA.js";import{t as D}from"./BufferGeometryUtils-wC5B9uva.js";import{n as O}from"./iso-CZs2huui.js";import{a as k}from"./isoWarmup-DLZfwdYq.js";import{t as A}from"./BigLabel-BNXVzJj7.js";var j=e(t(),1),M=n(),N=typeof window<`u`&&Math.min(window.innerWidth,window.innerHeight)<760?180:240,P=N*2,F=.13,I=.62,L=.2,R=4.8,z=Math.PI*(3-Math.sqrt(5)),B=0,V=1,H=2,U=new f(0,1,0);function W(){let e=document.createElement(`canvas`);e.width=256,e.height=256;let t=e.getContext(`2d`);t.lineCap=`round`;for(let e=0;e<64;e++){let n=e/64*Math.PI*2+(Math.random()-.5)*.05,r=122.88*(.86+Math.random()*.14),i=(Math.random()-.5)*.08,a=128+Math.cos(n+i)*r,o=128+Math.sin(n+i)*r,s=t.createLinearGradient(128,128,a,o);s.addColorStop(0,`rgba(255,255,255,0.15)`),s.addColorStop(.35,`rgba(255,255,255,0.75)`),s.addColorStop(1,`rgba(255,255,255,0.95)`),t.strokeStyle=s,t.lineWidth=1.3,t.beginPath(),t.moveTo(128,128),t.quadraticCurveTo(128+Math.cos(n)*r*.55,128+Math.sin(n)*r*.55,a,o),t.stroke(),t.lineWidth=.7,t.strokeStyle=`rgba(255,255,255,0.55)`;for(let e=0;e<9;e++){let e=.42+Math.random()*.56,a=128+Math.cos(n+i*e)*r*e,o=128+Math.sin(n+i*e)*r*e,s=n+(Math.random()<.5?-1:1)*(.5+Math.random()*.4),c=4+Math.random()*9;t.beginPath(),t.moveTo(a,o),t.lineTo(a+Math.cos(s)*c,o+Math.sin(s)*c),t.stroke()}}let n=t.createRadialGradient(128,128,0,128,128,10);n.addColorStop(0,`rgba(240,236,220,0.9)`),n.addColorStop(1,`rgba(240,236,220,0)`),t.fillStyle=n,t.fillRect(116,116,24,24);let r=new S(e);return r.colorSpace=``,r.anisotropy=4,r}function G(){let e=new v(1,8,6);e.scale(.014,.05,.014),e.translate(0,.062,0);let t=new T(.0034,.0034,1,4,1,!0);t.scale(1,.51,1),t.translate(0,.365,0);let n=(e,t)=>{let n=e.attributes.position.count,r=new Float32Array(n*3);for(let e=0;e<n;e++)r.set(t,e*3);return e.setAttribute(`color`,new m(r,3)),e.deleteAttribute(`uv`),e};return D([n(e,[.5,.42,.28]),n(t,[.88,.86,.78])])}function K(){let e=new d(L,40);e.rotateX(-Math.PI/2);let t=e.attributes.position;for(let e=0;e<t.count;e++){let n=Math.hypot(t.getX(e),t.getZ(e))/L;t.setY(e,.075*n)}return e.computeVertexNormals(),e}function q(){let e=[],t=[];for(let n=0;n<14;n++){let r=n/14*Math.PI*2+n%2*.2,i=Math.cos(r),a=Math.sin(r),o=.85+n*37%10/30,s=e.length/3;for(let n=0;n<=6;n++){let r=n/6,c=.07+.2*r*o,l=-.07-.36*r*r*o,u=.026*(1-r*.92);if(e.push(i*c-a*u,l,a*c+i*u),e.push(i*c+a*u,l,a*c-i*u),n<6){let e=s+n*2;t.push(e,e+1,e+2,e+1,e+3,e+2)}}}let n=new l;return n.setAttribute(`position`,new y(e,3)),n.setIndex(t),n.computeVertexNormals(),n}var J=`
attribute vec3 color;
attribute float aFade;
attribute float aBlur;
varying vec3 vCol;
varying vec3 vN;
varying float vFade;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vN = normalize(mat3(m) * normal);
  vCol = color;
  vFade = aFade * (1.0 - aBlur * 0.55);
  gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
}
`,Y=`
uniform vec3 uLight;
varying vec3 vCol;
varying vec3 vN;
varying float vFade;
void main() {
  if (vFade < 0.01) discard;
  float l = 0.62 + 0.38 * max(dot(normalize(vN), uLight), 0.0);
  gl_FragColor = vec4(vCol * l, vFade);
}
`,X=`
attribute float aFade;
attribute float aBlur;
varying vec2 vUv;
varying float vFade;
varying float vBlur;
varying float vFacing;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec4 w = m * vec4(position, 1.0);
  vec3 n = normalize(mat3(m) * vec3(0.0, 1.0, 0.0));
  vFacing = abs(dot(n, normalize(cameraPosition - w.xyz)));
  vUv = uv;
  vFade = aFade;
  vBlur = aBlur;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,Z=`
uniform sampler2D tPap;
uniform vec3 uTint;
varying vec2 vUv;
varying float vFade;
varying float vBlur;
varying float vFacing;
void main() {
  if (vFade < 0.01) discard;
  float a = texture2D(tPap, vUv, vBlur * 3.5).a;
  // seen edge-on the filaments stack up: a touch denser
  a *= mix(1.25, 0.9, vFacing);
  a *= vFade * (1.0 - vBlur * 0.45);
  if (a < 0.004) discard;
  vec3 col = gl_FrontFacing ? vec3(1.0) : uTint;
  gl_FragColor = vec4(col, min(a, 1.0));
}
`,Q=`
uniform vec2 uBend;
uniform float uLen;
varying vec3 vN;
varying float vS;
void main() {
  vec3 p = position;
  float s = clamp(p.y / uLen, 0.0, 1.0);
  p.x += uBend.x * s * s;
  p.z += uBend.y * s * s;
  vS = s;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`,ee=`
uniform vec3 uLow, uHigh;
varying vec3 vN;
varying float vS;
void main() {
  vec3 n = normalize(vN);
  float l = 0.55 + 0.45 * max(dot(n, normalize(vec3(-0.5, 0.4, 0.8))), 0.0);
  float rim = pow(1.0 - abs(n.z), 2.0) * 0.18;
  vec3 col = mix(uLow, uHigh, smoothstep(0.0, 1.0, vS)) * l + rim;
  gl_FragColor = vec4(col, 1.0);
}
`,$=`
varying vec3 vN;
varying vec3 vP;
void main() {
  vN = normalize(normalMatrix * normal);
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,te=`
varying vec3 vN;
varying vec3 vP;
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec3 n = normalize(vN);
  float l = 0.5 + 0.5 * max(dot(n, normalize(vec3(-0.5, 0.6, 0.7))), 0.0);
  // pitted surface where the seeds sat
  vec3 d = normalize(vP);
  vec2 sph = vec2(atan(d.z, d.x) * 9.0, acos(clamp(d.y, -1.0, 1.0)) * 9.0);
  vec2 cell = fract(sph) - 0.5;
  float pit = smoothstep(0.24, 0.12, length(cell)) * step(0.25, hash12(floor(sph)));
  vec3 col = mix(vec3(0.82, 0.74, 0.55), vec3(0.55, 0.45, 0.3), pit * 0.8);
  gl_FragColor = vec4(col * l, 1.0);
}
`,ne=`
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 n = normalize(vN);
  float l = 0.6 + 0.4 * abs(dot(n, normalize(vec3(-0.5, 0.6, 0.7))));
  vec3 col = mix(vec3(0.36, 0.45, 0.22), vec3(0.5, 0.58, 0.3), smoothstep(-0.4, -0.05, vP.y));
  gl_FragColor = vec4(col * l, 1.0);
}
`;function re(e){return 1+2.5*(e-1)**3+1.5*(e-1)**2}function ie({ctl:e}){let t=b(e=>e.size);k();let n=(0,j.useMemo)(()=>{let e=G(),t=K(),n=new _(new Float32Array(P),1),r=new _(new Float32Array(P),1);n.setUsage(C),r.setUsage(C),e.setAttribute(`aFade`,n),e.setAttribute(`aBlur`,r),t.setAttribute(`aFade`,n),t.setAttribute(`aBlur`,r);let i=W(),a=new x({vertexShader:J,fragmentShader:Y,uniforms:{uLight:{value:new f(-.5,.7,.6).normalize()}},transparent:!0}),o=new x({vertexShader:X,fragmentShader:Z,uniforms:{tPap:{value:i},uTint:{value:new f(.86,.87,.82)}},transparent:!0,depthWrite:!1,side:2}),c=new T(.026,.034,R,10,30,!0);return c.translate(0,R/2,0),{seedGeo:e,papGeo:t,fade:n,blur:r,papTex:i,seedMat:a,papMat:o,stemGeo:c,stemMat:new x({vertexShader:Q,fragmentShader:ee,uniforms:{uBend:{value:new s},uLen:{value:R},uLow:{value:new f(.36,.46,.24)},uHigh:{value:new f(.55,.6,.36)}}}),recGeo:new v(F,24,16),recMat:new x({vertexShader:$,fragmentShader:te}),bractGeo:q(),bractMat:new x({vertexShader:$,fragmentShader:ne,side:2})}},[]);(0,j.useEffect)(()=>()=>{for(let e of Object.values(n))`dispose`in e&&typeof e.dispose==`function`&&e.dispose()},[n]);let r=(0,j.useMemo)(()=>{let e=new Float32Array(N*3),t=[],n=new Float32Array(N),r=new Uint8Array(N),i=new Float32Array(N);for(let a=0;a<N;a++){let o=1-2*((a+.5)/(N/.95)),s=Math.sqrt(1-o*o),c=a*z;e[a*3]=Math.cos(c)*s,e[a*3+1]=o,e[a*3+2]=Math.sin(c)*s;let l=new f(e[a*3],e[a*3+1],e[a*3+2]);t.push(new u().setFromUnitVectors(U,l).multiply(new u().setFromAxisAngle(U,Math.random()*Math.PI*2))),n[a]=.18+.82*Math.random()**.8,r[a]=B,i[a]=1e9}return{n:e,q:t,thr:n,state:r,growT:i,fp:new Float32Array(N*3),fv:new Float32Array(N*3),fa:new Float32Array(N*3),fspin:new Float32Array(N),fspinR:new Float32Array(N),fk:new Float32Array(N),fage:new Float32Array(N),fon:new Uint8Array(N),flean:new Float32Array(N*2)}},[]),i=(0,j.useRef)(null),a=(0,j.useRef)(null),o=(0,j.useRef)(null),l=(0,j.useRef)(null),d=(0,j.useMemo)(()=>({time:0,bend:new s,bendV:new s,m:new c,m2:new c,pm:new c,zero:new c().makeScale(0,0,0),v:new f,v2:new f,w:new f,q:new u,q2:new u,s:new f,headPos:new f,headQ:new u,ray:new p,plane:new g(new f(0,0,1),0),ndc:new s,ptrP:new f(99,99,0),ptrDir:new f(1,0,0),ptrLevel:0,micLevel:0,nextPuff:3,nextGust:O?1e9:9,posterPuff:O,regrowAt:-1,regrowSeen:0,lastStats:0,camDist:7,base:new f}),[]),m=(e,t,n)=>{let i=-1,a=-1,s=-1;for(let e=0;e<N;e++){if(!r.fon[e]){i=e;break}r.fage[e]>s&&(s=r.fage[e],a=e)}i<0&&(i=a);let c=o.current.matrixWorld;d.v.set(r.n[e*3],r.n[e*3+1],r.n[e*3+2]).transformDirection(c),d.w.copy(d.v).multiplyScalar(F).add(d.headPos),r.fp[i*3]=d.w.x,r.fp[i*3+1]=d.w.y,r.fp[i*3+2]=d.w.z;let l=n*(.3+Math.random()*1),u=(Math.random()-.5)*.9,f=(Math.random()-.4)*.9,p=(Math.random()-.5)*1.4;r.fv[i*3]=(t.x+u)*l+d.v.x*.45,r.fv[i*3+1]=(t.y+f)*l+d.v.y*.45,r.fv[i*3+2]=(t.z+p)*l+d.v.z*.45,r.fa[i*3]=d.v.x,r.fa[i*3+1]=d.v.y,r.fa[i*3+2]=d.v.z,r.fspin[i]=Math.random()*6.28,r.fspinR[i]=(Math.random()<.5?-1:1)*(.8+Math.random()*2.2),r.fk[i]=.9+Math.random()*2;let m=Math.random()*Math.PI*2,h=.15+Math.random()*.4;r.flean[i*2]=Math.cos(m)*h,r.flean[i*2+1]=Math.sin(m)*h,r.fage[i]=0,r.fon[i]=1,r.state[e]=V,r.growT[e]=1e9};return w((s,c)=>{let u=Math.min(c,1/30);d.time+=u;let f=d.time,p=s.camera,{width:g,height:_}=t,v=g/_,y=performance.now(),b=g<760,x=7/Math.min(1,v*1.25);d.camDist=x,p.position.set(Math.sin(f*.07)*.25,.15+Math.sin(f*.05)*.08,x),p.lookAt(0,0,0);let S=O||b?0:.35,C=O?.15:b?.95:.35;d.base.set(S-.25,C-R,0);let w=e.gust.get()*e.gustS.current,T=e.gustDir.current,E=e.ptr.current,D=Math.hypot(E.vx,E.vy);if(y-E.t<90&&D>260&&(d.ray.setFromCamera(d.ndc.set(E.x,E.y),p),d.ray.ray.intersectPlane(d.plane,d.v))){let e=Math.min(1.5,(D-260)/1500);e>d.ptrLevel*.7&&(d.ptrP.copy(d.v),d.ptrDir.set(E.vx,-E.vy,-.15*D).normalize()),d.ptrLevel=Math.max(d.ptrLevel,e)}d.ptrLevel*=Math.exp(-u*3.2);let k=e.mic.current;if(k.an&&k.buf){k.an.getFloatTimeDomainData(k.buf);let t=0;for(let e=0;e<k.buf.length;e++)t+=k.buf[e]*k.buf[e];let n=Math.sqrt(t/k.buf.length);k.level+=(n-k.level)*(n>k.level?.5:.08),e.micBar.current&&(e.micBar.current.style.transform=`scaleX(${Math.min(1,k.level*6).toFixed(3)})`)}let A=k.an?h.clamp((k.level-.035)*9,0,1.6):0;d.micLevel=A,A>.05&&(e.lastUser.current=y);let j=(.5+Math.sin(f*.37)*.35+Math.sin(f*1.13)*.15)*.08+w*T.x*.9+A*.55+d.ptrLevel*d.ptrDir.x*.7*Math.exp(-d.ptrP.distanceToSquared(d.headPos)*.4),M=Math.sin(f*.29+1)*.05+w*T.z*.6-A*.35;d.bendV.x+=(-d.bend.x*9-d.bendV.x*2.2+j*9)*u,d.bendV.y+=(-d.bend.y*9-d.bendV.y*2.2+M*9)*u,d.bend.x+=d.bendV.x*u,d.bend.y+=d.bendV.y*u,n.stemMat.uniforms.uBend.value.copy(d.bend),l.current&&l.current.position.copy(d.base);let P=o.current,L=R;d.headPos.set(d.base.x+d.bend.x,d.base.y+L-Math.abs(d.bend.x)*.12,d.base.z+d.bend.y),P.position.copy(d.headPos),P.rotation.set(Math.atan(2*d.bend.y/L),0,-Math.atan(2*d.bend.x/L)),P.updateMatrixWorld(),d.headQ.setFromRotationMatrix(P.matrixWorld),e.regrow.current!==d.regrowSeen&&(d.regrowSeen=e.regrow.current,d.regrowAt=f);let z=0,W=0;for(let e=0;e<N;e++)r.state[e]===B?z++:r.state[e]===H&&W++;if(d.regrowAt<0&&z+W<N*.12&&(d.regrowAt=f+2.5),d.regrowAt>=0&&f>=d.regrowAt){d.regrowAt=-1;for(let e=0;e<N;e++)r.state[e]===V&&(r.state[e]=H,r.growT[e]=f+e/N*2.8+Math.random()*.12)}if(d.posterPuff&&f>.4){d.posterPuff=!1,d.v2.set(1,.6,.1).normalize();for(let e=0,t=7;e<14&&t<N;t+=17,e++)m(t,d.v2,.55)}let G=y-e.lastUser.current>6e3;if(f>d.nextPuff&&(d.nextPuff=f+2.5+Math.random()*3,z>N*.3&&!O)){let e=1+Math.floor(Math.random()*2.4);d.v2.set(1,.3,(Math.random()-.5)*.6).normalize();for(let t=0;t<e;t++){let e=-1,t=1e9;for(let n=0;n<24;n++){let n=Math.floor(Math.random()*N);if(r.state[n]!==B)continue;let i=r.thr[n]- -r.n[n*3]*.2;i<t&&(t=i,e=n)}e>=0&&m(e,d.v2,.6)}}G&&f>d.nextGust&&!k.an&&(d.nextGust=f+14+Math.random()*3,z>N*.12&&e.blow(.8+(1-z/N)*.7+Math.random()*.2)),G||(d.nextGust=Math.max(d.nextGust,f+8));let K=i.current,q=a.current,J=n.fade.array,Y=n.blur.array,X=Math.min(1,w+A*.6+d.ptrLevel*.5);for(let e=0;e<N;e++){let t=r.state[e];if(t===V||t===H&&f<r.growT[e]){K.setMatrixAt(e,d.zero),q.setMatrixAt(e,d.zero),J[e]=0;continue}let n=1,i=1;if(t===H){let t=(f-r.growT[e])/.9;n=t>=1?1:Math.max(.001,re(Math.min(1,t))),i=h.smoothstep(t,.35,1.25),t>=1.3&&(r.state[e]=B)}if(d.v.set(r.n[e*3],r.n[e*3+1],r.n[e*3+2]),d.w.copy(d.v).applyQuaternion(d.headQ),t===B){let t=0;if(w>.01&&(t+=w*(.65+.45*-d.w.dot(T))),A>.01&&(t+=A*(.65+.45*d.w.z)),d.ptrLevel>.02){d.v2.copy(d.v).multiplyScalar(I).applyQuaternion(d.headQ).add(d.headPos);let e=d.v2.distanceToSquared(d.ptrP);t+=d.ptrLevel*Math.exp(-e*2.2)*(.7+.5*-d.w.dot(d.ptrDir))*1.4}if(t>r.thr[e]&&Math.random()<(t-r.thr[e])*u*4+.006){let n=d.ptrLevel*Math.exp(-d.ptrP.distanceToSquared(d.headPos))>w+A?d.ptrDir:A>w?d.v2.set(.55,.35,-1).normalize():T;m(e,n,.7+t*.9),K.setMatrixAt(e,d.zero),q.setMatrixAt(e,d.zero),J[e]=0;continue}}d.q.copy(r.q[e]),X>.01&&(d.q2.setFromAxisAngle(d.v2.set(Math.sin(e*1.7),0,Math.cos(e*2.3)).normalize(),Math.sin(f*17+e)*.06*X),d.q.premultiply(d.q2)),d.s.setScalar(n),d.m.compose(d.v.multiplyScalar(F*.92),d.q,d.s),d.m.premultiply(P.matrixWorld),K.setMatrixAt(e,d.m);let a=.2+.8*i;d.pm.makeScale(a,.4+.6*i,a),d.pm.setPosition(0,I,0),d.m2.multiplyMatrices(d.m,d.pm),q.setMatrixAt(e,d.m2),J[e]=Math.min(1,n*1.4),Y[e]=0}let Z=.32+Math.sin(f*.21)*.1,Q=f;for(let e=0;e<N;e++){let t=N+e;if(!r.fon[e]){K.setMatrixAt(t,d.zero),q.setMatrixAt(t,d.zero),J[t]=0;continue}let n=e*3,i=r.fp[n],a=r.fp[n+1],o=r.fp[n+2],s=e*2.399,c=Math.sin(1.3*a+.7*Q+1.7+s)+.5*Math.sin(2.9*o-.5*Q+s*.7),l=Math.sin(1.1*o+.6*Q+.3+s)+.5*Math.sin(2.7*i+.8*Q-s),f=Math.sin(1.2*i-.5*Q+2.1+s)+.5*Math.sin(2.3*a+.4*Q+s*1.3),p=Z+c*.36+w*T.x*1.25+A*.8,m=.05+l*.36+w*T.y*1.25+A*.4,g=f*.3+w*T.z*1.25-A*.9;if(d.ptrLevel>.02){let e=i-d.ptrP.x,t=a-d.ptrP.y,n=Math.exp(-(e*e+t*t)*.9)*d.ptrLevel*3;p+=d.ptrDir.x*n,m+=d.ptrDir.y*n,g+=d.ptrDir.z*n}let _=r.fk[e];r.fv[n]+=(p-r.fv[n])*_*u,r.fv[n+1]+=((m-r.fv[n+1])*_-.55)*u,r.fv[n+2]+=(g-r.fv[n+2])*_*u,r.fp[n]+=r.fv[n]*u,r.fp[n+1]+=r.fv[n+1]*u,r.fp[n+2]+=r.fv[n+2]*u,r.fage[e]+=u,d.v.set((p-r.fv[n])*.6+r.flean[e*2]+Math.sin(Q*(1.6+e%7*.21)+e)*.3,1,(g-r.fv[n+2])*.6+r.flean[e*2+1]+Math.cos(Q*(1.3+e%5*.27)+e)*.3).normalize(),d.w.set(r.fa[n],r.fa[n+1],r.fa[n+2]),d.w.lerp(d.v,1-Math.exp(-u*.8)).normalize(),r.fa[n]=d.w.x,r.fa[n+1]=d.w.y,r.fa[n+2]=d.w.z,r.fspin[e]+=r.fspinR[e]*u,d.q.setFromUnitVectors(U,d.w),d.q2.setFromAxisAngle(U,r.fspin[e]),d.q.multiply(d.q2),d.v.set(r.fp[n],r.fp[n+1],r.fp[n+2]);let y=Math.tan(h.degToRad(17.5))*(x-d.v.z),b=y*v;if(Math.abs(d.v.x)>b+.8||d.v.y>y+.8||d.v.y<-y-.8||d.v.z>x-.6||r.fage[e]>22){r.fon[e]=0,K.setMatrixAt(t,d.zero),q.setMatrixAt(t,d.zero),J[t]=0;continue}d.s.setScalar(1),d.m.compose(d.v,d.q,d.s),K.setMatrixAt(t,d.m);let S=1+Math.sin(Q*3+e)*.04,C=Math.min(1,r.fage[e]*1.5);d.pm.makeScale(S,1+C*1.6,S),d.pm.setPosition(0,I,0),d.m2.multiplyMatrices(d.m,d.pm),q.setMatrixAt(t,d.m2),J[t]=Math.min(1,(22-r.fage[e])/2);let E=Math.abs(d.v.z);Y[t]=h.clamp((E-.4)*.45,0,1)}if(K.instanceMatrix.needsUpdate=!0,q.instanceMatrix.needsUpdate=!0,n.fade.needsUpdate=!0,n.blur.needsUpdate=!0,y-d.lastStats>200){d.lastStats=y;let t=0;for(let e=0;e<N;e++)t+=r.fon[e];let n=W>0?2:+(z<N*.96||t>6);e.onStats(z,n)}}),(0,M.jsxs)(M.Fragment,{children:[(0,M.jsx)(`mesh`,{ref:l,geometry:n.stemGeo,material:n.stemMat,frustumCulled:!1}),(0,M.jsxs)(`group`,{ref:o,children:[(0,M.jsx)(`mesh`,{geometry:n.recGeo,material:n.recMat}),(0,M.jsx)(`mesh`,{geometry:n.bractGeo,material:n.bractMat})]}),(0,M.jsx)(`instancedMesh`,{ref:i,args:[n.seedGeo,n.seedMat,P],frustumCulled:!1}),(0,M.jsx)(`instancedMesh`,{ref:a,args:[n.papGeo,n.papMat,P],frustumCulled:!1,renderOrder:2})]})}function ae(){let e=(0,j.useMemo)(()=>{let e=17,t=()=>(e=e*1664525+1013904223>>>0)/4294967296,n=``;for(let e=-20;e<1620;e+=6+t()*14){let r=60+t()*170,i=(t()-.5)*60,a=3+t()*6;n+=`M${(e-a).toFixed(1)} 300 Q${(e+i*.3).toFixed(1)} ${(300-r*.6).toFixed(1)} ${(e+i).toFixed(1)} ${(300-r).toFixed(1)} Q${(e+i*.3+a).toFixed(1)} ${(300-r*.6).toFixed(1)} ${(e+a).toFixed(1)} 300 Z `}return n},[]);return(0,M.jsxs)(M.Fragment,{children:[(0,M.jsx)(`div`,{className:`dl-bokeh`,"aria-hidden":!0}),(0,M.jsx)(`svg`,{className:`dl-grass`,viewBox:`0 0 1600 300`,preserveAspectRatio:`xMidYMax slice`,"aria-hidden":!0,children:(0,M.jsx)(`path`,{d:e,fill:`#7d8f5a`,opacity:.5})})]})}var oe=[{zh:`绒球`,en:`Seed head`,aside:`${N} seeds · 137.5°`},{zh:`随风飘散`,en:`Dispersal`,aside:`drag ≫ gravity`},{zh:`重新长出`,en:`Regrowth`,aside:`spiral, crown first`}];function se(){let e=i(0),t=(0,j.useRef)(new f(1,.3,-.3).normalize()),n=(0,j.useRef)(1),s=(0,j.useRef)({x:0,y:0,vx:0,vy:0,t:-1e9}),c=(0,j.useRef)(0),l=(0,j.useRef)({an:null,buf:null,level:0}),u=(0,j.useRef)(null),d=(0,j.useRef)(-1e9),[p,m]=(0,j.useState)({attached:N,phase:0}),[h,g]=(0,j.useState)(`off`),[_,v]=(0,j.useState)(null),y=(0,j.useRef)(null),b=(0,j.useCallback)(i=>{t.current.set(1,.45+Math.random()*.2,(Math.random()-.5)*.8).normalize(),n.current=i,r(e,[0,1,.7,0],{duration:2.2,times:[0,.18,.5,1],ease:`easeInOut`})},[e]),x=(0,j.useCallback)((e,t)=>{m(n=>n.attached===e&&n.phase===t?n:{attached:e,phase:t})},[]),S=(0,j.useMemo)(()=>({gust:e,gustDir:t,gustS:n,ptr:s,regrow:c,mic:l,micBar:u,blow:b,lastUser:d,onStats:x}),[e,b,x]),C=(0,j.useCallback)(()=>{y.current?.s.getTracks().forEach(e=>e.stop()),y.current?.ctx.close(),y.current=null,l.current.an=null,l.current.level=0},[]);(0,j.useEffect)(()=>C,[C]),(0,j.useEffect)(()=>{if(!_)return;let e=setTimeout(()=>v(null),3200);return()=>clearTimeout(e)},[_]);let w=async()=>{if(h===`on`)C(),g(`off`);else if(!navigator.mediaDevices?.getUserMedia)g(`denied`),v(`这个浏览器不支持麦克风 · 点「吹一口」试试`);else{g(`asking`);try{let e=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!1,noiseSuppression:!1,autoGainControl:!1}}),t=new AudioContext,n=t.createMediaStreamSource(e),r=t.createAnalyser();r.fftSize=1024,n.connect(r),y.current={s:e,ctx:t},l.current.an=r,l.current.buf=new Float32Array(r.fftSize),g(`on`),v(`对着麦克风吹气 · 越用力种子飞得越多`)}catch{g(`denied`),v(`没有拿到麦克风权限 · 点「吹一口」也一样`)}}},T=e=>!!e.target.closest?.(`.dock`),D=oe[p.phase];return(0,M.jsxs)(`div`,{className:`stage dl-stage`,style:{touchAction:`none`},onPointerMove:e=>{if(T(e))return;let t=e.currentTarget.getBoundingClientRect(),n=(e.clientX-t.left)/t.width*2-1,r=-((e.clientY-t.top)/t.height)*2+1,i=s.current,a=performance.now(),o=Math.max(8,a-i.t)/1e3;a-i.t<150?(i.vx=i.vx*.4+(n-i.x)*t.width/2/o*.6,i.vy=i.vy*.4+-(r-i.y)*t.height/2/o*.6):(i.vx=0,i.vy=0),i.x=n,i.y=r,i.t=a,d.current=a},children:[(0,M.jsx)(`style`,{children:`
        .dl-stage { background:
          radial-gradient(46% 52% at 60% 40%, #aebd98 0%, rgba(174,189,152,0.55) 45%, rgba(174,189,152,0) 100%),
          radial-gradient(120% 90% at 50% 110%, #c3cdb1 0%, #dbe2d1 45%, #eef1ea 80%); }
        .dl-bokeh { position: absolute; inset: 0; pointer-events: none;
          background:
            radial-gradient(circle at 12% 30%, rgba(255,255,255,0.55) 0, rgba(255,255,255,0) 7%),
            radial-gradient(circle at 86% 22%, rgba(255,255,255,0.45) 0, rgba(255,255,255,0) 9%),
            radial-gradient(circle at 78% 70%, rgba(240,214,92,0.55) 0, rgba(240,214,92,0) 4.5%),
            radial-gradient(circle at 22% 78%, rgba(240,214,92,0.45) 0, rgba(240,214,92,0) 3.5%),
            radial-gradient(circle at 93% 84%, rgba(240,214,92,0.4) 0, rgba(240,214,92,0) 3%),
            radial-gradient(circle at 40% 18%, rgba(255,255,255,0.35) 0, rgba(255,255,255,0) 6%);
          filter: blur(6px); }
        .dl-grass { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: min(260px, 30vh); pointer-events: none; filter: blur(5px); }
        .dl-stage canvas { position: relative; }
        .dl-stage .big-label h1 { color: #2d3524; }
        .dl-stage .big-label-meta, .dl-stage .big-label p { color: #56604a; }
        .dl-mic { display: inline-flex; align-items: center; gap: 8px; }
        .dl-meter { position: relative; display: inline-block; width: 26px; height: 4px; border-radius: 2px; overflow: hidden;
          background: color-mix(in srgb, var(--fg) 14%, transparent); }
        .dl-meter b { position: absolute; inset: 0; background: #7d8f5a; transform-origin: left center; transform: scaleX(0); }
        .dl-mic i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; opacity: .35; }
        .dl-mic[data-state='on'] i { opacity: 1; background: #d2553a; }
        .dl-toast { position: absolute; left: 50%; bottom: 84px; transform: translateX(-50%); padding: 9px 16px; border-radius: 999px;
          font: 500 13px/1 var(--sans); color: var(--fg); background: var(--glass); box-shadow: inset 0 0 0 1px var(--glass-line);
          backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); white-space: nowrap; pointer-events: none; }
        @media (max-width: 760px) {
          .dl-stage .dock .seg { padding: 0 11px; }
          .dl-meter { width: 18px; }
        }
      `}),(0,M.jsx)(ae,{}),(0,M.jsx)(E,{dpr:[1,2],camera:{position:[0,.15,7],fov:35,near:.1,far:60},gl:{antialias:!0,alpha:!0},children:(0,M.jsx)(ie,{ctl:S})}),(0,M.jsxs)(`div`,{className:`overlay`,children:[(0,M.jsx)(A,{id:String(p.phase),meta:`${p.attached} / ${N} 颗种子还在`,title:D.zh,sub:D.en,aside:D.aside}),(0,M.jsx)(a,{children:_&&(0,M.jsx)(o.p,{className:`dl-toast`,initial:{opacity:0,y:8,x:`-50%`},animate:{opacity:1,y:0,x:`-50%`},exit:{opacity:0,y:4,x:`-50%`},transition:{duration:.3,ease:[.23,1,.32,1]},children:_},_)}),(0,M.jsxs)(`div`,{className:`dock`,children:[(0,M.jsx)(`button`,{className:`seg`,onClick:()=>{d.current=performance.now(),b(1.15)},children:(0,M.jsx)(`span`,{children:`吹一口`})}),(0,M.jsxs)(`button`,{className:`seg dl-mic`,"data-state":h,"aria-pressed":h===`on`,onClick:w,children:[h===`on`&&(0,M.jsx)(`span`,{className:`seg-bg`}),(0,M.jsxs)(`span`,{className:`dl-mic`,children:[(0,M.jsx)(`i`,{}),h===`asking`?`请求中…`:h===`denied`?`麦克风不可用`:`麦克风`,h===`on`&&(0,M.jsx)(`span`,{className:`dl-meter`,children:(0,M.jsx)(`b`,{ref:e=>void(u.current=e)})})]})]}),(0,M.jsx)(`span`,{className:`dock-sep`}),(0,M.jsx)(`button`,{className:`seg`,onClick:()=>{d.current=performance.now(),c.current++},children:(0,M.jsx)(`span`,{children:`重新长出`})})]}),(0,M.jsxs)(`p`,{className:`hint`,children:[`划过绒球扬起一阵风`,(0,M.jsx)(`br`,{}),`静置时微风会带走几颗`]})]})]})}export{se as default};