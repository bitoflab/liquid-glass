import { useEffect, useRef, type HTMLAttributes, type MouseEvent, type PointerEvent } from 'react'
import { useControllable } from '../hooks'
import { IconMinus, IconPlus } from '../icons'
import { cx } from '../util'

export interface GlassStepperProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  /** Accessible name of the group, such as "Copies". */
  label?: string
}

/** A − / + pair, as the iOS Stepper. Holding a button repeats. */
export function GlassStepper({ value, defaultValue = 0, onChange, min = -Infinity, max = Infinity, step = 1, disabled = false, label, className, ...rest }: GlassStepperProps) {
  const [current, set] = useControllable(value, defaultValue, onChange)
  // The repeat timer reads the newest value, not the one of its render.
  const now = useRef(current)
  now.current = current
  const timers = useRef({ delay: 0, repeat: 0 })

  function change(d: number) {
    const v = Math.round((now.current + d * step) * 1e6) / 1e6
    const next = Math.min(max, Math.max(min, v))
    now.current = next
    set(next)
  }
  function stop() {
    clearTimeout(timers.current.delay)
    clearInterval(timers.current.repeat)
  }
  function start(e: PointerEvent, d: number) {
    if (e.button !== 0) return
    stop()
    change(d)
    timers.current.delay = window.setTimeout(() => (timers.current.repeat = window.setInterval(() => change(d), 90)), 420)
  }
  // A pointer press already stepped on pointerdown. Keyboard, screen readers
  // and scripts send only a click, with detail 0.
  function click(e: MouseEvent, d: number) {
    if (e.detail === 0) change(d)
  }
  useEffect(() => stop, [])

  const button = (d: number) => ({
    type: 'button' as const,
    className: 'lg-stepper__button',
    onPointerDown: (e: PointerEvent) => start(e, d),
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: (e: MouseEvent) => click(e, d),
  })
  return (
    <div {...rest} className={cx('lg-stepper', disabled && 'is-disabled', className)} role="group" aria-label={label}>
      <button {...button(-1)} aria-label="Decrease" disabled={disabled || current <= min}>
        <IconMinus />
      </button>
      <span className="lg-stepper__divider" aria-hidden="true" />
      <button {...button(1)} aria-label="Increase" disabled={disabled || current >= max}>
        <IconPlus />
      </button>
    </div>
  )
}
