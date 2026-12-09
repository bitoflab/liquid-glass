import { useEffect, useRef, type ComponentType, type HTMLAttributes, type KeyboardEvent } from 'react'
import { TABSTRIP_LABELS, attachTabReorder, isApple, moveItem, rovingKey, tabAfterClose, wake, type TabStripLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconPlus, IconXmark } from '../icons'
import { cx } from '../util'

/** One tab of a GlassTabStrip. */
export interface TabStripItem {
  id: string | number
  title: string
  /** A picture URL, such as the favicon of a site. */
  favicon?: string
  /** An icon component, in place of a favicon. */
  icon?: ComponentType<{ className?: string }>
  /** False hides the close button. Default: true. */
  closable?: boolean
}

export interface GlassTabStripProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** The id of the selected tab. */
  value?: string | number | null
  defaultValue?: string | number | null
  onChange?: (id: string | number | null) => void
  /** The tabs. Without `onTabsChange`, change the list in `onClose` and `onMove`. */
  tabs?: TabStripItem[]
  defaultTabs?: TabStripItem[]
  onTabsChange?: (tabs: TabStripItem[]) => void
  /** The accessible name of the row of tabs. */
  label?: string
  /** Shows the + button. */
  addable?: boolean
  /** Lets a drag move the tabs. */
  reorderable?: boolean
  labels?: Partial<TabStripLabels>
  /** The + button was pressed. */
  onAdd?: () => void
  /** A tab closes. With `onTabsChange` or `defaultTabs`, the tab leaves `tabs` after this call. */
  onClose?: (tab: TabStripItem) => void
  /** A tab moved from index `from` to index `to` (its index after the move). */
  onMove?: (from: number, to: number) => void
}

const NONE: TabStripItem[] = []

function Tab({ tab, selected, tabStop, text, onSelect, onClose }: { tab: TabStripItem; selected: boolean; tabStop: boolean; text: TabStripLabels; onSelect: () => void; onClose: () => void }) {
  // Only the selected tab is glass.
  const glass = useGlass({ material: 'regular' }, selected)
  const Icon = tab.icon
  const title = tab.title || text.untitled
  return (
    <div ref={glass} className={cx('lg-tabstrip__tab', selected && 'is-selected', selected && 'lg-glass', tab.closable !== false && 'has-close')}>
      <button type="button" role="tab" className="lg-tabstrip__select" aria-selected={selected} tabIndex={tabStop ? 0 : -1} title={title} onClick={onSelect}>
        {tab.favicon ? <img className="lg-tabstrip__favicon" src={tab.favicon} alt="" /> : Icon ? <Icon className="lg-tabstrip__icon" /> : null}
        <span className="lg-tabstrip__title">{title}</span>
      </button>
      {tab.closable !== false && (
        <button type="button" className="lg-tabstrip__close" tabIndex={-1} aria-label={text.close(title)} onClick={onClose}>
          <IconXmark />
        </button>
      )}
    </div>
  )
}

/**
 * A row of tabs that scrolls sideways, as the Safari tab bar on iPad and Mac.
 * The selected tab is glass. A drag moves a tab to a new place. The + button
 * calls `onAdd`: add a tab to `tabs` there.
 *
 * Keys: Arrow Left / Right, Home and End select a tab. Delete, or Ctrl+W
 * (⌘W on Apple devices), closes the focused tab.
 */
export function GlassTabStrip({
  value,
  defaultValue = null,
  onChange,
  tabs: tabsProp,
  defaultTabs = NONE,
  onTabsChange,
  label,
  addable = true,
  reorderable = true,
  labels,
  onAdd,
  onClose,
  onMove,
  className,
  onKeyDown,
  ...rest
}: GlassTabStripProps) {
  const [selected, setSelected] = useControllable<string | number | null>(value, defaultValue, onChange)
  const [tabs, setTabs] = useControllable<TabStripItem[]>(tabsProp, defaultTabs, onTabsChange)
  const text: TabStripLabels = { ...TABSTRIP_LABELS, ...labels }
  const list = useRef<HTMLDivElement | null>(null)
  const addGlass = useGlass({ material: 'regular' })
  const index = tabs.findIndex((t) => t.id === selected)
  const tabStop = index >= 0 ? index : 0
  // The newest values, for the reorder callback and for keys before the next render.
  const latest = useRef({ tabs, selected, onMove, setTabs })
  latest.current = { tabs, selected, onMove, setTabs }
  const focusAfter = useRef<number | null>(null)

  const ids = tabs.map((t) => t.id).join('\u0000')
  useEffect(() => {
    wake(500)
    list.current?.querySelector<HTMLElement>('.lg-tabstrip__tab.is-selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    if (focusAfter.current !== null) {
      const buttons = [...(list.current?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])]
      buttons[Math.max(0, Math.min(focusAfter.current, buttons.length - 1))]?.focus()
      focusAfter.current = null
    }
  }, [selected, ids])

  useEffect(() => {
    if (!reorderable || !list.current) return
    const c = attachTabReorder(list.current, {
      ignore: '.lg-tabstrip__close',
      onMove: (from, to) => {
        const l = latest.current
        l.onMove?.(from, to)
        l.setTabs(moveItem(l.tabs, from, to))
      },
    })
    return () => c.destroy()
  }, [reorderable])

  function close(t: TabStripItem) {
    onClose?.(t)
    setTabs(latest.current.tabs.filter((x) => x.id !== t.id))
  }
  // When the selected tab leaves the list, the next tab takes its place.
  const prevIds = useRef(tabs.map((t) => t.id))
  useEffect(() => {
    const now = tabs.map((t) => t.id)
    const prev = prevIds.current
    prevIds.current = now
    if (selected == null || now.includes(selected) || !prev.includes(selected)) return
    setSelected(
      tabAfterClose(
        prev.filter((id) => id === selected || now.includes(id)),
        selected,
        selected,
      ),
    )
  }, [ids])

  function key(e: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(e)
    const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')]
    const from = buttons.indexOf(document.activeElement as HTMLElement)
    if (from < 0) return
    const mod = isApple() ? e.metaKey : e.ctrlKey
    if (e.key === 'Delete' || (mod && e.key.toLowerCase() === 'w')) {
      const t = tabs[from]
      if (!t || t.closable === false) return
      e.preventDefault()
      // The focus goes to the tab that is selected now.
      focusAfter.current = from
      close(t)
      return
    }
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    const i = rovingKey(buttons.length, from, e.key, { rtl, wrap: false })
    if (i < 0) return
    e.preventDefault()
    setSelected(tabs[i].id)
    focusAfter.current = i
  }

  return (
    <div {...rest} className={cx('lg-tabstrip', className)}>
      <div ref={list} className="lg-tabstrip__tabs" role="tablist" aria-label={label} onKeyDown={key}>
        {tabs.map((t, i) => (
          <Tab key={t.id} tab={t} selected={i === index} tabStop={i === tabStop} text={text} onSelect={() => setSelected(t.id)} onClose={() => close(t)} />
        ))}
      </div>
      {addable && (
        <button ref={addGlass} type="button" className="lg-glass lg-tabstrip__add lg-interactive" aria-label={text.add} onClick={onAdd}>
          <IconPlus />
        </button>
      )}
    </div>
  )
}
