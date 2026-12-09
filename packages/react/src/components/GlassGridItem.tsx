import { useContext, type AnchorHTMLAttributes, type MouseEvent, type ReactNode, type Ref } from 'react'
import { chain, useGlass, usePress } from '../hooks'
import { cx } from '../util'
import { GlassBadge } from './GlassBadge'
import { GridContext } from './GlassGrid'
import { ItemIcon, type ItemIconValue } from './ItemIcon'

export interface GlassGridItemProps extends Omit<AnchorHTMLAttributes<HTMLElement>, 'onClick'> {
  /** An icon component, the name of a built-in icon (such as `heart`), the URL of a picture, or a node. */
  icon?: ItemIconValue
  text?: ReactNode
  /** The colour of the icon. Any CSS colour. */
  tint?: string
  /** A count, or a short text, in a red badge on the icon. 0 and '' show no badge. */
  badge?: number | string
  /** A red dot on the icon. */
  dot?: boolean
  /** Renders a link. */
  href?: string
  target?: string
  onClick?: (event: MouseEvent<HTMLElement>) => void
  /** Content in place of the icon and the text. */
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * One item of a GlassGrid: an icon over a text, with an optional badge or
 * dot. It is a link with `href`, else a button.
 */
export function GlassGridItem({ icon, text, tint, badge, dot = false, href, target, className, children, ref, ...rest }: GlassGridItemProps) {
  const ctx = useContext(GridContext)
  const tiles = ctx?.variant === 'tiles'
  const glass = useGlass({ material: 'regular' }, tiles)
  const { pressed, handlers } = usePress()
  const badgeText = badge === undefined || badge === null || badge === '' || badge === 0 || badge === '0' ? '' : typeof badge === 'number' && badge > 99 ? '99+' : String(badge)
  // The accessible name, with the badge: "Orders, 3".
  const name = badgeText && typeof text === 'string' && text ? `${text}, ${badgeText}` : undefined
  const Tag = (href ? 'a' : 'button') as 'a'

  return (
    <Tag
      {...rest}
      ref={ref as Ref<HTMLAnchorElement>}
      className={cx('lg-grid__item', pressed && 'is-pressed', className)}
      href={href}
      target={href ? target : undefined}
      {...(href ? {} : { type: 'button' })}
      aria-label={name ?? rest['aria-label']}
      onPointerDown={chain(rest.onPointerDown, handlers.onPointerDown)}
      onPointerUp={chain(rest.onPointerUp, handlers.onPointerUp)}
      onPointerCancel={chain(rest.onPointerCancel, handlers.onPointerCancel)}
      onPointerLeave={chain(rest.onPointerLeave, handlers.onPointerLeave)}
    >
      <span ref={tiles ? glass : undefined} className={cx('lg-grid__tile', tiles && 'lg-glass')}>
        {children ?? (
          <>
            {icon != null && icon !== false && icon !== '' && (
              <span className="lg-grid__icon" style={{ color: tint }} aria-hidden="true">
                <GlassBadge value={badge} dot={dot}>
                  <ItemIcon icon={icon} />
                </GlassBadge>
              </span>
            )}
            {text != null && text !== '' && <span className="lg-grid__text">{text}</span>}
          </>
        )}
      </span>
    </Tag>
  )
}
