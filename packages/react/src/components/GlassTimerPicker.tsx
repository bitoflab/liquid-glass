import { useEffect, type CSSProperties } from 'react'
import { unitLabel } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { cx } from '../util'
import { GlassPicker } from './GlassPicker'

export interface GlassTimerPickerProps {
  /** The duration, in seconds. */
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  /** Adds a seconds wheel. */
  seconds?: boolean
  /** The highest hour on the hours wheel. */
  maxHours?: number
  /** Minutes between the minute wheel's choices. */
  minuteStep?: number
  /** Seconds between the second wheel's choices. */
  secondStep?: number
  /** BCP 47 locale for the unit names. Defaults to the browser's. */
  locale?: string
  /** Draws the glass behind the wheels. */
  background?: boolean
  disabled?: boolean
  label?: string
  className?: string
}

const range = (n: number, step: number) => Array.from({ length: Math.ceil(n / step) }, (_, i) => i * step)
type Unit = 'hour' | 'minute' | 'second'
// Room for the longest unit name, so the numbers do not move when it changes.
const room = (unit: Unit, locale: string | undefined, long = false) => Math.max(unitLabel(unit, 1, locale, long).length, unitLabel(unit, 5, locale, long).length)

/**
 * The countdown timer wheels: hours and minutes, and seconds with `seconds`.
 * The unit names sit beside the selected row, as on iOS.
 */
export function GlassTimerPicker({
  value,
  defaultValue = 0,
  onChange,
  seconds = false,
  maxHours = 23,
  minuteStep = 1,
  secondStep = 1,
  locale,
  background = true,
  disabled = false,
  label,
  className,
}: GlassTimerPickerProps) {
  const [duration, setDuration] = useControllable(value, defaultValue, onChange)
  const glass = useGlass({ material: 'thick' }, background)

  // What the wheels show: hours up to maxHours, minutes and seconds on their steps.
  const total = Math.max(0, Math.round(duration || 0))
  const h = Math.min(maxHours, Math.floor(total / 3600))
  const m = Math.floor((total % 3600) / 60)
  const mv = m - (m % minuteStep)
  const sv = seconds ? (total % 60) - ((total % 60) % secondStep) : 0
  const set = (nh: number, nm: number, ns: number) => setDuration(nh * 3600 + nm * 60 + ns)
  // A value that the wheels cannot show changes to the value they show.
  const shown = h * 3600 + mv * 60 + sv
  useEffect(() => {
    if (shown !== duration) setDuration(shown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, duration])

  const cols: { unit: Unit; value: number; options: number[]; long?: boolean; change: (v: number) => void }[] = [
    { unit: 'hour', value: h, options: range(maxHours + 1, 1), long: true, change: (v) => set(v, mv, sv) },
    { unit: 'minute', value: mv, options: range(60, minuteStep), change: (v) => set(h, v, sv) },
    ...(seconds ? [{ unit: 'second' as const, value: sv, options: range(60, secondStep), change: (v: number) => set(h, mv, v) }] : []),
  ]

  return (
    <div ref={glass} className={cx('lg-timer', background && 'lg-glass', disabled && 'is-disabled', className)} role="group" aria-label={label ?? 'Duration'}>
      <span className="lg-picker__band" aria-hidden="true" />
      {cols.map((c) => {
        const name = unitLabel(c.unit, c.value, locale, c.long)
        return (
          <div key={c.unit} className="lg-timer__col" style={{ '--lg-unit-n': room(c.unit, locale, c.long) } as CSSProperties}>
            <GlassPicker value={c.value} onChange={(v) => c.change(Number(v))} options={c.options} rows={7} rowHeight={32} band={false} disabled={disabled} label={name} />
            <span className="lg-timer__unit" aria-hidden="true">
              {name}
            </span>
          </div>
        )
      })}
    </div>
  )
}
