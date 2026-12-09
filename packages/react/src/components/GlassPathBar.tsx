import { useEffect, useRef, useState, type ComponentType, type HTMLAttributes } from 'react'
import { PATH_BAR_LABELS, measureRow, pathCollapse, type PathBarLabels } from '@bitoflab/liquid-glass-core'
import { useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { IconChevronDown, IconChevronRight } from '../icons'
import { cx } from '../util'
import { GlassMenu, type MenuItem } from './GlassMenu'

export interface PathItem {
  value: string | number
  label: string
  icon?: ComponentType<{ className?: string }>
}

export interface GlassPathBarProps extends Omit<HTMLAttributes<HTMLElement>, 'onSelect'> {
  /** The folders from the root to the current folder. */
  items: PathItem[]
  /** Items of a menu on the last crumb, such as New Folder or Sort By. */
  menu?: MenuItem[]
  /** The accessible name. Default: `labels.path`. */
  label?: string
  labels?: Partial<PathBarLabels>
  /** A crumb before the current folder was chosen, in the row or in the … menu. */
  onNavigate?: (item: PathItem, index: number) => void
  /** An item of `menu` was chosen. */
  onSelect?: (item: MenuItem) => void
}

/**
 * The path bar of Files and Finder on glass: a row of folder crumbs with
 * chevrons. The last crumb is the current folder. When the row is too
 * narrow, the middle crumbs go into a … button that opens a menu.
 */
export function GlassPathBar({ items, menu, label, labels, onNavigate, onSelect, className, ...rest }: GlassPathBarProps) {
  const text: PathBarLabels = { ...PATH_BAR_LABELS, ...labels }
  const glass = useGlass({ material: 'regular' })
  const nav = useRef<HTMLElement | null>(null)
  const navRefs = useMergeRefs<HTMLElement>(glass, nav)
  const list = useRef<HTMLOListElement | null>(null)

  /** The number of crumbs after the first one that are in the … menu. */
  const [hidden, setHidden] = useState(0)
  const [moreOpen, setMoreOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const last = items.length - 1
  const collapsed = (i: number) => i > 0 && i <= hidden && i < last
  const moreItems: MenuItem[] = items.slice(1, hidden + 1).map((item, n) => ({ label: item.label, value: String(n + 1), icon: item.icon }))

  const measure = useRef(() => {})
  measure.current = () => {
    const row = list.current
    if (!row) return
    const widths = measureRow(row)
    // The row: the first crumb, the … button, then the other crumbs.
    setHidden(pathCollapse([widths[0], ...widths.slice(2)], widths[1] ?? 0, row.clientWidth))
  }
  useEffect(() => {
    if (!nav.current) return
    const ro = new ResizeObserver(() => measure.current())
    ro.observe(nav.current)
    return () => ro.disconnect()
  }, [])
  const key = items.map((i) => i.label).join('\n')
  useIsoLayoutEffect(() => measure.current(), [key])

  const go = (index: number) => {
    const item = items[index]
    if (item) onNavigate?.(item, index)
  }
  const content = (item: PathItem) => (
    <>
      {item.icon && <item.icon className="lg-pathbar__icon" />}
      <span className="lg-pathbar__label">{item.label}</span>
    </>
  )

  return (
    <nav {...rest} ref={navRefs} className={cx('lg-glass lg-pathbar', className)} aria-label={label ?? text.path}>
      <ol ref={list} className="lg-pathbar__list">
        {items.map((item, i) => [
          <li key={item.value} className={cx('lg-pathbar__crumb', collapsed(i) && 'is-collapsed', i === last && 'is-current')} inert={collapsed(i) || undefined}>
            {i > 0 && <IconChevronRight className="lg-pathbar__chevron" />}
            {i === last && menu?.length ? (
              <GlassMenu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                items={menu}
                label={item.label}
                onSelect={onSelect}
                trigger={
                  <button type="button" className="lg-pathbar__item" aria-current="page" aria-haspopup="menu" aria-expanded={menuOpen} aria-label={text.menu(item.label)}>
                    {content(item)}
                    <IconChevronDown className="lg-pathbar__menu-chevron" />
                  </button>
                }
              />
            ) : i === last ? (
              <span className="lg-pathbar__item" aria-current="page">
                {content(item)}
              </span>
            ) : (
              <button type="button" className="lg-pathbar__item" onClick={() => go(i)}>
                {content(item)}
              </button>
            )}
          </li>,
          // The … button stays in the row while it is hidden, so that the row can measure it.
          i === 0 && items.length > 2 && (
            <li key="lg-more" className={cx('lg-pathbar__crumb lg-pathbar__crumb--more', !hidden && 'is-collapsed')} inert={!hidden || undefined}>
              <IconChevronRight className="lg-pathbar__chevron" />
              <GlassMenu
                open={moreOpen}
                onOpenChange={setMoreOpen}
                items={moreItems}
                label={text.more(hidden)}
                onSelect={(m) => go(Number(m.value))}
                trigger={
                  <button type="button" className="lg-pathbar__item lg-pathbar__more" aria-haspopup="menu" aria-expanded={moreOpen} aria-label={text.more(hidden)}>
                    <span className="lg-pathbar__label" aria-hidden="true">
                      …
                    </span>
                  </button>
                }
              />
            </li>
          ),
        ])}
      </ol>
    </nav>
  )
}
