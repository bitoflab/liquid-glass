import { useEffect, useState, type CSSProperties, type HTMLAttributes } from 'react'
import { STATUS_BAR_LABELS, batteryPercent, batteryState, clockTime, msToNextMinute, signalBars, statusBarSummary, type StatusBarLabels } from '@bitoflab/liquid-glass-core'
import { cx } from '../util'

export interface GlassStatusBarProps extends HTMLAttributes<HTMLDivElement> {
  /** A fixed time: a date, a timestamp, or a text such as "9:41". Without it, the time follows the time of day. */
  time?: Date | number | string
  /** The locale of the time, such as `en-GB`. Defaults to the browser locale. */
  locale?: string
  /** Overrides the 12- or 24-hour clock of the locale. */
  hour12?: boolean
  /** Cellular bars, 0–4. `null` hides them. */
  cellular?: number | null
  /** Wi-Fi bars, 0–3. `null` hides Wi-Fi. */
  wifi?: number | null
  /** The battery level, 0–1. */
  battery?: number
  /** The battery is charging: it is green, with a bolt. */
  charging?: boolean
  /** Low Power Mode: the battery is yellow. */
  lowPower?: boolean
  /** Shows the battery level as a number in the battery. */
  percent?: boolean
  /** The colour of the content. `light` is white, for a dark background. `dark` is black. `auto` follows the theme. */
  content?: 'auto' | 'light' | 'dark'
  /** Leaves a space in the middle for the Dynamic Island. */
  island?: boolean
  labels?: Partial<StatusBarLabels>
}

const BARS = [1, 2, 3, 4]

/**
 * The iOS status bar: the time at the leading edge, and the cellular bars,
 * Wi-Fi and battery at the trailing edge. It is decoration: screen readers
 * get one summary text, and the icons are hidden from them.
 */
export function GlassStatusBar({
  time,
  locale,
  hour12,
  cellular = 4,
  wifi = 3,
  battery = 1,
  charging = false,
  lowPower = false,
  percent = false,
  content = 'auto',
  island = false,
  labels,
  className,
  ...rest
}: GlassStatusBarProps) {
  const text: StatusBarLabels = { ...STATUS_BAR_LABELS, ...labels }
  // The clock changes at each full minute, unless `time` is set.
  const [now, setNow] = useState(() => Date.now())
  const fixed = time !== undefined
  useEffect(() => {
    if (fixed) return
    let id = 0
    const schedule = () => {
      const t = Date.now()
      setNow(t)
      id = window.setTimeout(schedule, msToNextMinute(t))
    }
    schedule()
    return () => clearTimeout(id)
  }, [fixed])

  const clock = typeof time === 'string' ? time : clockTime(new Date(time ?? now), locale, hour12, false)
  const bars = cellular === null ? null : signalBars(cellular, 4)
  const waves = wifi === null ? null : signalBars(wifi, 3)
  const level = batteryPercent(battery)
  const state = batteryState(battery, charging, lowPower)
  const summary = statusBarSummary({ time: clock, cellular, wifi, battery, charging, lowPower }, text)

  return (
    <div {...rest} className={cx('lg-statusbar', `lg-statusbar--${content}`, island && 'has-island', className)} role="img" aria-label={summary}>
      <span className="lg-statusbar__lead" aria-hidden="true">
        <span className="lg-statusbar__time">{clock}</span>
      </span>
      {island && <span className="lg-statusbar__island" aria-hidden="true" />}
      <span className="lg-statusbar__trail" aria-hidden="true">
        {bars !== null && (
          <svg className="lg-statusbar__cellular" viewBox="0 0 18 12" width="18" height="12" aria-hidden="true">
            {BARS.map((i) => (
              <rect key={i} className={cx(i > bars && 'is-off')} x={(i - 1) * 5} y={12 - (3.5 + i * 2.1)} width="3" height={3.5 + i * 2.1} rx="1" />
            ))}
          </svg>
        )}
        {waves !== null && (
          <svg className="lg-statusbar__wifi" viewBox="0 0 17 12" width="17" height="12" aria-hidden="true">
            <path className={cx(waves < 1 && 'is-off')} d="M8.5 11.6 6.1 9.1a3.4 3.4 0 0 1 4.8 0Z" />
            <path className={cx(waves < 2 && 'is-off')} d="M3.13 6.13a7.6 7.6 0 0 1 10.74 0l-2.05 2.05a4.7 4.7 0 0 0-6.64 0Z" />
            <path className={cx(waves < 3 && 'is-off')} d="M.16 3.16a11.8 11.8 0 0 1 16.68 0l-2.05 2.05a8.9 8.9 0 0 0-12.58 0Z" />
          </svg>
        )}
        <span className={cx('lg-statusbar__battery', `is-${state}`)} style={{ '--lg-battery': level / 100 } as CSSProperties}>
          <span className="lg-statusbar__level" />
          {percent ? (
            <span className="lg-statusbar__percent">{level}</span>
          ) : (
            charging && (
              <svg className="lg-statusbar__bolt" viewBox="0 0 10 14" width="8" height="11" aria-hidden="true">
                <path d="M6 0 0 8h4l-1 6 6-8H5Z" />
              </svg>
            )
          )}
        </span>
      </span>
    </div>
  )
}
