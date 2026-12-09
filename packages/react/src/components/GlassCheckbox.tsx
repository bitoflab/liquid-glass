import { useRef, type ButtonHTMLAttributes, type CSSProperties, type FocusEvent, type Ref } from 'react'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../form'
import { chain, useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { IconCheck, IconMinus } from '../icons'
import { cx } from '../util'

export interface GlassCheckboxProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'defaultValue' | 'onChange' | 'name'> {
  value?: boolean
  defaultValue?: boolean
  onChange?: (value: boolean) => void
  /** Shows a dash: some, not all, of a set is checked. A click checks it. */
  indeterminate?: boolean
  /** Fill when checked. Any CSS colour. */
  tint?: string
  /** Accessible name. `children` is the visible label. */
  label?: string
  disabled?: boolean
  /** The key of the value in a GlassForm. */
  name?: string
  /** The rules that a GlassForm checks. */
  rules?: FormRule[]
  ref?: Ref<HTMLButtonElement>
}

/** A round check mark, as in iOS lists and Reminders. */
export function GlassCheckbox({ value, defaultValue = false, onChange, indeterminate = false, tint = '#0a84ff', label, disabled = false, name, rules, className, style, children, ref, ...rest }: GlassCheckboxProps) {
  const [on, setOn] = useControllable(value, defaultValue, onChange)
  const el = useRef<HTMLButtonElement | null>(null)
  const rootRef = useMergeRefs<HTMLButtonElement>(el, ref)
  const field = useFormField({ name, rules, value: on, el: () => el.current, focus: () => el.current?.focus({ preventScroll: true }) })
  // Clear glass when off; glass filled with the tint when on.
  const box = useGlass(on || indeterminate ? { material: 'tinted', tint } : { material: 'regular' })
  const { pressed, handlers } = usePress()

  return (
    <button
      {...rest}
      ref={rootRef}
      type="button"
      role="checkbox"
      className={cx('lg-checkbox', on && !indeterminate && 'is-on', indeterminate && 'is-mixed', pressed && !disabled && 'is-pressed', className)}
      style={{ '--lg-tint': tint, ...style } as CSSProperties}
      aria-checked={indeterminate ? 'mixed' : on}
      aria-label={label}
      name={name}
      {...field.aria}
      disabled={disabled}
      onBlur={chain<FocusEvent<HTMLButtonElement>>(rest.onBlur, field.blur)}
      onPointerDown={chain(rest.onPointerDown, handlers.onPointerDown)}
      onPointerUp={chain(rest.onPointerUp, handlers.onPointerUp)}
      onPointerCancel={chain(rest.onPointerCancel, handlers.onPointerCancel)}
      onPointerLeave={chain(rest.onPointerLeave, handlers.onPointerLeave)}
      onClick={(e) => {
        rest.onClick?.(e)
        if (!disabled) setOn(indeterminate ? true : !on)
      }}
    >
      <span ref={box} className="lg-glass lg-checkbox__box">
        {indeterminate ? <IconMinus className="lg-checkbox__mark" /> : <IconCheck className="lg-checkbox__mark lg-checkbox__check" />}
      </span>
      {children != null && <span className="lg-checkbox__label">{children}</span>}
    </button>
  )
}
