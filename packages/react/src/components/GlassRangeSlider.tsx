import { useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { capture, sliderKey, snapValue } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassRangeSliderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** The two values, lower first. Default: `min` and `max`. */
  value?: [number, number]
  defaultValue?: [number, number]
  onChange?: (value: [number, number]) => void
  min?: number
  max?: number
  /** 0 means any value. */
  step?: number
  /** The smallest distance between the two values. */
  gap?: number
  disabled?: boolean
  /** The accessible name of the slider. */
  label?: string
  /** The accessible names of the two thumbs. */
  labels?: { lower?: string; upper?: string }
  /** Text for a value, for assistive technology, such as "$40". */
  format?: (value: number) => string
  tint?: string
  ref?: Ref<HTMLDivElement>
}

const LENS = { material: 'clear', magnify: 1.15, refraction: 9, bezel: 9 } as const

/**
 * A slider with two glass thumbs, for a range such as a price from–to. Each
 * thumb becomes a glass lens while it is held. A press on the track moves
 * the nearer thumb. The thumbs cannot pass each other; `gap` keeps a
 * smallest distance between them.
 */
export function GlassRangeSlider({
  value,
  defaultValue,
  onChange,
  min = 0,
  max = 1,
  step = 0,
  gap = 0,
  disabled = false,
  label,
  labels,
  format,
  tint,
  className,
  style,
  ref,
  ...rest
}: GlassRangeSliderProps) {
  const [current, change] = useControllable<[number, number]>(value, defaultValue ?? [min, max], onChange)
  const root = useRef<HTMLDivElement | null>(null)
  const rootRefs = useMergeRefs<HTMLDivElement>(root, ref)
  const lowGlass = useGlass(LENS)
  const highGlass = useGlass(LENS)
  const thumbs = useRef<(HTMLSpanElement | null)[]>([])
  const [active, setActive] = useState<0 | 1 | null>(null)
  const held = useRef<0 | 1 | null>(null)

  const range = max - min || 1
  const frac = (v: number) => Math.min(1, Math.max(0, (v - min) / range))
  const low = Math.min(current[0], current[1])
  const high = Math.max(current[0], current[1])
  // The latest values, for the moves of one drag between renders.
  const latest = useRef({ low, high })
  latest.current = { low, high }

  /** Sets thumb `i` to `v`, kept on its side of the other thumb. */
  function set(i: 0 | 1, v: number) {
    const s = snapValue(v, min, max, step)
    const { low: l, high: h } = latest.current
    const next: [number, number] = i === 0 ? [Math.min(s, h - gap), h] : [l, Math.max(s, l + gap)]
    latest.current = { low: next[0], high: next[1] }
    change(next)
  }
  function valueAt(e: PointerEvent) {
    const r = root.current!.getBoundingClientRect()
    return min + ((e.clientX - r.left - 19) / (r.width - 38)) * range
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    rest.onPointerDown?.(e)
    if (disabled || e.button !== 0) return
    // No mouse events after this: they would move the focus off the thumb.
    e.preventDefault()
    capture(e)
    const v = valueAt(e)
    // The nearer thumb; on a tie, the side of the press.
    const dl = Math.abs(v - low)
    const dh = Math.abs(v - high)
    const i = dl < dh || (dl === dh && v < low) ? 0 : 1
    held.current = i
    setActive(i)
    set(i, v)
    thumbs.current[i]?.focus({ preventScroll: true })
  }
  function release() {
    held.current = null
    setActive(null)
  }
  function key(i: 0 | 1, e: KeyboardEvent<HTMLSpanElement>) {
    const v = sliderKey(e.key, i === 0 ? low : high, min, max, step)
    if (v === null) return
    e.preventDefault()
    set(i, v)
  }
  const thumb = (i: 0 | 1) => {
    const v = i === 0 ? low : high
    return (
      <span
        ref={(el) => {
          thumbs.current[i] = el
        }}
        className={cx('lg-range__thumb', i === 0 ? 'lg-range__thumb--lower' : 'lg-range__thumb--upper', active === i && 'is-active')}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={i === 0 ? (labels?.lower ?? 'Minimum') : (labels?.upper ?? 'Maximum')}
        aria-valuemin={i === 0 ? min : low + gap}
        aria-valuemax={i === 0 ? high - gap : max}
        aria-valuenow={v}
        aria-valuetext={format ? format(v) : undefined}
        aria-disabled={disabled || undefined}
        onKeyDown={(e) => key(i, e)}
      >
        <span ref={i === 0 ? lowGlass : highGlass} className="lg-lens">
          <span className="lg-lens__cover" />
        </span>
      </span>
    )
  }

  return (
    <div
      {...rest}
      ref={rootRefs}
      className={cx('lg-range', disabled && 'is-disabled', className)}
      role="group"
      aria-label={label}
      style={{ '--lg-a': frac(low), '--lg-b': frac(high), '--lg-tint': tint, ...style } as CSSProperties}
      onPointerDown={down}
      onPointerMove={(e) => {
        rest.onPointerMove?.(e)
        if (held.current === null) return
        const v = valueAt(e)
        // Thumbs that touch: a drag past the other thumb takes that thumb.
        const { low: l, high: h } = latest.current
        if (h - l <= gap) {
          const next = held.current === 1 && v < l ? 0 : held.current === 0 && v > h ? 1 : held.current
          if (next !== held.current) {
            held.current = next
            setActive(next)
            thumbs.current[next]?.focus({ preventScroll: true })
          }
        }
        set(held.current, v)
      }}
      onPointerUp={(e) => {
        rest.onPointerUp?.(e)
        release()
      }}
      onPointerCancel={(e) => {
        rest.onPointerCancel?.(e)
        release()
      }}
    >
      <span className="lg-range__track">
        <span className="lg-range__fill" />
      </span>
      {thumb(0)}
      {thumb(1)}
    </div>
  )
}
