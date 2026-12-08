import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  NOTIFICATION_LABELS,
  attachSwipe,
  createFlip,
  groupNotifications,
  stackSummary,
  type GlassNotification,
  type NotificationGroup,
  type NotificationLabels,
  type SwipeController,
} from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { GlassButton } from './GlassButton'
import { GlassMenu, type MenuItem } from './GlassMenu'
import { IconXmark } from '../icons'
import { cx } from '../util'

export interface GlassNotificationStackProps {
  /** The notifications, newest first. */
  items: GlassNotification[]
  /** `list`: groups stack one by one (Notification Center). `stack`: one pile (Lock Screen). */
  layout?: 'list' | 'stack'
  labels?: Partial<NotificationLabels>
  /** The keys (`group`) of the expanded groups. */
  expanded?: string[]
  defaultExpanded?: string[]
  onExpandedChange?: (keys: string[]) => void
  /** `layout="stack"`: true while the pile is spread out. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** A press on a notification. */
  onPress?: (item: GlassNotification) => void
  /** Clear was chosen. Remove these notifications. */
  onClear?: (ids: string[]) => void
  /** Options was chosen. `anchor` is the Options button. */
  onOptions?: (item: GlassNotification, anchor: HTMLElement) => void
  /** The items of the Options menu. Without them, Options only fires `onOptions`. */
  optionsItems?: MenuItem[]
  /** An item of the Options menu was chosen for `item`. */
  onOption?: (choice: MenuItem, item: GlassNotification) => void
  /** Replaces the app icon. */
  renderIcon?: (item: GlassNotification) => ReactNode
  className?: string
  style?: CSSProperties
}

interface CardProps {
  item: GlassNotification
  depth: number
  labels: NotificationLabels
  summary?: { name: string; count: string } | null
  label?: string
  expandable?: boolean
  renderIcon?: (item: GlassNotification) => ReactNode
  onActivate?: () => void
  onClear?: () => void
  onOptions?: (anchor: HTMLElement) => void
  /** The stack shows its Options menu: Options keeps the row open until `holding` turns false. */
  menu?: boolean
  /** True while the Options menu of this card is open. */
  holding?: boolean
}

/** One card, with its swipe buttons. */
function NotificationCard({ item, depth, labels, summary, label, expandable, renderIcon, onActivate, onClear, onOptions, menu, holding }: CardProps) {
  const row = useRef<HTMLDivElement | null>(null)
  const card = useRef<HTMLButtonElement | null>(null)
  const glass = useGlass({ material: 'regular' })
  const cardRef = useMergeRefs<HTMLButtonElement>(card, glass)
  const swipe = useRef<SwipeController | null>(null)
  const latest = useRef({ onClear, onOptions })
  latest.current = { onClear, onOptions }

  useEffect(() => {
    if (depth !== 0 || !row.current || !card.current) return
    const c = attachSwipe(row.current, card.current, { fullSwipe: () => true, onFull: () => latest.current.onClear?.(), actions: 'lg-notif__actions' })
    swipe.current = c
    return () => {
      c.destroy()
      swipe.current = null
    }
  }, [depth])

  // The row stays open while the Options menu shows, and closes with it.
  // The Options button then hides, so the card takes the focus.
  const held = useRef(false)
  useEffect(() => {
    if (held.current && !holding) {
      swipe.current?.close()
      const a = document.activeElement
      if (!a || a === document.body || row.current?.contains(a)) card.current?.focus({ preventScroll: true })
    }
    held.current = !!holding
  }, [holding])

  const choose = (what: 'clear' | 'options', anchor: HTMLElement) => {
    if (what === 'clear') {
      swipe.current?.close()
      latest.current.onClear?.()
      return
    }
    if (!menu) swipe.current?.close()
    latest.current.onOptions?.(anchor)
  }

  return (
    <div
      ref={row}
      className={cx('lg-notif', depth > 0 && 'is-behind', summary && 'is-summary')}
      style={depth ? ({ '--lg-depth': depth } as CSSProperties) : undefined}
      role={depth ? undefined : 'listitem'}
      aria-hidden={depth ? 'true' : undefined}
      data-flip={summary ? 'summary' : item.id}
    >
      {depth === 0 && (
        <div className="lg-notif__actions lg-notif__actions--trailing" role="group">
          {/* The first button is the outermost one: a full swipe fires it. */}
          <button type="button" className="lg-notif__action" onClick={(e) => (e.stopPropagation(), choose('clear', e.currentTarget))}>
            {labels.clear}
          </button>
          <button type="button" className="lg-notif__action" onClick={(e) => (e.stopPropagation(), choose('options', e.currentTarget))}>
            {labels.options}
          </button>
        </div>
      )}
      <button
        ref={cardRef}
        type="button"
        className="lg-notif__card lg-glass"
        tabIndex={depth ? -1 : undefined}
        aria-label={label}
        aria-expanded={expandable ? false : undefined}
        onClick={onActivate}
      >
        <span className="lg-notif__icon" aria-hidden="true">
          {renderIcon ? renderIcon(item) : item.icon ? <img src={item.icon} alt="" /> : (item.app ?? item.title).charAt(0)}
        </span>
        <span className="lg-notif__title">{item.title}</span>
        {item.time && <span className="lg-notif__time">{item.time}</span>}
        {item.body && <span className="lg-notif__body">{item.body}</span>}
        {/* Inside the glass element, so the glass does not bend its own text. */}
        {summary && (
          <span className="lg-notif__summary">
            {summary.name && <b>{summary.name}</b>} {summary.count}
          </span>
        )}
      </button>
    </div>
  )
}

