import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { COUNTDOWN_LABELS, countdownSegments, countdownTime, createCountdown, type CountdownClock, type CountdownLabels, type CountdownTime } from '@bitoflab/liquid-glass-core'
import { useGlass, useIsoLayoutEffect } from '../hooks'
import { cx } from '../util'
import { GlassNumberText } from './GlassNumberText'

export interface GlassCountdownHandle {
  /** Starts the countdown, or goes on after `pause()`. */
  start(): void
  /** Stops the countdown and keeps the time left. */
  pause(): void
  /** Sets the time left to `time` (or to the time until `target`). Starts again with `autoStart`. */
  reset(): void
}

export interface GlassCountdownProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'onChange'> {
  /** The time to count down, in ms. */
  time?: number
  /** A fixed end time. It takes the place of `time`. */
  target?: Date | number | string
  /** Tokens: DD, HH, mm, ss, and SSS, SS or S for the milliseconds. */
  format?: string
  /** Updates on each animation frame, for a format with milliseconds. */
  millisecond?: boolean
  /** Starts on mount and after `reset()`. */
  autoStart?: boolean
  /** Each unit in a small glass block, as in a sales banner. */
  blocks?: boolean
  /** The colour of tinted glass blocks, with white digits. Any CSS colour. */
  tint?: string
  /** The digits roll to each new value. */
  rolling?: boolean
  labels?: Partial<CountdownLabels>
  /** The time left changed. */
  onChange?: (time: CountdownTime) => void
  /** The countdown reached zero. */
  onFinish?: () => void
  /** Your own digits in place of the text. A function gets the parts of the time left. */
  children?: ReactNode | ((time: CountdownTime) => ReactNode)
  ref?: Ref<GlassCountdownHandle>
}

/**
 * A countdown from `time` ms, or to a `target` date. The text follows
 * `format`, such as `DD:HH:mm:ss`. A `children` function gets the parts of
 * the time left, to draw your own digits.
 *
 * The time comes from the clock, not from a count of ticks: it stays correct
 * after the tab sleeps.
 */
export function GlassCountdown({
  time = 0,
  target,
  format = 'HH:mm:ss',
  millisecond = false,
  autoStart = true,
  blocks = false,
  tint,
  rolling = false,
  labels,
  onChange,
  onFinish,
  children,
  className,
  style,
  ref,
  ...rest
}: GlassCountdownProps) {
  const text: CountdownLabels = { ...COUNTDOWN_LABELS, ...labels }
  const targetAt = target === undefined ? undefined : new Date(target).getTime()
  // The first render already shows the time left.
  const [left, setLeft] = useState(() => Math.max(0, targetAt !== undefined ? targetAt - Date.now() : time))
  const [finished, setFinished] = useState(false)
  const latest = useRef({ time, targetAt, millisecond, autoStart, tint, onChange, onFinish })
  latest.current = { time, targetAt, millisecond, autoStart, tint, onChange, onFinish }
  const glass = useGlass(() => (latest.current.tint ? { material: 'tinted', tint: latest.current.tint } : { material: 'regular' }))

  // The time on screen: to the millisecond only in millisecond mode.
  const round = (ms: number) => (latest.current.millisecond ? ms : Math.ceil(ms / 1000) * 1000)
  const clock = useRef<CountdownClock | null>(null)
  const last = useRef(-1)
  if (!clock.current) {
    clock.current = createCountdown(
      (ms) => {
        setLeft(ms)
        const shown = round(ms)
        if (shown === last.current) return
        last.current = shown
        latest.current.onChange?.({ ...countdownTime(shown), total: ms })
      },
      () => {
        setFinished(true)
        latest.current.onFinish?.()
      },
      () => latest.current.millisecond,
    )
  }

  const start = () => {
    if (!clock.current!.running()) setFinished(false)
    clock.current!.start()
  }
  const pause = () => clock.current!.pause()
  const reset = () => {
    const { time, targetAt, autoStart } = latest.current
    setFinished(false)
    if (targetAt !== undefined) clock.current!.setEnd(targetAt)
    else clock.current!.set(time)
    if (autoStart) start()
  }
  useImperativeHandle(ref, () => ({ start, pause, reset }))
  // Compare the times, not the Date objects: a new Date with the same time does not reset.
  useIsoLayoutEffect(reset, [time, targetAt])
  useEffect(() => {
    const c = clock.current!
    if (!c.running()) return
    c.pause()
    c.start()
  }, [millisecond])
  useEffect(() => () => clock.current?.destroy(), [])

  const shown = millisecond ? left : Math.ceil(left / 1000) * 1000
  const parts = countdownTime(shown)
  const segments = countdownSegments(shown, format)
  const plain = segments.map((s) => s.text).join('')

  let body: ReactNode
  if (typeof children === 'function') body = children(parts)
  else if (children != null) body = children
  else if (blocks)
    body = segments.map((s, i) =>
      s.token ? (
        <span key={i} ref={glass} className={cx('lg-countdown__block lg-glass', tint && 'is-tinted')}>
          {rolling ? <GlassNumberText value={s.text} direction="down" /> : s.text}
        </span>
      ) : (
        <span key={i} className="lg-countdown__sep">
          {s.text}
        </span>
      ),
    )
  else body = rolling ? <GlassNumberText value={plain} direction="down" /> : plain

  return (
    <span
      {...rest}
      className={cx('lg-countdown', blocks && 'lg-countdown--blocks', finished && 'is-finished', className)}
      role="timer"
      style={tint ? ({ ...style, '--lg-tint': tint } as CSSProperties) : style}
    >
      <span className="lg-countdown__time" aria-hidden="true">
        {body}
      </span>
      <span className="lg-countdown__a11y">{text.left(countdownTime(left, 1000))}</span>
      <span className="lg-countdown__a11y" role="status">
        {finished ? text.finished : ''}
      </span>
    </span>
  )
}
