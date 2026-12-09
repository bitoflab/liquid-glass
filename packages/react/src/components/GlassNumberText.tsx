import { useEffect, useImperativeHandle, useRef, type HTMLAttributes, type Ref } from 'react'
import { createNumberText, formatNumberText, numberTextDirection, type NumberTextDirection, type NumberTextFormat, type NumberTextRoller } from '@bitoflab/liquid-glass-core'
import { cx } from '../util'

export interface GlassNumberTextHandle {
  /** Rolls again: from `from`, or else from zeros. */
  replay(): void
}

export interface GlassNumberTextProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  value: number | string
  /** `Intl.NumberFormat` options, or a function that gives the text. */
  format?: NumberTextFormat
  /** The locale of `Intl.NumberFormat`. */
  locale?: string | string[]
  /** The time of one character roll, in ms. */
  duration?: number
  /** The delay between two characters, in ms. */
  stagger?: number
  /** `auto`: up when the value grows, down when it gets smaller. */
  direction?: NumberTextDirection
  /** `end`: the last character moves first. `start`: the first character moves first. */
  order?: 'start' | 'end'
  /** Digits of the same width, so the text does not move sideways. */
  tabular?: boolean
  /** Screen readers read each new value. `true` is `polite`. */
  live?: boolean | 'polite' | 'assertive'
  /** On mount, roll from this value to `value`. */
  from?: number | string
  ref?: Ref<GlassNumberTextHandle>
}

/**
 * A number or a text whose changed characters roll to the new value, one
 * after the other, as SwiftUI `.contentTransition(.numericText())`.
 */
export function GlassNumberText({
  value,
  format,
  locale,
  duration = 500,
  stagger = 40,
  direction = 'auto',
  order = 'end',
  tabular = true,
  live = false,
  from,
  className,
  ref,
  ...rest
}: GlassNumberTextProps) {
  const text = formatNumberText(value, format, locale)
  const chars = useRef<HTMLSpanElement | null>(null)
  const roller = useRef<NumberTextRoller | null>(null)
  const shown = useRef<string | null>(null)
  const last = useRef<number | string>(value)
  const frame = useRef(0)
  const latest = useRef({ value, text, from, format, locale, duration, stagger, direction, order })
  latest.current = { value, text, from, format, locale, duration, stagger, direction, order }

  function roll() {
    const p = latest.current
    roller.current?.set(p.text, { direction: numberTextDirection(last.current, p.value, p.direction), duration: p.duration, stagger: p.stagger, order: p.order })
    last.current = p.value
    shown.current = p.text
  }
  function replay() {
    const r = roller.current
    if (!r) return
    const p = latest.current
    cancelAnimationFrame(frame.current)
    last.current = p.from ?? 0
    r.set(p.from !== undefined ? formatNumberText(p.from, p.format, p.locale) : p.text.replace(/\d/g, '0'))
    shown.current = null
    frame.current = requestAnimationFrame(roll)
  }
  useImperativeHandle(ref, () => ({ replay }))

  useEffect(() => {
    const r = createNumberText(chars.current!)
    roller.current = r
    if (latest.current.from !== undefined) replay()
    else {
      r.set(latest.current.text)
      shown.current = latest.current.text
    }
    return () => {
      cancelAnimationFrame(frame.current)
      r.destroy()
      roller.current = null
      shown.current = null
    }
  }, [])
  useEffect(() => {
    if (!roller.current || shown.current === null || shown.current === text) return
    cancelAnimationFrame(frame.current)
    roll()
  }, [text])

  return (
    <span {...rest} className={cx('lg-number-text', tabular && 'is-tabular', className)} aria-live={live ? (live === true ? 'polite' : live) : undefined} aria-atomic={live ? 'true' : undefined}>
      <span className="lg-number-text__label">{text}</span>
      <span ref={chars} className="lg-number-text__chars" aria-hidden="true" />
    </span>
  )
}
