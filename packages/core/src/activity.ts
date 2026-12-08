/**
 * A countdown text, as a timer Live Activity shows it: "4:05", or "1:02:09"
 * from one hour up. The seconds round up, so the text shows "0:00" only at the end.
 */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
