import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { LEVELS, TOP, createStorm, stepStorm, type Force, type Storm, type Thing } from './tornadoCore'

/*
 * 龙卷风 — dust on a helix. Every grain knows its height, its angle and how far out it rides; the vertex shader spins it
 * (faster where the funnel is thin), hangs it on the leaning centre line from tornadoCore.ts and lights it as if the
 * funnel were a solid body with a low sun on one side. The plain is a grid of points that streams towards the foot.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const DUST = MOBILE ? 34000 : 72000
const PLAIN = MOBILE ? [130, 90] : [230, 150]

const FORCES: { value: Force; label: string; name: string; sub: string }[] = [
  { value: 1, label: 'F1', name: '一根细绳', sub: '贴着地面扫过去，只卷得动牛和草垛' },
  { value: 3, label: 'F3', name: '风柱成形', sub: '树连根拔起，卡车也离了地' },
  { value: 5, label: 'F5', name: '整座谷仓', sub: '最强的一级，地上几乎什么都留不住' },
]

const HEAD = /* glsl */ `
uniform float uTime, uPower, uSize, uFlash;
uniform vec2 uCore[${LEVELS}];
uniform vec3 uBolt;
const float PI2 = 6.2831853;
vec2 core(float h) {
  float f = clamp(h, 0.0, 0.9999) * ${(LEVELS - 1).toFixed(1)};
  int i = int(f);
  return mix(uCore[i], uCore[i + 1], fract(f));
}
float girth(float h) { return (0.17 + 0.62 * pow(h, 1.3) + 1.7 * pow(h, 5.0)) * (0.42 + 0.95 * uPower); }
vec3 flashAt(vec3 p) { vec3 d = p - uBolt; return vec3(0.75, 0.85, 1.0) * uFlash * exp(-dot(d, d) * 0.09); }
`
const DUST_VERT = /* glsl */ `
${HEAD}
attribute vec4 aD;   // height, angle, how far out, random
attribute float aK;  // 0 funnel, 1 debris round the foot, 2 cloud base
varying vec4 vC;
void main() {
  float rnd = aD.w, ang = aD.y * PI2;
  vec3 p; vec3 col; float a, dotSize = 2.6;
  vec3 sun = normalize(vec3(0.85, 0.25, 0.45));
  if (aK < 0.5) {
    float h = fract(aD.x + uTime * (0.045 + 0.05 * rnd) * (0.7 + 0.5 * uPower));
    float shell = 0.80 + 0.36 * aD.z * aD.z + 0.10 * sin(h * 26.0 - uTime * 3.1 + aD.y * PI2);
    float r = girth(h) * shell;
    float w = (4.6 + 2.0 * uPower) / (0.34 + girth(h));
    ang += uTime * w + h * 7.0;
    vec2 c = core(h);
    vec2 n = vec2(cos(ang), sin(ang));
    p = vec3(c.x + n.x * r, h * ${TOP.toFixed(1)}, c.y + n.y * r);
    // spiral bands of thicker dust climb the wall
    float band = 0.5 + 0.5 * sin(ang * 2.0 - h * 34.0 - uTime * 2.0);
    float l = max(0.0, dot(vec3(n.x, 0.25, n.y), sun));
    float back = smoothstep(-0.2, 0.9, n.y);
    col = mix(vec3(0.20, 0.23, 0.26), vec3(1.0, 0.80, 0.54), l * l);
    col = mix(col, vec3(0.50, 0.56, 0.58), smoothstep(0.55, 1.0, h) * 0.6);
    dotSize += 2.6 * h;
    a = (0.07 + 0.26 * band * band) * mix(0.35, 1.0, back) * smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.92, 1.0, h) * 0.7);
    a *= 0.75 + 0.5 * l;
  } else if (aK < 1.5) {
    // thrown out at the foot, falls back in
    float t = fract(aD.x + uTime * (0.22 + 0.16 * rnd));
    float r = (0.14 + 1.0 * aD.z + 0.7 * t) * (0.45 + 0.85 * uPower);
    ang += uTime * (3.4 / (0.35 + r)) + t * 2.0;
    vec2 c = core(0.03);
    vec2 n = vec2(cos(ang), sin(ang));
    float y = sin(t * 3.1416) * (0.16 + 0.72 * rnd * rnd) * (0.35 + 0.9 * uPower) * (1.2 - 0.6 * aD.z);
    p = vec3(c.x + n.x * r, y + 0.02, c.y + n.y * r);
    float l = max(0.0, dot(vec3(n.x, 0.4, n.y), sun));
    col = mix(vec3(0.26, 0.20, 0.15), vec3(1.0, 0.76, 0.46), l);
    a = 0.20 * sin(t * 3.1416) * (0.35 + 0.8 * uPower);
    dotSize = 2.7;
  } else {
    // the cloud it hangs from: a slow wheel, lumpy underneath
    float r = 0.9 + 8.6 * sqrt(aD.z);
    ang += uTime * 0.75 / (0.5 + r * 0.55);
    vec2 c = core(1.0);
    p = vec3(c.x * (1.0 - smoothstep(1.5, 7.0, r) * 0.7) + cos(ang) * r, 0.0, c.y + sin(ang) * r * 0.82 - 0.8);
    float lump = sin(p.x * 1.3 + uTime * 0.12) * sin(p.z * 1.6 - uTime * 0.1) + 0.5 * sin(p.x * 3.1 + p.z * 2.3);
    p.y = ${TOP.toFixed(1)} + 0.02 - 0.55 * exp(-r * 0.7) + 0.24 * lump + 0.75 * aD.x * aD.x + 0.03 * r;
    float lit = smoothstep(0.4, 1.0, 0.5 + 0.09 * p.x) * (0.5 - 0.5 * lump * 0.6);
    col = mix(vec3(0.17, 0.205, 0.235), vec3(0.66, 0.54, 0.43), lit);
    a = 0.26 * (1.0 - smoothstep(6.5, 9.5, r));
    dotSize = 13.0;
  }
  col += flashAt(p) * 1.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * dotSize * (0.7 + 0.8 * rnd) / -mv.z;
  vC = vec4(col, a);
}`
const DUST_FRAG = /* glsl */ `
varying vec4 vC;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 2.6) * (1.0 - smoothstep(0.7, 1.0, d)); gl_FragColor = vec4(vC.rgb, a * vC.a); }`

