import { useEffect, useMemo, type ButtonHTMLAttributes, type CSSProperties, type ReactNode, type Ref } from 'react'
import { holdGesture, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassControlButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title' | 'value' | 'defaultValue' | 'onChange'> {
  /** `circle`: a 1×1 round button. `tile`: a 2×1 capsule with an icon circle, a title and a subtitle. */
  shape?: 'circle' | 'tile'
  /** The fill when the button is on. Any CSS colour. */
  tint?: string
  title?: ReactNode
  subtitle?: ReactNode
  /** Accessible name. A circle has no visible text, so it needs one. */
  label?: string
  disabled?: boolean
  /** On or off. Leave `value` and `defaultValue` unset for an action button: it then has no on state. */
  value?: boolean
  defaultValue?: boolean
  onChange?: (value: boolean) => void
  /** A long press: open the expanded module. */
  onExpand?: () => void
  /** The icon. */
  children?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

/** A Control Center button: a round toggle, or a wide tile with a title. A long press asks to expand it. */
export function GlassControlButton({
  shape = 'circle',
  tint = '#0a84ff',
  title,
  subtitle,
  label,
  disabled = false,
  value,
  defaultValue,
  onChange,
  onExpand,
  children,
  className,
  style,
  ref,
  ...rest
}: GlassControlButtonProps) {
  const toggle = value !== undefined || defaultValue !== undefined
  const [on, setOn] = useControllable(value, defaultValue ?? false, onChange)
  const isOn = toggle && on
  // A circle that is on is tinted glass. A tile stays clear: its icon circle takes the tint.
  const options: GlassOptions = shape === 'circle' && isOn ? { material: 'tinted', tint } : { material: 'regular' }
  const glass = useGlass(options)
  const refs = useMergeRefs(glass, ref)
  const { pressed, handlers } = usePress()
  const latest = useMemo(() => ({ onExpand }), [])
  latest.onExpand = onExpand
  const hold = useMemo(() => holdGesture(() => latest.onExpand?.()), [latest])
  useEffect(() => hold.end, [hold])
  const text = shape === 'tile' && (title != null || subtitle != null)

  return (
    <button
      {...rest}
      ref={refs}
      type="button"
      className={cx('lg-ctl lg-glass lg-interactive', `lg-ctl--${shape}`, isOn && 'is-on', pressed && !disabled && 'is-pressed', className)}
      style={{ '--lg-tint': tint, ...style } as CSSProperties}
      disabled={disabled}
      aria-pressed={toggle ? isOn : undefined}
      aria-label={label ?? rest['aria-label']}
      onPointerDown={chain(rest.onPointerDown, handlers.onPointerDown, (e) => hold.down(e.nativeEvent))}
      onPointerMove={chain(rest.onPointerMove, (e) => hold.move(e.nativeEvent))}
      onPointerUp={chain(rest.onPointerUp, handlers.onPointerUp, hold.end)}
      onPointerCancel={chain(rest.onPointerCancel, handlers.onPointerCancel, hold.end)}
      onPointerLeave={chain(rest.onPointerLeave, handlers.onPointerLeave, hold.end)}
      onContextMenu={chain(rest.onContextMenu, (e) => e.preventDefault())}
      onClick={(e) => {
        // The click after a long press belongs to the expand.
        if (hold.consumed()) return
        rest.onClick?.(e)
        if (toggle && !disabled) setOn(!on)
      }}
    >
      <span className="lg-ctl__icon" aria-hidden="true">
        {children}
      </span>
      {text && (
        <span className="lg-ctl__text">
          <span className="lg-ctl__title">{title}</span>
          {subtitle != null && <span className="lg-ctl__subtitle">{subtitle}</span>}
        </span>
      )}
    </button>
  )
}
