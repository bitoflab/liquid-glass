/**
 * Dial helpers: the drag of a ruler under a fixed centre mark, with a flick
 * that keeps moving. The adjust dial, the camera zoom dial and the thumbnail
 * strip use them.
 */
import { snapValue } from './control'
import { reduced } from './cover'
import { sliderKey } from './range'

/** The options of `dialDrag`. */
export interface DialDragOptions {
  /** The pointer must move this many px before the drag starts. Default: 6. */
  threshold?: number
  /** The drag starts: the pointer moved past `threshold`. */
  start?(): void
  /** The ruler moved `dx` px from the press. A flick calls it after the release too. */
  move(dx: number): void
  /** The drag ends, after the flick stops. `moved` is false after a press without a drag. */
  end?(moved: boolean): void
  /** After a fast release, the ruler keeps moving and slows down. Off with reduced motion. Default: false. */
  momentum?: boolean
}

/** Pointer handlers for a dial drag. */
export interface DialDrag {
  /** `el` takes the pointer during the drag. Default: `e.currentTarget`. */
  down(e: PointerEvent, el?: Element | null): void
  move(e: PointerEvent, el?: Element | null): void
  /** Pointer up: a flick starts here. */
  up(e: PointerEvent): void
  /** Pointer cancel: ends the drag without a flick. */
  cancel(): void
  /** Stops a flick at once, for example when a key changes the value. */
  stop(): void
  /** True while the pointer drags or a flick moves. */
  active(): boolean
  /** True once after a drag. Use it to skip the click that follows. */
  consumed(): boolean
}

/**
 * The drag of a horizontal ruler. A press does nothing until the pointer
 * moves `threshold` px; then the element takes the pointer, and `move` gets
 * the distance from the press. With `momentum`, a fast release keeps moving.
 * Mouse buttons other than the main button do not start a drag.
 */
export function dialDrag(options: DialDragOptions): DialDrag {
  let x0 = 0
  let dx = 0
  let down = false
  let moved = false
  let dragged = false
  let frame = 0
  let gliding = false
  // Recent pointer positions, for the speed at the release.
  let trail: { x: number; t: number }[] = []
  const finish = () => {
    cancelAnimationFrame(frame)
    frame = 0
    gliding = false
    const was = moved
    down = false
    moved = false
    options.end?.(was)
  }
  const glide = (speed: number) => {
    let last = performance.now()
    gliding = true
    const step = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      dx += speed * dt
      // The speed falls by about 5 % each 16 ms frame.
      speed *= Math.pow(0.95, dt / 16)
      options.move(dx)
      // `move` can stop the flick, for example at an end of the ruler.
      if (!gliding) return
      if (Math.abs(speed) < 0.03) finish()
      else frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }
  return {
    down(e, el = e.currentTarget as Element | null) {
      dragged = false
      if (gliding) {
        // A press stops a flick, and the drag goes on from there.
        cancelAnimationFrame(frame)
        frame = 0
        gliding = false
        x0 = e.clientX - dx
        down = true
        trail = [{ x: e.clientX, t: e.timeStamp }]
        el?.setPointerCapture?.(e.pointerId)
        return
      }
      if (e.button !== 0) return
      down = true
      moved = false
      x0 = e.clientX
      dx = 0
      trail = [{ x: e.clientX, t: e.timeStamp }]
    },
    move(e, el = e.currentTarget as Element | null) {
      if (!down) return
      const d = e.clientX - x0
      if (!moved) {
        if (Math.abs(d) < (options.threshold ?? 6)) return
        moved = true
        el?.setPointerCapture?.(e.pointerId)
        options.start?.()
      }
      dx = d
      trail.push({ x: e.clientX, t: e.timeStamp })
      if (trail.length > 6) trail.shift()
      options.move(dx)
    },
    up(e) {
      if (!down) return
      if (!moved) return finish()
      dragged = true
      down = false
      const first = trail.find((p) => e.timeStamp - p.t < 100) ?? trail[trail.length - 1]
      const t = e.timeStamp - first.t
      const speed = t > 0 ? (e.clientX - first.x) / t : 0
      if (options.momentum && !reduced() && Math.abs(speed) > 0.3) glide(speed)
      else finish()
    },
    cancel() {
      if (down || gliding) finish()
    },
    stop() {
      if (gliding) finish()
    },
    active: () => moved,
    consumed() {
      const d = dragged
      dragged = false
      return d
    },
  }
}

/** The px between two ticks of `GlassDial`, one step apart. */
export const DIAL_SPACING = 8

/** A dial value as text, with the decimals of the step: 12, 1.4, 0.25. */
export function dialText(value: number, step: number): string {
  const decimals = step > 0 && !Number.isInteger(step) ? Math.min(4, (String(step).split('.')[1] ?? '').length) : 0
  const v = +value.toFixed(decimals)
  return (Object.is(v, -0) ? 0 : v).toFixed(decimals)
}

/**
 * True when the value goes onto or past a stop between `from` and `to`: zero,
 * or with `labelled`, a long tick (each `major` steps from `min`).
 */
export function dialCrossed(from: number, to: number, min: number, step: number, major: number, labelled: boolean): boolean {
  if (from === to) return false
  const lo = Math.min(from, to)
  const hi = Math.max(from, to)
  // The stop where the value starts does not count: only stops that it reaches.
  const hit = (s: number) => s >= lo - 1e-9 && s <= hi + 1e-9 && Math.abs(s - from) > 1e-9
  if (hit(0)) return true
  if (!labelled || !(step > 0) || !(major > 0)) return false
  const size = step * major
  for (let k = Math.ceil((lo - min) / size - 1e-9); min + k * size <= hi + 1e-9; k++) if (hit(min + k * size)) return true
  return false
}

/**
 * The new value of a key on a dial, or null for other keys. The arrows move
 * one step, Page Up and Page Down one long tick (`major` steps), Home and End
 * go to `min` and `max`.
 */
export function dialValueKey(key: string, value: number, min: number, max: number, step: number, major: number): number | null {
  if (key === 'PageUp' || key === 'PageDown') return snapValue(value + (key === 'PageUp' ? 1 : -1) * step * Math.max(1, major), min, max, step)
  return sliderKey(key, value, min, max, step)
}

/** A short scale bump, as a haptic tick that you can see. */
export function bump(el: Element | null | undefined, scale = 1.18) {
  if (!el || reduced()) return
  el.animate([{ transform: 'scale(1)' }, { transform: `scale(${scale})`, offset: 0.35 }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' })
}