const PLAIN_VERT = /* glsl */ `
${HEAD}
attribute float aR;
varying vec4 vC;
void main() {
  vec3 p = position;
  vec2 c = core(0.0), d = p.xz - c;
  float r = length(d), reach = 1.1 + 1.6 * uPower;
  float g = exp(-pow(r / reach, 2.0));
  // drawn round and in, lifted near the foot
  float tw = g * (1.3 + 0.5 * uPower) * (0.6 + 0.5 * sin(uTime * 2.2 + aR * 20.0));
  d = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * d * (1.0 - 0.25 * g);
  p.xz = c + d;
  float gust = sin(p.x * 1.1 + uTime * 1.9) * sin(p.z * 1.4 - uTime * 1.3);
  p.y += 0.035 * gust + g * g * 0.30 * aR * uPower;
  float field = step(0.0, sin(p.x * 0.55 + 1.0) * sin(p.z * 0.75 + 0.4));
  vec3 col = mix(vec3(0.27, 0.31, 0.20), vec3(0.58, 0.46, 0.25), field) * (0.65 + 0.5 * aR + 0.35 * gust);
  col *= 0.7 + 0.055 * p.x;
  col = mix(col, vec3(1.0, 0.74, 0.44), g * 0.55);
  col += flashAt(vec3(p.x, 3.0, p.z)) * 0.55;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (1.15 + 0.8 * aR) / -mv.z;
  vC = vec4(col, 0.9 * (1.0 - smoothstep(12.0, 21.0, -mv.z)));
}`

