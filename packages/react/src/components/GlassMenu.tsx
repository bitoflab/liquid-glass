import { useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react'
import { focusBack, menuKeyNav, type Placement } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer, renderTrigger, type TriggerSlot } from '../layer'
import { usePresence } from '../transition'
import { IconCheck } from '../icons'
import { cx } from '../util'

export interface MenuItem {
  label: string
  value?: string
  icon?: ComponentType<{ className?: string }>
  role?: 'default' | 'destructive'
  disabled?: boolean
  /** Draws a divider above this item. */
  divider?: boolean
  /** Set on any item to give the menu a check column; true shows the check. In a palette, it marks the chosen icon. */
  checked?: boolean
  /**
   * Makes this item a row of choices (`items`), as iOS menus show them:
   * `controls` is a control group (icon over label, such as Reply, Forward,
   * Archive); `palette` is a row of icons, such as flag colours. A palette
   * shows `label` above the row. A press on a choice selects that choice.
   */
  row?: 'controls' | 'palette'
  items?: MenuItem[]
  /** The colour of a palette icon. */
  color?: string
}

export interface GlassMenuProps {
  items: MenuItem[]
  /** The control that opens it. A function gets `{ open, toggle }`. */
  trigger?: TriggerSlot
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onSelect?: (item: MenuItem) => void
  placement?: Placement
  label?: string
  /** An element to open at, in place of `trigger`, such as a button that opens the menu in code. */
  anchor?: HTMLElement | null
  className?: string
}

/** The iOS pull-down menu: a glass list that grows out of its button. */
export function GlassMenu({ items, trigger, open, defaultOpen = false, onOpenChange, onSelect, placement = 'auto', label, anchor = null, className }: GlassMenuProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const { overlay } = useSurface()
  const anchorEl = useRef<HTMLSpanElement | null>(null)
  const anchorProp = useRef(anchor)
  anchorProp.current = anchor
  // The element the menu opens at: the `anchor` prop, else the trigger.
  const target = useMemo(() => ({ get current(): HTMLElement | null { return anchorProp.current ?? anchorEl.current } }), [])
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const panelEl = useRef<HTMLDivElement | null>(null)
  panelEl.current = panel
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-grow', {
    onAfterEnter: () => panelEl.current?.querySelector<HTMLElement>('.lg-menu__item:not(:disabled), .lg-menu__choice:not(:disabled)')?.focus({ preventScroll: true }),
  })
  const glass = useGlass({ material: 'thick' })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref, setPanel)
  const { style, side } = useAnchored(isOpen, () => setOpen(false), target, panel, overlay, placement)
  const toggle = () => setOpen(!isOpen)
  const checks = items.some((i) => !i.row && i.checked !== undefined)

  function choose(item: MenuItem) {
    if (item.disabled) return
    onSelect?.(item)
    setOpen(false)
    // Give focus back to the control that opened the menu.
    focusBack(target.current)
  }
  // Up and Down go from row to row (a row of choices counts as one); Left and Right go along a row.
  function key(e: KeyboardEvent) {
    if (panelEl.current && menuKeyNav(panelEl.current, e.key)) e.preventDefault()
  }

  return (
    <>
      {(!anchor || trigger) && (
        <span ref={anchorEl} className="lg-anchor" onClick={toggle}>
          {renderTrigger(trigger, isOpen, toggle)}
        </span>
      )}
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div ref={refs} className={cx('lg-glass lg-menu', `is-${side}`, p.className, className)} style={style} role="menu" aria-label={label} onKeyDown={key}>
            {/* A long menu scrolls here: the glass stays on the panel. */}
            <div className="lg-menu__scroll">
              {items.map((item, i) => (
                <MenuRow key={i} item={item} checks={checks} divider={item.divider} onChoose={choose} />
              ))}
            </div>
          </div>
        )}
      </Layer>
    </>
  )
}

function MenuRow({ item, checks, divider, onChoose }: { item: MenuItem; checks: boolean; divider?: boolean; onChoose: (item: MenuItem) => void }): ReactNode {
  const Icon = item.icon
  if (item.row) {
    const palette = item.row === 'palette'
    return (
      <>
        {divider && <hr className="lg-menu__divider" />}
        <div className="lg-menu__row" role="group" aria-label={item.label}>
          {palette && item.label && (
            <span className="lg-menu__row-label" aria-hidden="true">
              {item.label}
            </span>
          )}
          <div className={cx('lg-menu__choices', `lg-menu__choices--${item.row}`)}>
            {(item.items ?? []).map((c, k) => {
              const ChoiceIcon = c.icon
              return (
                <button
                  key={k}
                  type="button"
                  role={palette ? 'menuitemradio' : 'menuitem'}
                  className={cx('lg-menu__choice', palette && c.checked && 'is-checked', c.role === 'destructive' && 'is-destructive')}
                  aria-checked={palette ? !!c.checked : undefined}
                  aria-label={palette ? c.label : undefined}
                  title={palette ? c.label : undefined}
                  disabled={c.disabled}
                  style={c.color ? { color: c.color } : undefined}
                  onClick={() => onChoose(c)}
                >
                  {ChoiceIcon && <ChoiceIcon className="lg-menu__choice-icon" />}
                  {(!palette || !ChoiceIcon) && <span className="lg-menu__choice-label">{c.label}</span>}
                </button>
              )
            })}
          </div>
        </div>
      </>
    )
  }
  return (
    <>
      {divider && <hr className="lg-menu__divider" />}
      <button
        type="button"
        role={checks ? 'menuitemradio' : 'menuitem'}
        className={cx('lg-menu__item', item.role === 'destructive' && 'is-destructive')}
        aria-checked={checks ? !!item.checked : undefined}
        disabled={item.disabled}
        onClick={() => onChoose(item)}
      >
        {checks && <span className="lg-menu__check">{item.checked && <IconCheck />}</span>}
        <span className="lg-menu__label">{item.label}</span>
        {Icon && <Icon className="lg-menu__icon" />}
      </button>
    </>
  )
}
