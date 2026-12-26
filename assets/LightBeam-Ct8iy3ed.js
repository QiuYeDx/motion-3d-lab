import{a as e,n as t,t as n}from"./jsx-runtime-D3jfb0Ew.js";import{t as r}from"./use-spring-BnbsTDSd.js";import{t as i}from"./use-motion-value-C8St-fsU.js";import{i as a,r as o}from"./index-BFwfr_Xp.js";import{Dn as s,On as c,h as l,u}from"./events-9ce18a08.esm-Doz0uHhY.js";import{t as d}from"./react-three-fiber.esm-DYJHDjUA.js";import{n as f}from"./iso-CZs2huui.js";import{t as p}from"./Seg-CSJd-HoZ.js";import{n as m,r as h}from"./glsl-CWQmPFgc.js";var g=e(t(),1),_=n(),v=`
precision highp float;
uniform vec2 uRes;      // css px
uniform float uDpr, uTime, uBeam, uPulse, uHit, uOn;
uniform vec3 uEdge;     // x0, x1, y (css px, y down)
uniform vec3 uTint, uHot;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
// mist above the edge, q = offset from the landing point (x right, y up). The flow is x' = kx, y' = -ky, so the noise is
// looked up where the air was a moment ago; two copies half a cycle apart hide the reset
float mist(vec2 q) {
  float s = 0.0;
  for (int i = 0; i < 2; i++) {
    float ph = fract(uTime * 0.11 + 0.5 * float(i));
    float e = exp(ph * 1.1 - 0.45);
    vec2 from = vec2(q.x / e, (q.y + 30.0) * e) * 0.0105;
    from += 0.55 * vec2(vn(from * 1.7 + uTime * 0.1), vn(from * 1.7 + 40.0 - uTime * 0.08));
    s += fbm(from + float(i) * 31.7 + floor(uTime * 0.11 + 0.5 * float(i)) * 5.1) * (1.0 - abs(ph * 2.0 - 1.0));
  }
  return s;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  float up = uEdge.z - p.y;
  float dx = p.x - uBeam;
  float ax = abs(dx);
  float hw = 0.5 * (uEdge.y - uEdge.x);
  vec3 col = vec3(0.0);
  float over = max(uEdge.x - p.x, p.x - uEdge.y);
  // the window itself covers whatever is drawn under it; past its corners the light fades instead of stopping
  float above = up > 0.0 ? 1.0 : exp(up / 60.0);
  float power = uOn * (1.0 + uHit * 0.7);

  // the beam itself: a hot thread in ever wider and fainter sleeves
  float reach = 0.42 + 0.58 * exp(-max(up, 0.0) / (uEdge.z * 0.62));
  float w = 1.0 + 0.6 * exp(-max(up, 0.0) / 40.0);
  float thread = 1.0 / (1.0 + pow(ax / (1.5 * w), 2.6));
  float flick = 0.95 + 0.05 * sin(uTime * 7.0) * sin(uTime * 3.1);
  vec3 beam = uHot * thread * 1.25 + uTint * (exp(-ax / 9.0) * 0.62 + exp(-ax / 38.0) * 0.26 + exp(-ax / 150.0) * 0.11);
  col += beam * reach * above * power * flick;
  // a pulse on its way down
  float py = mix(-160.0, uEdge.z, uPulse) - p.y;
  float bead = step(0.0, py) * exp(-py / 120.0) * smoothstep(0.0, 6.0, py) * step(0.001, uPulse) * step(uPulse, 0.999) * above;
  col += (uHot * exp(-ax / 4.0) * 1.6 + uTint * exp(-ax / 34.0) * 0.9) * bead;

  // light spilling along the edge
  float along = exp(-pow(ax / (hw * 0.62), 1.4));
  float inside = smoothstep(uEdge.x - 1.0, uEdge.x + 40.0, p.x) * (1.0 - smoothstep(uEdge.y - 40.0, uEdge.y + 1.0, p.x));
  float flat_ = length(vec2(dx * 0.2, up * 1.15));
  col += uTint * exp(-flat_ / 24.0) * 0.95 * power * above;
  col += uHot * exp(-length(vec2(dx * 0.075, up)) / 3.6) * 1.1 * power * above * inside;
  float ring = exp(-pow((ax - (1.0 - uHit) * hw * 1.15) / 46.0, 2.0)) * uHit * step(0.01, uHit);
  col += (uTint + uHot * 0.4) * ring * exp(-max(up, 0.0) / 16.0) * above * inside * 1.2;

  // mist: s runs along the surface of the window (over the corner and down its side), d is the height above it
  float side = p.x < uBeam ? uBeam - uEdge.x : uEdge.y - uBeam;
  vec2 q = vec2(over, up) + 16.0;
  float d = max(length(max(q, 0.0)) - 16.0, 0.0); // rounded corner, radius 16
  float run = min(ax, side) + (over > 0.0 ? max(-up, 0.0) : 0.0);
  float body = exp(-d / (40.0 + 85.0 * exp(-run / 150.0))) * exp(-pow(run / (hw * 0.78), 1.25));
  if (body > 0.003) {
    float m = smoothstep(0.24, 0.74, mist(vec2(sign(dx) * run, d)));
    col += (uTint * 1.25 + uHot * 0.42 * exp(-run / 110.0)) * m * body * 1.7 * power;
  }

  // dust in the light
  vec2 g = vec2(p.x, p.y + uTime * 14.0) / 26.0;
  vec2 id = floor(g);
  float r = h21(id);
  vec2 c = vec2(0.2 + 0.6 * h21(id + 3.7), 0.2 + 0.6 * h21(id + 9.1));
  c.x += 0.18 * sin(uTime * (0.4 + r) + r * 40.0);
  float mote = smoothstep(0.075 * r, 0.0, length(fract(g) - c)) * step(0.72, r);
  col += uHot * mote * (exp(-ax / 92.0) * reach + 0.5 * exp(-length(vec2(dx * 0.32, up)) / 60.0)) * above * power * (0.4 + 0.6 * sin(uTime * 2.0 + r * 80.0));

  // night behind it all
  vec2 v = p / uRes;
  vec3 bg = mix(vec3(0.017, 0.022, 0.042), vec3(0.027, 0.034, 0.062), smoothstep(0.0, 1.0, v.y));
  bg += uTint * 0.05 * exp(-length((p - vec2(uBeam, uEdge.z)) / vec2(uRes.x * 0.42, 420.0)));
  col = bg + col;
  col = 1.0 - exp(-col * 1.25);
  col += (h21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`,y={blue:{label:`冰蓝`,tint:`#2f7bff`,hot:`#e4f0ff`},amber:{label:`琥珀`,tint:`#ff7a1c`,hot:`#fff0d6`},mint:{label:`薄荷`,tint:`#0fbf8a`,hot:`#dcfff2`},rose:{label:`玫红`,tint:`#ff2f74`,hot:`#ffe4ee`}};function b({shared:e,beam:t,tone:n}){let{size:r,viewport:i}=l(),a=h(()=>({uniforms:{uRes:{value:new s},uDpr:{value:1},uTime:{value:0},uBeam:{value:0},uPulse:{value:0},uHit:{value:0},uOn:{value:0},uEdge:{value:new c},uTint:{value:new c(...m(y[n].tint))},uHot:{value:new c(...m(y[n].hot))}},vertexShader:`void main() { gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }`,fragmentShader:v,depthTest:!1,depthWrite:!1})),o=(0,g.useRef)({tint:new c,hot:new c});return o.current.tint.set(...m(y[n].tint)),o.current.hot.set(...m(y[n].hot)),u((n,s)=>{let c=Math.min(s,1/30),l=a.uniforms,u=e.current;l.uRes.value.set(r.width,r.height),l.uDpr.value=i.dpr,l.uTime.value+=c,l.uBeam.value=t.get(),l.uPulse.value=u.pulse,l.uHit.value=u.hit,u.on+=(1-u.on)*(1-Math.exp(-c*1.8)),l.uOn.value=f?1:u.on,l.uEdge.value.set(...u.edge);let d=1-Math.exp(-c*4);l.uTint.value.lerp(o.current.tint,d),l.uHot.value.lerp(o.current.hot,d)}),(0,_.jsx)(`mesh`,{frustumCulled:!1,material:a,children:(0,_.jsx)(`planeGeometry`,{args:[1,1]})})}var x=[[`结账页少了一步`,`checkout/one-step`,`阿桔`],[`搜索能认拼音了`,`search/pinyin`,`小满`],[`首页换了新开场`,`home/hero`,`老周`],[`修好深色模式的边线`,`fix/dark-border`,`阿桔`],[`图片加载快了一半`,`perf/images`,`豆子`],[`订单可以批量导出`,`orders/export`,`小满`],[`帮助文档补全接口`,`docs/api`,`老周`]],S=[{id:-1,what:`支付超时会自动重试`,branch:`pay/retry`,who:`豆子`,at:-18e4},{id:-2,what:`新用户引导改成三步`,branch:`onboarding/v3`,who:`小满`,at:-156e4},{id:-3,what:`通知支持静音时段`,branch:`notify/quiet`,who:`老周`,at:-444e4},{id:-4,what:`表格列宽记住上次的`,branch:`table/width`,who:`阿桔`,at:-114e5},{id:-5,what:`修好导入时的乱码`,branch:`fix/import`,who:`豆子`,at:-936e5}],C=e=>e<5e4?`刚刚`:e<36e5?`${Math.max(1,Math.round(e/6e4))} 分钟前`:e<864e5?`${Math.round(e/36e5)} 小时前`:`昨天`,w=[`发布`,`环境`,`日志`,`域名`,`成员`];function T(){let[e,t]=(0,g.useState)(`blue`),[n,s]=(0,g.useState)(S),[c,l]=(0,g.useState)(0),[u,m]=(0,g.useState)(!1),h=(0,g.useRef)(null),v=(0,g.useRef)(null),T=(0,g.useRef)({edge:[0,0,0],pulse:0,hit:0,on:0}),D=i(0),O=r(D,{stiffness:70,damping:18}),k=(0,g.useRef)(performance.now()),A=(0,g.useRef)(0),j=(0,g.useRef)(performance.now()),M=(0,g.useRef)(!1);(0,g.useEffect)(()=>{let e=0,t=.42,n=!0,r=e=>t=Math.max(-.1,Math.min(.86,e.clientX/innerWidth*2-1));addEventListener(`pointermove`,r);let i=()=>{let r=v.current.getBoundingClientRect(),a=h.current.getBoundingClientRect(),o=r.left-a.left;T.current.edge=[o,o+r.width,r.top-a.top];let s=a.width<760,c=o+r.width*(.5+.5*(f?.24:s?.7+t*.1:t));n&&O.jump(c),D.set(c),n=!1,v.current.style.setProperty(`--bx`,`${(O.get()-o).toFixed(1)}px`),e=requestAnimationFrame(i)};return i(),()=>{cancelAnimationFrame(e),removeEventListener(`pointermove`,r)}},[O,D]);let N=(0,g.useCallback)(()=>{if(M.current)return;M.current=!0,j.current=performance.now(),m(!0);let e=T.current,t=performance.now(),n=!1,r=()=>{let i=(performance.now()-t)/1e3;if(e.pulse=Math.min(1,(i/.55)**1.7),i>.55){if(!n){n=!0;let[e,t,r]=x[A.current%x.length],i=++A.current,a=performance.now()-k.current;l(a),s(n=>[{id:i,what:e,branch:t,who:r,at:a},...n].slice(0,5))}e.hit=Math.max(0,1-(i-.55)/1.1)**1.6,e.pulse=0}v.current?.style.setProperty(`--hit`,e.hit.toFixed(3)),i<1.7?requestAnimationFrame(r):(e.hit=0,M.current=!1,m(!1))};requestAnimationFrame(r)},[]);return(0,g.useEffect)(()=>{if(f)return;let e=setInterval(()=>{l(performance.now()-k.current),!document.hidden&&performance.now()-j.current>6500&&N()},1e3);return()=>clearInterval(e)},[N]),(0,_.jsxs)(`div`,{ref:h,className:`stage lbm`,style:{"--tint":y[e].tint,"--hot":y[e].hot},onClick:e=>!e.target.closest(`button, a`)&&N(),children:[(0,_.jsx)(`style`,{children:E}),(0,_.jsx)(d,{className:`lbm-gl`,flat:!0,dpr:[1,1.5],gl:{antialias:!1},children:(0,_.jsx)(b,{shared:T,beam:O,tone:e})}),(0,_.jsx)(`div`,{className:`overlay lbm-top`,children:(0,_.jsxs)(`div`,{className:`lbm-copy`,children:[(0,_.jsx)(`h1`,{children:`写完就上线`}),(0,_.jsx)(`p`,{children:`推上代码，剩下的交给它：构建、检查、发布，平均 38 秒。光落下的地方，就是你的新版本。`}),(0,_.jsx)(`div`,{className:`hero-actions`,children:(0,_.jsx)(`button`,{className:`btn primary`,onClick:N,children:`发布一次`})})]})}),(0,_.jsx)(`div`,{ref:v,className:`lbm-win`,children:(0,_.jsxs)(`div`,{className:`lbm-in`,children:[(0,_.jsxs)(`aside`,{children:[(0,_.jsxs)(`b`,{className:`lbm-logo`,children:[(0,_.jsx)(`i`,{}),`落点`]}),w.map((e,t)=>(0,_.jsx)(`span`,{"data-on":!t||void 0,children:e},e))]}),(0,_.jsxs)(`main`,{children:[(0,_.jsxs)(`header`,{children:[(0,_.jsx)(`h2`,{children:`发布记录`}),(0,_.jsxs)(`span`,{className:`lbm-state`,"data-busy":u||void 0,children:[(0,_.jsx)(`i`,{}),u?`正在发布`:`全部在线`]})]}),(0,_.jsx)(`ul`,{children:(0,_.jsx)(a,{initial:!1,mode:`popLayout`,children:n.map((e,t)=>(0,_.jsxs)(o.li,{layout:!0,initial:{opacity:0,y:-34,scale:.98},animate:{opacity:1,y:0,scale:1},exit:{opacity:0},transition:{type:`spring`,stiffness:320,damping:32},children:[e.id>0&&t===0&&(0,_.jsx)(o.u,{initial:{opacity:1},animate:{opacity:0},transition:{duration:2.4}},e.id),(0,_.jsx)(`i`,{className:`lbm-dot`}),(0,_.jsx)(`b`,{children:e.what}),(0,_.jsx)(`code`,{children:e.branch}),(0,_.jsx)(`span`,{children:e.who}),(0,_.jsx)(`time`,{children:C(c-e.at)})]},e.id))})})]})]})}),(0,_.jsx)(`div`,{className:`overlay lbm-ui`,children:(0,_.jsx)(`div`,{className:`dock`,children:(0,_.jsx)(p,{value:e,onChange:t,items:Object.keys(y).map(e=>({value:e,label:y[e].label}))})})})]})}var E=`
.lbm { background: #05070d; overflow: hidden; }
.lbm-gl { position: absolute !important; inset: 0; }
.lbm .overlay { pointer-events: none; }
.lbm-ui { z-index: 3; }
.lbm-copy { position: absolute; left: max(24px, calc(50% - 580px)); top: clamp(92px, 14vh, 150px); width: min(430px, calc(100% - 48px)); pointer-events: none; }
.lbm-copy .btn { pointer-events: auto; }
.lbm-copy h1 { margin: 0; font: 600 clamp(44px, 5.4vw, 76px)/1.05 var(--display); letter-spacing: -.035em; color: #f4f6fb; }
.lbm-copy p { margin: 18px 0 0; font-size: 16px; line-height: 1.75; color: rgba(226,232,246,.72); }
.lbm-win { --bx: 70%; --hit: 0; position: absolute; left: 50%; top: max(460px, 54vh); width: min(1160px, calc(100% - 48px)); height: 560px; margin-left: calc(min(1160px, 100% - 48px) / -2); border-radius: 16px; background: #0b0e17; box-shadow: 0 40px 120px 20px #05070d; }
/* the rim: a 1px ring that is only bright near the landing point */
.lbm-win::before { content: ''; position: absolute; inset: 0; z-index: 2; padding: 1px; border-radius: inherit; pointer-events: none;
  background: radial-gradient(calc(300px + var(--hit) * 500px) 130px at var(--bx) 0, var(--hot), color-mix(in srgb, var(--tint) 80%, transparent) 45%, transparent 100%), rgba(255,255,255,.09);
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
/* and what gets through the glass */
.lbm-win::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; transition: background .4s;
  background: radial-gradient(520px 210px at var(--bx) 0, color-mix(in srgb, var(--tint) calc(20% + var(--hit) * 22%), transparent), transparent 100%); }
.lbm-in { display: grid; grid-template-columns: 200px minmax(0, 1fr); height: 100%; font-size: 14px; color: #dfe5f3; }
.lbm-in aside { display: flex; flex-direction: column; gap: 2px; padding: 20px 14px; box-shadow: inset -1px 0 0 rgba(255,255,255,.07); }
.lbm-in aside span { height: 34px; padding: 0 10px; border-radius: 8px; line-height: 34px; color: rgba(214,222,240,.62); }
.lbm-in aside span[data-on] { background: rgba(255,255,255,.07); color: #f4f6fb; }
.lbm-logo { display: flex; align-items: center; gap: 9px; height: 28px; margin-bottom: 14px; padding: 0 10px; font-size: 15px; font-weight: 600; }
.lbm-logo i { width: 3px; height: 17px; border-radius: 2px; background: var(--hot); box-shadow: 0 0 12px 1px var(--tint); }
.lbm-in main { padding: 20px 26px; min-width: 0; }
.lbm-in header { display: flex; align-items: center; justify-content: space-between; height: 32px; margin-bottom: 14px; }
.lbm-in h2 { margin: 0; font-size: 17px; font-weight: 600; }
.lbm-state { display: inline-flex; align-items: center; gap: 8px; color: rgba(214,222,240,.7); font-size: 13px; }
.lbm-state i, .lbm-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: #35d08c; }
.lbm-state[data-busy] i { background: var(--hot); box-shadow: 0 0 10px 2px var(--tint); }
.lbm-in ul { position: relative; margin: 0; padding: 0; list-style: none; }
.lbm-in li { position: relative; display: grid; grid-template-columns: 7px minmax(0, 1.5fr) minmax(0, 1fr) 56px 84px; align-items: center; gap: 16px; height: 48px; padding: 0 12px; box-shadow: 0 -1px 0 rgba(255,255,255,.06); }
.lbm-in li u { position: absolute; inset: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--tint) 34%, transparent), transparent 80%); }
.lbm-in li > :not(u) { position: relative; }
.lbm-in li b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lbm-in li code { font: 12.5px var(--mono); color: rgba(214,222,240,.56); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lbm-in li span, .lbm-in li time { font-size: 13px; color: rgba(214,222,240,.62); white-space: nowrap; }
.lbm-in li time { text-align: right; }
body.poster .lbm-win { top: 330px; width: 1010px; margin-left: -505px; }
@media (max-width: 760px) {
  .lbm-copy { top: 84px; }
  .lbm-copy h1 { font-size: 44px; }
  .lbm-copy p { width: 78%; font-size: 15px; }
  .lbm-win { top: 432px; width: calc(100% - 32px); margin-left: 0; left: 16px; }
  .lbm-in { grid-template-columns: minmax(0, 1fr); }
  .lbm-in aside { display: none; }
  .lbm-in main { padding: 16px 10px; }
  .lbm-in header { padding: 0 8px; }
  .lbm-in li { grid-template-columns: 7px minmax(0, 1fr) auto; gap: 12px; padding: 0 8px; }
  .lbm-in li code, .lbm-in li span { display: none; }
}
`;export{T as default};