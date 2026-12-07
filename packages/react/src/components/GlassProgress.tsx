import type { CSSProperties } from 'react'
import { cx } from '../util'

export interface GlassProgressProps {
  /** Completed amount, from 0 to `total`. Leave it out for the spinner. */
  value?: number | null
  total?: number
  /** Colour of the bar's fill. Any CSS colour. */
  tint?: string
  /** Spinner size. */
  size?: 'md' | 'lg'
  /** Accessible name, such as "Downloading". */
  label?: string
  className?: string
}

const SPOKES = 8

/**
 * The iOS ProgressView. With a `value` it is a thin bar. Without a value the
 * work has no known end, so it is the spinning activity indicator.
 */
export function GlassProgress({ value = null, total = 1, tint, size = 'md', label, className }: GlassProgressProps) {
  const determinate = value !== null && value !== undefined && Number.isFinite(value)
  if (determinate) {
    const fraction = Math.min(1, Math.max(0, value / (total || 1)))
    return (
      <div
        className={cx('lg-progress', className)}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        style={{ '--lg-f': fraction, '--lg-tint': tint } as CSSProperties}
      >
        <span className="lg-progress__fill" />
      </div>
    )
  }
  return (
    <span className={cx('lg-spinner', `lg-spinner--${size}`, className)} role="progressbar" aria-label={label ?? 'Loading'}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {Array.from({ length: SPOKES }, (_, k) => (
          <line key={k} x1="12" y1="2.6" x2="12" y2="7.4" transform={`rotate(${k * (360 / SPOKES)} 12 12)`} style={{ animationDelay: `${(k - SPOKES) / SPOKES}s` }} />
        ))}
      </svg>
    </span>
  )
}
