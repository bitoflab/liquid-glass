import { useEffect, type ComponentType, type CSSProperties, type ReactNode } from 'react'
import { useControllable, useGlass, useMergeRefs, useNarrow } from '../hooks'
import { IconSidebar } from '../icons'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassButton } from './GlassButton'

export interface SidebarItem {
  value: string | number
  label: string
  icon?: ComponentType<{ className?: string }>
  /** A count or short text at the end of the row. */
  badge?: string | number
}
export interface SidebarSection {
  title?: string
  items: SidebarItem[]
}

export interface GlassSidebarProps {
  title?: string
  /** Content in place of the title. */
  header?: ReactNode
  sections?: SidebarSection[]
  selection?: string | number
  defaultSelection?: string | number
  onSelectionChange?: (value: string | number) => void
  onSelect?: (item: SidebarItem) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Panel width, in px. */
  width?: number
  /** Below this parent width, in px, the sidebar is an overlay. */
  collapseWidth?: number
  /** A button in the header that hides the sidebar. */
  toggle?: boolean
  label?: string
  className?: string
  /** Content after the sections. */
  children?: ReactNode
}

const NO_SECTIONS: SidebarSection[] = []

/**
 * The sidebar of a split view, as SwiftUI `NavigationSplitView` on iPad: a
 * glass panel that floats over the leading edge of the content.
 *
 * It fills its positioned parent, such as the `chrome` of a GlassSurface.
 * When the parent is narrower than `collapseWidth`, the sidebar covers the
 * content over a dimmed page, and a choice closes it.
 */
export function GlassSidebar({
  title,
  header,
  sections = NO_SECTIONS,
  selection,
  defaultSelection,
  onSelectionChange,
  onSelect,
  open,
  defaultOpen = true,
  onOpenChange,
  width = 320,
  collapseWidth = 700,
  toggle = true,
  label,
  className,
  children,
}: GlassSidebarProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [current, setCurrent] = useControllable<string | number | undefined>(selection, defaultSelection, onSelectionChange as (v: string | number | undefined) => void)
  const [host, compact] = useNarrow(collapseWidth)
  const scrim = usePresence<HTMLDivElement>(isOpen && compact, 'lg-fade')
  const panel = usePresence<HTMLElement>(isOpen, 'lg-sidebar')
  const glass = useGlass({ material: 'thick' })
  const panelRefs = useMergeRefs<HTMLElement>(glass, panel.ref)

  // Escape closes it while it covers the content.
  useEffect(() => {
    if (!isOpen || !compact) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [isOpen, compact, setOpen])

  const choose = (item: SidebarItem) => {
    setCurrent(item.value)
    onSelect?.(item)
    if (compact) setOpen(false)
  }

  return (
    <div ref={host} className="lg-sidebar-host">
      {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim', scrim.className)} onClick={() => setOpen(false)} />}
      {panel.mounted && (
        <aside
          ref={panelRefs}
          className={cx('lg-glass lg-sidebar', compact && 'is-compact', panel.className, className)}
          style={{ '--lg-sidebar-width': `${width}px` } as CSSProperties}
          aria-label={label ?? title}
        >
          <header className="lg-sidebar__header">
            <div className="lg-sidebar__title">{header ?? title}</div>
            {toggle && (
              <GlassButton className="lg-sidebar__toggle" shape="circle" label="Hide sidebar" onClick={() => setOpen(false)}>
                <IconSidebar />
              </GlassButton>
            )}
          </header>
          <nav className="lg-sidebar__body">
            {sections.map((s, si) => (
              <section key={s.title ?? si} className="lg-sidebar__section">
                {s.title && <h3 className="lg-sidebar__section-title">{s.title}</h3>}
                {s.items.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={cx('lg-sidebar__item', item.value === current && 'is-selected')}
                    aria-current={item.value === current ? 'page' : undefined}
                    onClick={() => choose(item)}
                  >
                    {item.icon && <item.icon className="lg-sidebar__icon" />}
                    <span className="lg-sidebar__label">{item.label}</span>
                    {item.badge != null && <span className="lg-sidebar__badge">{item.badge}</span>}
                  </button>
                ))}
              </section>
            ))}
            {children}
          </nav>
        </aside>
      )}
    </div>
  )
}
