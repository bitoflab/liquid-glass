import { useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react'
import type { Placement } from '@bitoflab/liquid-glass-core'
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
  /** Set on any item to give the menu a check column; true shows the check. */
  checked?: boolean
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
  className?: string
}

/** The iOS pull-down menu: a glass list that grows out of its button. */
export function GlassMenu({ items, trigger, open, defaultOpen = false, onOpenChange, onSelect, placement = 'auto', label, className }: GlassMenuProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const { overlay } = useSurface()
  const anchorEl = useRef<HTMLSpanElement | null>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const rows = useRef<(HTMLButtonElement | null)[]>([])
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-grow', {
    onAfterEnter: () => rows.current.find((r) => r && !r.disabled)?.focus({ preventScroll: true }),
  })
  const glass = useGlass({ material: 'thick' })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref, setPanel)
  const { style, side } = useAnchored(isOpen, () => setOpen(false), anchorEl, panel, overlay, placement)
  const toggle = () => setOpen(!isOpen)
  const checks = items.some((i) => i.checked !== undefined)

  function choose(item: MenuItem) {
    if (item.disabled) return
    onSelect?.(item)
    setOpen(false)
    // Give focus back to the control that opened the menu.
    anchorEl.current?.querySelector<HTMLElement>('button, a, [tabindex]')?.focus({ preventScroll: true })
  }
  function key(e: KeyboardEvent) {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const enabled = rows.current.filter((r): r is HTMLButtonElement => !!r && !r.disabled)
    const i = enabled.indexOf(document.activeElement as HTMLButtonElement)
    enabled[(i + d + enabled.length) % enabled.length]?.focus()
  }

  return (
    <>
      <span ref={anchorEl} className="lg-anchor" onClick={toggle}>
        {renderTrigger(trigger, isOpen, toggle)}
      </span>
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div ref={refs} className={cx('lg-glass lg-menu', `is-${side}`, p.className, className)} style={style} role="menu" aria-label={label} onKeyDown={key}>
            {items.map((item, i) => (
              <MenuRow key={item.label} item={item} checks={checks} divider={item.divider} onChoose={choose} rowRef={(r) => (rows.current[i] = r)} />
            ))}
          </div>
        )}
      </Layer>
    </>
  )
}

function MenuRow({ item, checks, divider, onChoose, rowRef }: { item: MenuItem; checks: boolean; divider?: boolean; onChoose: (item: MenuItem) => void; rowRef: (r: HTMLButtonElement | null) => void }): ReactNode {
  const Icon = item.icon
  return (
    <>
      {divider && <hr className="lg-menu__divider" />}
      <button
        ref={(r) => {
          rowRef(r)
        }}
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
