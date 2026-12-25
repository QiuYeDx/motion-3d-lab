import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'

/*
 * 水母 — one draw call of points. Each animal is a pose (position + turn) integrated on the CPU; its last seconds are kept
 * in a small float texture. The vertex shader builds the bell around the current pose, and puts every point of a
 * tentacle where the bell *was* a moment ago, so tentacles really trail along the path swum. The pulse runs down the
 * bell with a delay, squeezing it quickly and letting it open slowly.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const COUNT = 7
const HIST = 72
const TAU = 0.05 // seconds between stored poses
const SIZES = [1.6, 0.72, 0.56, 0.62, 0.42, 0.48, 0.36]
const POINTS = SIZES.map((_, i) => Math.round((i ? 13500 : 42000) * (MOBILE ? 0.5 : 1)))
const PLANKTON = MOBILE ? 2600 : 6000
const TRAIL = 10

type Kind = 'moon' | 'nettle' | 'crystal'
type Look = { value: Kind; label: string; en: string; sub: string; bell: string; rim: string; core: string; shape: [number, number, number, number]; stripes: number }
/** shape: bell height, tentacle length, arm length, arm frill */
const KINDS: Look[] = [
  { value: 'moon', label: '海月水母', en: 'Aurelia aurita', sub: '伞像一只浅碟，正中四个环是它的生殖腺', bell: '#5fa8ff', rim: '#bfe4ff', core: '#d79bff', shape: [0.55, 0.45, 0.75, 0.16], stripes: 0 },
  { value: 'nettle', label: '太平洋黄金水母', en: 'Chrysaora fuscescens', sub: '口腕像一把散开的褶边，能拖到几米长', bell: '#ff9a3d', rim: '#ffd07a', core: '#ff5a3a', shape: [0.82, 1.5, 1.9, 0.3], stripes: 1 },
  { value: 'crystal', label: '水晶水母', en: 'Aequorea victoria', sub: '绿色荧光蛋白就是从它身上发现的', bell: '#58d8c9', rim: '#7dffb0', core: '#4fb7ff', shape: [0.66, 1.05, 0.2, 0.08], stripes: 0 },
]

