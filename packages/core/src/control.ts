/**
 * Control Center helpers: a long press that opens a module, and the drag of a
 * tall slider.
 */

/** Pointer handlers for a long press. */
export interface HoldGesture {
  down(e: PointerEvent): void
  move(e: PointerEvent): void
  /** Stop the timer: pointer up, cancel or leave. */
  end(): void
  /** True once after a long press. Use it to skip the click that follows. */
  consumed(): boolean
}

/**
 * Calls `hold` after the pointer stays down for `ms` and moves less than 10 px.
 * Mouse right-click and other buttons do not start the timer.
 */
export function holdGesture(hold: () => void, ms = 500): HoldGesture {
  let timer = 0
  let x = 0
  let y = 0
  let held = false
  const end = () => {
    clearTimeout(timer)
    timer = 0
  }
  return {
    down(e) {
      end()
      held = false
      if (e.button !== 0) return
      x = e.clientX
      y = e.clientY
      timer = window.setTimeout(() => {
        timer = 0
        held = true
        hold()
      }, ms)
    },
    move(e) {
      if (timer && Math.hypot(e.clientX - x, e.clientY - y) > 10) end()
    },
    end,
    consumed() {
      const h = held
      held = false
      return h
    },
  }
}

/** Rounds `v` to the step and keeps it in `[min, max]`. A step of 0 keeps any value. */
export function snapValue(v: number, min: number, max: number, step = 0): number {
  const c = Math.min(max, Math.max(min, v))
  if (!step) return c
  // Round away the float error of the step sum, such as 0.30000000000000004.
  return Math.min(max, +(Math.round((c - min) / step) * step + min).toFixed(10))
}

/** The state of a slider drag. */
export interface SliderDrag {
  /** The fraction at pointer down. */
  from: number
  /** The pointer position at pointer down, in px along the slider. */
  start: number
  /** The slider length in px. */
  length: number
}

/**
 * The drag of a Control Center slider. The value moves with the pointer from
 * where it was: a press does not jump. Past an end the slider stretches.
 * Returns the new fraction (0–1) and the stretch (1 = none, up to 1.08).
 */
export function sliderDrag(d: SliderDrag, at: number): { fraction: number; stretch: number } {
  const f = d.from + (at - d.start) / d.length
  const over = f > 1 ? f - 1 : f < 0 ? -f : 0
  // Rubber band: the stretch grows slower than the overshoot.
  const stretch = 1 + 0.08 * (1 - 1 / (1 + over * 3))
  return { fraction: Math.min(1, Math.max(0, f)), stretch }
}

/** The transform origin for a stretch: the end that stays put. */
export function stretchOrigin(fraction: number, vertical: boolean): string {
  const far = fraction >= 0.5
  return vertical ? (far ? '50% 100%' : '50% 0%') : far ? '0% 50%' : '100% 50%'
}
