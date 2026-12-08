import { useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { capture } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassSliderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  /** 0 means any value. */
  step?: number
  disabled?: boolean
  label?: string
  tint?: string
  ref?: Ref<HTMLDivElement>
}

/** The iOS slider. The knob becomes a glass lens while it is held. */
export function GlassSlider({ value, defaultValue = 0, onChange, min = 0, max = 1, step = 0, disabled = false, label, tint, className, style, ref, ...rest }: GlassSliderProps) {
  const [current, set] = useControllable(value, defaultValue, onChange)
  const root = useRef<HTMLDivElement | null>(null)
  const rootRefs = useMergeRefs<HTMLDivElement>(root, ref)
  const thumb = useGlass({ material: 'clear', magnify: 1.15, refraction: 9, bezel: 9 })
  const [active, setActive] = useState(false)
  const held = useRef(false)

  const range = max - min || 1
  const fraction = Math.min(1, Math.max(0, (current - min) / range))

  function snap(v: number) {
    const clamped = Math.min(max, Math.max(min, v))
    if (!step) return clamped
    return Math.round((clamped - min) / step) * step + min
  }
  function fromPointer(e: PointerEvent) {
    const r = root.current!.getBoundingClientRect()
    const usable = r.width - 38
    set(snap(min + ((e.clientX - r.left - 19) / usable) * range))
  }
  function release(e: PointerEvent<HTMLDivElement>, user?: (e: PointerEvent<HTMLDivElement>) => void) {
    user?.(e)
    held.current = false
    setActive(false)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    rest.onKeyDown?.(e)
    const s = step || range / 20
    const map: Record<string, number> = { ArrowRight: s, ArrowUp: s, ArrowLeft: -s, ArrowDown: -s, PageUp: s * 5, PageDown: -s * 5 }
    if (e.key === 'Home') set(min)
    else if (e.key === 'End') set(max)
    else if (e.key in map) set(snap(current + map[e.key]))
    else return
    e.preventDefault()
  }

  return (
    <div
      {...rest}
      ref={rootRefs}
      className={cx('lg-slider', active && 'is-active', disabled && 'is-disabled', className)}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={current}
      aria-disabled={disabled || undefined}
      style={{ '--lg-f': fraction, '--lg-tint': tint, ...style } as CSSProperties}
      onPointerDown={(e) => {
        rest.onPointerDown?.(e)
        if (disabled || e.button !== 0) return
        capture(e)
        held.current = true
        setActive(true)
        fromPointer(e)
      }}
      onPointerMove={(e) => {
        rest.onPointerMove?.(e)
        if (held.current) fromPointer(e)
      }}
      onPointerUp={(e) => release(e, rest.onPointerUp)}
      onPointerCancel={(e) => release(e, rest.onPointerCancel)}
      onKeyDown={key}
    >
      <span className="lg-slider__track">
        <span className="lg-slider__fill" />
      </span>
      <span ref={thumb} className="lg-slider__thumb lg-lens">
        <span className="lg-lens__cover" />
      </span>
    </div>
  )
}
