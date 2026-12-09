import { useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type Ref } from 'react'
import { STOPWATCH_LABELS, createStopwatch, formatStopwatch, lapExtremes, type StopwatchLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassStopwatchHandle {
  /** Stops the stopwatch, sets the time to zero and clears the laps. */
  reset(): void
}

export interface GlassStopwatchProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'onReset'> {
  /** The colour of Start. Any CSS colour. */
  startTint?: string
  /** The colour of Stop. Any CSS colour. */
  stopTint?: string
  labels?: Partial<StopwatchLabels>
  /** True while the stopwatch runs. */
  running?: boolean
  defaultRunning?: boolean
  onRunningChange?: (running: boolean) => void
  /** The times of the finished laps, in ms, oldest first. */
  laps?: number[]
  defaultLaps?: number[]
  onLapsChange?: (laps: number[]) => void
  /** Lap was pressed. It gets the time of the lap that ended, in ms. */
  onLap?: (ms: number) => void
  onStart?: () => void
  onStop?: () => void
  /** Reset was pressed, or `reset()` was called. */
  onReset?: () => void
  ref?: Ref<GlassStopwatchHandle>
}

const NO_LAPS: number[] = []
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)

/**
 * The stopwatch of the Clock app: the time in large digits, round glass
 * Lap / Reset and Start / Stop buttons, and a list of laps. The fastest lap
 * is green and the slowest lap is red.
 */
export function GlassStopwatch({
  startTint = '#34c759',
  stopTint = '#ff3b30',
  labels,
  running: runningProp,
  defaultRunning = false,
  onRunningChange,
  laps: lapsProp,
  defaultLaps = NO_LAPS,
  onLapsChange,
  onLap,
  onStart,
  onStop,
  onReset,
  className,
  style,
  ref,
  ...rest
}: GlassStopwatchProps) {
  const text: StopwatchLabels = { ...STOPWATCH_LABELS, ...labels }
  const [running, setRunning] = useControllable(runningProp, defaultRunning, onRunningChange)
  const [laps, setLaps] = useControllable(lapsProp, defaultLaps, onLapsChange)
  const root = useRef<HTMLDivElement | null>(null)

  // ————— Clock —————
  const [now, setNow] = useState(() => sum(laps))
  const clock = useMemo(() => {
    const c = createStopwatch((ms) => setNow(ms))
    // The time of the laps comes first: the clock starts from it.
    c.reset(sum(laps))
    return c
  }, [])
  const latest = useRef({ onStart, onStop, onReset, onLap, laps })
  latest.current = { onStart, onStop, onReset, onLap, laps }
  useEffect(() => {
    const unwatch = root.current ? clock.watch(root.current) : null
    return () => {
      unwatch?.()
      clock.destroy()
    }
  }, [clock])
  useEffect(() => {
    if (running === clock.running()) return
    if (running) {
      clock.start()
      latest.current.onStart?.()
    } else {
      clock.stop()
      latest.current.onStop?.()
    }
  }, [running])

  const current = Math.max(0, now - sum(laps))
  const marks = lapExtremes(laps)
  const started = running || now > 0

  function reset() {
    if (clock.running()) {
      clock.stop()
      latest.current.onStop?.()
    }
    setRunning(false)
    clock.reset()
    setLaps([])
    latest.current.onReset?.()
  }
  function lapOrReset() {
    if (!running) return reset()
    const done = latest.current.laps
    const ms = clock.elapsed() - sum(done)
    latest.current.laps = [...done, ms]
    setLaps(latest.current.laps)
    onLap?.(ms)
  }
  useImperativeHandle(ref, () => ({ reset }))

  const lapGlass = useGlass({ material: 'regular' })
  const toggleGlass = useGlass({ material: 'tinted', tint: running ? stopTint : startTint })
  const lapPress = usePress()
  const togglePress = usePress()

  return (
    <div
      {...rest}
      ref={root}
      className={cx('lg-stopwatch', running && 'is-running', className)}
      role="group"
      aria-label={text.stopwatch}
      style={{ '--lg-stopwatch-start': startTint, '--lg-stopwatch-stop': stopTint, ...style } as CSSProperties}
    >
      <span className="lg-stopwatch__time" role="timer">
        {formatStopwatch(now)}
      </span>
      <div className="lg-stopwatch__buttons">
        <button
          ref={lapGlass}
          type="button"
          className={cx('lg-stopwatch__button lg-stopwatch__lap lg-glass lg-interactive', lapPress.pressed && 'is-pressed')}
          disabled={!started}
          {...lapPress.handlers}
          onClick={lapOrReset}
        >
          <span>{running || !started ? text.lap : text.reset}</span>
        </button>
        <button
          ref={toggleGlass}
          type="button"
          className={cx('lg-stopwatch__button lg-stopwatch__toggle lg-glass lg-interactive', togglePress.pressed && 'is-pressed')}
          {...togglePress.handlers}
          onClick={() => setRunning(!running)}
        >
          <span>{running ? text.stop : text.start}</span>
        </button>
      </div>
      {started && (
        <ul className="lg-stopwatch__laps" aria-label={text.laps}>
          <li className="lg-stopwatch__row">
            <span>{text.lapName(laps.length + 1)}</span>
            <span className="lg-stopwatch__value">{formatStopwatch(current)}</span>
          </li>
          {laps
            .map((ms, i) => (
              <li key={i + 1} className={cx('lg-stopwatch__row', i === marks.fastest && 'is-fastest', i === marks.slowest && 'is-slowest')}>
                <span>{text.lapName(i + 1)}</span>
                <span className="lg-stopwatch__value">{formatStopwatch(ms)}</span>
                {i === marks.fastest ? <span className="lg-stopwatch__sr">{text.fastest}</span> : i === marks.slowest ? <span className="lg-stopwatch__sr">{text.slowest}</span> : null}
              </li>
            ))
            .reverse()}
        </ul>
      )}
    </div>
  )
}
