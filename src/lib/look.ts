import { useMotionValue, useSpring, type MotionValue } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { POSTER } from './iso'

type Orient = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }

export type Look = {
  /** −1 … 1, sprung */
  x: MotionValue<number>
  y: MotionValue<number>
  /** true on touch screens that have a tilt sensor and have not switched it on yet */
  canTilt: boolean
  tilting: boolean
  enableTilt: () => void
}

/**
 * Where the viewer is looking from: the pointer on a desktop, the tilt of the phone in a hand (iOS only hands that out
 * after a tap, hence enableTilt), and a slow figure of eight when nobody has moved for a while.
 */
export function useLook({ stiffness = 60, damping = 16, wander = 0.75, poster = [0, 0] as [number, number] } = {}): Look {
  const tx = useMotionValue(poster[0])
  const ty = useMotionValue(poster[1])
  const x = useSpring(tx, { stiffness, damping })
  const y = useSpring(ty, { stiffness, damping })
  const [touch, setTouch] = useState(false)
  const [tilting, setTilting] = useState(false)
  const quiet = useRef(0)

  useEffect(() => {
    if (POSTER) {
      x.jump(poster[0])
      y.jump(poster[1])
      return
    }
    setTouch(matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window && isSecureContext)
    const move = (e: PointerEvent) => {
      quiet.current = performance.now() + 2600
      tx.set((e.clientX / innerWidth) * 2 - 1)
      ty.set((e.clientY / innerHeight) * 2 - 1)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerdown', move)
    let raf = 0
    let t = 0
    let last = performance.now()
    let k = 1
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (now > quiet.current) {
        t += dt
        k = Math.min(1, k + dt * 0.6)
        // ease back into wandering instead of jumping onto the path
        tx.set(tx.get() + (Math.sin(t * 0.62) * wander - tx.get()) * k * 0.06)
        ty.set(ty.get() + (Math.sin(t * 0.93 + 0.8) * wander * 0.55 - ty.get()) * k * 0.06)
      } else k = 0
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', move)
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!tilting) return
    // whatever way the phone is held when it starts counts as straight ahead, and it slowly re-centres
    let rest: [number, number] | null = null
    const on = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      rest ??= [e.gamma, e.beta]
      rest[0] += (e.gamma - rest[0]) * 0.004
      rest[1] += (e.beta - rest[1]) * 0.004
      quiet.current = performance.now() + 2600
      tx.set(Math.max(-1, Math.min(1, (e.gamma - rest[0]) / 22)))
      ty.set(Math.max(-1, Math.min(1, (e.beta - rest[1]) / 22)))
    }
    addEventListener('deviceorientation', on)
    return () => removeEventListener('deviceorientation', on)
  }, [tilting, tx, ty])

  const enableTilt = useCallback(() => {
    const O = DeviceOrientationEvent as Orient
    if (!O.requestPermission) return setTilting(true)
    O.requestPermission().then((r) => r === 'granted' && setTilting(true), () => {})
  }, [])
  return { x, y, canTilt: touch && !tilting, tilting, enableTilt }
}
