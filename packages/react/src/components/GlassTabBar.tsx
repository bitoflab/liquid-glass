import { useEffect, useRef, useState, type ComponentType, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import { capture, trackScrollDown, wake } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface TabItem {
  value: string | number
  label: string
  icon?: ComponentType<{ className?: string }>
}

export interface GlassTabBarProps extends Omit<HTMLAttributes<HTMLElement>, 'defaultValue' | 'onChange'> {
  items: TabItem[]
  value?: string | number
  defaultValue?: string | number
  onChange?: (value: string | number) => void
  label?: string
  /** Draws a tab's icon in place of `item.icon`. */
  renderIcon?: (item: TabItem, selected: boolean) => ReactNode
  /** A separate glass button next to the bar, such as Search. */
  accessory?: ReactNode
  /**
   * A glass bar above the tab bar, such as a mini player. A function gets the
   * placement: `inline` while the bar is minimized (show less), else `expanded`.
   */
  bottomAccessory?: ReactNode | ((placement: 'expanded' | 'inline') => ReactNode)
  /** When the bar shrinks to one button. */
  minimize?: 'never' | 'onScrollDown'
  minimized?: boolean
  defaultMinimized?: boolean
  onMinimizedChange?: (minimized: boolean) => void
  ref?: Ref<HTMLElement>
}

/**
 * The iOS 26 and 27 tab bar: a floating glass capsule. The selection can be dragged.
 *
 * With `minimize="onScrollDown"` the bar shrinks to one round button when the
 * content scrolls down, and the bottom accessory moves into the same row.
 * Scrolling up or a tap on the button expands it.
 */
export function GlassTabBar({
  items,
  value,
  defaultValue,
  onChange,
  label,
  renderIcon,
  accessory,
  bottomAccessory,
  minimize = 'never',
  minimized,
  defaultMinimized = false,
  onMinimizedChange,
  ref,
  className,
  ...rest
}: GlassTabBarProps) {
  const [current, set] = useControllable<string | number | undefined>(value, defaultValue, onChange as (v: string | number | undefined) => void)
  const [isMin, setMin] = useControllable(minimized, defaultMinimized, onMinimizedChange)
  const root = useRef<HTMLElement | null>(null)
  const rootRefs = useMergeRefs(root, ref)
  const main = useRef<HTMLDivElement | null>(null)
  const bottomEl = useRef<HTMLDivElement | null>(null)
  const bottomGlass = useGlass({ material: 'regular' })
  const bottomRefs = useMergeRefs(bottomEl, bottomGlass)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const bar = useGlass({ material: 'regular' })
  // The selection pill becomes a lens while it is dragged.
  const indicator = useGlass({ material: 'clear', magnify: 1.08, refraction: 14, bezel: 14 })

  const index = Math.max(0, items.findIndex((i) => i.value === current))
  const indexRef = useRef(index)
  indexRef.current = index
  const [box, setBox] = useState({ left: 0, width: 0 })
  const [dragLeft, setDragLeft] = useState<number | null>(null)
  const drag = useRef({ active: false, startX: 0, startLeft: 0, moved: false, left: null as number | null })

  // Tab positions relative to the bar (tabs sit in their own positioned row).
  function rectOf(i: number) {
    const t = tabs.current[i]
    const m = main.current
    if (!t || !m) return { left: 0, width: 0 }
    return { left: t.getBoundingClientRect().left - m.getBoundingClientRect().left, width: t.offsetWidth }
  }
  const measure = () => {
    if (tabs.current[indexRef.current]) setBox(rectOf(indexRef.current))
  }
  useIsoLayoutEffect(measure, [index, items.length])
  useEffect(() => {
    if (!main.current) return
    const ro = new ResizeObserver(measure)
    ro.observe(main.current)
    return () => ro.disconnect()
  }, [])

  // Minimize on scroll down, as `tabBarMinimizeBehavior(.onScrollDown)`.
  const { scroller } = useSurface()
  const minState = useRef({ setMin, isMin })
  minState.current = { setMin, isMin }
  useEffect(() => {
    if (minimize !== 'onScrollDown' || !root.current) return
    return (
      trackScrollDown(
        root.current,
        scroller ?? window,
        (down) => minState.current.setMin(down),
        () => minState.current.isMin,
      ) ?? undefined
    )
  }, [minimize, scroller])

  // The bar and the accessory change size: a short spring hides the jump.
  const before = useRef<(DOMRect | undefined)[]>([])
  const prevMin = useRef(isMin)
  if (prevMin.current !== isMin) {
    prevMin.current = isMin
    before.current = [main.current, bottomEl.current].map((el) => el?.getBoundingClientRect())
  }
  useIsoLayoutEffect(() => {
    const rects = before.current
    before.current = []
    if (!rects.length) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    ;[main.current, bottomEl.current].forEach((el, i) => {
      const a = rects[i]
      if (still || !el || !a || !a.width) return
      const b = el.getBoundingClientRect()
      if (!b.width) return
      const dx = a.left + a.width / 2 - (b.left + b.width / 2)
      const dy = a.top + a.height / 2 - (b.top + b.height / 2)
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: 'none' }],
        { duration: 450, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' },
      )
    })
    wake(500)
    measure()
  }, [isMin])

  function hitIndex(clientX: number) {
    return tabs.current.findIndex((t) => {
      if (!t) return false
      const r = t.getBoundingClientRect()
      return clientX >= r.left && clientX <= r.right
    })
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || isMin) return
    capture(e)
    drag.current = { active: true, startX: e.clientX, startLeft: box.left, moved: false, left: null }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d.active) return
    const dx = e.clientX - d.startX
    if (Math.abs(dx) > 4) d.moved = true
    if (!d.moved) return
    const max = main.current!.clientWidth - box.width - 4
    d.left = Math.max(4, Math.min(max, d.startLeft + dx))
    setDragLeft(d.left)
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d.active) return
    let target = hitIndex(e.clientX)
    if (d.moved && d.left !== null) {
      const centre = d.left + box.width / 2
      const dist = (i: number) => Math.abs(rectOf(i).left + rectOf(i).width / 2 - centre)
      target = tabs.current.reduce((best, _t, i) => (dist(i) < dist(best) ? i : best), 0)
    }
    if (target >= 0) set(items[target].value)
    d.active = false
    setDragLeft(null)
  }
  function cancel() {
    drag.current.active = false
    setDragLeft(null)
  }
  // A tap on the minimized bar expands it.
  function expand() {
    if (isMin) setMin(false)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (isMin) return
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = Math.max(0, Math.min(items.length - 1, index + d))
    set(items[next].value)
    tabs.current[next]?.focus()
  }

  return (
    <nav {...rest} ref={rootRefs} className={cx('lg-tabbar', isMin && 'is-minimized', bottomAccessory != null && 'has-bottom-accessory', className)} aria-label={label}>
      {bottomAccessory != null && (
        <div ref={bottomRefs} className="lg-glass lg-tabbar__bottom-accessory">
          {typeof bottomAccessory === 'function' ? bottomAccessory(isMin ? 'inline' : 'expanded') : bottomAccessory}
        </div>
      )}
      <div ref={main} className="lg-tabbar__main" onClick={expand} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
        <div ref={bar} className="lg-glass lg-tabbar__bg" />
        <span
          ref={indicator}
          className={cx('lg-tabbar__indicator lg-lens', dragLeft !== null && 'is-lens')}
          style={{ width: `${box.width}px`, transform: `translateX(${dragLeft ?? box.left}px) scale(${dragLeft !== null ? 1.16 : 1})` }}
          aria-hidden="true"
        />
        <div className="lg-tabbar__tabs" role="tablist" onKeyDown={key}>
          {items.map((item, i) => {
            const Icon = item.icon
            return (
              <button
                key={item.value}
                ref={(t) => {
                  tabs.current[i] = t
                }}
                type="button"
                role="tab"
                className={cx('lg-tabbar__tab', i === index && 'is-selected')}
                aria-selected={i === index}
                aria-expanded={isMin && i === index ? false : undefined}
                tabIndex={i === index ? 0 : -1}
              >
                {renderIcon ? renderIcon(item, i === index) : Icon && <Icon className="lg-tabbar__icon" />}
                <span className="lg-tabbar__label">{item.label}</span>
              </button>
            )
          })}
        </div>
      </div>
      {accessory != null && <div className="lg-tabbar__accessory">{accessory}</div>}
    </nav>
  )
}
