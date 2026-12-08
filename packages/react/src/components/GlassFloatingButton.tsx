import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode, type Ref } from 'react'
import { trackScrollDown, wake } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassFloatingButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /** The text of the button. `children` replaces it. */
  label?: string
  icon?: ReactNode
  /** `prominent`: glass filled with the tint. */
  variant?: 'glass' | 'prominent'
  tint?: string
  minimize?: 'never' | 'onScrollDown'
  /** Only the icon shows, after a scroll down. */
  minimized?: boolean
  defaultMinimized?: boolean
  onMinimizedChange?: (minimized: boolean) => void
  ref?: Ref<HTMLButtonElement>
}

/**
 * A floating glass button with an icon and a label, such as New Reminder or
 * Compose. With `minimize="onScrollDown"` it shrinks to a circle with only
 * the icon while the content scrolls down, and grows again on a scroll up.
 *
 * The button is not positioned: place it over the content, for example in the
 * `chrome` of a GlassSurface.
 */
export function GlassFloatingButton({
  label,
  icon,
  variant = 'glass',
  tint = '#0a84ff',
  minimize = 'never',
  minimized,
  defaultMinimized = false,
  onMinimizedChange,
  disabled = false,
  className,
  style,
  children,
  ref,
  ...rest
}: GlassFloatingButtonProps) {
  const [isMin, setMin] = useControllable(minimized, defaultMinimized, onMinimizedChange)
  const el = useRef<HTMLButtonElement | null>(null)
  const latest = useRef({ variant, tint })
  latest.current = { variant, tint }
  const glass = useGlass(() => (latest.current.variant === 'prominent' ? { material: 'tinted', tint: latest.current.tint } : { material: 'regular' }))
  const refs = useMergeRefs<HTMLButtonElement>(el, glass, ref)
  const { pressed, handlers } = usePress()

  const { scroller } = useSurface()
  const state = useRef({ setMin, isMin })
  state.current = { setMin, isMin }
  useEffect(() => {
    if (minimize !== 'onScrollDown' || !el.current) return
    return (
      trackScrollDown(
        el.current,
        scroller ?? window,
        (down) => state.current.setMin(down),
        () => state.current.isMin,
      ) ?? undefined
    )
  }, [minimize, scroller])
  // The button changes width: keep the glass drawing.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else wake(500)
  }, [isMin])

  return (
    <button
      ref={refs}
      type="button"
      className={cx('lg-glass lg-fab lg-interactive', `lg-fab--${variant}`, isMin && 'is-minimized', pressed && !disabled && 'is-pressed', className)}
      style={variant === 'prominent' ? ({ ...style, '--lg-tint': tint } as CSSProperties) : style}
      disabled={disabled}
      {...handlers}
      {...rest}
    >
      <span className="lg-fab__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="lg-fab__label">
        <span>{children ?? label}</span>
      </span>
    </button>
  )
}
