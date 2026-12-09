import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { DIAL_SPACING, bump, dialCrossed, dialDrag, dialValueKey, dialText, snapValue } from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassDialProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  /** The value between two ticks. */
  step?: number
  /** A long tick each `major` steps, from `min`. */
  major?: number
  /** Text for a value: the value over the ruler, and the text for assistive technology. */
  format?: (value: number) => string
  /** The text over the value, and the accessible name. */
  label?: string
  /** Text under the long ticks. `true` uses `format`. */
  marks?: boolean | ((value: number) => string)
  /** The colour of the centre mark. Any CSS colour. */
  tint?: string
  disabled?: boolean
  ref?: Ref<HTMLDivElement>
}

/**
 * The adjust dial of Photos: a ruler of ticks that moves under a fixed centre
 * mark, on glass. A drag or a flick moves the value, and the value snaps to
 * the steps. A long tick comes each `major` steps. The mark bumps when the
 * value reaches zero or a labelled tick.
 */
export function GlassDial({
  value: valueProp,
  defaultValue = 0,
  onChange,
  min = -100,
  max = 100,
  step: stepProp = 1,
  major = 10,
  format,
  label,
  marks: marksProp = false,
  tint,
  disabled = false,
  className,
  style,
  ref,
  ...rest
}: GlassDialProps) {
  const [raw, setRaw] = useControllable(valueProp, defaultValue, onChange)
  const glass = useGlass({ material: 'regular' })
  const rootRef = useMergeRefs<HTMLDivElement>(glass, ref)
  const valueEl = useRef<HTMLSpanElement | null>(null)
  const markerEl = useRef<HTMLSpanElement | null>(null)

  const step = stepProp > 0 ? stepProp : (max - min) / 100 || 1
  const value = snapValue(raw, min, max, step)
  const text = (v: number) => (format ? format(v) : dialText(v, step))
  const at = (v: number) => ((v - min) / step) * DIAL_SPACING
  const origin = min <= 0 && max >= 0 ? 0 : min
  const [pos, setPos] = useState<number | null>(null)
  const shown = pos ?? value

  const marks: { v: number; text: string }[] = []
  if (marksProp) {
    const write = typeof marksProp === 'function' ? marksProp : text
    const size = step * Math.max(1, major)
    for (let k = 0; min + k * size <= max + 1e-9 && k < 500; k++) {
      const v = +(min + k * size).toFixed(10)
      marks.push({ v, text: write(v) })
    }
  }
  const lo = Math.min(origin, shown)
  const hi = Math.max(origin, shown)
  const rulerStyle = {
    width: `${at(max) + 1}px`,
    transform: `translateX(${-at(shown)}px)`,
    '--lg-dial-gap': `${DIAL_SPACING}px`,
    '--lg-dial-major': `${DIAL_SPACING * Math.max(1, major)}px`,
    '--lg-dial-a': `${at(lo)}px`,
    '--lg-dial-b': `${at(hi)}px`,
  } as CSSProperties

  // The newest values, for the drag that the component makes once.
  const latest = useRef({ value, min, max, step, major, marked: !!marksProp, setRaw })
  latest.current = { value, min, max, step, major, marked: !!marksProp, setRaw }
  function set(v: number) {
    const l = latest.current
    const next = snapValue(v, l.min, l.max, l.step)
    if (next === l.value) return
    if (dialCrossed(l.value, next, l.min, l.step, l.major, l.marked)) {
      bump(valueEl.current)
      bump(markerEl.current, 1.4)
    }
    // The next move can come before the next render.
    l.value = next
    l.setRaw(next)
  }
  const from = useRef(0)
  const [drag] = useState(() =>
    dialDrag({
      momentum: true,
      move(dx) {
        const l = latest.current
        const p = Math.min(l.max, Math.max(l.min, from.current - (dx / DIAL_SPACING) * l.step))
        setPos(p)
        set(p)
        // The flick stops at an end of the ruler.
        if (p === l.min || p === l.max) drag.stop()
      },
      end() {
        setPos(null)
      },
    }),
  )
  useEffect(() => () => drag.stop(), [drag])

  function down(e: PointerEvent<HTMLDivElement>) {
    if (disabled) return
    if (!drag.active()) from.current = value
    drag.down(e.nativeEvent, e.currentTarget)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    const v = dialValueKey(e.key, value, min, max, step, major)
    if (v === null) return
    e.preventDefault()
    drag.stop()
    set(v)
  }

  return (
    <div
      {...rest}
      ref={rootRef}
      className={cx('lg-dial lg-glass', disabled && 'is-disabled', pos !== null && 'is-dragging', marks.length > 0 && 'has-marks', className)}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={text(value)}
      aria-disabled={disabled || undefined}
      style={{ '--lg-tint': tint, ...style } as CSSProperties}
      onPointerDown={chain(rest.onPointerDown, down)}
      onPointerMove={chain(rest.onPointerMove, (e) => drag.move(e.nativeEvent, e.currentTarget))}
      onPointerUp={chain(rest.onPointerUp, (e) => drag.up(e.nativeEvent))}
      onPointerCancel={chain(rest.onPointerCancel, () => drag.cancel())}
      onKeyDown={chain(rest.onKeyDown, key)}
    >
      <span className="lg-dial__head" aria-hidden="true">
        {label && <span className="lg-dial__label">{label}</span>}
        {/* A span: text set straight on the glass element would remove the glass canvas. */}
        <span ref={valueEl} className={cx('lg-dial__value', value !== origin && 'is-changed')}>
          {text(value)}
        </span>
      </span>
      <span className="lg-dial__window" aria-hidden="true">
        <span className="lg-dial__ruler" style={rulerStyle}>
          <span className="lg-dial__ticks" />
          <span className="lg-dial__fill" />
          {marks.map((m) => (
            <span key={m.v} className="lg-dial__mark" style={{ left: `${at(m.v)}px` }}>
              {m.text}
            </span>
          ))}
        </span>
        <span ref={markerEl} className="lg-dial__marker" />
      </span>
    </div>
  )
}
