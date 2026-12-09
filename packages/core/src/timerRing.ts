/** Countdown timer ring: the labels and a countdown clock. */

/** The texts of the timer ring. Replace them to translate the view. */
export interface TimerRingLabels {
  /** The accessible name of the timer. */
  timer: string
  cancel: string
  pause: string
  resume: string
  /** The accessible text before the end time. */
  ends: string
}

export const TIMER_RING_LABELS: TimerRingLabels = {
  timer: 'Timer',
  cancel: 'Cancel',
  pause: 'Pause',
  resume: 'Resume',
  ends: 'Ends at',
}

/** A countdown that calls `tick` on each frame while it runs. */
export interface Countdown {
  /** Starts from `ms`. Without `ms`, goes on from the time left. */
  run(ms?: number): void
  /** Stops and keeps the time left. */
  pause(): void
  /** Stops and sets the time left to `ms`. */
  reset(ms: number): void
  /** The time left, in ms. */
  left(): number
  /** Stops the frames and the timers. Call it on unmount. */
  stop(): void
}

/**
 * A countdown clock. `tick` gets the time left, in ms, on each animation
 * frame. `end` fires once at zero, also in a background tab.
 */
export function countdown(tick: (left: number) => void, end: () => void): Countdown {
  let left = 0
  let endAt = 0
  let running = false
  let frame = 0
  let timer = 0
  const halt = () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    frame = timer = 0
    running = false
  }
  const step = () => {
    left = Math.max(0, endAt - performance.now())
    tick(left)
    if (left > 0) {
      frame = requestAnimationFrame(step)
      return
    }
    halt()
    end()
  }
  // Animation frames stop in a background tab: this timer still ends the countdown.
  const check = () => {
    if (!running) return
    if (performance.now() >= endAt) step()
    else timer = window.setTimeout(check, Math.max(16, endAt - performance.now()))
  }
  return {
    run(ms) {
      halt()
      if (ms !== undefined) left = Math.max(0, ms)
      tick(left)
      if (left <= 0) return
      running = true
      endAt = performance.now() + left
      frame = requestAnimationFrame(step)
      timer = window.setTimeout(check, left)
    },
    pause() {
      if (!running) return
      left = Math.max(0, endAt - performance.now())
      halt()
      tick(left)
    },
    reset(ms) {
      halt()
      left = Math.max(0, ms)
      tick(left)
    },
    left: () => (running ? Math.max(0, endAt - performance.now()) : left),
    stop: halt,
  }
}
