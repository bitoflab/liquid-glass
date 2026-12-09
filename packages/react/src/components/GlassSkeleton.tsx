import { useEffect, useRef, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { SKELETON_LABELS, attachRedact, cssLength, skeletonRowWidth, type SkeletonLabels } from '@bitoflab/liquid-glass-core'
import { IconPhoto } from '../icons'
import { cx } from '../util'

export interface GlassSkeletonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Shows the placeholder. False shows the content. */
  loading?: boolean
  /** The number of paragraph rows. */
  rows?: number
  /** The width of the rows: one width for all rows, or a list with one width per row. A number is in px. */
  rowWidth?: number | string | (number | string)[]
  /** Shows a title bar over the rows. */
  title?: boolean
  titleWidth?: number | string
  /** Shows an avatar before the title and the rows. */
  avatar?: boolean
  avatarShape?: 'round' | 'square'
  avatarSize?: number | string
  /** Shows an image block over the other bars. */
  image?: boolean
  /** The width and the height of the image block. Default: the full width, 16:9. */
  imageSize?: number | string
  /** A shimmer moves over the bars. It stops with reduced motion. */
  animate?: boolean
  /** Fully round bars. */
  round?: boolean
  /** Redacts the children in place: their lines of text show as bars. */
  redact?: boolean
  labels?: Partial<SkeletonLabels>
  /** A placeholder of your own, in place of the bars. Give its parts the class `lg-skeleton__bar`. */
  template?: ReactNode
  /** The content. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * Placeholder bars while content loads, as SwiftUI
 * `.redacted(reason: .placeholder)`. While `loading` is true, the skeleton
 * shows an image block, an avatar, a title bar and paragraph rows. When
 * `loading` turns false, the children show with a short fade.
 *
 * With `redact`, the children stay in place and each line of their text
 * shows as a rounded bar. Pictures and form controls show as blocks.
 */
export function GlassSkeleton({
  loading = true,
  rows = 0,
  rowWidth = '100%',
  title = false,
  titleWidth = '40%',
  avatar = false,
  avatarShape = 'round',
  avatarSize = 40,
  image = false,
  imageSize,
  animate = true,
  round = false,
  redact = false,
  labels,
  template,
  children,
  className,
  ...rest
}: GlassSkeletonProps) {
  const text: SkeletonLabels = { ...SKELETON_LABELS, ...labels }
  const content = useRef<HTMLDivElement | null>(null)
  const layer = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!redact || !loading || !content.current || !layer.current) return
    return attachRedact(content.current, layer.current)
  }, [redact, loading])

  let body: ReactNode
  if (redact)
    body = (
      <>
        <div ref={content} className="lg-skeleton__content" aria-hidden={loading || undefined} inert={loading}>
          {children}
        </div>
        {loading && <div ref={layer} className="lg-skeleton__redaction" aria-hidden="true" />}
      </>
    )
  else if (loading)
    body = (
      <div className="lg-skeleton__placeholder" aria-hidden="true">
        {template ?? (
          <>
            {image && (
              <span
                className={cx('lg-skeleton__bar lg-skeleton__image', imageSize !== undefined && 'is-sized')}
                style={imageSize === undefined ? undefined : { width: cssLength(imageSize), height: cssLength(imageSize) }}
              >
                <IconPhoto />
              </span>
            )}
            {(avatar || title || rows > 0) && (
              <div className="lg-skeleton__body">
                {avatar && <span className={cx('lg-skeleton__bar lg-skeleton__avatar', `is-${avatarShape}`)} style={{ width: cssLength(avatarSize), height: cssLength(avatarSize) }} />}
                {(title || rows > 0) && (
                  <div className="lg-skeleton__lines">
                    {title && <span className="lg-skeleton__bar lg-skeleton__title" style={{ width: cssLength(titleWidth) }} />}
                    {Array.from({ length: rows }, (_, i) => (
                      <span key={i} className="lg-skeleton__bar lg-skeleton__row" style={{ width: skeletonRowWidth(rowWidth, i, rows) }} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    )
  else body = <div className="lg-skeleton__content">{children}</div>

  return (
    <div
      {...rest}
      className={cx('lg-skeleton', loading && 'is-loading', animate && 'is-animated', round && 'is-round', redact && 'lg-skeleton--redact', className)}
      aria-busy={loading}
    >
      {body}
      {loading && <span className="lg-skeleton__status">{text.loading}</span>}
    </div>
  )
}
