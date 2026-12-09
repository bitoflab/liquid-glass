import { useMemo, useRef, useState } from 'react'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../form'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { IconChevronLeft, IconChevronRight } from '../icons'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassPicker } from './GlassPicker'

export interface GlassDatePickerProps {
  value?: Date
  defaultValue?: Date
  onChange?: (value: Date) => void
  mode?: 'date' | 'time' | 'datetime'
  min?: Date
  max?: Date
  /** BCP 47 locale for names and order. Defaults to the browser's. */
  locale?: string
  /** First day of the week, 0 = Sunday. Defaults to the locale's. */
  firstDay?: number
  /** Minutes between the wheel's choices. */
  minuteStep?: number
  disabled?: boolean
  label?: string
  /** The key of the value in a GlassForm. */
  name?: string
  /** The rules that a GlassForm checks. */
  rules?: FormRule[]
  className?: string
}

const pad2 = (n: number) => String(n).padStart(2, '0')
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const dayOnly = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

function weekStartOf(locale: string | undefined, firstDay: number | undefined) {
  if (firstDay !== undefined) return firstDay
  try {
    const loc = new Intl.Locale(locale ?? navigator.language) as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } }
    const info = loc.getWeekInfo?.() ?? loc.weekInfo
    if (info) return info.firstDay % 7
  } catch {
    /* older browsers */
  }
  return 0
}

/**
 * The compact iOS DatePicker: a date pill and a time pill. The date pill opens
 * a calendar, the time pill opens hour and minute wheels, both on glass.
 */
