import { Fragment, useCallback, useEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { ariaShortcut, formatShortcut, matchMenuShortcut, placeMenu, rovingKey, wake } from '@bitoflab/liquid-glass-core'
import { useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { IconCheck, IconChevronRight } from '../icons'
import { cx } from '../util'
import type { MenuItem } from './GlassMenu'

/** An item of a GlassMenuBar menu: a GlassMenu item with a shortcut and a submenu. */
export interface MenuBarItem extends Omit<MenuItem, 'items' | 'row' | 'color'> {
  /** The key combination, such as "mod+shift+n". The menu shows it as ⇧⌘N (Ctrl+Shift+N off Apple devices). */
  shortcut?: string
  /** A submenu. It opens beside the item. */
  items?: MenuBarItem[]
}
/** One menu of a GlassMenuBar: its title and its items. */
export interface MenuBarMenu {
  label: string
  items: MenuBarItem[]
}

export interface GlassMenuBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  menus: MenuBarMenu[]
  /** The accessible name of the bar. */
  label?: string
  /** The shortcuts of the items call `onSelect` while the page has the focus. */
  shortcuts?: boolean
  /** An item was chosen. `menu` is the top menu that holds it. */
  onSelect?: (item: MenuBarItem, menu: MenuBarMenu) => void
}

interface Level {
  key: string
  label: string
  items: MenuBarItem[]
  checks: boolean
}
type FocusWish = { level: number; at: 'panel' | 'first' | 'last' | number } | null

const hasSub = (item: MenuBarItem) => !!item.items?.length

function levelsOf(menus: MenuBarMenu[], open: number | null, path: number[]): Level[] {
  const m = open === null ? null : menus[open]
  if (!m) return []
  const out: Level[] = []
  let items = m.items
  let label = m.label
  for (let k = 0; ; k++) {
    out.push({ key: `${open}:${path.slice(0, k).join('.')}`, label, items, checks: items.some((i) => i.checked !== undefined) })
    const at = path[k]
    const sub = at === undefined ? undefined : items[at]
    if (!sub?.items?.length || sub.disabled) break
    items = sub.items
    label = sub.label
  }
  return out
}

function findShortcut(e: globalThis.KeyboardEvent, items: MenuBarItem[]): MenuBarItem | null {
  for (const item of items) {
    if (item.disabled) continue
    if (item.shortcut && matchMenuShortcut(e, item.shortcut)) return item
    const sub = item.items && findShortcut(e, item.items)
    if (sub) return sub
  }
  return null
}

function MenuPanel({
  level,
  k,
  expanded,
  register,
  onKey,
  onItemClick,
  onItemEnter,
}: {
  level: Level
  k: number
  expanded: number | undefined
  register: (k: number, el: HTMLDivElement | null) => void
  onKey: (e: KeyboardEvent<HTMLDivElement>, k: number) => void
  onItemClick: (e: MouseEvent, k: number, n: number) => void
  onItemEnter: (e: PointerEvent<HTMLButtonElement>, k: number, n: number) => void
}) {
  const glass = useGlass({ material: 'thick' })
  const own = useCallback((el: HTMLDivElement | null) => register(k, el), [k, register])
  const refs = useMergeRefs<HTMLDivElement>(glass, own)
  return (
    <div ref={refs} className="lg-glass lg-menu lg-menubar__menu" role="menu" aria-label={level.label} tabIndex={-1} data-level={k} onKeyDown={(e) => onKey(e, k)}>
      {level.items.map((item, n) => {
        const Icon = item.icon
        const sub = hasSub(item)
        return (
          <Fragment key={n}>
            {item.divider && <hr className="lg-menu__divider" />}
            <button
              type="button"
              role={item.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
              className={cx('lg-menu__item lg-menubar__item', item.role === 'destructive' && 'is-destructive', sub && expanded === n && 'is-expanded')}
              aria-checked={item.checked !== undefined ? !!item.checked : undefined}
              aria-haspopup={sub ? 'menu' : undefined}
              aria-expanded={sub ? expanded === n : undefined}
              aria-keyshortcuts={item.shortcut ? ariaShortcut(item.shortcut) : undefined}
              disabled={item.disabled}
              data-index={n}
              onClick={(e) => onItemClick(e, k, n)}
              onPointerEnter={(e) => onItemEnter(e, k, n)}
            >
              {level.checks && <span className="lg-menu__check">{item.checked && <IconCheck />}</span>}
              {Icon && <Icon className="lg-menu__icon" />}
              <span className="lg-menu__label">{item.label}</span>
              {item.shortcut && (
                <span className="lg-menubar__shortcut" aria-hidden="true">
                  {formatShortcut(item.shortcut)}
                </span>
              )}
              {sub && <IconChevronRight className="lg-menubar__chevron" />}
            </button>
          </Fragment>
        )
      })}
    </div>
  )
}

/**
 * The iPadOS 26 menu bar: a glass row of menu titles. The first menu is the
 * app menu, and its title is bold. A click on a title opens its menu under
 * it. While a menu is open, a hover over another title opens that menu.
 *
 * Keys: Arrow Left / Right move between the titles and the menus. Arrow
 * Down, Enter or Space opens a menu. Arrow Right opens a submenu, and Arrow
 * Left or Escape closes it. Escape closes the menu.
 */
export function GlassMenuBar({ menus, label, shortcuts = false, onSelect, className, ...rest }: GlassMenuBarProps) {
  const root = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'regular' })
  const rootRefs = useMergeRefs<HTMLDivElement>(glass, root)
  const [open, setOpen] = useState<number | null>(null)
  const [path, setPath] = useState<number[]>([])
  const [active, setActive] = useState(0)
  const levels = levelsOf(menus, open, path)
  const panels = useRef<(HTMLDivElement | null)[]>([])
  const register = useRef((k: number, el: HTMLDivElement | null) => {
    if (el) panels.current[k] = el
    else if (panels.current[k] && !panels.current[k]!.isConnected) panels.current[k] = null
  }).current
  const wish = useRef<FocusWish>(null)
  // The newest state, for listeners on the document.
  const latest = useRef({ open, path, levels, menus, onSelect, shortcuts })
  latest.current = { open, path, levels, menus, onSelect, shortcuts }
  const [tick, setTick] = useState(0)

  const titles = () => [...(root.current?.querySelectorAll<HTMLElement>('.lg-menubar__title') ?? [])]
  const panelAt = (k: number) => (panels.current[k]?.isConnected ? panels.current[k] : null)
  const isRtl = () => !!root.current && getComputedStyle(root.current).direction === 'rtl'

  /** Puts each menu under its title, and each submenu beside its item. */
  function place() {
    const { open, path, levels } = latest.current
    const t = open === null ? null : titles()[open]
    if (!t) return
    const rtl = isRtl()
    for (let k = 0; k < levels.length; k++) {
      const p = panelAt(k)
      const layer = p?.parentElement
      if (!p || !layer) continue
      const c = layer.getBoundingClientRect()
      const size = { width: p.offsetWidth, height: p.offsetHeight }
      const parent = k ? panelAt(k - 1) : null
      const item = parent?.querySelector<HTMLElement>(`[data-index="${path[k - 1]}"]`)
      const r = k && parent && item ? placeMenu(item.getBoundingClientRect(), c, size, 'beside', parent.getBoundingClientRect(), { rtl }) : placeMenu(t.getBoundingClientRect(), c, size, 'below', undefined, { rtl })
      p.style.left = `${r.left}px`
      p.style.top = `${r.top}px`
      p.style.transformOrigin = `${r.originX}px ${r.originY}px`
      p.setAttribute('data-placed', '')
    }
  }
  function focusWish() {
    const w = wish.current
    wish.current = null
    const p = w && panelAt(w.level)
    if (!w || !p) return
    const items = [...p.querySelectorAll<HTMLElement>('.lg-menu__item:not(:disabled)')]
    const el = w.at === 'panel' ? p : w.at === 'first' ? items[0] : w.at === 'last' ? items[items.length - 1] : p.querySelector<HTMLElement>(`[data-index="${w.at}"]`)
    ;(el ?? p).focus({ preventScroll: true })
  }

  const levelKey = levels.map((l) => l.key).join('|')
  // `tick` asks for the focus when the menus do not change.
  useIsoLayoutEffect(() => {
    place()
    focusWish()
    wake(400)
  }, [levelKey, tick])

  // ————— Opening and closing —————

  function show(i: number, focus: 'panel' | 'first' | 'last' | 'title') {
    setActive(i)
    if (latest.current.open !== i) setPath([])
    setOpen(i)
    if (focus === 'title') titles()[i]?.focus({ preventScroll: true })
    else wish.current = { level: 0, at: focus }
    setTick((n) => n + 1)
  }
  function closeAll(focusTitle: boolean) {
    const i = latest.current.open
    if (i === null) return
    setOpen(null)
    setPath([])
    if (focusTitle) titles()[i]?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (open === null) return
    const outside = (e: globalThis.PointerEvent) => {
      const n = e.target as Node
      if (root.current?.contains(n) || panels.current.some((p) => p?.isConnected && p.contains(n))) return
      closeAll(false)
    }
    document.addEventListener('pointerdown', outside, true)
    addEventListener('resize', place)
    addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      removeEventListener('resize', place)
      removeEventListener('scroll', place, true)
    }
  }, [open === null])

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      const { shortcuts, menus, onSelect } = latest.current
      if (!shortcuts || e.defaultPrevented) return
      for (const menu of menus) {
        const item = findShortcut(e, menu.items)
        if (!item) continue
        e.preventDefault()
        closeAll(false)
        onSelect?.(item, menu)
        return
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  // ————— Titles —————

  function titleKey(e: KeyboardEvent, i: number) {
    const j = rovingKey(menus.length, i, e.key, { rtl: isRtl() })
    if (j >= 0) {
      e.preventDefault()
      if (open !== null) show(j, 'title')
      else {
        setActive(j)
        titles()[j]?.focus()
      }
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      show(i, 'first')
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      show(i, 'last')
    } else if (e.key === 'Escape' && open !== null) {
      e.preventDefault()
      closeAll(true)
    }
  }

  // ————— Menus —————

  function openSub(k: number, n: number, focus: boolean) {
    const now = latest.current.path
    const next = [...now.slice(0, k), n]
    if (focus) wish.current = { level: k + 1, at: 'first' }
    if (next.join('.') === now.join('.')) setTick((t) => t + 1)
    else setPath(next)
  }
  function itemClick(e: MouseEvent, k: number, n: number) {
    const item = levels[k]?.items[n]
    if (!item || item.disabled) return
    // A click from Enter or Space has no pointer position (detail 0).
    if (hasSub(item)) return openSub(k, n, e.detail === 0)
    const menu = menus[open!]
    closeAll(true)
    onSelect?.(item, menu)
  }
  function itemEnter(e: PointerEvent<HTMLButtonElement>, k: number, n: number) {
    if (e.pointerType !== 'mouse') return
    const item = levels[k]?.items[n]
    if (!item || item.disabled) return
    e.currentTarget.focus({ preventScroll: true })
    if (hasSub(item)) openSub(k, n, false)
    else if (path.length > k) setPath(path.slice(0, k))
  }
  function menuKey(e: KeyboardEvent<HTMLDivElement>, k: number) {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('.lg-menu__item:not(:disabled)')]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const rtl = isRtl()
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
    const back = rtl ? 'ArrowRight' : 'ArrowLeft'
    const j = rovingKey(items.length, at, e.key, { axis: 'y' })
    if (j >= 0) {
      e.preventDefault()
      items[j].focus()
      return
    }
    const n = at >= 0 ? Number(items[at].dataset.index) : -1
    const item = n >= 0 ? levels[k].items[n] : undefined
    if (e.key === forward) {
      e.preventDefault()
      if (item && hasSub(item)) openSub(k, n, true)
      else show(rovingKey(menus.length, open!, 'ArrowRight'), 'first')
    } else if (e.key === back || e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (k > 0) {
        wish.current = { level: k - 1, at: path[k - 1] }
        setPath(path.slice(0, k - 1))
      } else if (e.key === 'Escape') closeAll(true)
      else show(rovingKey(menus.length, open!, 'ArrowLeft'), 'first')
    } else if (e.key === 'Tab') closeAll(true)
  }

  return (
    <>
      <div {...rest} ref={rootRefs} className={cx('lg-glass lg-menubar', className)} role="menubar" aria-label={label}>
        {menus.map((m, i) => (
          <button
            key={i}
            type="button"
            role="menuitem"
            className={cx('lg-menubar__title', i === 0 && 'is-app', open === i && 'is-open')}
            aria-haspopup="menu"
            aria-expanded={open === i}
            tabIndex={i === active ? 0 : -1}
            onClick={() => (open === i ? closeAll(false) : show(i, 'panel'))}
            onPointerEnter={(e) => e.pointerType === 'mouse' && open !== null && open !== i && show(i, 'panel')}
            onKeyDown={(e) => titleKey(e, i)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <Layer className="lg-layer--passive">
        {levels.map((level, k) => (
          <MenuPanel
            key={level.key}
            level={level}
            k={k}
            expanded={path[k]}
            register={register}
            onKey={menuKey}
            onItemClick={itemClick}
            onItemEnter={itemEnter}
          />
        ))}
      </Layer>
    </>
  )
}
