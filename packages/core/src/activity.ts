import { countdownSegments } from './countdown'

/**
 * A countdown text, as a timer Live Activity shows it: "4:05", or "1:02:09"
 * from one hour up. The seconds round up, so the text shows "0:00" only at the end.
 * With a `format`, such as `DD:HH:mm:ss`, the text follows the tokens of
 * `countdownSegments`.
 */
export function formatCountdown(ms: number, format?: string): string {
  if (format !== undefined) return countdownSegments(ms, format).map((s) => s.text).join('')
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