export function GlassDatePicker({ value, defaultValue, onChange, mode = 'datetime', min, max, locale, firstDay, minuteStep = 1, disabled = false, label, name, rules, className }: GlassDatePickerProps) {
  const [initial] = useState(() => defaultValue ?? new Date())
  const [date, setDate] = useControllable(value, initial, onChange)
  const group = useRef<HTMLDivElement | null>(null)
  // The value changes in the panel: a change checks the field, not a blur.
  const field = useFormField({ name, rules, value: date, el: () => group.current, focus: () => group.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }) })
  const { overlay } = useSurface()
  const [which, setWhich] = useState<'date' | 'time' | null>(null)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLElement | null>(null)
  const dateBtn = useRef<HTMLButtonElement | null>(null)
  const timeBtn = useRef<HTMLButtonElement | null>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(open, 'lg-grow')
  // The panel keeps its content while it leaves.
  const kind = useRef(which)
  if (which) kind.current = which
  const close = () => {
    setOpen(false)
    setWhich(null)
  }
  const { style } = useAnchored(open, close, trigger, panel, overlay, 'auto', 8)
  const glass = useGlass({ material: 'thick' })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref, setPanel)
  const [view, setView] = useState({ y: date.getFullYear(), m: date.getMonth() })

  function show(kind: 'date' | 'time') {
    if (disabled) return
    if (open && which === kind) return close()
    setOpen(false)
    // After the close has been handled, open again next to the pressed pill.
    queueMicrotask(() => {
      trigger.current = kind === 'date' ? dateBtn.current : timeBtn.current
      setWhich(kind)
      setView({ y: date.getFullYear(), m: date.getMonth() })
      setOpen(true)
    })
  }

  // ————— Formatting —————
  const fmt = useMemo(() => {
    const c = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle
    const hour12 = c === 'h12' || c === 'h11'
    return {
      hour12,
      date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
      // 24-hour clocks show two-digit hours (03:33), as iOS does.
      time: new Intl.DateTimeFormat(locale, { hour: hour12 ? 'numeric' : '2-digit', minute: '2-digit' }),
      month: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
      day: new Intl.DateTimeFormat(locale, { dateStyle: 'full' }),
    }
  }, [locale])
  const weekStart = useMemo(() => weekStartOf(locale, firstDay), [locale, firstDay])

  // ————— Calendar —————
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2026, 1, 1 + ((weekStart + i) % 7)) // 1 Feb 2026 is a Sunday
    return fmt.weekday.format(d).replace('.', '').toUpperCase()
  })
  const first = new Date(view.y, view.m, 1)
  const lead = (first.getDay() - weekStart + 7) % 7
  const count = new Date(view.y, view.m + 1, 0).getDate()
  const cells: ({ day: number; date: Date; disabled: boolean } | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= count; d++) {
    const c = new Date(view.y, view.m, d)
    const t = dayOnly(c)
    cells.push({ day: d, date: c, disabled: (!!min && t < dayOnly(min)) || (!!max && t > dayOnly(max)) })
  }
  const today = new Date()
  const shift = (n: number) => {
    const d = new Date(view.y, view.m + n, 1)
    setView({ y: d.getFullYear(), m: d.getMonth() })
  }
  const clamp = (d: Date) => (min && d < min ? new Date(min) : max && d > max ? new Date(max) : d)
  function choose(c: Date) {
    const v = new Date(date)
    v.setFullYear(c.getFullYear(), c.getMonth(), c.getDate())
    setDate(clamp(v))
  }

  // ————— Time wheels —————
  const hours = fmt.hour12 ? Array.from({ length: 12 }, (_, i) => ({ label: String(i + 1), value: i + 1 })) : Array.from({ length: 24 }, (_, i) => ({ label: pad2(i), value: i }))
  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => ({ label: pad2(i * minuteStep), value: i * minuteStep }))
  const periods = useMemo(() => {
    const f = new Intl.DateTimeFormat(locale, { hour: 'numeric', hour12: true })
    const part = (h: number) => f.formatToParts(new Date(2026, 0, 1, h)).find((x) => x.type === 'dayPeriod')?.value ?? (h < 12 ? 'AM' : 'PM')
    return [
      { label: part(9), value: 0 },
      { label: part(15), value: 12 },
    ]
  }, [locale])
  const period = date.getHours() >= 12 ? 12 : 0
  const hour = fmt.hour12 ? date.getHours() % 12 || 12 : date.getHours()
  const minute = date.getMinutes() - (date.getMinutes() % minuteStep)
  function setTime(h: number, m: number) {
    const v = new Date(date)
    v.setHours(h, m)
    setDate(clamp(v))
  }

  return (
    <>
      <div ref={group} className={cx('lg-datepicker', disabled && 'is-disabled', className)} role="group" aria-label={label} {...field.aria}>
        {mode !== 'time' && (
          <button ref={dateBtn} type="button" className={cx('lg-datepicker__pill', which === 'date' && 'is-open')} disabled={disabled} aria-expanded={which === 'date'} onClick={() => show('date')}>
            {fmt.date.format(date)}
          </button>
        )}
        {mode !== 'date' && (
          <button ref={timeBtn} type="button" className={cx('lg-datepicker__pill', which === 'time' && 'is-open')} disabled={disabled} aria-expanded={which === 'time'} onClick={() => show('time')}>
            {fmt.time.format(date)}
          </button>
        )}
      </div>
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div ref={refs} className={cx('lg-glass lg-datepicker__panel', `is-${kind.current}`, p.className)} style={style} role="dialog" aria-label={label}>
            {kind.current === 'date' ? (
              <>
                <div className="lg-calendar__head">
                  <span className="lg-calendar__title" aria-live="polite">
                    {fmt.month.format(first)}
                  </span>
                  <button type="button" className="lg-calendar__nav" aria-label="Previous month" onClick={() => shift(-1)}>
                    <IconChevronLeft />
                  </button>
                  <button type="button" className="lg-calendar__nav" aria-label="Next month" onClick={() => shift(1)}>
                    <IconChevronRight />
                  </button>
                </div>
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
                        className={cx('lg-calendar__day', sameDay(c.date, date) && 'is-selected', sameDay(c.date, today) && 'is-today')}
                        disabled={c.disabled}
                        aria-label={fmt.day.format(c.date)}
                        aria-pressed={sameDay(c.date, date)}
                        onClick={() => choose(c.date)}
                      >
                        {c.day}
                      </button>
                    ),
                  )}
                </div>
              </>
            ) : (
              <div className="lg-datepicker__wheels">
                <span className="lg-picker__band" aria-hidden="true" />
                <GlassPicker value={hour} onChange={(h) => setTime(fmt.hour12 ? (Number(h) % 12) + period : Number(h), date.getMinutes())} options={hours} band={false} label="Hour" />
                <GlassPicker value={minute} onChange={(m) => setTime(date.getHours(), Number(m))} options={minutes} band={false} label="Minute" />
                {fmt.hour12 && <GlassPicker value={period} onChange={(x) => setTime((date.getHours() % 12) + Number(x), date.getMinutes())} options={periods} band={false} label="AM or PM" />}
              </div>
            )}
          </div>
        )}
      </Layer>
    </>
  )
}
