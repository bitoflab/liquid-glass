import { Children, Fragment, isValidElement, useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode, type Ref } from 'react'
import { allowTabChange, attachTabTrack, centerTab, rovingKey, tabValue, trackStuck, type TabTrack } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect } from '../hooks'
import { cx } from '../util'
import { GlassBadge } from './GlassBadge'

export interface GlassTabProps {
  /** The title of the tab in the header. */
  title?: ReactNode
  /** The value of the tab in `value`. Default: the index of the tab, from 0. */
  name?: string | number
  /** A count on the title, as on `GlassBadge`. */
  badge?: number | string
  /** A small red dot on the title. */
  dot?: boolean
  /** The tab cannot be chosen. */
  disabled?: boolean
  /** The content of the panel. */
  children?: ReactNode
}

/**
 * One tab of a GlassTabs. Its children are the content of its panel.
 * GlassTabs reads the props and draws the title; use GlassTab only inside GlassTabs.
 */
export function GlassTab({ children }: GlassTabProps) {
  return <>{children}</>
}

export interface GlassTabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** The `name` of the active tab, or its index when the tab has no name. */
  value?: string | number
  defaultValue?: string | number
  /** The active tab changed. The second argument is the title. */
  onChange?: (name: string | number, title: ReactNode) => void
  /** A tab title was clicked, also a disabled one. */
  onClickTab?: (tab: { name: string | number; title: ReactNode; disabled: boolean; event: MouseEvent<HTMLButtonElement> }) => void
  variant?: 'segmented' | 'line'
  /** A horizontal swipe on the panels moves to the next or the previous tab. */
  swipeable?: boolean
  /** The panels slide when the tab changes. */
  animated?: boolean
  /** A panel renders the first time that it shows. */
  lazy?: boolean
  /** The header stays at the top of the scroll box while the content scrolls. */
  sticky?: boolean
  /** The distance of the sticky header from the top of the scroll box, in px. */
  offsetTop?: number
  /**
   * Runs before the tab changes, with the new value. Return false, or a
   * promise of false, to cancel the change.
   */
  beforeChange?: (name: string | number) => unknown
  /** The accessible name of the row of tabs. */
  label?: string
  /** GlassTab elements, one for each tab. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
}

interface TabInfo {
  value: string | number
  props: GlassTabProps
}

function flatten(nodes: ReactNode, out: ReactElement<GlassTabProps>[] = []) {
  Children.forEach(nodes, (n) => {
    if (!isValidElement(n)) return
    if (n.type === Fragment) flatten((n.props as { children?: ReactNode }).children, out)
    else if (n.type === GlassTab) out.push(n as ReactElement<GlassTabProps>)
  })
  return out
}

/**
 * A header of tabs and the panels under it. Put one GlassTab in the children
 * for each tab.
 *
 * - `variant="segmented"`: the titles share a glass capsule, as a segmented
 *   control. Use it for a few tabs.
 * - `variant="line"`: a row of titles that scrolls sideways, with a glass
 *   capsule behind the active title. Use it for many tabs.
 *
 * Arrow Left / Right, Home and End choose a tab and skip disabled tabs.
 */
