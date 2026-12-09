/** Stopwatch: the labels, the time text, the lap marks and a clock that runs on frames. */

/** The texts of the stopwatch. Replace them to translate the view. */
export interface StopwatchLabels {
  /** The accessible name of the stopwatch. */
  stopwatch: string
  start: string
  stop: string
  lap: string
  reset: string
  /** The accessible name of the lap list. */
  laps: string
  /** The name of a lap, from 1. */
  lapName: (n: number) => string
  /** The accessible text after the fastest lap. */
  fastest: string
  /** The accessible text after the slowest lap. */
  slowest: string
}

export const STOPWATCH_LABELS: StopwatchLabels = {
  stopwatch: 'Stopwatch',
  start: 'Start',
  stop: 'Stop',
  lap: 'Lap',
  reset: 'Reset',
  laps: 'Laps',
  lapName: (n) => `Lap ${n}`,
  fastest: 'fastest',
  slowest: 'slowest',
}

const two = (n: number) => String(n).padStart(2, '0')

/**
 * The stopwatch time, such as "00:05.23": minutes, seconds and hundredths.
 * From one hour up, the hours come first, such as "1:02:09.40".
 */
export function formatStopwatch(ms: number): string {
  const cs = Math.floor(Math.max(0, ms) / 10)
  const h = Math.floor(cs / 360_000)
  const m = Math.floor((cs % 360_000) / 6000)
  const s = Math.floor((cs % 6000) / 100)
  const rest = `${two(m)}:${two(s)}.${two(cs % 100)}`
  return h ? `${h}:${rest}` : rest
}

/**
 * The indexes of the fastest and the slowest lap. Both are -1 with fewer
 * than two laps, or when all laps have the same time.
 */
export function lapExtremes(laps: readonly number[]): { fastest: number; slowest: number } {
  if (laps.length < 2) return { fastest: -1, slowest: -1 }
  let fastest = 0
  let slowest = 0
  laps.forEach((ms, i) => {
    if (ms < laps[fastest]) fastest = i
    if (ms > laps[slowest]) slowest = i
  })
  return laps[fastest] === laps[slowest] ? { fastest: -1, slowest: -1 } : { fastest, slowest }
}

/** A clock that counts up and calls `tick` on each frame while it runs. */
export interface Stopwatch {
  /** Runs on from the time so far. */
  start(): void
  /** Stops and keeps the time so far. */
  stop(): void
  /** Stops and sets the time to `ms` (default 0). */
  reset(ms?: number): void
  /** The time so far, in ms. */
  elapsed(): number
  running(): boolean
  /**
   * Stops the frames while `el` is out of view or the page is hidden.
   * The time still counts. Returns a function that stops the watch.
   */
  watch(el: Element): () => void
  /** Stops the frames and the watch. Call it on unmount. `watch` or `start` makes frames again. */
  destroy(): void
}

/**
 * A stopwatch clock. It reads `performance.now()`, so the time stays right
 * while no frames run. `tick` gets the time so far, in ms, on each
 * animation frame while the clock runs and is in view.
 */
export function createStopwatch(tick: (ms: number) => void): Stopwatch {
  let base = 0
  let startAt = 0
  let on = false
  let frame = 0
  let visible = true
  let unwatch: (() => void) | null = null
  const elapsed = () => (on ? base + performance.now() - startAt : base)
  const halt = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }
  const step = () => {
    frame = 0
    tick(elapsed())
    loop()
  }
  const loop = () => {
    if (on && visible && !frame && document.visibilityState !== 'hidden') frame = requestAnimationFrame(step)
  }
  const page = () => {
    if (document.visibilityState === 'hidden') halt()
    else {
      tick(elapsed())
      loop()
    }
  }
  return {
    start() {
      if (on) return
      on = true
      startAt = performance.now()
      tick(elapsed())
      loop()
    },
    stop() {
      if (!on) return
      base = elapsed()
      on = false
      halt()
      tick(base)
    },
    reset(ms = 0) {
      on = false
      halt()
      base = Math.max(0, ms)
      tick(base)
    },
    elapsed,
    running: () => on,
    watch(el) {
      unwatch?.()
      const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting
        if (!visible) halt()
        else page()
      })
      io?.observe(el)
      document.addEventListener('visibilitychange', page)
      loop()
      const stop = () => {
        io?.disconnect()
        document.removeEventListener('visibilitychange', page)
        visible = true
        if (unwatch === stop) unwatch = null
      }
      unwatch = stop
      return stop
    },
    destroy() {
      halt()
      unwatch?.()
    },
  }
}
