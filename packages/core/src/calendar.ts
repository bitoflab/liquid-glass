/**
 * Calendar helpers for the inline calendar: the days of a month in a grid,
 * the first day of the week and the weekday names for a locale.
 */

export interface CalendarDay {
  day: number
  date: Date
  disabled: boolean
}

/** True when `a` and `b` are on the same calendar day. */
export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** Midnight of the day of `d`, in ms. */
export function dayOnly(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** The first day of the week for a locale, 0 = Sunday. `firstDay` overrides it. */
export function weekStart(locale?: string, firstDay?: number) {
  if (firstDay !== undefined) return ((firstDay % 7) + 7) % 7
  try {
    const loc = new Intl.Locale(locale ?? navigator.language) as Intl.Locale & {
      weekInfo?: { firstDay: number }
      getWeekInfo?: () => { firstDay: number }
    }
    const info = loc.getWeekInfo?.() ?? loc.weekInfo
    if (info) return info.firstDay % 7
  } catch {
    /* older browsers */
  }
  return 0
}

/** Short weekday names in upper case, from the first day of the week. */
export function weekdayNames(locale: string | undefined, start: number) {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  // 1 Feb 2026 is a Sunday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 1, 1 + ((start + i) % 7))).replace('.', '').toUpperCase())
}

/** Long month names, January first. */
export function monthNames(locale?: string) {
  const fmt = new Intl.DateTimeFormat(locale, { month: 'long' })
  return Array.from({ length: 12 }, (_, m) => fmt.format(new Date(2026, m, 1)))
}

/**
 * The cells of a month grid: null for the empty cells before day 1, then one
 * cell for each day. Days before `min` or after `max` are disabled.
 */
export function monthCells(year: number, month: number, start: number, min?: Date, max?: Date): (CalendarDay | null)[] {
  const lead = (new Date(year, month, 1).getDay() - start + 7) % 7
  const count = new Date(year, month + 1, 0).getDate()
  const lo = min ? dayOnly(min) : -Infinity
  const hi = max ? dayOnly(max) : Infinity
  const out: (CalendarDay | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= count; d++) {
    const date = new Date(year, month, d)
    const t = date.getTime()
    out.push({ day: d, date, disabled: t < lo || t > hi })
  }
  return out
}

/**
 * The unit name for a duration wheel, such as "hours" or "min", for the
 * value `n`. `long` gives the long form ("hour"), else the short form ("min").
 */
export function unitLabel(unit: 'hour' | 'minute' | 'second', n: number, locale?: string, long = false) {
  try {
    const parts = new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: long ? 'long' : 'short' }).formatToParts(n)
    return parts.filter((p) => p.type === 'unit').map((p) => p.value).join('').trim() || unit
  } catch {
    return unit
  }
}
