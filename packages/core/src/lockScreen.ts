/** Lock Screen: the clock text, the labels and the drag up that unlocks. */
import { reduced } from './cover'
import { capture } from './dom'

/** The texts of the Lock Screen. Replace them to translate the view. */
export interface LockScreenLabels {
  /** The accessible name of the Lock Screen. */
  region: string
  flashlight: string
  camera: string
  /** The text over the home indicator. It is also the accessible name of the unlock button. */
  unlock: string
}

export const LOCK_SCREEN_LABELS: LockScreenLabels = {
  region: 'Lock Screen',
  flashlight: 'Flashlight',
  camera: 'Camera',
  unlock: 'Swipe up to open',
}

/**
 * The time of day, such as "9:41" or "1:46 PM". `hour12` overrides the clock
 * of the locale. With `dayPeriod` false, the text has no AM or PM, as the
 * Lock Screen clock.
 */
export function clockTime(date: Date, locale?: string, hour12?: boolean, dayPeriod = true): string {
  const parts = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12 }).formatToParts(date)
  if (dayPeriod) return parts.map((p) => p.value).join('')
  return parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim()
}

/** The two lines of the Lock Screen clock: the date ("Tue 8 Dec") and the time ("12:41"). */
export function lockClock(date: Date, locale?: string, hour12?: boolean): { date: string; time: string } {
  return {
    date: new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(date),
    time: clockTime(date, locale, hour12, false),
  }
}

/** The milliseconds until the next full minute, so that a clock can change on time. */
export function msToNextMinute(now = Date.now()): number {
  return 60_000 - (now % 60_000)
}

/** The time the screen takes to slide up and out after an unlock, in ms. It is 0 with reduced motion. */
export function unlockDuration(): number {
  return reduced() ? 0 : 380
}

/** The parts of a pointer event that the drag reads. A React pointer event also fits. */
export type LiftPointer = Pick<PointerEvent, 'button' | 'clientY' | 'timeStamp' | 'pointerId' | 'currentTarget'>

/** Pointer handlers for the drag up that unlocks. */
export interface LiftGesture {
  down(e: LiftPointer): void
  move(e: LiftPointer): void
  up(e: LiftPointer): void
  cancel(): void
  /** True once after a drag. Use it to skip the click that follows. */
  consumed(): boolean
}

export interface LiftOptions {
  /** The drag height in px, from 0 up. */
  move: (lift: number) => void
  /** The drag ended. `unlock` is true after a long or a fast drag up. */
  release: (unlock: boolean) => void
  /** The drag height that unlocks, in px. Default 120. */
  distance?: number
}

/**
 * The drag up from the home indicator. A drag past `distance`, or a fast
 * flick up, unlocks. A shorter drag falls back.
 */
export function liftGesture({ move, release, distance = 120 }: LiftOptions): LiftGesture {
  let active = false
  let dragged = false
  let startY = 0
  let lift = 0
  // The last two samples, for the speed at release.
  let lastY = 0
  let lastT = 0
  let speed = 0
  const end = (unlock: boolean) => {
    if (!active) return
    active = false
    release(unlock)
  }
  return {
    down(e) {
      if (e.button !== 0) return
      capture(e)
      active = true
      dragged = false
      startY = lastY = e.clientY
      lastT = e.timeStamp
      lift = speed = 0
    },
    move(e) {
      if (!active) return
      lift = Math.max(0, startY - e.clientY)
      if (lift > 6) dragged = true
      const dt = e.timeStamp - lastT
      if (dt > 0) speed = (lastY - e.clientY) / dt
      lastY = e.clientY
      lastT = e.timeStamp
      move(lift)
    },
    up(e) {
      // A pause before the release is not a flick.
      if (e.timeStamp - lastT > 80) speed = 0
      end(lift >= distance || (lift > 30 && speed > 0.6))
    },
    cancel: () => end(false),
    consumed() {
      const d = dragged
      dragged = false
      return d
    },
  }
}
