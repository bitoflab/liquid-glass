import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { RATING_LABELS, capture, ratingFill, ratingKey, starAt, type RatingLabels } from '@bitoflab/liquid-glass-core'
import { chain, useControllable } from '../hooks'
import { cx } from '../util'
import { IconStar, IconStarFill } from '../icons'

type Icon = ComponentType<{ className?: string }>

export interface GlassRatingProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** The rating: 0 to `count`. 0: no star. */
  value?: number
  defaultValue?: number
  /** The value changed by a tap, a drag or a key. */
  onChange?: (value: number) => void
  /** The number of stars. */
  count?: number
  /** Half stars: from the pointer position and from the arrow keys. */
  allowHalf?: boolean
  /** Shows the value only. The row is an image with an accessible text. */
  readOnly?: boolean
  disabled?: boolean
  /** A drag across the stars changes the value. */
  touchable?: boolean
  /** A tap on the chosen star clears the value to 0. */
  clearable?: boolean
  /** The size of one star: px, or any CSS length. */
  size?: number | string
  /** The space between the stars: px, or any CSS length. */
  gap?: number | string
  /** The colour of the filled part. Any CSS colour. */
  tint?: string
  /** The colour of the empty part. Defaults to `tint`. */
  voidColor?: string
  /** The icon of the filled part: a component. */
  icon?: Icon
  /** The icon of the empty part: a component. */
  voidIcon?: Icon
  labels?: Partial<RatingLabels>
}

/**
 * A row of stars that sets a rating, or shows one. A tap on a star sets the
 * rating; with `touchable`, a drag across the stars fills them. With
 * `allowHalf`, the left half of a star gives a half star. `readOnly` shows any
 * value exactly, such as 4.3.
 */
export function GlassRating({
  value,
  defaultValue = 0,
  onChange,
  count = 5,
  allowHalf = false,
  readOnly = false,
  disabled = false,
  touchable = true,
  clearable = false,
  size,
  gap,
  tint,
  voidColor,
  icon: Fill = IconStarFill,
  voidIcon: Void = IconStar,
  labels,
  className,
  style,
  ...rest
}: GlassRatingProps) {
  const [rating, setRating] = useControllable(value, defaultValue, onChange)
  const text: RatingLabels = { ...RATING_LABELS, ...labels }
  const len = (v: number | string | undefined) => (typeof v === 'number' ? `${v}px` : v)
  const vars = { '--lg-rating-tint': tint, '--lg-rating-void': voidColor, '--lg-rating-size': len(size), '--lg-rating-gap': len(gap), ...style } as CSSProperties
  const stars = Array.from({ length: count }, (_, i) => i + 1)
  const interactive = !readOnly && !disabled
  const current = Math.ceil(rating)
  const tab = Math.min(count, Math.max(1, current))

  const row = useRef<HTMLDivElement | null>(null)
  const starEls = () => row.current?.querySelectorAll<HTMLElement>('.lg-rating__star') ?? []
  const rtl = () => !!row.current && getComputedStyle(row.current).direction === 'rtl'
  // The newest value, for input that comes before the next render.
  const latest = useRef(rating)
  latest.current = rating
  const focusTo = useRef(0)
  function set(v: number, focus = false) {
    latest.current = v
    setRating(v)
    if (focus) focusTo.current = Math.max(1, Math.ceil(v))
  }
  useEffect(() => {
    if (!focusTo.current) return
    starEls()[focusTo.current - 1]?.focus({ preventScroll: true })
    focusTo.current = 0
  })

  // ————— Pointer: a tap, or a drag across —————

  const [dragging, setDragging] = useState(false)
  const drag = useRef({ on: false, clearing: false, start: 0 })
  const at = (x: number) => starAt(starEls(), x, { rtl: rtl(), half: allowHalf })
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !interactive) return
    const v = at(e.clientX)
    const d = drag.current
    d.start = v
    d.clearing = clearable && v === latest.current
    if (!d.clearing) set(v)
    if (!touchable) return
    capture(e)
    d.on = true
    setDragging(true)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d.on) return
    const v = at(e.clientX)
    if (v === d.start && d.clearing) return
    d.clearing = false
    set(v)
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    d.on = false
    setDragging(false)
    // A tap on the chosen star clears it. A drag away and back does not.
    if (d.clearing && e.type === 'pointerup') set(0)
    d.clearing = false
  }
  /** A key press on a star (Space, Enter) chooses it. A pointer click was handled on pointer down. */
  function click(e: MouseEvent, n: number) {
    if (e.detail !== 0 || !interactive) return
    set(clearable && n === latest.current ? 0 : n)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (!interactive) return
    const v = ratingKey(latest.current, e.key, { rtl: rtl(), count, half: allowHalf })
    if (v === null) return
    e.preventDefault()
    set(v, true)
  }

  const parts = (
    <>
      <Void className="lg-rating__void" />
      <span className="lg-rating__fill">
        <Fill />
      </span>
    </>
  )
  if (readOnly)
    return (
      <div {...rest} className={cx('lg-rating is-readonly', disabled && 'is-disabled', className)} style={vars} role="img" aria-label={text.value(rating, count)}>
        {stars.map((n) => (
          <span key={n} className={cx('lg-rating__star', ratingFill(rating, n) > 0 && 'is-on', ratingFill(rating, n) >= 1 && 'is-full')} style={{ '--lg-rating-f': ratingFill(rating, n) } as CSSProperties}>
            {parts}
          </span>
        ))}
      </div>
    )
  return (
    <div
      {...rest}
      ref={row}
      className={cx('lg-rating', disabled && 'is-disabled', dragging && 'is-dragging', touchable && 'is-touchable', className)}
      style={vars}
      role="radiogroup"
      aria-label={text.label}
      aria-disabled={disabled || undefined}
      onPointerDown={chain(rest.onPointerDown, down)}
      onPointerMove={chain(rest.onPointerMove, move)}
      onPointerUp={chain(rest.onPointerUp, up)}
      onPointerCancel={chain(rest.onPointerCancel, up)}
      onKeyDown={chain(rest.onKeyDown, key)}
    >
      {stars.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          className={cx('lg-rating__star', ratingFill(rating, n) > 0 && 'is-on', ratingFill(rating, n) >= 1 && 'is-full')}
          style={{ '--lg-rating-f': ratingFill(rating, n) } as CSSProperties}
          aria-checked={n === current}
          aria-label={text.star(n === current ? rating : n)}
          tabIndex={n === tab ? 0 : -1}
          disabled={disabled}
          onClick={(e) => click(e, n)}
        >
          {parts}
        </button>
      ))}
    </div>
  )
}
