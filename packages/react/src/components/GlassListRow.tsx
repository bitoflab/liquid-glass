import { useEffect, useRef, type ComponentType, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { attachSwipe, type SwipeController, type SwipeSide } from '@bitoflab/liquid-glass-core'
import { IconChevronRight } from '../icons'
import { cx } from '../util'

/** A button that a swipe on a GlassListRow shows. */
export interface SwipeAction {
  label: string
  value?: string
  icon?: ComponentType<{ className?: string }>
  /** Colour of the button. Any CSS colour. Destructive actions default to red. */
  tint?: string
  role?: 'default' | 'destructive'
  disabled?: boolean
}

export interface GlassListRowProps {
  /** The label. `children` replaces it. */
  label?: ReactNode
  subtitle?: ReactNode
  value?: ReactNode
  /** A count shown in grey before the chevron, as the iOS list badge. */
  badge?: string | number
  href?: string
  target?: string
  /** Shows the chevron. Defaults to true for links and buttons. */
  chevron?: boolean
  /** Colour of the icon. Any CSS colour. */
  tint?: string
  disabled?: boolean
  icon?: ReactNode
  /** A control such as a GlassToggle, at the end of a row that is not clickable. */
  trailing?: ReactNode
  onClick?: (e: MouseEvent<HTMLElement>) => void
  /** Buttons that a swipe to the right shows. */
  leadingActions?: SwipeAction[]
  /** Buttons that a swipe to the left shows. */
  trailingActions?: SwipeAction[]
  /** A long swipe fires the outermost action. */
  fullSwipe?: boolean
  /** A swipe action was chosen. */
  onAction?: (action: SwipeAction, side: SwipeSide) => void
  className?: string
  children?: ReactNode
}

const shows = (n: ReactNode) => n != null && n !== false

/**
 * One row of a GlassListSection: an icon, a label, a value and a chevron.
 * With `href` the row is a link; with `onClick` it is a button. Both show a
 * chevron unless `chevron` is false.
 *
 * Swipe actions: a swipe to the left shows `trailingActions`, a swipe to the
 * right shows `leadingActions` (as SwiftUI `swipeActions`). The first action
 * is the outermost one. With `fullSwipe`, a long swipe fires it. Arrow keys
 * open the actions from the keyboard.
 */
export function GlassListRow({
  label,
  subtitle,
  value,
  badge,
  href,
  target,
  chevron,
  tint,
  disabled = false,
  icon,
  trailing,
  onClick,
  leadingActions,
  trailingActions,
  fullSwipe = true,
  onAction,
  className,
  children,
}: GlassListRowProps) {
  const clickable = !!href || !!onClick
  const swipe = !disabled && !!(leadingActions?.length || trailingActions?.length)
  const row = useRef<HTMLDivElement | null>(null)
  const slide = useRef<HTMLDivElement | null>(null)
  const controller = useRef<SwipeController | null>(null)
  const latest = useRef({ leadingActions, trailingActions, fullSwipe, onAction })
  latest.current = { leadingActions, trailingActions, fullSwipe, onAction }
  const actions = (side: SwipeSide) => (side === 'leading' ? latest.current.leadingActions : latest.current.trailingActions) ?? []

  useEffect(() => {
    if (!swipe || !row.current || !slide.current) return
    const c = attachSwipe(row.current, slide.current, {
      fullSwipe: () => latest.current.fullSwipe,
      onFull: (side) => {
        const first = actions(side).find((a) => !a.disabled)
        if (first) latest.current.onAction?.(first, side)
      },
    })
    controller.current = c
    return () => {
      c.destroy()
      controller.current = null
    }
  }, [swipe])

  function choose(e: MouseEvent, action: SwipeAction, side: SwipeSide) {
    e.stopPropagation()
    controller.current?.close()
    onAction?.(action, side)
  }
  const showChevron = chevron ?? clickable
  const hasIcon = shows(icon)
  const hasTrailing = shows(trailing)

  const content = (
    <>
      {hasIcon && (
        <span className="lg-listrow__icon" style={{ '--lg-tint': tint } as CSSProperties} aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="lg-listrow__text">
        <span className="lg-listrow__label">{children ?? label}</span>
        {shows(subtitle) && subtitle !== '' && <span className="lg-listrow__subtitle">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="lg-listrow__value">{value}</span>}
      {badge !== undefined && badge !== '' && <span className="lg-listrow__value lg-listrow__badge">{badge}</span>}
      {showChevron && <IconChevronRight className="lg-listrow__chevron" />}
    </>
  )

  let main: ReactNode
  if (href) {
    main = disabled ? (
      <a className="lg-listrow__main" aria-disabled="true">
        {content}
      </a>
    ) : (
      <a className="lg-listrow__main" href={href} target={target} onClick={onClick}>
        {content}
      </a>
    )
  } else if (clickable) {
    main = (
      <button type="button" className="lg-listrow__main" disabled={disabled} onClick={onClick}>
        {content}
      </button>
    )
  } else
    main = (
      // A row with swipe actions takes focus, so arrow keys can open them.
      <div className="lg-listrow__main" tabIndex={swipe ? 0 : undefined}>
        {content}
      </div>
    )

  return (
    <div
      ref={row}
      className={cx('lg-listrow', hasIcon && 'has-icon', clickable && 'is-clickable', disabled && 'is-disabled', hasTrailing && 'has-trailing', swipe && 'has-swipe', className)}
      role="listitem"
    >
      {swipe &&
        (['leading', 'trailing'] as const)
          .filter((side) => actions(side).length)
          .map((side) => (
            <div key={side} className={`lg-listrow__actions lg-listrow__actions--${side}`} role="group">
              {actions(side).map((action) => {
                const Icon = action.icon
                return (
                  <button
                    key={action.value ?? action.label}
                    type="button"
                    className={cx('lg-swipe-action', action.role === 'destructive' && 'is-destructive')}
                    style={{ '--lg-tint': action.tint } as CSSProperties}
                    disabled={action.disabled}
                    onClick={(e) => choose(e, action, side)}
                  >
                    {Icon && <Icon className="lg-swipe-action__icon" />}
                    <span className="lg-swipe-action__label">{action.label}</span>
                  </button>
                )
              })}
            </div>
          ))}
      <div ref={slide} className="lg-listrow__slide">
        {main}
        {hasTrailing && <span className="lg-listrow__trailing">{trailing}</span>}
      </div>
    </div>
  )
}
