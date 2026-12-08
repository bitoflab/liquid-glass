import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { dayOnly, monthCells, monthNames, sameDay, weekdayNames, weekStart } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { IconChevronLeft, IconChevronRight } from '../icons'
import { cx } from '../util'
import { GlassDatePicker } from './GlassDatePicker'
import { GlassPicker } from './GlassPicker'

export interface GlassCalendarProps {
  /** The selected day (one date). */
  value?: Date | null
  defaultValue?: Date | null
  onChange?: (value: Date) => void
  /** The selected days (with `multiple`). */
  dates?: Date[]
  defaultDates?: Date[]
  onDatesChange?: (dates: Date[]) => void
  /** Picks several days into `dates`. */
  multiple?: boolean
  /** Adds a Time row with a time pill (one date only). */
  time?: boolean
  min?: Date
  max?: Date
  /** BCP 47 locale for names and order. Defaults to the browser's. */
  locale?: string
  /** First day of the week, 0 = Sunday. Defaults to the locale's. */
  firstDay?: number
  /** Minutes between the time wheel's choices. */
  minuteStep?: number
  /** Draws the glass behind the calendar. */
  background?: boolean
  timeLabel?: string
  disabled?: boolean
  label?: string
  className?: string
}

const NO_DATES: Date[] = []

/**
 * The graphical date picker, inline: a month grid on glass. The title opens
 * month and year wheels. With `multiple` it picks several days, as
 * MultiDatePicker, into `dates`. Else `value` holds one date, and `time` adds
 * a Time row.
 */