const SKY = /* glsl */ `
uniform float uFlash;
uniform vec2 uAt;
uniform float uHorizon;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float y = vUv.y - uHorizon;
  // a strip of clear evening under a dark green-grey deck
  vec3 deck = mix(vec3(0.175, 0.215, 0.230), vec3(0.070, 0.092, 0.108), smoothstep(0.0, 0.6, y));
  vec3 strip = mix(vec3(0.86, 0.58, 0.33), vec3(0.34, 0.33, 0.29), smoothstep(0.0, 0.17, y));
  strip *= 0.42 + 0.75 * smoothstep(0.1, 1.0, vUv.x);
  vec3 c = mix(strip, deck, smoothstep(0.02, 0.30, y));
  c = y < 0.0 ? mix(mix(strip * 0.55, vec3(0.13, 0.13, 0.10), smoothstep(0.0, -0.045, y)), vec3(0.055, 0.058, 0.050), smoothstep(-0.02, -0.33, y)) : c;
  vec2 d = vUv - uAt;
  c += vec3(0.42, 0.50, 0.62) * uFlash * exp(-dot(d, d) * 7.0) * smoothstep(-0.05, 0.25, y);
  c += (h(gl_FragCoord.xy) - 0.5) / 180.0;
  gl_FragColor = vec4(c, 1.0);
}`

/* ------------------------------------------------------------------ the farm */

function model(kind: Thing['kind']) {
  const parts: THREE.BufferGeometry[] = []
  const add = (g: THREE.BufferGeometry, c: string) => {
    const n = g.index ? g.toNonIndexed() : g
    n.deleteAttribute('uv')
    const k = new THREE.Color(c)
    n.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n.attributes.position.count * 3 }, (_, i) => [k.r, k.g, k.b][i % 3]), 3))
    parts.push(n)
  }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c)
  if (kind === 'cow') {
    add(new THREE.CapsuleGeometry(0.1, 0.18, 6, 14).rotateZ(Math.PI / 2).scale(1, 1.05, 0.95).translate(0, 0.24, 0), '#f4efe6')
    add(new THREE.SphereGeometry(0.065, 12, 10).scale(1.2, 0.9, 0.5).translate(-0.06, 0.28, 0.075), '#3a3030')
    add(new THREE.SphereGeometry(0.06, 12, 10).scale(1.1, 1, 0.5).translate(0.09, 0.25, -0.078), '#3a3030')
    add(new THREE.SphereGeometry(0.05, 12, 10).scale(1.1, 0.5, 1).translate(0.03, 0.335, 0.02), '#3a3030')
    box(0.13, 0.1, 0.1, 0.245, 0.33, 0, '#f4efe6')
    box(0.05, 0.075, 0.085, 0.32, 0.315, 0, '#e9a79a')
    for (const z of [-0.07, 0.07]) {
      box(0.03, 0.025, 0.05, 0.2, 0.375, z, '#3a3030')
      for (const x of [-0.1, 0.1]) box(0.035, 0.16, 0.035, x, 0.08, z * 0.75, '#e4dccf')
    }
    box(0.015, 0.14, 0.015, -0.2, 0.22, 0, '#3a3030')
  } else if (kind === 'bale') add(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 18).rotateX(Math.PI / 2).translate(0, 0.14, 0), '#d8b05c')
  else if (kind === 'tree') {
    add(new THREE.CylinderGeometry(0.035, 0.055, 0.36, 8).translate(0, 0.18, 0), '#7a5a44')
    for (const [x, y, z, r] of [[0, 0.55, 0, 0.21], [0.13, 0.44, 0.05, 0.14], [-0.12, 0.46, -0.04, 0.15], [0.02, 0.73, 0, 0.14]]) add(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), '#5f7a48')
  } else if (kind === 'truck') {
    box(0.5, 0.1, 0.22, 0, 0.13, 0, '#c4452f')
    box(0.17, 0.14, 0.2, 0.07, 0.25, 0, '#c4452f')
    box(0.13, 0.09, 0.205, 0.085, 0.255, 0, '#24303a')
    box(0.22, 0.07, 0.02, -0.14, 0.21, 0.1, '#c4452f')
    box(0.22, 0.07, 0.02, -0.14, 0.21, -0.1, '#c4452f')
    for (const x of [-0.15, 0.16]) for (const z of [-0.11, 0.11]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14).rotateX(Math.PI / 2).translate(x, 0.06, z), '#1f2226')
  } else {
    box(0.8, 0.42, 0.6, 0, 0.21, 0, '#a93c2c')
    const roof = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.36, 0], [-0.26, 0.2], [0, 0.34], [0.26, 0.2], [0.36, 0]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.88, bevelEnabled: false }).translate(0, 0, -0.44).rotateY(Math.PI / 2).translate(0, 0.42, 0)
    add(roof, '#5d646b')
    box(0.02, 0.26, 0.24, 0.405, 0.13, 0, '#f2ebdd')
    for (const z of [-0.18, 0.18]) box(0.12, 0.12, 0.02, z, 0.25, 0.305, '#f2ebdd')
  }
  const g = mergeGeometries(parts)!
  g.computeVertexNormals()
  return g
}

