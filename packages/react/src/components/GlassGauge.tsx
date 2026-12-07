import type { CSSProperties, ReactNode } from 'react'
import { cx } from '../util'

export interface GlassGaugeProps {
  value: number
  min?: number
  max?: number
  variant?: 'circular' | 'capacity' | 'linear'
  /** Colour of the ring or the fill. Any CSS colour. */
  tint?: string
  /** Accessible name, when `children` holds no text. */
  label?: string
  /** The current value as it shows ("70"). */
  valueLabel?: ReactNode
  /** The label ("CPU"). */
  children?: ReactNode
  className?: string
}

// The open ring runs clockwise from 7:30 to 4:30, through 12.
const R = 26
const C = 32
const START = 225
const SWEEP = 270
function at(deg: number) {
  const a = (deg * Math.PI) / 180
  return { x: C + R * Math.sin(a), y: C - R * Math.cos(a) }
}
const OPEN = (() => {
  const a = at(START)
  const b = at(START + SWEEP)
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} A${R} ${R} 0 1 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`
})()

/**
 * The iOS Gauge: a value inside a range.
 * - `circular`: an open ring with a marker, the value in the middle and the
 *   label in the opening (accessoryCircular).
 * - `capacity`: a closed ring that fills up to the value (accessoryCircularCapacity).
 * - `linear`: the label above a bar that fills up to the value (linearCapacity).
 */
export function GlassGauge({ value, min = 0, max = 1, variant = 'circular', tint, label, valueLabel, children, className }: GlassGaugeProps) {
  const span = max - min
  const fraction = span > 0 ? Math.min(1, Math.max(0, (value - min) / span)) : 0
  const marker = at(START + SWEEP * fraction)
  return (
    <div
      className={cx('lg-gauge', `lg-gauge--${variant}`, className)}
      role="meter"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      style={{ '--lg-f': fraction, '--lg-tint': tint } as CSSProperties}
    >
      {variant === 'linear' ? (
        <>
          {(children != null || valueLabel != null) && (
            <div className="lg-gauge__head">
              <span className="lg-gauge__label">{children}</span>
              {valueLabel != null && <span className="lg-gauge__value">{valueLabel}</span>}
            </div>
          )}
          <div className="lg-progress lg-gauge__bar">
            <span className="lg-progress__fill" />
          </div>
        </>
      ) : (
        <>
          <svg className="lg-gauge__ring" viewBox="0 0 64 64" aria-hidden="true">
            {variant === 'circular' ? (
              <>
                <path className="lg-gauge__track" d={OPEN} />
                <circle className="lg-gauge__marker" cx={marker.x} cy={marker.y} r="3.4" />
              </>
            ) : (
              <>
                <circle className="lg-gauge__track" cx={C} cy={C} r={R} />
                <circle className="lg-gauge__fill" cx={C} cy={C} r={R} pathLength={100} strokeDasharray={`${fraction * 100} 100`} transform={`rotate(-90 ${C} ${C})`} />
              </>
            )}
          </svg>
          <span className="lg-gauge__value">{valueLabel}</span>
          <span className="lg-gauge__label">{children}</span>
        </>
      )}
    </div>
  )
}