export function GlassTabs({
  value,
  defaultValue,
  onChange,
  onClickTab,
  variant = 'segmented',
  swipeable = false,
  animated = false,
  lazy = false,
  sticky = false,
  offsetTop = 0,
  beforeChange,
  label,
  children,
  className,
  ref,
  ...rest
}: GlassTabsProps) {
  const [model, setModel] = useControllable<string | number | undefined>(value, defaultValue)
  const id = useId()
  const header = useRef<HTMLDivElement | null>(null)
  const nav = useRef<HTMLDivElement | null>(null)
  const track = useRef<HTMLDivElement | null>(null)
  const indicator = useGlass(() => (variant === 'segmented' ? { material: 'clear', magnify: 1.1, refraction: 10, bezel: 10 } : { material: 'regular' }))

  const tabs: TabInfo[] = flatten(children).map((el, i) => ({ value: tabValue(el.props.name, i), props: el.props }))
  const found = tabs.findIndex((t) => t.value === model)
  const active = found >= 0 ? found : Math.max(0, tabs.findIndex((t) => !t.props.disabled))
  const sliding = animated || swipeable

  // The newest values, for handlers that run after an await or outside React.
  const latest = useRef({ tabs, active, beforeChange, onChange, setModel, animated, variant })
  latest.current = { tabs, active, beforeChange, onChange, setModel, animated, variant }

  /** The values of the panels that showed once, for `lazy`. */
  const [seen, setSeen] = useState<ReadonlySet<string | number>>(() => new Set(model === undefined ? [] : [model]))
  const pending = useRef(0)

  /** Makes tab `i` active, after `beforeChange`. Resolves false when it does not change. */
  async function select(i: number): Promise<boolean> {
    const now = latest.current
    const t = now.tabs[i]
    if (!t || t.props.disabled) return false
    if (i === now.active) return true
    const ticket = ++pending.current
    if (!(await allowTabChange(now.beforeChange, t.value))) return false
    // A newer choice came while the hook ran.
    if (ticket !== pending.current) return false
    const { tabs: list, active: from, setModel: set, onChange: changed } = latest.current
    const old = list[from]?.value
    setSeen((s) => new Set([...s, ...(old === undefined ? [] : [old]), t.value]))
    set(t.value)
    changed?.(t.value, t.props.title ?? '')
    return true
  }
  const selectRef = useRef(select)
  selectRef.current = select

  const buttons = () => [...(nav.current?.querySelectorAll<HTMLElement>(':scope > .lg-tabs__tab') ?? [])]
  async function key(e: KeyboardEvent<HTMLDivElement>) {
    const rtl = getComputedStyle(nav.current!).direction === 'rtl'
    const i = rovingKey(tabs.length, active, e.key, { rtl, skip: (j) => !!tabs[j].props.disabled })
    if (i < 0) return
    e.preventDefault()
    const ok = await select(i)
    // Wait for the render: the new tab takes the tab stop.
    requestAnimationFrame(() => buttons()[ok ? i : latest.current.active]?.focus())
  }

  // The indicator follows the active title.
  const [box, setBox] = useState({ left: 0, width: 0 })
  const measure = () => {
    const b = buttons()[latest.current.active]
    if (b) setBox((o) => (o.left === b.offsetLeft && o.width === b.offsetWidth ? o : { left: b.offsetLeft, width: b.offsetWidth }))
  }
  useIsoLayoutEffect(measure)

  const ctl = useRef<TabTrack | null>(null)
  useEffect(() => {
    const c = attachTabTrack(track.current!, { active: () => latest.current.active, onSwipe: (i) => selectRef.current(i) })
    ctl.current = c
    const ro = new ResizeObserver(measure)
    ro.observe(nav.current!)
    return () => {
      c.destroy()
      ro.disconnect()
      ctl.current = null
    }
  }, [])

  /** Shows the active tab: the panel, the title in the row and the indicator. */
  const first = useRef(true)
  useEffect(() => {
    const animate = !first.current
    first.current = false
    if (nav.current && variant === 'line') centerTab(nav.current, buttons()[active], animate)
    ctl.current?.go(active, animate && animated)
  }, [active, variant])

  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    setStuck(false)
    if (!sticky || !header.current) return
    return trackStuck(header.current, offsetTop, setStuck)
  }, [sticky, offsetTop])

  const segmented = variant === 'segmented'
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('lg-tabs', `lg-tabs--${variant}`, sliding && 'is-sliding', swipeable && 'is-swipeable', sticky && 'is-sticky', className)}
    >
      <div ref={header} className={cx('lg-tabs__header', stuck && 'is-stuck')} style={sticky ? { top: `${offsetTop}px` } : undefined}>
        <div ref={nav} className={cx('lg-tabs__nav', segmented && 'lg-segmented')} role="tablist" aria-label={label} onKeyDown={key}>
          <span
            ref={indicator}
            className={cx('lg-tabs__indicator', segmented ? 'lg-segmented__indicator lg-lens' : 'lg-glass')}
            style={{ width: `${box.width}px`, transform: `translateX(${box.left}px)` }}
            aria-hidden="true"
          >
            {segmented && <span className="lg-lens__cover" />}
          </span>
          {tabs.map((t, i) => (
            <button
              key={t.value}
              id={`${id}-tab-${i}`}
              type="button"
              role="tab"
              className={cx('lg-tabs__tab', segmented && 'lg-segmented__item', i === active && 'is-selected', t.props.disabled && 'is-disabled')}
              aria-selected={i === active}
              aria-controls={`${id}-panel-${i}`}
              aria-disabled={t.props.disabled || undefined}
              tabIndex={i === active ? 0 : -1}
              onClick={(event) => {
                onClickTab?.({ name: t.value, title: t.props.title ?? '', disabled: !!t.props.disabled, event })
                void select(i)
              }}
            >
              <GlassBadge value={t.props.badge} dot={t.props.dot}>
                <span className="lg-tabs__title">{t.props.title}</span>
              </GlassBadge>
            </button>
          ))}
        </div>
      </div>
      <div ref={track} className="lg-tabs__track">
        {tabs.map((t, i) => (
          <div
            key={t.value}
            id={`${id}-panel-${i}`}
            className={cx('lg-tabs__panel', i === active && 'is-active')}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${i}`}
            tabIndex={i === active ? 0 : undefined}
            hidden={!sliding && i !== active}
            inert={sliding && i !== active}
          >
            {(!lazy || i === active || seen.has(t.value)) && t.props.children}
          </div>
        ))}
      </div>
    </div>
  )
}
