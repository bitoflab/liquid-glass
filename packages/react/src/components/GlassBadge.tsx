import { useRef, type CSSProperties, type ReactNode } from 'react'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassBadgeProps {
  value?: number | string | null
  /** Counts above this show as "max+". */
  max?: number
  /** A small dot with no text. */
  dot?: boolean
  showZero?: boolean
  /** Badge colour. Any CSS colour. */
  tint?: string
  /** Accessible text. Defaults to the value. */
  label?: string
  /** Content the badge sits on, at its top-right corner. */
  children?: ReactNode
  className?: string
}

/**
 * A red count, as on an iOS app icon or tab. Alone it sits in the text flow.
 * Around other content (`children`) it sits on the top-right corner.
 * A count of 0 or an empty value hides the badge, unless `showZero` is set.
 */
export function GlassBadge({ value = null, max = 99, dot = false, showZero = false, tint, label, children, className }: GlassBadgeProps) {
  const text = typeof value === 'number' ? (value > max ? `${max}+` : String(value)) : (value ?? '')
  const shown = dot ? true : value === 0 || value === '0' ? showZero : text !== ''
  const p = usePresence<HTMLSpanElement>(shown, 'lg-badge')
  // While it leaves, the badge keeps the text it had.
  const last = useRef(text)
  if (shown) last.current = text
  const wraps = children != null && children !== false
  const style = { '--lg-tint': tint } as CSSProperties

  const badge = p.mounted && (
    <span
      ref={p.ref}
      className={cx('lg-badge', wraps && 'lg-badge--corner', dot && 'lg-badge--dot', p.className, !wraps && className)}
      style={style}
      aria-label={wraps ? (label ?? (dot ? undefined : text)) : label}
      aria-hidden={wraps && dot && !label ? true : undefined}
      role="status"
    >
      {dot ? '' : last.current}
    </span>
  )
  if (!wraps) return badge || null
  return (
    <span className={cx('lg-badge-anchor', className)}>
      {children}
      {badge}
    </span>
  )
}
