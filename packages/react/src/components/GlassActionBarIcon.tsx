import { type AnchorHTMLAttributes, type MouseEvent, type ReactNode, type Ref } from 'react'
import { chain, usePress } from '../hooks'
import { cx } from '../util'
import { GlassBadge } from './GlassBadge'
import { ItemIcon, type ItemIconValue } from './ItemIcon'

export interface GlassActionBarIconProps extends Omit<AnchorHTMLAttributes<HTMLElement>, 'onClick'> {
  /** An icon component, the name of a built-in icon (such as `cart`), the URL of a picture, or a node. */
  icon?: ItemIconValue
  text?: ReactNode
  /** The colour of the icon. Any CSS colour. */
  tint?: string
  /** A count, or a short text, in a red badge on the icon. 0 and '' show no badge. */
  badge?: number | string
  /** A red dot on the icon. */
  dot?: boolean
  disabled?: boolean
  /** Renders a link. */
  href?: string
  target?: string
  onClick?: (event: MouseEvent<HTMLElement>) => void
  /** Content in place of `text`. */
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * A small action of a GlassActionBar: an icon with a text under it, such as
 * Chat or Cart, and an optional badge or dot. It is a link with `href`, else
 * a button.
 */
export function GlassActionBarIcon({ icon, text, tint, badge, dot = false, disabled = false, href, target, className, onClick, children, ref, ...rest }: GlassActionBarIconProps) {
  const { pressed, handlers } = usePress()
  const badgeText = badge === undefined || badge === null || badge === '' || badge === 0 || badge === '0' ? '' : typeof badge === 'number' && badge > 99 ? '99+' : String(badge)
  // The accessible name, with the badge: "Cart, 3".
  const name = badgeText && typeof text === 'string' && text ? `${text}, ${badgeText}` : undefined
  const Tag = (href ? 'a' : 'button') as 'a'

  return (
    <Tag
      {...rest}
      ref={ref as Ref<HTMLAnchorElement>}
      className={cx('lg-actionbar__icon', pressed && !disabled && 'is-pressed', disabled && 'is-disabled', className)}
      href={disabled ? undefined : href}
      target={href ? target : undefined}
      {...(href ? {} : { type: 'button', disabled: disabled || undefined })}
      aria-disabled={href && disabled ? true : undefined}
      role={href && disabled ? 'link' : undefined}
      aria-label={name ?? rest['aria-label']}
      onPointerDown={chain(rest.onPointerDown, handlers.onPointerDown)}
      onPointerUp={chain(rest.onPointerUp, handlers.onPointerUp)}
      onPointerCancel={chain(rest.onPointerCancel, handlers.onPointerCancel)}
      onPointerLeave={chain(rest.onPointerLeave, handlers.onPointerLeave)}
      onClick={(e) => {
        if (disabled) e.preventDefault()
        else onClick?.(e)
      }}
    >
      <span className="lg-actionbar__glyph" style={{ color: tint }} aria-hidden="true">
        <GlassBadge value={badge} dot={dot}>
          <ItemIcon icon={icon} />
        </GlassBadge>
      </span>
      <span className="lg-actionbar__text">{children ?? text}</span>
    </Tag>
  )
}