function Storms({ storm, ptr }: { storm: Storm; ptr: { x: number; y: number; on: boolean } }) {
  const camera = useThree((s) => s.camera)
  const things = useRef<(THREE.Mesh | null)[]>([])
  const bolt = useRef<THREE.PointLight>(null)
  const S = useMemo(() => {
    const core = Array.from({ length: LEVELS }, () => new THREE.Vector2())
    const u = { uTime: { value: 0 }, uPower: { value: 0.7 }, uSize: { value: 1 }, uFlash: { value: 0 }, uCore: { value: core }, uBolt: { value: new THREE.Vector3() } }
    const g = new THREE.BufferGeometry()
    const d = new Float32Array(DUST * 4)
    const k = new Float32Array(DUST)
    for (let i = 0; i < DUST; i++) {
      const s = i / DUST
      k[i] = s < 0.62 ? 0 : s < 0.78 ? 1 : 2
      // more grains low down, where the column is thin but dense
      d.set([k[i] === 0 ? Math.random() : Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3))
    g.setAttribute('aD', new THREE.BufferAttribute(d, 4))
    g.setAttribute('aK', new THREE.BufferAttribute(k, 1))
    const [nx, nz] = PLAIN
    const p = new Float32Array(nx * nz * 3)
    const r = new Float32Array(nx * nz)
    for (let i = 0; i < nx * nz; i++) {
      const row = Math.floor(i / nx)
      const z = 5.4 - 17 * Math.pow(row / nz, 1.25)
      p.set([((i % nx) / nx - 0.5 + (Math.random() - 0.5) / nx) * (13 + (5.4 - z) * 1.25), 0, z + (Math.random() - 0.5) * 0.09], i * 3)
      r[i] = Math.random()
    }
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.BufferAttribute(p, 3))
    pg.setAttribute('aR', new THREE.BufferAttribute(r, 1))
    const mk = (v: string) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: DUST_FRAG, uniforms: u, transparent: true, depthWrite: false })
    const sky = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }', fragmentShader: SKY, depthTest: false, depthWrite: false, uniforms: { uFlash: u.uFlash, uAt: { value: new THREE.Vector2(0.6, 0.8) }, uHorizon: { value: 0.33 } } })
    const kinds = Object.fromEntries((['cow', 'barn', 'tree', 'truck', 'bale'] as const).map((n) => [n, model(n)])) as Record<Thing['kind'], THREE.BufferGeometry>
    return { u, g, pg, dust: mk(DUST_VERT), plain: mk(PLAIN_VERT), sky, kinds, farm: new THREE.MeshLambertMaterial({ vertexColors: true }), ray: new THREE.Raycaster(), ground: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v: new THREE.Vector3(), warm: false }
  }, [])
  useEffect(() => () => [S.g, S.pg, S.dust, S.plain, S.sky, S.farm, ...Object.values(S.kinds)].forEach((d) => d.dispose()), [S])
  useFrame((st, raw) => {
    const side = POSTER || MOBILE ? 0 : 1.1
    if (!S.warm) {
      S.warm = true
      storm.x.fill(side)
      for (let i = 0; i < (POSTER ? 540 : 260); i++) stepStorm(storm, 1 / 60, side)
      if (POSTER) storm.flash = 0.55
    }
    const dt = Math.min(raw, 1 / 30)
    if (ptr.on) {
      S.ray.setFromCamera(new THREE.Vector2(ptr.x, ptr.y), camera)
      if (S.ray.ray.intersectPlane(S.ground, S.v)) {
        storm.hand = true
        storm.tx = THREE.MathUtils.clamp(S.v.x, -5, 6)
        storm.tz = THREE.MathUtils.clamp(S.v.z, -4.5, 2.4)
      }
    } else storm.hand = false
    if (!POSTER) stepStorm(storm, Math.max(dt, 1e-3), side)
    const u = S.u
    // powers change the spin; time runs on, so the phase never jumps
    u.uTime.value = storm.t
    u.uPower.value = storm.power
    u.uFlash.value = storm.flash
    u.uBolt.value.set(storm.fx, TOP - 0.2, storm.fz)
    for (let i = 0; i < LEVELS; i++) u.uCore.value[i].set(storm.x[i], storm.z[i])
    u.uSize.value = 27 * st.viewport.dpr * (st.size.height / 900) * (MOBILE ? 1.2 : 1)
    storm.things.forEach((o, i) => {
      const m = things.current[i]!
      m.position.set(o.x, o.y, o.z)
      m.rotation.set(o.rx, o.ry, o.rz)
      m.scale.setScalar(o.size * 0.86)
    })
    bolt.current!.position.copy(u.uBolt.value)
    bolt.current!.intensity = storm.flash * 90
    const mobile = st.size.width < 760
    const cam = camera as THREE.PerspectiveCamera
    const k = Math.max(1, (mobile ? 0.62 : 1.3) / (st.size.width / st.size.height))
    cam.position.set(Math.sin(storm.t * 0.07) * 0.35, 1.45, (POSTER ? 10.6 : 11.2) * k)
    cam.lookAt(0, POSTER ? 3.0 : mobile ? 2.2 : 3.05, 0)
    cam.updateMatrixWorld()
    S.v.set(0, 0, -60).project(cam)
    S.sky.uniforms.uHorizon.value = S.v.y * 0.5 + 0.5
    S.v.copy(u.uBolt.value).project(cam)
    S.sky.uniforms.uAt.value.set(S.v.x * 0.5 + 0.5, S.v.y * 0.5 + 0.5)
  })
  return (
    <>
      <hemisphereLight args={['#8a9aa6', '#5a4632', 1.7]} />
      <directionalLight position={[8, 3, 4]} intensity={2.6} color="#ffc98a" />
      <pointLight ref={bolt} color="#cfe0ff" intensity={0} distance={14} decay={1.4} />
      <mesh material={S.sky} frustumCulled={false} renderOrder={-3}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <points geometry={S.pg} material={S.plain} frustumCulled={false} renderOrder={1} />
      {storm.things.map((o, i) => (
        <mesh key={i} ref={(m) => void (things.current[i] = m)} geometry={S.kinds[o.kind]} material={S.farm} />
      ))}
      <points geometry={S.g} material={S.dust} frustumCulled={false} renderOrder={2} />
    </>
  )
}

