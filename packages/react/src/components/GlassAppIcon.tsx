import { useContext, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from 'react'
import { AppIconContext } from '../context'
import { useGlass, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassAppIconProps {
  /** The app name, under the icon. It is also the accessible name. */
  label?: string
  /** The picture of the icon. */
  src?: string
  /** A count, or a short text, in a red badge. 0 and '' show no badge. */
  badge?: number | string
  /** `clear`: glass with a light glyph. */
  appearance?: 'default' | 'clear'
  href?: string
  target?: string
  onClick?: (e: MouseEvent<HTMLElement>) => void
  className?: string
  style?: CSSProperties
  /** The picture, when there is no `src`: such as an icon or a letter on a white square. */
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * A Home Screen app icon: a rounded square picture with the name under it.
 * With `href` or `onClick`, it is a link or a button, and it darkens while
 * pressed. `badge` shows a red count. `appearance="clear"` draws the icon as
 * clear glass with a light glyph, as the iOS 26 clear icon style.
 * Set `--lg-app-icon` to change the size (62 px).
 *
 * In a GlassDock the name is hidden. In a GlassFolder the icon also shows,
 * small, on the closed folder.
 */
export function GlassAppIcon({ label, src, badge, appearance = 'default', href, target, onClick, className, style, children, ref }: GlassAppIconProps) {
  const where = useContext(AppIconContext)
  const clear = appearance === 'clear'
  const glass = useGlass({ material: 'clear' }, clear && where !== 'mini')
  const { pressed, handlers } = usePress()
  const clickable = !!href || !!onClick
  const showBadge = badge !== undefined && badge !== 0 && badge !== ''
  // The accessible name, with the badge: "Messages, 3".
  const name = showBadge && label ? `${label}, ${badge}` : undefined
  const picture = src ? <img src={src} alt="" draggable={false} /> : children

  if (where === 'mini') return <span className={cx('lg-folder__mini', clear && 'lg-appicon--clear')}>{picture}</span>

  const Tag = href ? 'a' : clickable ? 'button' : 'div'
  return (
    <Tag
      ref={ref as Ref<never>}
      className={cx('lg-appicon', `lg-appicon--${appearance}`, clickable && 'is-clickable', pressed && clickable && 'is-pressed', className)}
      style={style}
      href={href}
      target={href ? target : undefined}
      type={!href && clickable ? 'button' : undefined}
      aria-label={where === 'dock' ? (name ?? label) : name}
      role={!clickable && where === 'dock' ? 'img' : undefined}
      onClick={onClick}
      {...(clickable ? handlers : {})}
    >
      <span ref={glass} className={cx('lg-appicon__tile', clear && 'lg-glass')} aria-hidden="true">
        {picture}
      </span>
      {showBadge && (
        <span className="lg-appicon__badge" aria-hidden="true">
          {badge}
        </span>
      )}
      {label && where !== 'dock' && <span className="lg-appicon__label">{label}</span>}
    </Tag>
  )
}

export interface GlassDockProps {
  /** `regular` glass, or `clear` glass that shows more of the wallpaper. */
  material?: 'regular' | 'clear'
  /** The accessible name of the Dock. */
  label?: string
  className?: string
  style?: CSSProperties
  /** GlassAppIcon (or GlassFolder) elements. */
  children?: ReactNode
}

/**
 * The Home Screen Dock: one glass row of app icons, without their names.
 * Place it at the bottom of the Home Screen yourself, for example 16 px from
 * the edges. Set `--lg-dock-gap` to change the space between the icons (24 px).
 */
export function GlassDock({ material = 'regular', label = 'Dock', className, style, children }: GlassDockProps) {
  const glass = useGlass({ material })
  return (
    <div ref={glass} className={cx('lg-glass lg-dock', material === 'clear' && 'lg-m-clear', className)} style={style} role="group" aria-label={label}>
      <AppIconContext value="dock">{children}</AppIconContext>
    </div>
  )
}
