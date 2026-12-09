import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type MouseEvent, type Ref } from 'react'
import { BACK_TOP_LABELS, attachStatusBarTap, scrollTarget, scrollToTop, tabBarLift, trackScrollPast, wake, type BackTopLabels } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { chain, useGlass, useMergeRefs, usePress } from '../hooks'
import { IconArrowUp } from '../icons'
import { cx } from '../util'

export interface GlassBackTopProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /** The element that scrolls, or a CSS selector. Default: the GlassSurface content, else the window. */
  target?: HTMLElement | string | null
  /** The scroll distance, in px, after which the button shows. */
  offset?: number
  /** The distance from the trailing edge. A number is in px. */
  right?: number | string
  /** The distance from the bottom edge. A number is in px. A tab bar moves the button up. */
  bottom?: number | string
  /** Jump to the top, with no smooth scroll. */
  immediate?: boolean
  /** A tap on the top edge of the surface (the status bar) also scrolls to the top. */
  statusBarTap?: boolean
  labels?: Partial<BackTopLabels>
  ref?: Ref<HTMLButtonElement>
}

/**
 * A round glass button that scrolls the content back to the top. It shows
 * (with a scale and a fade) after the content scrolls down by `offset` px.
 * It sits at the bottom-trailing corner, above a GlassTabBar when the
 * surface has one.
 *
 * Put it in the `chrome` of a GlassSurface. Outside a surface, it sits on
 * the viewport and follows the scroll of the page.
 */
export function GlassBackTop({
  target,
  offset = 200,
  right = 16,
  bottom = 24,
  immediate = false,
  statusBarTap = false,
  labels,
  className,
  style,
  children,
  onClick,
  onFocus,
  onBlur,
  ref,
  ...rest
}: GlassBackTopProps) {
  const text: BackTopLabels = { ...BACK_TOP_LABELS, ...labels }
  const el = useRef<HTMLButtonElement | null>(null)
  const glass = useGlass({ material: 'regular' })
  const refs = useMergeRefs<HTMLButtonElement>(el, glass, ref)
  const { pressed, handlers } = usePress()
  const { scroller, inSurface } = useSurface()

  const [past, setPast] = useState(false)
  // A keyboard user keeps the button while it has the focus.
  const [keyFocus, setKeyFocus] = useState(false)
  const visible = past || keyFocus
  const [lift, setLift] = useState(0)
  const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v)

  const latest = useRef({ target, offset, immediate, scroller })
  latest.current = { target, offset, immediate, scroller }
  const source = () => scrollTarget(latest.current.target, latest.current.scroller)
  const top = () => scrollToTop(source(), latest.current.immediate)

  useEffect(() => {
    if (!el.current) return
    const stops = [trackScrollPast(source(), () => latest.current.offset, setPast)]
    if (statusBarTap) {
      const area = el.current.closest<HTMLElement>('.lg-surface') ?? document.documentElement
      stops.push(attachStatusBarTap(area, top))
    }
    return () => stops.forEach((s) => s())
  }, [target, statusBarTap, scroller])

  const place = useRef(() => {})
  useEffect(() => {
    let bar: HTMLElement | null = null
    const ro = new ResizeObserver(() => place.current())
    place.current = () => {
      if (!el.current) return
      const found = tabBarLift(el.current)
      setLift(found.lift)
      if (found.tabBar === bar) return
      if (bar) ro.unobserve(bar)
      bar = found.tabBar
      if (bar) ro.observe(bar)
    }
    place.current()
    const resize = () => place.current()
    addEventListener('resize', resize)
    return () => {
      ro.disconnect()
      removeEventListener('resize', resize)
      place.current = () => {}
    }
  }, [])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    // The tab bar can come or go while the button is hidden.
    if (visible) place.current()
    wake(500)
  }, [visible])

  return (
    <button
      ref={refs}
      type="button"
      className={cx('lg-glass lg-backtop lg-interactive', visible && 'is-visible', !inSurface && 'is-fixed', lift > 0 && 'has-tabbar', pressed && 'is-pressed', className)}
      style={{ ...style, '--lg-backtop-right': px(right), '--lg-backtop-bottom': px(bottom), '--lg-backtop-lift': lift ? `${lift}px` : undefined } as CSSProperties}
      aria-label={text.label}
      {...handlers}
      {...rest}
      onClick={chain<MouseEvent<HTMLButtonElement>>(onClick, top)}
      onFocus={chain(onFocus, () => setKeyFocus(el.current?.matches(':focus-visible') ?? false))}
      onBlur={chain(onBlur, () => setKeyFocus(false))}
    >
      {children ?? <IconArrowUp />}
    </button>
  )
}
