/** Status bar: the labels and the accessible summary. */

/** The texts of the status bar. Replace them to translate the summary. */
export interface StatusBarLabels {
  cellular: (bars: number) => string
  wifi: (bars: number) => string
  battery: (percent: number) => string
  charging: string
  lowPower: string
}

export const STATUS_BAR_LABELS: StatusBarLabels = {
  cellular: (bars) => `Cellular, ${bars} of 4 bars`,
  wifi: (bars) => `Wi-Fi, ${bars} of 3 bars`,
  battery: (percent) => `Battery ${percent}%`,
  charging: 'charging',
  lowPower: 'Low Power Mode',
}

/** The values that the status bar shows. `null` hides a value. */
export interface StatusBarState {
  time: string
  cellular: number | null
  wifi: number | null
  /** 0–1. */
  battery: number
  charging: boolean
  lowPower: boolean
}

/** The bars of a signal, as a whole number from 0 to `max`. */
export const signalBars = (value: number, max: number) => Math.round(Math.min(max, Math.max(0, value)))

/** The battery level in percent, from 0 to 100. */
export const batteryPercent = (level: number) => Math.round(Math.min(1, Math.max(0, level)) * 100)

/** One text for screen readers, such as "9:41, Cellular, 4 of 4 bars, Wi-Fi, 3 of 3 bars, Battery 80%". */
export function statusBarSummary(s: StatusBarState, labels: StatusBarLabels = STATUS_BAR_LABELS): string {
  const parts = [s.time]
  if (s.cellular !== null) parts.push(labels.cellular(signalBars(s.cellular, 4)))
  if (s.wifi !== null) parts.push(labels.wifi(signalBars(s.wifi, 3)))
  parts.push(labels.battery(batteryPercent(s.battery)))
  if (s.charging) parts.push(labels.charging)
  if (s.lowPower) parts.push(labels.lowPower)
  return parts.filter(Boolean).join(', ')
}

/** The battery colour state: `charging` (green), `low-power` (yellow), `low` (red, 20 % or less) or `normal`. */
export function batteryState(level: number, charging: boolean, lowPower: boolean): 'charging' | 'low-power' | 'low' | 'normal' {
  if (lowPower) return 'low-power'
  if (charging) return 'charging'
  return batteryPercent(level) <= 20 ? 'low' : 'normal'
}
