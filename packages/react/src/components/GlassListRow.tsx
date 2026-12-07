import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import { IconChevronRight } from '../icons'
import { cx } from '../util'

export interface GlassListRowProps {
  /** The label. `children` replaces it. */
  label?: ReactNode
  subtitle?: ReactNode
  value?: ReactNode
  /** A count shown in grey before the chevron, as the iOS list badge. */
  badge?: string | number
  href?: string
  target?: string
  /** Shows the chevron. Defaults to true for links and buttons. */
  chevron?: boolean
  /** Colour of the icon. Any CSS colour. */
  tint?: string
  disabled?: boolean
  icon?: ReactNode
  /** A control such as a GlassToggle, at the end of a row that is not clickable. */
  trailing?: ReactNode
  onClick?: (e: MouseEvent<HTMLElement>) => void
  className?: string
  children?: ReactNode
}

const shows = (n: ReactNode) => n != null && n !== false

/**
 * One row of a GlassListSection: an icon, a label, a value and a chevron.
 * With `href` the row is a link; with `onClick` it is a button. Both show a
 * chevron unless `chevron` is false.
 */
export function GlassListRow({ label, subtitle, value, badge, href, target, chevron, tint, disabled = false, icon, trailing, onClick, className, children }: GlassListRowProps) {
  const clickable = !!href || !!onClick
  const showChevron = chevron ?? clickable
  const hasIcon = shows(icon)
  const hasTrailing = shows(trailing)

  const content = (
    <>
      {hasIcon && (
        <span className="lg-listrow__icon" style={{ '--lg-tint': tint } as CSSProperties} aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="lg-listrow__text">
        <span className="lg-listrow__label">{children ?? label}</span>
        {shows(subtitle) && subtitle !== '' && <span className="lg-listrow__subtitle">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="lg-listrow__value">{value}</span>}
      {badge !== undefined && badge !== '' && <span className="lg-listrow__value lg-listrow__badge">{badge}</span>}
      {showChevron && <IconChevronRight className="lg-listrow__chevron" />}
    </>
  )

  let main: ReactNode
  if (href) {
    main = disabled ? (
      <a className="lg-listrow__main" aria-disabled="true">
        {content}
      </a>
    ) : (
      <a className="lg-listrow__main" href={href} target={target} onClick={onClick}>
        {content}
      </a>
    )
  } else if (clickable) {
    main = (
      <button type="button" className="lg-listrow__main" disabled={disabled} onClick={onClick}>
        {content}
      </button>
    )
  } else main = <div className="lg-listrow__main">{content}</div>

  return (
    <div
      className={cx('lg-listrow', hasIcon && 'has-icon', clickable && 'is-clickable', disabled && 'is-disabled', hasTrailing && 'has-trailing', className)}
      role="listitem"
    >
      {main}
      {hasTrailing && <span className="lg-listrow__trailing">{trailing}</span>}
    </div>
  )
}
