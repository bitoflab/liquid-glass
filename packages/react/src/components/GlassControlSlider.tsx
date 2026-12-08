import { useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import { capture, sliderDrag, snapValue, stretchOrigin, wake, type SliderDrag } from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassControlSliderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  value?: number
  defaultValue?: number
  /** Every change while the value moves. */
  onChange?: (value: number) => void
  /** The value after a drag or a key press ends. */
  onChangeEnd?: (value: number) => void
  min?: number
  max?: number
  /** 0 means any value. */
  step?: number
  /** `vertical`: a 1×2 module that fills from the bottom. `horizontal`: a 2×1 module that fills from the leading edge. */
  orientation?: 'vertical' | 'horizontal'
  /** The fill colour. Any CSS colour. */
  tint?: string
  label?: string
  disabled?: boolean
  /** The icon. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
}

/** A Control Center slider, such as brightness or volume. A drag moves the value from where it is. */
export function GlassControlSlider({
  value,
  defaultValue = 0,
  onChange,
  onChangeEnd,
  min = 0,
  max = 1,
  step = 0,
  orientation = 'vertical',
  tint,
  label,
  disabled = false,
  children,
  className,
  style,
  ref,
  ...rest
}: GlassControlSliderProps) {
  const [current, set] = useControllable(value, defaultValue, onChange)
  const root = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'regular' })
  const refs = useMergeRefs(root, glass, ref)
  const [active, setActive] = useState(false)
  const [stretch, setStretch] = useState(1)
  const drag = useRef<SliderDrag | null>(null)
  const last = useRef(current)
  // The value at pointer down: `onChangeEnd` fires only when the drag changed it.
  const before = useRef(current)
  last.current = current

  const vertical = orientation === 'vertical'
  const range = max - min || 1
  const fraction = Math.min(1, Math.max(0, (current - min) / range))
  // The icon sits about 31 px from the start edge: the fill covers it from here.
  const covered = fraction >= (vertical ? 0.2 : 0.3)

  // Position along the slider, growing toward the full end.
  const along = (e: PointerEvent) => (vertical ? -e.clientY : e.clientX)

  function down(e: PointerEvent<HTMLDivElement>) {
    if (disabled || e.button !== 0 || !root.current) return
    capture(e)
    const r = root.current.getBoundingClientRect()
    drag.current = { from: fraction, start: along(e), length: vertical ? r.height : r.width }
    before.current = current
    setActive(true)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    const r = sliderDrag(drag.current, along(e))
    setStretch(r.stretch)
    const v = snapValue(min + r.fraction * range, min, max, step)
    last.current = v
    set(v)
    wake(300)
  }
  function up() {
    if (!drag.current) return
    drag.current = null
    setActive(false)
    setStretch(1)
    wake(600)
    if (last.current !== before.current) onChangeEnd?.(last.current)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    const s = step || range / 20
    const map: Record<string, number> = { ArrowRight: s, ArrowUp: s, ArrowLeft: -s, ArrowDown: -s, PageUp: s * 5, PageDown: -s * 5 }
    let v: number
    if (e.key === 'Home') v = min
    else if (e.key === 'End') v = max
    else if (e.key in map) v = snapValue(current + map[e.key], min, max, step)
    else return
    e.preventDefault()
    if (v === current) return
    set(v)
    onChangeEnd?.(v)
  }

  // Longer along the slider, a little thinner across it.
  const across = 1 - (stretch - 1) * 0.5
  const transform: CSSProperties =
    stretch === 1
      ? {}
      : { transform: vertical ? `scale(${across}, ${stretch})` : `scale(${stretch}, ${across})`, transformOrigin: stretchOrigin(fraction, vertical) }

  return (
    <div
      {...rest}
      ref={refs}
      className={cx('lg-ctlslider lg-glass', `lg-ctlslider--${orientation}`, active && 'is-active', covered && 'is-covered', disabled && 'is-disabled', className)}
      style={{ '--lg-f': fraction, '--lg-tint': tint, ...transform, ...style } as CSSProperties}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label ?? rest['aria-label']}
      aria-orientation={orientation}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={current}
      aria-disabled={disabled || undefined}
      onPointerDown={chain(rest.onPointerDown, down)}
      onPointerMove={chain(rest.onPointerMove, move)}
      onPointerUp={chain(rest.onPointerUp, up)}
      onPointerCancel={chain(rest.onPointerCancel, up)}
      onKeyDown={chain(rest.onKeyDown, key)}
    >
      <span className="lg-ctlslider__clip">
        <span className="lg-ctlslider__fill" />
      </span>
      <span className="lg-ctlslider__icon" aria-hidden="true">
        {children}
      </span>
    </div>
  )
}
