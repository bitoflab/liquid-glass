import { useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type Ref } from 'react'
import { TIMER_RING_LABELS, clockTime, countdown, formatCountdown, type TimerRingLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, usePress } from '../hooks'
import { IconBell } from '../icons'
import { cx } from '../util'

export interface GlassTimerRingHandle {
  /** Starts the timer again from `duration`. */
  restart(): void
}

export interface GlassTimerRingProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** The full time of the timer, in seconds. */
  duration: number
  /** The time left, in seconds. Set it to run the timer yourself. */
  remaining?: number
  /** The colour of the ring and the Pause button. Any CSS colour. */
  tint?: string
  /** The colour of the Resume button. */
  resumeTint?: string
  /** The locale of the end time, such as `en-GB`. Defaults to the browser locale. */
  locale?: string
  /** Overrides the 12- or 24-hour clock of the locale. */
  hour12?: boolean
  labels?: Partial<TimerRingLabels>
  /** True while the timer is paused. */
  paused?: boolean
  defaultPaused?: boolean
  onPausedChange?: (paused: boolean) => void
  /** The time left reached zero. Only a timer that runs by itself fires it. */
  onEnd?: () => void
  /** Cancel was pressed. A timer that runs by itself stops and goes back to `duration`. */
  onCancel?: () => void
  ref?: Ref<GlassTimerRingHandle>
}

/**
 * The countdown timer of the Clock app: a ring that runs down, the time left
 * in the middle, the end time with a bell, and round glass Cancel and
 * Pause / Resume buttons.
 */
export function GlassTimerRing({
  duration,
  remaining,
  tint = '#ff9f0a',
  resumeTint = '#34c759',
  locale,
  hour12,
  labels,
  paused: pausedProp,
  defaultPaused = false,
  onPausedChange,
  onEnd,
  onCancel,
  className,
  style,
  ref,
  ...rest
}: GlassTimerRingProps) {
  const text: TimerRingLabels = { ...TIMER_RING_LABELS, ...labels }
  const [paused, setPaused] = useControllable(pausedProp, defaultPaused, onPausedChange)
  const controlled = remaining !== undefined
  const full = Math.max(0, duration) * 1000

  // ————— Countdown —————
  const [own, setOwn] = useState(full)
  const latest = useRef({ onEnd, paused, controlled })
  latest.current = { onEnd, paused, controlled }
  const clock = useMemo(
    () =>
      countdown(
        (ms) => setOwn(ms),
        () => latest.current.onEnd?.(),
      ),
    [],
  )
  useEffect(() => clock.stop, [clock])
  // A new duration, or the end of control: start again.
  useEffect(() => {
    if (!controlled && !latest.current.paused) clock.run(full)
    else clock.reset(full)
  }, [full, controlled])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (controlled) return
    if (paused) clock.pause()
    else clock.run()
  }, [paused])

  const left = controlled ? Math.max(0, remaining * 1000) : own
  const fraction = full > 0 ? Math.min(1, Math.max(0, left / full)) : 0

  // The end time moves on while the timer is paused: look at the clock each second.
  const [, setNow] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const endMinute = Math.floor((Date.now() + left) / 60_000)
  const endText = useMemo(() => clockTime(new Date(endMinute * 60_000), locale, hour12), [endMinute, locale, hour12])

  function cancel() {
    onCancel?.()
    if (controlled) return
    clock.reset(full)
    setPaused(true)
  }

  useImperativeHandle(ref, () => ({
    restart: () => {
      setPaused(false)
      if (!latest.current.controlled) clock.run(full)
    },
  }))

  const cancelGlass = useGlass({ material: 'regular' })
  const toggleGlass = useGlass({ material: 'tinted', tint: paused ? resumeTint : tint })
  const cancelPress = usePress()
  const togglePress = usePress()

  return (
    <div
      {...rest}
      className={cx('lg-timerring', paused && 'is-paused', left > 3_599_000 && 'has-hours', className)}
      role="group"
      aria-label={text.timer}
      style={{ '--lg-timerring-tint': tint, '--lg-timerring-resume': resumeTint, ...style } as CSSProperties}
    >
      <div className="lg-timerring__dial">
        <svg className="lg-timerring__ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle className="lg-timerring__track" cx="50" cy="50" r="48" />
          <circle
            className={cx('lg-timerring__arc', fraction <= 0 && 'is-empty')}
            cx="50"
            cy="50"
            r="48"
            pathLength="100"
            style={{ strokeDasharray: `${fraction * 100} 100`, strokeDashoffset: -(100 - fraction * 100) }}
          />
        </svg>
        <div className="lg-timerring__face">
          <span className="lg-timerring__time" role="timer">
            {formatCountdown(left)}
          </span>
          <span className="lg-timerring__end">
            <IconBell />
            <span className="lg-timerring__sr">{text.ends}</span>
            {endText}
          </span>
        </div>
      </div>
      <div className="lg-timerring__buttons">
        <button ref={cancelGlass} type="button" className={cx('lg-timerring__button lg-glass lg-interactive', cancelPress.pressed && 'is-pressed')} {...cancelPress.handlers} onClick={cancel}>
          {text.cancel}
        </button>
        <button
          ref={toggleGlass}
          type="button"
          className={cx('lg-timerring__button lg-timerring__toggle lg-glass lg-interactive', togglePress.pressed && 'is-pressed')}
          disabled={left <= 0}
          {...togglePress.handlers}
          onClick={() => setPaused(!paused)}
        >
          {paused ? text.resume : text.pause}
        </button>
      </div>
    </div>
  )
}
