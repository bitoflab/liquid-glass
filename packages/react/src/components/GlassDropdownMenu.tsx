import { createContext, useCallback, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref, type RefObject } from 'react'
import { useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

/** Set by GlassDropdownMenu for its GlassDropdownItem children. */
export interface DropdownContextValue {
  /** The bar: the panels open under it, or over it. */
  bar: RefObject<HTMLDivElement | null>
  /** The id of the item with the open panel, or null. */
  active: string | null
  /** True while one panel replaces another: the panels change at once, with no motion. */
  switching: boolean
  direction: 'down' | 'up'
  scrim: boolean
  closeOnClickOutside: boolean
  /** The colour of the open title and of the chosen option. */
  tint?: string
  /** Opens (`show` true) or closes the panel of item `id`. One panel is open at a time. */
  toggle: (id: string, show: boolean) => void
}

export const DropdownContext = createContext<DropdownContextValue | null>(null)

export interface GlassDropdownMenuHandle {
  /** Closes the open panel. */
  close: () => void
}

export interface GlassDropdownMenuProps extends HTMLAttributes<HTMLDivElement> {
  /** The panels open under the bar (`down`) or over it (`up`). */
  direction?: 'down' | 'up'
  /** A dimmed scrim covers the content next to the open panel. */
  scrim?: boolean
  /** A press outside the bar and the panel closes the panel. */
  closeOnClickOutside?: boolean
  /** The colour of the open title and of the chosen option. Any CSS colour. */
  tint?: string
  /** The GlassDropdownItem children. */
  children?: ReactNode
  ref?: Ref<GlassDropdownMenuHandle>
}

/**
 * A glass bar of filter titles, such as "All Products" and "Sort". Each title
 * is a GlassDropdownItem. A tap on a title opens its panel under the bar (or
 * over it, with `direction="up"`) and dims the content. One panel is open at
 * a time.
 */
export function GlassDropdownMenu({ direction = 'down', scrim = true, closeOnClickOutside = true, tint, className, style, children, ref, ...rest }: GlassDropdownMenuProps) {
  const bar = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'regular' })
  const barRefs = useMergeRefs<HTMLDivElement>(bar, glass)
  const [state, setState] = useState<{ active: string | null; switching: boolean }>({ active: null, switching: false })

  const toggle = useCallback((id: string, show: boolean) => {
    setState((s) => {
      if (show) return s.active === id ? s : { active: id, switching: s.active !== null }
      return s.active === id ? { active: null, switching: false } : s
    })
  }, [])
  const close = useCallback(() => setState({ active: null, switching: false }), [])
  useImperativeHandle(ref, () => ({ close }), [close])

  const value = useMemo<DropdownContextValue>(
    () => ({ bar, active: state.active, switching: state.switching, direction, scrim, closeOnClickOutside, tint, toggle }),
    [state, direction, scrim, closeOnClickOutside, tint, toggle],
  )
  return (
    <DropdownContext value={value}>
      <div
        {...rest}
        ref={barRefs}
        className={cx('lg-glass lg-dropdown', `lg-dropdown--${direction}`, state.active !== null && 'is-open', className)}
        style={{ '--lg-dropdown-tint': tint, ...style } as CSSProperties}
      >
        {children}
      </div>
    </DropdownContext>
  )
}
