import type { CSSProperties, ReactNode } from 'react'
import { cx } from '../util'

export interface GlassLinkPreviewProps {
  url: string
  title?: ReactNode
  /** Image URL of the page's preview image. */
  image?: string
  /** The site's icon: an image URL or a node. */
  icon?: string | ReactNode
  /** `large` shows the image; `compact` is one row. Defaults to `large` when there is an image. */
  size?: 'large' | 'compact'
  /** Background colour. The text turns white on it. */
  tint?: string
  /** Opens the link in a new tab. */
  newTab?: boolean
  className?: string
}

function domainOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/**
 * A rich link preview, as LPLinkView draws one: the page's image, its title
 * and its domain. Without an `image`, or with `size="compact"`, it is one row
 * with the icon at the trailing edge. It is a link that opens in a new tab.
 */
export function GlassLinkPreview({ url, title, image, icon, size, tint, newTab = true, className }: GlassLinkPreviewProps) {
  const domain = domainOf(url)
  const large = (size ?? (image ? 'large' : 'compact')) === 'large'
  return (
    <a
      className={cx('lg-link', large ? 'lg-link--large' : 'lg-link--compact', tint && 'is-tinted', className)}
      href={url}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
      style={tint ? ({ '--lg-link-bg': tint } as CSSProperties) : undefined}
    >
      {large && image && (
        <span className="lg-link__image">
          <img src={image} alt="" loading="lazy" />
        </span>
      )}
      <span className="lg-link__footer">
        <span className="lg-link__text">
          <span className="lg-link__title">{title ?? domain}</span>
          <span className="lg-link__domain">{domain}</span>
        </span>
        {icon != null && (
          <span className="lg-link__icon" aria-hidden="true">
            {typeof icon === 'string' ? <img src={icon} alt="" /> : (icon as ReactNode)}
          </span>
        )}
      </span>
    </a>
  )
}
