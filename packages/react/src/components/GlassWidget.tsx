import { useContext, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react'
import { scrollStackTo, stackPage, trackStack } from '@bitoflab/liquid-glass-core'
import { WidgetStackContext } from '../context'
import { useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassWidgetProps {
  size?: 'small' | 'medium' | 'large'
  /** `regular` glass, or `clear` glass that shows more of the wallpaper. */
  material?: 'regular' | 'clear'
  /** The name under the widget, as on the Home Screen. */
  label?: string
  href?: string
  target?: string
  onClick?: (e: MouseEvent<HTMLElement>) => void
  className?: string
  style?: CSSProperties
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * A Home Screen widget: a glass card on the icon grid. Small is 1×1 widget
 * unit, medium 2×1, large 2×2 (set `--lg-widget`, `--lg-widget-gap-x` and
 * `--lg-widget-gap-y` to change the grid). With `href` or `onClick`, the
 * widget is a link or a button and shrinks a little while pressed.
 * In a GlassWidgetStack it is one page and has no glass of its own.
 */
export function GlassWidget({ size = 'small', material = 'regular', label, href, target, onClick, className, style, children, ref }: GlassWidgetProps) {
  const flat = useContext(WidgetStackContext)
  const glass = useGlass({ material }, !flat)
  const el = useRef<HTMLElement | null>(null)
  const refs = useMergeRefs<HTMLElement>(el, glass, ref)
  const clickable = !!href || !!onClick
  const { pressed, handlers } = usePress()
  const Tag = href ? 'a' : 'div'
  // A widget with a click handler is a button for the keyboard too.
  const key = (e: KeyboardEvent<HTMLElement>) => {
    if (href || !clickable || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    el.current?.click()
  }
  return (
    <Tag
      ref={refs as Ref<never>}
      className={cx(
        'lg-widget',
        flat ? 'lg-widget--flat' : `lg-glass lg-widget--${size}`,
        material === 'clear' && !flat && 'lg-m-clear',
        clickable && 'is-clickable',
        pressed && clickable && 'is-pressed',
        className,
      )}
      style={style}
      href={href}
      target={href ? target : undefined}
      role={clickable && !href ? 'button' : undefined}
      tabIndex={clickable && !href ? 0 : undefined}
      onClick={onClick}
      onKeyDown={key}
      {...(clickable ? handlers : {})}
    >
      <div className="lg-widget__body">{children}</div>
      {label && !flat && <span className="lg-widget__label">{label}</span>}
    </Tag>
  )
}

export interface GlassWidgetStackProps {
  size?: 'small' | 'medium' | 'large'
  material?: 'regular' | 'clear'
  /** The name under the stack, and its accessible name. */
  label?: string
  /** The index of the widget in view, from 0. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  className?: string
  style?: CSSProperties
  /** GlassWidget elements: each one is a page. */
  children?: ReactNode
}

/**
 * A Smart Stack: widgets of one size on top of each other. A vertical swipe,
 * the wheel or Arrow Up / Arrow Down shows the next one. Page dots show while
 * it moves.
 */
export function GlassWidgetStack({ size = 'small', material = 'regular', label, index, defaultIndex = 0, onIndexChange, className, style, children }: GlassWidgetStackProps) {
  const [current, setCurrent] = useControllable(index, defaultIndex, onIndexChange)
  const glass = useGlass({ material })
  const track = useRef<HTMLDivElement | null>(null)
  const [count, setCount] = useState(0)
  const [dots, setDots] = useState(false)
  const latest = useRef({ setCurrent })
  latest.current = { setCurrent }

  useEffect(() => {
    const t = track.current
    if (!t) return
    scrollStackTo(t, current, false)
    let hide = 0
    const stop = trackStack(t, {
      onPage: (i) => latest.current.setCurrent(i),
      onScroll: () => {
        setDots(true)
        clearTimeout(hide)
        hide = window.setTimeout(() => setDots(false), 1200)
      },
      onCount: setCount,
    })
    return () => {
      stop()
      clearTimeout(hide)
    }
  }, [])
  useEffect(() => {
    const t = track.current
    if (t && stackPage(t) !== current) scrollStackTo(t, current)
  }, [current])

  function key(e: KeyboardEvent<HTMLDivElement>) {
    const last = count - 1
    const to =
      e.key === 'ArrowDown' || e.key === 'PageDown' ? current + 1
      : e.key === 'ArrowUp' || e.key === 'PageUp' ? current - 1
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (to === null) return
    e.preventDefault()
    setCurrent(Math.max(0, Math.min(last, to)))
  }

  return (
    <div
      ref={glass}
      className={cx('lg-widget lg-wstack lg-glass', `lg-widget--${size}`, material === 'clear' && 'lg-m-clear', className)}
      style={style}
      role="region"
      aria-roledescription="stack"
      aria-label={label}
      tabIndex={0}
      onKeyDown={key}
    >
      <div ref={track} className="lg-wstack__track">
        <WidgetStackContext value={true}>{children}</WidgetStackContext>
      </div>
      {count > 1 && (
        <div className={cx('lg-wstack__dots', dots && 'is-visible')} aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={cx('lg-wstack__dot', i === current && 'is-current')} />
          ))}
        </div>
      )}
      {label && <span className="lg-widget__label">{label}</span>}
    </div>
  )
}
