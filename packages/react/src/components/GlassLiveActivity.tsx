import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from 'react'
import { formatCountdown } from '@bitoflab/liquid-glass-core'
import { useGlass, useMergeRefs, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassLiveActivityProps {
  title: string
  subtitle?: string
  /** A picture for the icon, or an element. */
  icon?: string | ReactNode
  /** The large text at the trailing edge, such as "12 min". An element replaces it. */
  value?: ReactNode
  /** A time to count down to (a Date or epoch ms). The value shows the time left. */
  end?: Date | number
  /** The countdown reached zero. */
  onEnd?: () => void
  /** 0–1: shows a progress bar. */
  progress?: number
  /** The colour of the value and the bar. Any CSS colour. */
  tint?: string
  material?: 'regular' | 'clear'
  href?: string
  target?: string
  onClick?: (e: MouseEvent<HTMLElement>) => void
  className?: string
  style?: CSSProperties
  /** More content under the top row. */
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * A Lock Screen Live Activity: a glass card with an icon, a title, a large
 * value at the trailing edge and an optional progress bar, such as a delivery
 * or a timer. With `end`, the value is a countdown to that time. With `href`
 * or `onClick`, the card is a link or a button.
 */
export function GlassLiveActivity({ title, subtitle, icon, value, end, onEnd, progress, tint, material = 'regular', href, target, onClick, className, style, children, ref }: GlassLiveActivityProps) {
  const glass = useGlass({ material })
  const refs = useMergeRefs<HTMLElement>(glass, ref)
  const clickable = !!href || !!onClick
  const { pressed, handlers } = usePress()

  // ————— Countdown —————
  const endAt = end === undefined ? null : +end
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    setNow(Date.now())
    if (endAt === null || endAt <= Date.now()) return
    const tick = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= endAt) {
        clearInterval(tick)
        onEnd?.()
      }
    }, 250)
    return () => clearInterval(tick)
  }, [endAt])
  const shown = endAt === null ? value : formatCountdown(endAt - now)
  const fraction = progress === undefined ? null : Math.min(1, Math.max(0, progress))
  const Tag = href ? 'a' : clickable ? 'button' : 'div'

  return (
    <Tag
      ref={refs as Ref<never>}
      className={cx('lg-glass lg-activity', material === 'clear' && 'lg-m-clear', clickable && 'is-clickable', pressed && clickable && 'is-pressed', className)}
      style={tint ? ({ ...style, '--lg-activity-tint': tint } as CSSProperties) : style}
      href={href}
      target={href ? target : undefined}
      type={!href && clickable ? 'button' : undefined}
      onClick={onClick}
      {...(clickable ? handlers : {})}
    >
      {icon !== undefined && (
        <span className="lg-activity__icon" aria-hidden="true">
          {typeof icon === 'string' ? <img src={icon} alt="" /> : icon}
        </span>
      )}
      <span className="lg-activity__text">
        <span className="lg-activity__title">{title}</span>
        {subtitle && <span className="lg-activity__subtitle">{subtitle}</span>}
      </span>
      {shown !== undefined && (
        <span className="lg-activity__value" role={endAt !== null ? 'timer' : undefined}>
          {shown}
        </span>
      )}
      {fraction !== null && (
        <span className="lg-activity__bar" role="progressbar" aria-valuenow={Math.round(fraction * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={title}>
          <span className="lg-activity__fill" style={{ '--lg-p': fraction } as CSSProperties} />
        </span>
      )}
      {children && <span className="lg-activity__body">{children}</span>}
    </Tag>
  )
}
