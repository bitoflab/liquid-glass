import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { capture } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassBannerProps {
  title?: ReactNode
  subtitle?: ReactNode
  message?: ReactNode
  /** Short time text at the top right, such as "now". */
  time?: ReactNode
  /** Time on screen, in ms. 0 keeps it until it is closed. */
  duration?: number
  /** An app icon. */
  icon?: ReactNode
  /** Buttons that show when it is expanded. */
  actions?: ReactNode
  /** A tap on the banner. It also closes the banner. */
  onPress?: () => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  /** The message, in place of `message`. */
  children?: ReactNode
}

const shows = (n: ReactNode) => n != null && n !== false

/**
 * A notification banner at the top, as iOS shows one while an app is open.
 * It goes away by itself. A swipe up closes it. A swipe down expands it and
 * shows the actions. A tap fires `onPress` and closes it.
 */
export function GlassBanner({
  title,
  subtitle,
  message,
  time = 'now',
  duration = 5000,
  icon,
  actions,
  onPress,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
  children,
}: GlassBannerProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-banner')
  const glass = useGlass({ material: 'regular' })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref)
  const [expanded, setExpanded] = useState(false)
  const [dy, setDy] = useState(0)
  const drag = useRef({ on: false, startY: 0, dy: 0 })

  const timer = useRef(0)
  const latest = useRef({ isOpen, duration, expanded, setOpen })
  latest.current = { isOpen, duration, expanded, setOpen }
  const pause = () => clearTimeout(timer.current)
  const arm = () => {
    clearTimeout(timer.current)
    const { isOpen, duration, expanded } = latest.current
    if (isOpen && !expanded && duration > 0) timer.current = window.setTimeout(() => latest.current.setOpen(false), duration)
  }
  useEffect(() => {
    arm()
    return pause
  }, [isOpen, message, title, duration, expanded])
  useEffect(() => {
    if (!isOpen) setExpanded(false)
  }, [isOpen])

  const press = () => {
    onPress?.()
    setOpen(false)
  }
  // A drag up follows the finger; a drag down resists.
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as Element).closest('.lg-banner__actions')) return
    capture(e)
    drag.current = { on: true, startY: e.clientY, dy: 0 }
    pause()
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d.on) return
    const delta = e.clientY - d.startY
    d.dy = delta < 0 ? delta : delta / 3
    setDy(d.dy)
  }
  const up = () => {
    const d = drag.current
    if (!d.on) return
    d.on = false
    setDy(0)
    if (d.dy < -30) setOpen(false)
    else if (d.dy > 12 && shows(actions)) setExpanded(true)
    else if (Math.abs(d.dy) < 4) press()
    arm()
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      press()
    } else if (e.key === 'Escape') setOpen(false)
    else if (e.key === 'ArrowDown' && shows(actions)) setExpanded(true)
  }
  const style: CSSProperties | undefined = dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined

  return (
    <Layer className="lg-layer--passive lg-banner-layer">
      <div role="status" aria-live="polite" className="lg-banner-live">
        {p.mounted && (
          <div
            ref={refs}
            className={cx('lg-glass lg-banner', expanded && 'is-expanded', p.className, className)}
            style={style}
            tabIndex={0}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onPointerEnter={pause}
            onPointerLeave={() => !drag.current.on && arm()}
            onKeyDown={key}
          >
            <div className="lg-banner__main">
              {shows(icon) && (
                <span className="lg-banner__icon" aria-hidden="true">
                  {icon}
                </span>
              )}
              <div className="lg-banner__text">
                <div className="lg-banner__head">
                  <span className="lg-banner__title">{title}</span>
                  {shows(time) && <span className="lg-banner__time">{time}</span>}
                </div>
                {shows(subtitle) && <div className="lg-banner__subtitle">{subtitle}</div>}
                <div className="lg-banner__message">{children ?? message}</div>
              </div>
            </div>
            {expanded && shows(actions) && <div className="lg-banner__actions">{actions}</div>}
          </div>
        )}
      </div>
    </Layer>
  )
}