const VERT = /* glsl */ `
uniform sampler2D tPose;       // per jelly two rows: xyz + pulse phase, quaternion
uniform float uFrac, uTime, uSize, uStripes;
uniform vec4 uShape;
uniform vec3 uBell, uRim, uCore;
uniform vec4 uInfo[${COUNT}];  // size, seconds since startled, brightness, seed
attribute vec4 aP;             // around, along, kind, random
attribute float aWho;
varying vec3 vC;
const float PI2 = 6.2831853;
vec4 row(float i, float r) { return texelFetch(tPose, ivec2(int(i), int(r)), 0); }
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
/** pose \`a\` steps ago */
void pose(float a, float who, out vec3 p, out vec4 q) {
  float r = who * 2.0, x = a < uFrac ? a / max(uFrac, 1e-3) : 1.0 + a - uFrac;
  x = clamp(x, 0.0, ${(HIST - 1.01).toFixed(2)});
  float i = floor(x), f = x - i;
  p = mix(row(i, r).xyz, row(i + 1.0, r).xyz, f);
  vec4 a0 = row(i, r + 1.0), a1 = row(i + 1.0, r + 1.0);
  q = normalize(mix(a0, dot(a0, a1) < 0.0 ? -a1 : a1, f));
}
/** squeeze 0 … 1 over one beat: quick in, slow out */
float squeeze(float ph) { ph = fract(ph); return smoothstep(0.0, 0.26, ph) * (1.0 - smoothstep(0.30, 0.95, ph)); }
vec3 dome(float u, float v, float ph, float k) {
  float c = squeeze(ph - v * 0.13);
  float a = v * 1.72;
  float r = sin(a) * (1.0 - 0.34 * c * v) * k;
  float y = (cos(a) + 0.15) * uShape.x * (1.0 + 0.24 * c) * k;
  // scalloped margin
  r *= 1.0 + 0.035 * cos(u * 16.0) * smoothstep(0.8, 1.0, v);
  return vec3(cos(u) * r, y, sin(u) * r);
}
void main() {
  float who = aWho, kind = aP.z, rnd = aP.w, u = aP.x * PI2, v = aP.y;
  vec4 info = uInfo[int(who)];
  float size = info.x, ph = row(0.0, who * 2.0).w;
  vec3 p, base; vec4 q;
  float bright = 0.0, dot_ = 1.0, along = 0.0;
  vec3 col = uBell;
  if (kind < 0.5) {
    // bell, outer skin and a fainter inner one
    float inner = step(0.72, rnd);
    pose(0.0, who, base, q);
    p = dome(u, v, ph, 1.0 - 0.10 * inner);
    along = v * 0.5;
    col = mix(uBell, uRim, smoothstep(0.55, 1.0, v));
    float st = smoothstep(0.55, 0.95, cos(u * 16.0) * 0.5 + 0.5) * smoothstep(0.15, 0.6, v);
    col = mix(col, uCore, st * uStripes * 0.9);
    bright = 0.20 + 0.34 * pow(v, 5.0) + st * uStripes * 0.35;
  } else if (kind < 1.5) {
    // canals: thin bright lines from the crown to the margin
    pose(0.0, who, base, q);
    float n = floor(aP.x * 24.0);
    p = dome((n + 0.5) / 24.0 * PI2 + 0.05 * sin(v * 9.0 + n), v, ph, 0.985);
    along = v * 0.5;
    col = mix(uBell, uRim, 0.6);
    bright = 0.42 * smoothstep(0.1, 0.5, v);
  } else if (kind < 2.5) {
    // margin thread
    pose(0.0, who, base, q);
    p = dome(u, 0.985 + 0.02 * rnd, ph, 1.0);
    along = 0.5;
    col = uRim;
    bright = 0.95;
    dot_ = 1.15;
  } else if (kind < 3.5) {
    // four horseshoes under the crown
    pose(0.0, who, base, q);
    float n = floor(aP.x * 4.0), a = fract(aP.x * 4.0) * 5.0 + 0.65;
    vec2 c = 0.30 * vec2(cos(n * 1.5708 + 0.785), sin(n * 1.5708 + 0.785));
    float rr = 0.155 + 0.035 * (rnd - 0.5);
    float tw = n * 1.5708 + 0.785 + a;
    p = vec3(c.x + cos(tw) * rr, 0.0, c.y + sin(tw) * rr);
    p.y = (0.80 - length(p.xz) * 0.42) * uShape.x * (1.0 + 0.22 * squeeze(ph)) + 0.03 * (v - 0.5);
    col = uCore;
    bright = 0.62;
    along = 0.15;
  } else if (kind < 4.5) {
    // tentacles: hang from the margin, trail through old poses
    float n = floor(aP.x * 40.0), s = v, L = uShape.y * (0.65 + 0.55 * fract(n * 0.618));
    pose(s * L * 26.0, who, base, q);
    vec3 m = dome((n + 0.5) / 40.0 * PI2, 1.0, ph - s * 0.5, 1.0);
    float k = 1.0 - 0.5 * smoothstep(0.0, 1.0, s);
    float w = s * 0.16 * sin(uTime * 1.3 - s * 7.0 + n * 1.7);
    p = vec3(m.x * k + w, m.y - s * L * 0.95, m.z * k + s * 0.16 * cos(uTime * 1.1 - s * 6.0 + n * 2.3));
    p += (vec3(fract(rnd * 17.0), fract(rnd * 31.0), fract(rnd * 53.0)) - 0.5) * 0.014;
    col = mix(uRim, uBell, s);
    bright = 0.48 * (1.0 - s * 0.82);
    dot_ = 0.85;
    along = 0.5 + s * L * 0.6;
  } else {
    // oral arms: four ruffled ribbons
    float n = floor(aP.x * 4.0), side = fract(aP.x * 4.0) - 0.5, s = v, L = uShape.z;
    pose(s * L * 24.0, who, base, q);
    float a = n * 1.5708 + 0.785 + s * 0.7;
    float width = uShape.w * (0.35 + sin(s * 2.9 + 0.2)) * (1.0 - s * 0.45);
    float ruffle = sin(s * 34.0 + n * 2.0 + uTime * 0.8) * abs(side) * 0.30 * width / 0.16;
    vec2 d = vec2(cos(a), sin(a)), t = vec2(-d.y, d.x);
    vec2 xz = d * (0.10 + 0.05 * sin(s * 5.0 - uTime + n) + ruffle * 0.55) + t * side * width * 2.0;
    xz += s * 0.12 * vec2(sin(uTime * 0.8 - s * 4.0), cos(uTime * 0.7 - s * 3.6));
    p = vec3(xz.x, 0.30 * uShape.x - s * L * 0.9, xz.y);
    col = mix(uCore, uRim, abs(side) * 1.7);
    bright = (0.26 + 0.5 * smoothstep(0.32, 0.5, abs(side))) * (1.0 - s * 0.72);
    along = 0.15 + s * L * 0.6;
  }
  vec3 wp = base + qrot(q, p * size);
  // startled: a ring of light runs from the crown to the tips
  float d = along - info.y * 0.95;
  float flash = exp(-d * d * 60.0) * 2.6 * exp(-info.y * 0.7) + 0.35 * exp(-info.y * 1.6);
  col = mix(col, vec3(0.72, 1.0, 0.95), clamp(flash * 0.6, 0.0, 0.85));
  bright = bright * info.z * (0.82 + 0.3 * squeeze(ph - along * 0.4)) + flash * 0.55;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * dot_ * (0.75 + 0.5 * rnd) * mix(0.75, 1.0, size) / -mv.z;
  vC = col * bright * smoothstep(17.0, 8.0, -mv.z);
}`
const FRAG = /* glsl */ `
varying vec3 vC;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 3.0) * (1.0 - smoothstep(0.75, 1.0, d)); gl_FragColor = vec4(vC * a * 0.95, 1.0); }`

