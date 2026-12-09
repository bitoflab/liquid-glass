import { useRef, useState, type ButtonHTMLAttributes, type FocusEvent, type PointerEvent, type Ref } from 'react'
import { capture, type FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../form'
import { chain, useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassToggleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'defaultValue' | 'onChange' | 'name'> {
  value?: boolean
  defaultValue?: boolean
  onChange?: (value: boolean) => void
  disabled?: boolean
  label?: string
  /** The key of the value in a GlassForm. */
  name?: string
  /** The rules that a GlassForm checks. */
  rules?: FormRule[]
  ref?: Ref<HTMLButtonElement>
}

const TRACK = 64
const THUMB = 38
const INSET = 2

/** The iOS switch. Drag the knob or press it. */
export function GlassToggle({ value, defaultValue = false, onChange, disabled = false, label, name, rules, className, ref, ...rest }: GlassToggleProps) {
  const [on, setOn] = useControllable(value, defaultValue, onChange)
  const el = useRef<HTMLButtonElement | null>(null)
  const rootRef = useMergeRefs<HTMLButtonElement>(el, ref)
  const field = useFormField({ name, rules, value: on, el: () => el.current, focus: () => el.current?.focus({ preventScroll: true }) })
  // While held, the knob turns into a glass lens over the track.
  const thumb = useGlass({ material: 'clear', magnify: 1.15, refraction: 9, bezel: 9 })

  const [active, setActive] = useState(false)
  const [dragX, setDragX] = useState<number | null>(null)
  const drag = useRef({ active: false, startX: 0, moved: false, x: null as number | null })

  const x = dragX ?? (on ? TRACK - THUMB - INSET : INSET)

  function down(e: PointerEvent<HTMLButtonElement>) {
    rest.onPointerDown?.(e)
    if (disabled || e.button !== 0) return
    capture(e)
    drag.current = { active: true, startX: e.clientX, moved: false, x: null }
    setActive(true)
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    rest.onPointerMove?.(e)
    const d = drag.current
    if (!d.active) return
    const dx = e.clientX - d.startX
    if (Math.abs(dx) > 3) d.moved = true
    if (d.moved) {
      const base = on ? TRACK - THUMB - INSET : INSET
      d.x = Math.max(INSET, Math.min(TRACK - THUMB - INSET, base + dx))
      setDragX(d.x)
    }
  }
  function up(e: PointerEvent<HTMLButtonElement>) {
    rest.onPointerUp?.(e)
    const d = drag.current
    if (!d.active) return
    if (d.moved && d.x !== null) setOn(d.x > (TRACK - THUMB) / 2)
    else setOn(!on)
    d.active = false
    setActive(false)
    setDragX(null)
  }
  function cancel(e: PointerEvent<HTMLButtonElement>) {
    rest.onPointerCancel?.(e)
    drag.current.active = false
    setActive(false)
    setDragX(null)
  }

  return (
    <button
      {...rest}
      ref={rootRef}
      type="button"
      role="switch"
      className={cx('lg-toggle', on && 'is-on', active && 'is-active', dragX !== null && 'is-dragging', className)}
      aria-checked={on}
      aria-label={label}
      name={name}
      {...field.aria}
      disabled={disabled}
      onBlur={chain<FocusEvent<HTMLButtonElement>>(rest.onBlur, field.blur)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onClick={(e) => {
        rest.onClick?.(e)
        // Keyboard (Space / Enter) arrives as a click with detail 0.
        if (e.detail === 0 && !disabled) setOn(!on)
      }}
    >
      <span className="lg-toggle__track" />
      <span ref={thumb} className="lg-toggle__thumb lg-lens" style={{ transform: `translateX(${x}px) scale(${active ? 1.45 : 1})` }}>
        <span className="lg-lens__cover" />
      </span>
    </button>
  )
}
