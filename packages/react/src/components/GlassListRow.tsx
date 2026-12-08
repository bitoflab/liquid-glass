import { useContext, useEffect, useMemo, useRef, type ComponentType, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { attachSwipe, type SwipeController, type SwipeSide } from '@bitoflab/liquid-glass-core'
import { ListEditContext } from '../context'
import { IconChevronRight, IconMinus, IconReorder, IconTrash } from '../icons'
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
  /** In edit mode, shows a delete control. */
  deletable?: boolean
  /** In edit mode, shows a reorder handle. */
  movable?: boolean
  /** The text of the Delete button. */
  deleteLabel?: string
  /** The accessible name of the reorder handle. */
  moveLabel?: string
  /** The Delete button of edit mode was pressed. Remove the row from your data. */
  onDelete?: () => void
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
 *
 * Edit mode (GlassList `editing`): a `deletable` row shows a delete control.
 * A press on it shows the Delete button, which calls `onDelete`. A `movable`
 * row shows a reorder handle; the GlassListSection calls `onMove`.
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
  deletable = false,
  movable = false,
  deleteLabel = 'Delete',
  moveLabel = 'Reorder',
  onDelete,
  className,
  children,
}: GlassListRowProps) {
  const clickable = !!href || !!onClick
  const editing = useContext(ListEditContext)
  const editDelete = editing && deletable && !disabled
  // In edit mode the swipe shows only the Delete button.
  const deleteAction = useMemo<SwipeAction>(() => ({ label: deleteLabel, icon: IconTrash, role: 'destructive' }), [deleteLabel])
  const leading = editing ? [] : (leadingActions ?? [])
  const trailingList = editing ? (editDelete ? [deleteAction] : []) : (trailingActions ?? [])
  const swipe = !disabled && !!(leading.length || trailingList.length)
  const row = useRef<HTMLDivElement | null>(null)
  const slide = useRef<HTMLDivElement | null>(null)
  const controller = useRef<SwipeController | null>(null)
  const latest = useRef({ leading, trailingList, fullSwipe: fullSwipe && !editing, onAction })
  latest.current = { leading, trailingList, fullSwipe: fullSwipe && !editing, onAction }
  const actions = (side: SwipeSide) => (side === 'leading' ? latest.current.leading : latest.current.trailingList)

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
    if (action === deleteAction) onDelete?.()
    else onAction?.(action, side)
  }
  // The delete control shows the Delete button, or hides it.
  function toggleDelete() {
    if (row.current?.dataset.swipe === 'trailing') controller.current?.close()
    else controller.current?.open('trailing')
  }
  const name = typeof (children ?? label) === 'string' ? (children ?? label) : ''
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
      className={cx(
        'lg-listrow',
        hasIcon && 'has-icon',
        clickable && 'is-clickable',
        disabled && 'is-disabled',
        hasTrailing && 'has-trailing',
        swipe && 'has-swipe',
        editing && 'is-editing',
        deletable && 'has-delete',
        movable && 'has-handle',
        className,
      )}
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
        {deletable && (
          <button type="button" className="lg-listrow__edit" inert={!editDelete} aria-label={`${deleteLabel} ${name}`.trim()} onClick={toggleDelete}>
            <span className="lg-listrow__minus">
              <IconMinus />
            </span>
          </button>
        )}
        {main}
        {hasTrailing && <span className="lg-listrow__trailing">{trailing}</span>}
        {movable && (
          <button type="button" className="lg-listrow__handle" inert={!editing} aria-label={`${moveLabel} ${name}`.trim()}>
            <IconReorder />
          </button>
        )}
      </div>
    </div>
  )
}
