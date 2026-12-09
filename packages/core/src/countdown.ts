/** Countdown: the parts of the time left, a format with tokens, the labels and a clock. */

/** The time left, in parts. `total` is the exact time left, in ms. */
export interface CountdownTime {
  days: number
  hours: number
  minutes: number
  seconds: number
  milliseconds: number
  total: number
}

/** The texts of the countdown. Replace them to translate the view. */
export interface CountdownLabels {
  /** The accessible text of the time left, to the second. */
  left: (time: CountdownTime) => string
  /** The text that screen readers announce at the end. */
  finished: string
}

const unit = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export const COUNTDOWN_LABELS: CountdownLabels = {
  left: (t) => {
    const parts = [unit(t.days, 'day'), unit(t.hours, 'hour'), unit(t.minutes, 'minute'), unit(t.seconds, 'second')]
    const from = [t.days, t.hours, t.minutes].findIndex((n) => n > 0)
    return `${parts.slice(from < 0 ? 3 : from).join(', ')} left`
  },
  finished: 'Time is up',
}

const DAY = 86_400_000
const HOUR = 3_600_000
const MINUTE = 60_000

/**
 * The parts of the time left. The time rounds up to `step` ms (1 by default),
 * so a countdown with `step` 1000 shows 0 seconds only at the end.
 */
export function countdownTime(ms: number, step = 1): CountdownTime {
  const total = Math.max(0, ms)
  const t = Math.ceil(total / step) * step
  return {
    days: Math.floor(t / DAY),
    hours: Math.floor((t % DAY) / HOUR),
    minutes: Math.floor((t % HOUR) / MINUTE),
    seconds: Math.floor((t % MINUTE) / 1000),
    milliseconds: t % 1000,
    total,
  }
}

/** A token of a countdown format. */
export type CountdownToken = 'DD' | 'HH' | 'mm' | 'ss' | 'S' | 'SS' | 'SSS'

/** One part of a formatted countdown: a token with its digits, or the text between tokens. */
export interface CountdownSegment {
  token?: CountdownToken
  text: string
}

const TOKENS = /DD|HH|mm|ss|S{1,3}/g

/**
 * The countdown text in parts, for a format such as `DD:HH:mm:ss` or
 * `mm:ss.SS`. The tokens are DD (days), HH (hours), mm (minutes), ss
 * (seconds), and SSS, SS or S (milliseconds with 3, 2 or 1 digits). A unit
 * that is not in the format goes into the next smaller unit: without DD,
 * `HH` can be 48. The time rounds up to the smallest unit of the format.
 */
export function countdownSegments(ms: number, format = 'HH:mm:ss'): CountdownSegment[] {
  const tokens: string[] = format.match(TOKENS) ?? []
  const fraction = tokens.find((t) => t[0] === 'S')
  const step = fraction ? 10 ** (3 - fraction.length) : 1000
  const t = countdownTime(ms, step)
  let { days, hours, minutes, seconds } = t
  if (!tokens.includes('DD')) (hours += days * 24), (days = 0)
  if (!tokens.includes('HH')) (minutes += hours * 60), (hours = 0)
  if (!tokens.includes('mm')) (seconds += minutes * 60), (minutes = 0)
  const two = (n: number) => String(n).padStart(2, '0')
  const value: Record<CountdownToken, string> = {
    DD: two(days),
    HH: two(hours),
    mm: two(minutes),
    ss: two(seconds),
    SSS: String(t.milliseconds).padStart(3, '0'),
    SS: two(Math.floor(t.milliseconds / 10)),
    S: String(Math.floor(t.milliseconds / 100)),
  }
  const out: CountdownSegment[] = []
  let at = 0
  for (const m of format.matchAll(TOKENS)) {
    if (m.index > at) out.push({ text: format.slice(at, m.index) })
    out.push({ token: m[0] as CountdownToken, text: value[m[0] as CountdownToken] })
    at = m.index + m[0].length
  }
  if (at < format.length) out.push({ text: format.slice(at) })
  return out
}

/** A countdown clock that calls `tick` with the time left while it runs. */
export interface CountdownClock {
  /** Runs from the time left. At zero, `end` fires. */
  start(): void
  /** Stops and keeps the time left. */
  pause(): void
  /** Stops and sets the time left, in ms. */
  set(ms: number): void
  /**
   * Stops and sets a fixed end time, in ms since 1970 (as `Date.now()`). The
   * time left then follows the wall clock: `start()` after `pause()` shows the
   * true time left again.
   */
  setEnd(at: number): void
  /** The time left, in ms. */
  left(): number
  running(): boolean
  /** Stops the timers. Call it on unmount. */
  destroy(): void
}

/**
 * A countdown clock. `tick` gets the time left, in ms: on each animation frame
 * when `frames()` is true, else at each whole second of the time left. `end`
 * fires once at zero, also in a background tab. The time left comes from
 * `performance.now()` (or `Date.now()` for a fixed end), not from a count of
 * ticks, so it stays correct after the tab sleeps.
 */
export function createCountdown(tick: (left: number) => void, end: () => void, frames: () => boolean = () => false): CountdownClock {
  let left = 0
  let endAt = 0
  let fixed: number | null = null
  let on = false
  let frame = 0
  let timer = 0
  const now = () => (fixed !== null ? Date.now() : performance.now())
  const halt = () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    frame = timer = 0
  }
  // A hidden tab slows the timers: show the true time at once when it comes back.
  const visible = () => {
    if (on && document.visibilityState === 'visible') step()
  }
  const listen = (yes: boolean) => (yes ? document.addEventListener('visibilitychange', visible) : document.removeEventListener('visibilitychange', visible))
  const stop = () => {
    on = false
    halt()
    listen(false)
  }
  function step() {
    halt()
    if (!on) return
    left = Math.max(0, endAt - now())
    tick(left)
    if (left <= 0) {
      stop()
      end()
      return
    }
    const each = frames()
    if (each) frame = requestAnimationFrame(step)
    // Frames stop in a background tab: this timer still ends the count.
    timer = window.setTimeout(step, each ? left : left % 1000 || 1000)
  }
  return {
    start() {
      if (on) return
      endAt = fixed ?? performance.now() + left
      on = true
      listen(true)
      step()
    },
    pause() {
      if (!on) return
      left = Math.max(0, endAt - now())
      stop()
    },
    set(ms) {
      stop()
      fixed = null
      left = Math.max(0, ms)
      tick(left)
    },
    setEnd(at) {
      stop()
      fixed = at
      left = Math.max(0, at - Date.now())
      tick(left)
    },
    left: () => (on ? Math.max(0, endAt - now()) : left),
    running: () => on,
    destroy: stop,
  }
}