export function GlassCalendar({
  value,
  defaultValue = null,
  onChange,
  dates,
  defaultDates = NO_DATES,
  onDatesChange,
  multiple = false,
  time = false,
  min,
  max,
  locale,
  firstDay,
  minuteStep = 1,
  background = true,
  timeLabel = 'Time',
  disabled = false,
  label,
  className,
}: GlassCalendarProps) {
  const [selected, setSelected] = useControllable<Date | null>(value, defaultValue, onChange as (v: Date | null) => void)
  const [picked, setPicked] = useControllable(dates, defaultDates, onDatesChange)
  const el = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'thick' }, background)
  const refs = useMergeRefs<HTMLDivElement>(el, glass)

  const start = weekStart(locale, firstDay)
  const weekdays = useMemo(() => weekdayNames(locale, start), [locale, start])
  const months = useMemo(() => monthNames(locale).map((label, value) => ({ label, value })), [locale])
  const fmtMonth = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }), [locale])
  const fmtDay = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }), [locale])

  const [view, setView] = useState(() => {
    const d = (multiple ? picked[0] : selected) ?? new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [wheels, setWheels] = useState(false)
  const [focusDay, setFocusDay] = useState<number | null>(null)
  const [today] = useState(() => new Date())
  const cells = monthCells(view.y, view.m, start, min, max)

  // Show the month of a date set from outside.
  const selTime = selected?.getTime()
  useEffect(() => {
    if (selected && !multiple) setView({ y: selected.getFullYear(), m: selected.getMonth() })
  }, [selTime, multiple])

  const years = useMemo(() => {
    const lo = min?.getFullYear() ?? view.y - 100
    const hi = max?.getFullYear() ?? view.y + 100
    return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
    // The range follows the year only while the wheels are closed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max, wheels])

  const show = (y: number, m: number) => {
    setView({ y, m })
    setFocusDay(null)
  }
  const shift = (n: number) => {
    const d = new Date(view.y, view.m + n, 1)
    show(d.getFullYear(), d.getMonth())
  }
  const isSelected = (d: Date) => (multiple ? picked.some((x) => sameDay(x, d)) : !!selected && sameDay(selected, d))

  const choose = (date: Date) => {
    if (disabled) return
    if (multiple) {
      const has = picked.some((x) => sameDay(x, date))
      setPicked(has ? picked.filter((x) => !sameDay(x, date)) : [...picked, date].sort((a, b) => a.getTime() - b.getTime()))
      return
    }
    const v = selected ? new Date(selected) : new Date(date)
    v.setFullYear(date.getFullYear(), date.getMonth(), date.getDate())
    // The kept time of day can fall outside a min or max that has a time.
    setSelected(min && v < min ? new Date(min) : max && v > max ? new Date(max) : v)
  }

  // Keyboard: arrows move between days, the month follows.
  const sel = cells.find((c) => c && !c.disabled && isSelected(c.date))
  const now = cells.find((c) => c && !c.disabled && sameDay(c.date, today))
  const any = cells.find((c) => c && !c.disabled)
  const tabDay = focusDay ?? (sel ?? now ?? any)?.day ?? 1
  const pendingFocus = useRef<number | null>(null)
  useEffect(() => {
    if (pendingFocus.current == null) return
    el.current?.querySelector<HTMLElement>(`[data-day="${pendingFocus.current}"]`)?.focus()
    pendingFocus.current = null
  })
  const onKey = (e: KeyboardEvent, date: Date) => {
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key]
    if (!step) return
    e.preventDefault()
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + step)
    if ((min && dayOnly(next) < dayOnly(min)) || (max && dayOnly(next) > dayOnly(max))) return
    setView({ y: next.getFullYear(), m: next.getMonth() })
    setFocusDay(next.getDate())
    pendingFocus.current = next.getDate()
  }

  // The time pill changes only the time of the selected day (today when none).
  const timeValue = selected ?? new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9, 0)

  return (
    <div
      ref={refs}
      className={cx('lg-calendar lg-calendar--inline', background && 'lg-glass', multiple && 'is-multiple', disabled && 'is-disabled', wheels && 'is-wheels', className)}
      role="group"
      aria-label={label}
    >
      <div className="lg-calendar__head">
        <button type="button" className="lg-calendar__title lg-calendar__title--button" aria-expanded={wheels} disabled={disabled} onClick={() => setWheels(!wheels)}>
          <span aria-live="polite">{fmtMonth.format(new Date(view.y, view.m, 1))}</span>
          <IconChevronRight className="lg-calendar__chevron" />
        </button>
        {!wheels && (
          <>
            <button type="button" className="lg-calendar__nav" aria-label="Previous month" disabled={disabled} onClick={() => shift(-1)}>
              <IconChevronLeft />
            </button>
            <button type="button" className="lg-calendar__nav" aria-label="Next month" disabled={disabled} onClick={() => shift(1)}>
              <IconChevronRight />
            </button>
          </>
        )}
      </div>
      {wheels ? (
        <div className="lg-calendar__wheels">
          <span className="lg-picker__band" aria-hidden="true" />
          <GlassPicker value={view.m} onChange={(m) => show(view.y, Number(m))} options={months} band={false} label="Month" />
          <GlassPicker value={view.y} onChange={(y) => show(Number(y), view.m)} options={years} band={false} label="Year" />
        </div>
      ) : (
        <div className="lg-calendar__grid" role="grid">
          {weekdays.map((w) => (
            <span key={w} className="lg-calendar__weekday" role="columnheader">
              {w}
            </span>
          ))}
          {cells.map((c, i) =>
            !c ? (
              <span key={i} />
            ) : (
              <button
                key={i}
                type="button"
                className={cx('lg-calendar__day', isSelected(c.date) && 'is-selected', sameDay(c.date, today) && 'is-today')}
                data-day={c.day}
                tabIndex={c.day === tabDay ? 0 : -1}
                disabled={c.disabled || disabled}
                aria-label={fmtDay.format(c.date)}
                aria-pressed={isSelected(c.date)}
                aria-current={sameDay(c.date, today) ? 'date' : undefined}
                onClick={() => choose(c.date)}
                onKeyDown={(e) => onKey(e, c.date)}
              >
                {c.day}
              </button>
            ),
          )}
        </div>
      )}
      {time && !multiple && (
        <div className="lg-calendar__time">
          <span>{timeLabel}</span>
          <GlassDatePicker value={timeValue} onChange={setSelected} mode="time" locale={locale} minuteStep={minuteStep} min={min} max={max} disabled={disabled} label={timeLabel} />
        </div>
      )}
    </div>
  )
}