export default function Tornado() {
  const storm = useMemo(() => createStorm(POSTER || MOBILE ? 0 : 1.1), [])
  const ptr = useMemo(() => ({ x: 0, y: 0, on: false }), [])
  const [force, setForce] = useState<Force>(3)
  const F = FORCES.find((f) => f.value === force)!
  const at = (e: React.PointerEvent) => {
    ptr.x = (e.clientX / window.innerWidth) * 2 - 1
    ptr.y = 1 - (e.clientY / window.innerHeight) * 2
    ptr.on = !(e.target as HTMLElement).closest('.dock')
  }
  return (
    <div
      className="stage tor"
      onPointerMove={at}
      onPointerDown={at}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') ptr.on = false
      }}
      onPointerLeave={() => (ptr.on = false)}
    >
      <style>{css}</style>
      <Canvas flat dpr={[1, 2]} camera={{ fov: 42, near: 0.1, far: 80 }} gl={{ antialias: true, alpha: false }}>
        <Storms storm={storm} ptr={ptr} />
      </Canvas>
      <div className="overlay">
        <BigLabel id={String(force)} meta={`${DUST.toLocaleString()} 粒尘土 · 越细的地方转得越快`} title={F.name} sub={F.sub} />
        <div className="dock">
          <Seg
            items={FORCES}
            value={force}
            onChange={(f) => {
              storm.force = f
              setForce(f)
            }}
          />
        </div>
        <motion.p className="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
          鼠标指到哪儿，它就走到哪儿
        </motion.p>
      </div>
    </div>
  )
}

const css = `
.tor { background: #10161a; touch-action: none; }
.tor canvas { display: block; }
.tor .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: rgba(12, 16, 18, .6); }
`
