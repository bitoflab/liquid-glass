/** Voice Memos recorder: the clock, the level samples and the waveform that scrolls. */
import { reduced } from './cover'

/** The state of a recorder. */
export type RecorderState = 'idle' | 'recording' | 'paused'

/** The texts of the recorder. Replace them to translate it. */
export interface RecorderLabels {
  record: string
  stop: string
  pause: string
  resume: string
  done: string
  /** The accessible name of the waveform. */
  waveform: string
}

export const RECORDER_LABELS: RecorderLabels = {
  record: 'Record',
  stop: 'Stop',
  pause: 'Pause',
  resume: 'Resume',
  done: 'Done',
  waveform: 'Audio level',
}

/** A recording time as Voice Memos shows it: 00:07.42, or 1:02:03.42 after an hour. */
export function formatRecordTime(seconds: number): string {
  const t = Number.isFinite(seconds) && seconds > 0 ? seconds : 0
  const cs = Math.floor(t * 100) % 100
  const s = Math.floor(t) % 60
  const m = Math.floor(t / 60) % 60
  const h = Math.floor(t / 3600)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${h ? `${h}:` : ''}${two(m)}:${two(s)}.${two(cs)}`
}

/** Seconds between two bars of the waveform. */
const BAR_TIME = 0.05
/** Pixels from one bar to the next, and the bar width. */
const BAR_STEP = 4
const BAR_WIDTH = 2

export interface RecorderOptions {
  /** The canvas of the waveform. */
  canvas: () => HTMLCanvasElement | null | undefined
  /** The level now (0–1), read once a bar. Undefined uses the levels given to `push`. */
  level?: () => number | undefined
  /** Gets the elapsed time while it records, once a frame. */
  onTime?: (seconds: number) => void
}

/** The clock and the waveform of a recorder. */
export interface Recorder {
  /** Clears the waveform and the time, and starts to record. */
  start(): void
  pause(): void
  resume(): void
  /** Stops and returns the elapsed seconds. The waveform stays. */
  stop(): number
  /** Gives a level (0–1). The highest level since the last bar makes the next bar. */
  push(level: number): void
  /** Clears the waveform and the time. */
  reset(): void
  elapsed(): number
  /** Draws the waveform again, for example after a theme change. */
  draw(): void
  destroy(): void
}

/**
 * The clock and the waveform of a voice recorder. The bars come in at the
 * centre line and scroll to the left. The bars use the `color` of the canvas;
 * the line to the right of the centre uses its `--lg-recorder-line` colour.
 */
export function createRecorder(o: RecorderOptions): Recorder {
  let levels: number[] = []
  let peak = 0
  let time = 0
  let barClock = 0
  let running = false
  let frame = 0
  let last = 0
  let ro: ResizeObserver | null = null
  let observed: HTMLCanvasElement | null = null

  const watch = () => {
    const c = o.canvas() ?? null
    if (c === observed) return
    ro?.disconnect()
    observed = c
    if (c) {
      ro ??= new ResizeObserver(() => draw())
      ro.observe(c)
    }
  }

  function draw() {
    watch()
    const c = observed
    if (!c) return
    const w = c.clientWidth
    const h = c.clientHeight
    const dpr = window.devicePixelRatio || 1
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const g = c.getContext('2d')
    if (!g) return
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    const css = getComputedStyle(c)
    const mid = Math.round(w / 2)
    // The line on the right: where the next bars go.
    g.fillStyle = css.getPropertyValue('--lg-recorder-line').trim() || 'rgba(128,128,128,0.4)'
    g.fillRect(mid, h / 2 - 0.5, w - mid, 1)
    g.fillStyle = css.color
    // While it records, the bars glide by a part of one step between two bars.
    const shift = running && !reduced() ? (barClock / BAR_TIME) * BAR_STEP : 0
    for (let i = levels.length - 1, x = mid - BAR_STEP - shift; i >= 0 && x > -BAR_STEP; i--, x -= BAR_STEP) {
      const bh = Math.max(2, Math.min(1, levels[i]) * (h - 4))
      g.beginPath()
      g.roundRect(x + (BAR_STEP - BAR_WIDTH) / 2, (h - bh) / 2, BAR_WIDTH, bh, BAR_WIDTH / 2)
      g.fill()
    }
  }

  function tick(now: number) {
    frame = 0
    if (!running) return
    const dt = Math.min(0.25, (now - last) / 1000)
    last = now
    time += dt
    barClock += dt
    while (barClock >= BAR_TIME) {
      barClock -= BAR_TIME
      const l = o.level?.()
      levels.push(Math.max(0, l ?? peak))
      peak = 0
    }
    // Keep only the bars that fit, and some more for a wider canvas.
    const keep = Math.ceil((observed?.clientWidth ?? 800) / BAR_STEP) + 8
    if (levels.length > keep * 2) levels = levels.slice(-keep)
    o.onTime?.(time)
    draw()
    frame = requestAnimationFrame(tick)
  }
  function run() {
    if (running) return
    running = true
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function halt() {
    running = false
    cancelAnimationFrame(frame)
    frame = 0
    barClock = 0
    draw()
  }
  function reset() {
    levels = []
    peak = 0
    time = 0
    barClock = 0
    o.onTime?.(0)
    draw()
  }

  return {
    start() {
      reset()
      run()
    },
    pause: halt,
    resume: run,
    stop() {
      halt()
      return time
    },
    push(level) {
      if (Number.isFinite(level)) peak = Math.max(peak, Math.min(1, level))
    },
    reset,
    elapsed: () => time,
    draw,
    destroy() {
      running = false
      cancelAnimationFrame(frame)
      ro?.disconnect()
      observed = null
    },
  }
}