/**
 * Glass notification cards, as in Notification Center. Notifications with the
 * same `group` stack: the newest card in front, plates under it. A press on a
 * stack expands it. A swipe to the left shows Options and Clear; a long swipe
 * clears.
 *
 * `layout="stack"` is the Lock Screen pile: all notifications in one stack,
 * with the count on the plate behind. A press spreads them out.
 *
 * The component does not remove notifications: remove them in `onClear`.
 *
 * With `optionsItems`, Options opens a menu at the Options button, such as
 * Mute for 1 hour / Turn Off. `onOption` gives the chosen item.
 */
export function GlassNotificationStack({
  items,
  layout = 'list',
  labels,
  expanded,
  defaultExpanded = [],
  onExpandedChange,
  open,
  defaultOpen = false,
  onOpenChange,
  onPress,
  onClear,
  onOptions,
  optionsItems,
  onOption,
  renderIcon,
  className,
  style,
}: GlassNotificationStackProps) {
  const [keys, setKeys] = useControllable(expanded, defaultExpanded, onExpandedChange)
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const text: NotificationLabels = { ...NOTIFICATION_LABELS, ...labels }
  const groups = useMemo(() => groupNotifications(items), [items])
  const pile = layout === 'stack' && !isOpen && items.length > 0
  const summary = stackSummary(items.slice(1), text)

  const isExpanded = (g: NotificationGroup) => keys.includes(g.key)
  const stacked = (g: NotificationGroup) => g.items.length > 1 && !isExpanded(g)
  const visible = (g: NotificationGroup) => (stacked(g) ? g.items.slice(0, 3) : g.items)

  // The × of an expanded group turns into Clear; a second press clears.
  const [confirming, setConfirming] = useState<string | null>(null)
  const confirmTimer = useRef(0)
  useEffect(() => () => clearTimeout(confirmTimer.current), [])
  function clearGroup(g: NotificationGroup) {
    clearTimeout(confirmTimer.current)
    if (confirming === g.key) {
      setConfirming(null)
      onClear?.(g.items.map((i) => i.id))
      return
    }
    setConfirming(g.key)
    confirmTimer.current = window.setTimeout(() => setConfirming(null), 3000)
  }

  // When a group is gone or has one notification left, it is no longer expanded:
  // new notifications of the group come in collapsed, as on iOS.
  useEffect(() => {
    const live = new Set(groups.filter((g) => g.items.length > 1).map((g) => g.key))
    const keep = keys.filter((k) => live.has(k))
    if (keep.length !== keys.length) setKeys(keep)
    if (!items.length && isOpen) setOpen(false)
  }, [groups])

  // The Options menu.
  const menu = !!optionsItems?.length
  const [menuFor, setMenuFor] = useState<GlassNotification | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const options = (item: GlassNotification, anchor: HTMLElement) => {
    onOptions?.(item, anchor)
    if (!menu) return
    setMenuFor(item)
    setMenuAnchor(anchor)
  }

  const root = useRef<HTMLDivElement | null>(null)
  const flip = useMemo(() => createFlip(() => root.current), [])
  // After each render, the cards move from their old places.
  useLayoutEffect(() => flip.play())

  return (
    <div ref={root} className={cx('lg-notifs', `lg-notifs--${layout}`, className)} style={style} role="list">
      {pile ? (
        <div className="lg-notifs__pile" onClick={() => setOpen(true)}>
          <NotificationCard
            item={items[0]}
            depth={0}
            labels={text}
            expandable={items.length > 1}
            label={items.length > 1 ? `${items[0].title}, ${text.count(items.length)}` : undefined}
            renderIcon={renderIcon}
            onClear={() => onClear?.(items.map((i) => i.id))}
            menu={menu}
            holding={menuFor?.id === items[0].id}
            onOptions={(a) => options(items[0], a)}
          />
          {items.length > 1 && <NotificationCard item={items[1]} depth={1} labels={text} summary={summary} renderIcon={renderIcon} />}
        </div>
      ) : (
        <>
          {layout === 'stack' && items.length > 0 && (
            <div className="lg-notifs__head" data-flip="head:pile">
              <span className="lg-notifs__name" />
              <GlassButton size="sm" onClick={() => setOpen(false)}>
                {text.showLess}
              </GlassButton>
            </div>
          )}
          {groups.map((g) => (
            <div
              key={g.key}
              className={cx('lg-notifs__group', stacked(g) && 'is-stacked')}
              style={{ '--lg-behind': stacked(g) ? Math.min(g.items.length - 1, 2) : 0 } as CSSProperties}
              role="none"
            >
              {isExpanded(g) && g.items.length > 1 && (
                <div className="lg-notifs__head" data-flip={`head:${g.key}`}>
                  <span className="lg-notifs__name">{g.name}</span>
                  <GlassButton size="sm" onClick={() => setKeys(keys.filter((k) => k !== g.key))}>
                    {text.showLess}
                  </GlassButton>
                  {confirming === g.key ? (
                    <GlassButton size="sm" onClick={() => clearGroup(g)}>
                      {text.clear}
                    </GlassButton>
                  ) : (
                    <GlassButton size="sm" shape="circle" label={text.clearGroup} onClick={() => clearGroup(g)}>
                      <IconXmark />
                    </GlassButton>
                  )}
                </div>
              )}
              {visible(g).map((item, i) => (
                <NotificationCard
                  key={item.id}
                  item={item}
                  depth={stacked(g) ? i : 0}
                  labels={text}
                  expandable={stacked(g) && i === 0}
                  label={stacked(g) && i === 0 ? `${item.title}, ${text.count(g.items.length)}` : undefined}
                  renderIcon={renderIcon}
                  onActivate={() => (stacked(g) ? setKeys([...keys, g.key]) : onPress?.(item))}
                  onClear={() => onClear?.(stacked(g) ? g.items.map((x) => x.id) : [item.id])}
                  menu={menu}
                  holding={menuFor?.id === item.id}
                  onOptions={(a) => options(item, a)}
                />
              ))}
            </div>
          ))}
        </>
      )}
      {menu && (
        <GlassMenu
          open={!!menuFor}
          onOpenChange={(v) => !v && setMenuFor(null)}
          anchor={menuAnchor}
          items={optionsItems}
          label={text.options}
          onSelect={(c) => menuFor && onOption?.(c, menuFor)}
        />
      )}
    </div>
  )
}