const DUST_VERT = /* glsl */ `
uniform float uTime, uSize;
uniform vec4 uTouch[${TRAIL}];   // where the hand has been, and how fresh that is
attribute float aSeed;
varying vec3 vC;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.03 + 0.04 * aSeed) + 5.0, 10.0) - 5.0;
  p.x += 0.25 * sin(uTime * 0.21 + aSeed * 40.0);
  float g = 0.0;
  for (int i = 0; i < ${TRAIL}; i++) { vec2 d = p.xy - uTouch[i].xy; g += uTouch[i].z * exp(-dot(d, d) * 5.5); }
  g = min(g, 1.4) * (0.35 + 0.65 * fract(aSeed * 91.0)) * exp(-p.z * p.z * 0.10);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.5 + 0.8 * fract(aSeed * 17.0) + g * 0.9) / -mv.z;
  vC = vec3(0.20, 0.36, 0.55) * (0.16 + 0.16 * sin(uTime * 0.9 + aSeed * 60.0)) + vec3(0.20, 0.85, 1.0) * g * 0.9;
}`
const SEA_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float y = vUv.y;
  vec3 c = mix(vec3(0.004, 0.012, 0.032), vec3(0.008, 0.060, 0.125), smoothstep(0.0, 1.0, y));
  // light falling in from the surface, slanted, slowly shifting
  float a = (vUv.x - 0.72) / (1.75 - y) + 0.06 * sin(uTime * 0.07);
  float r = 0.5 + 0.5 * sin(a * 21.0 + sin(uTime * 0.13) * 1.4);
  r *= 0.5 + 0.5 * sin(a * 9.0 - uTime * 0.11 + 1.0);
  c += vec3(0.03, 0.13, 0.20) * r * pow(y, 2.6) * exp(-a * a * 5.0);
  c += (h(gl_FragCoord.xy) - 0.5) / 200.0;
  gl_FragColor = vec4(pow(c * 0.42, vec3(1.0 / 2.2)), 1.0);
}`

type Ctl = { kind: number; calm: number; hit: { x: number; y: number; click: boolean } | null; ptr: { x: number; y: number; on: boolean } }

function Bloom({ ctl }: { ctl: Ctl }) {
  const camera = useThree((s) => s.camera)
  const S = useMemo(() => {
    const total = POINTS.reduce((a, b) => a + b, 0)
    const aP = new Float32Array(total * 4)
    const who = new Float32Array(total)
    let i = 0
    POINTS.forEach((n, w) => {
      for (let k = 0; k < n; k++, i++) {
        const t = k / n
        const kind = t < 0.44 ? 0 : t < 0.52 ? 1 : t < 0.56 ? 2 : t < 0.6 ? 3 : t < 0.78 ? 4 : 5
        const r = Math.random()
        aP.set([Math.random(), kind === 0 ? Math.sqrt(Math.random()) : kind === 4 ? Math.pow(r, 0.9) : r, kind, Math.random()], i * 4)
        who[i] = w
      }
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4))
    geo.setAttribute('aWho', new THREE.BufferAttribute(who, 1))
    const data = new Float32Array(HIST * COUNT * 2 * 4)
    const tex = new THREE.DataTexture(data, HIST, COUNT * 2, THREE.RGBAFormat, THREE.FloatType)
    const add = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending } as const
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      ...add,
      uniforms: {
        tPose: { value: tex },
        uFrac: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: 1 },
        uStripes: { value: 0 },
        uShape: { value: new THREE.Vector4(...KINDS[0].shape) },
        uBell: { value: new THREE.Color(KINDS[0].bell) },
        uRim: { value: new THREE.Color(KINDS[0].rim) },
        uCore: { value: new THREE.Color(KINDS[0].core) },
        uInfo: { value: SIZES.map((s, w) => new THREE.Vector4(s, 9, w ? 0.85 : 1, w)) },
      },
    })
    const dg = new THREE.BufferGeometry()
    dg.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: PLANKTON * 3 }, (_, k) => (Math.random() - 0.5) * [17, 10, 9][k % 3]), 3))
    dg.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: PLANKTON }, () => Math.random()), 1))
    const dust = new THREE.ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: FRAG, ...add, uniforms: { uTime: mat.uniforms.uTime, uSize: { value: 1 }, uTouch: { value: Array.from({ length: TRAIL }, () => new THREE.Vector4()) } } })
    const sea = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }', fragmentShader: SEA_FRAG, depthTest: false, depthWrite: false, uniforms: { uTime: mat.uniforms.uTime } })
    const side = POSTER || MOBILE ? 0 : 1.25
    const homes = [[side + 0.2, 0.5, 0.3], [side + 2.9, 1.5, -1.8], [side - 2.6, -0.9, -1.4], [side + 2.6, -1.5, 0.6], [side - 1.6, 2.2, -3], [side + 0.6, -2.5, -2.4], [side + 4.2, 0.2, -3.4]].map(([x, y, z]) => new THREE.Vector3(MOBILE ? x * 0.45 : x, MOBILE ? y * 0.8 + 0.5 : y, z))
    return {
      geo,
      mat,
      tex,
      data,
      dg,
      dust,
      sea,
      acc: 0,
      warm: false,
      trail: 0,
      jellies: homes.map((h, w) => ({ home: h, p: h.clone(), v: new THREE.Vector3(), q: new THREE.Quaternion(), ph: w * 0.37, rate: 0.42 + 0.12 / SIZES[w], scare: 0, away: new THREE.Vector3() })),
      a: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      aim: new THREE.Vector3(),
      tq: new THREE.Quaternion(),
      hand: new THREE.Vector3(),
      c: new THREE.Color(),
      ray: new THREE.Raycaster(),
      plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
    }
  }, [])
  useEffect(() => () => [S.geo, S.mat, S.tex, S.dg, S.dust, S.sea].forEach((d) => d.dispose()), [S])

  const swim = (dt: number, t: number) => {
    S.jellies.forEach((j, w) => {
      j.scare = Math.max(0, j.scare - dt * 0.6)
      j.ph += dt * j.rate * (1 + j.scare * 1.7) * ctl.calm
      const f = j.ph % 1
      // where to: a slow wander that never strays far from home
      S.aim.set(Math.sin(t * 0.11 + w * 2) * 0.75, Math.sin(t * 0.14 + w) * 0.5, Math.cos(t * 0.1 + w * 1.4) * 0.5).add(j.home)
      S.a.copy(S.aim).sub(j.p)
      // it steers by leaning a little, and rises or sinks by how hard it beats
      const push = Math.min(1.5, Math.max(0.16, 0.5 + S.a.y * 0.8)) + j.scare
      S.a.setY(0).multiplyScalar(0.6).clampLength(0, 0.55).setY(1)
      if (j.scare > 0) S.a.addScaledVector(j.away, j.scare * 1.3)
      S.a.normalize()
      S.tq.setFromUnitVectors(S.up, S.a)
      j.q.slerp(S.tq, 1 - Math.exp(-dt * (0.55 + j.scare * 2.5)))
      // the squeeze pushes along its own axis, water slows it down again
      S.a.copy(S.up).applyQuaternion(j.q)
      if (f < 0.27) j.v.addScaledVector(S.a, dt * (2.1 * push + j.scare * 1.6) * Math.sin((f / 0.27) * Math.PI))
      j.v.multiplyScalar(Math.exp(-dt * 1.05))
      j.v.y -= dt * 0.16
      j.p.addScaledVector(j.v, dt * (0.6 + SIZES[w] * 0.4))
    })
  }
  const write = (row: number, i: number) => {
    const j = S.jellies[row]
    const o = (row * 2 * HIST + i) * 4
    S.data.set([j.p.x, j.p.y, j.p.z, j.ph], o)
    S.data.set([j.q.x, j.q.y, j.q.z, j.q.w], o + HIST * 4)
  }
  const tick = (dt: number) => {
    const u = S.mat.uniforms
    u.uTime.value += dt
    swim(dt, u.uTime.value)
    S.acc += dt
    while (S.acc >= TAU) {
      S.acc -= TAU
      for (let r = 0; r < COUNT * 2; r++) {
        const o = r * HIST * 4
        S.data.copyWithin(o + 4, o, o + (HIST - 1) * 4)
      }
    }
    for (let w = 0; w < COUNT; w++) write(w, 0)
    u.uFrac.value = S.acc / TAU
  }

  useFrame((st, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const u = S.mat.uniforms
    if (!S.warm) {
      S.warm = true
      for (let w = 0; w < COUNT; w++) for (let i = 0; i < HIST; i++) write(w, i)
      for (let i = 0; i < 420; i++) tick(1 / 40)
    }
    if (!POSTER) tick(dt)
    S.tex.needsUpdate = true

    // the hand, on the plane the big one swims in
    const touch = S.dust.uniforms.uTouch.value as THREE.Vector4[]
    for (const p of touch) p.z *= Math.exp(-dt * 1.5)
    const at = ctl.hit ?? (ctl.ptr.on ? ctl.ptr : null)
    if (at) {
      S.ray.setFromCamera(new THREE.Vector2(at.x, at.y), camera)
      if (S.ray.ray.intersectPlane(S.plane, S.hand)) {
        const last = touch[S.trail]
        if (ctl.hit || Math.hypot(last.x - S.hand.x, last.y - S.hand.y) > 0.16) {
          S.trail = (S.trail + 1) % TRAIL
          touch[S.trail].set(S.hand.x, S.hand.y, ctl.hit ? 1.5 : 0.75, 0)
        }
      }
      if (ctl.hit) {
        S.jellies.forEach((j, w) => {
          const d = S.ray.ray.distanceToPoint(S.a.copy(j.p))
          if (d > SIZES[w] * 1.35) return
          j.scare = 1
          j.ph = Math.ceil(j.ph)
          u.uInfo.value[w].y = 0
          S.ray.ray.closestPointToPoint(j.p, S.a)
          j.away.copy(j.p).sub(S.a).setZ(0).normalize()
        })
        ctl.hit = null
      }
    }
    for (const v of u.uInfo.value as THREE.Vector4[]) v.y += dt

    const K = KINDS[ctl.kind]
    const k = 1 - Math.exp(-dt * 2.2)
    u.uBell.value.lerp(S.c.set(K.bell), k)
    u.uRim.value.lerp(S.c.set(K.rim), k)
    u.uCore.value.lerp(S.c.set(K.core), k)
    const sh = u.uShape.value as THREE.Vector4
    sh.set(sh.x + (K.shape[0] - sh.x) * k, sh.y + (K.shape[1] - sh.y) * k, sh.z + (K.shape[2] - sh.z) * k, sh.w + (K.shape[3] - sh.w) * k)
    u.uStripes.value += (K.stripes - u.uStripes.value) * k
    const px = st.viewport.dpr * (st.size.height / 900)
    u.uSize.value = 25 * px * (MOBILE ? 1.35 : 1)
    S.dust.uniforms.uSize.value = 26 * px
  })
  return (
    <>
      <mesh material={S.sea} frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <points geometry={S.dg} material={S.dust} frustumCulled={false} />
      <points geometry={S.geo} material={S.mat} frustumCulled={false} />
    </>
  )
}

function Rig() {
  const p = useRef({ x: 0, y: 0 })
  useFrame(({ camera, pointer, size }, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 1.6)
    const m = size.width < 760 || POSTER
    p.current.x += ((m ? 0 : pointer.x) - p.current.x) * k
    p.current.y += ((m ? 0 : pointer.y) - p.current.y) * k
    camera.position.set(p.current.x * 0.7, p.current.y * 0.35, POSTER ? 9.4 : size.width < 760 ? 11 : 8.6)
    camera.lookAt(0, 0, -0.5)
  })
  return null
}

export default function Jellyfish() {
  const ctl = useMemo<Ctl>(() => ({ kind: POSTER ? 1 : 0, calm: 1, hit: null, ptr: { x: 0, y: 0, on: false } }), [])
  const [kind, setKind] = useState<Kind>('moon')
  const [slow, setSlow] = useState(false)
  const K = KINDS.find((k) => k.value === kind)!
  const at = (e: React.PointerEvent) => ({ x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 })
  return (
    <div
      className="stage jel"
      onPointerMove={(e) => Object.assign(ctl.ptr, at(e), { on: true })}
      onPointerLeave={() => (ctl.ptr.on = false)}
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest('.dock')) ctl.hit = { ...at(e), click: true }
      }}
    >
      <style>{css}</style>
      <Canvas dpr={[1, 2]} camera={{ fov: 42, near: 0.1, far: 60, position: [0, 0, 8.6] }} gl={{ antialias: false, alpha: false }}>
        <Rig />
        <Bloom ctl={ctl} />
      </Canvas>
      <div className="overlay">
        <BigLabel id={kind} meta={`${POINTS.reduce((a, b) => a + b, 0).toLocaleString()} 个光点 · 触手跟着走过的路`} title={K.label} sub={K.sub} aside={K.en} />
        <div className="dock">
          <Seg
            items={KINDS.map((k) => ({ value: k.value, label: k.value === 'nettle' ? '黄金水母' : k.label }))}
            value={kind}
            onChange={(v) => {
              ctl.kind = KINDS.findIndex((k) => k.value === v)
              setKind(v)
            }}
          />
          <span className="dock-sep" />
          <button
            className="seg"
            aria-pressed={slow}
            onClick={() => {
              ctl.calm = slow ? 1 : 0.45
              setSlow(!slow)
            }}
          >
            {slow && <motion.span layoutId="jel-slow" className="seg-bg" />}
            <span>慢下来</span>
          </button>
        </div>
        <p className="hint">点一下水母 · 划过水面看浮游生物发光</p>
      </div>
    </div>
  )
}

const css = `
.jel { background: #03101f; touch-action: none; }
.jel canvas { display: block; }
@media (max-width: 760px) { .jel .dock .seg { padding: 0 11px; flex: none; } }
`
