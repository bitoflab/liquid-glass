import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ALARM_LABELS, clockTime, countdown, focusBack, focusOverlay, formatCountdown, holdPageScroll, keysFor, msToNextMinute, scrimDim, type AlarmLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { IconAlarm, IconXmark } from '../icons'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassSlideToConfirm } from './GlassSlideToConfirm'

export interface GlassAlarmProps {
  /** The alarm title. Defaults to `labels.alarm`. */
  title?: string
  /** The time to show. Default: the time now, which changes at each minute. */
  time?: Date
  /** The locale of the time, such as `en-GB`. Defaults to the browser locale. */
  locale?: string
  /** Overrides the 12- or 24-hour clock of the locale. */
  hour12?: boolean
  /** Shows the compact capsule at the top in place of the full screen. */
  banner?: boolean
  /** `buttons`: a big Stop button. `slide`: a slide to stop. Only the full-screen form. */
  variant?: 'buttons' | 'slide'
  /** The snooze time, in minutes. 0 hides Snooze. */
  snooze?: number
  /** After Snooze, count the snooze time down and ring again at zero. Without it, Snooze closes the alarm. */
  countdown?: boolean
  /** The colour of Snooze and of the alarm icon. Any CSS colour. */
  tint?: string
  labels?: Partial<AlarmLabels>
  /** The alarm shows. Stop sets it to false. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Stop was pressed. The alarm closes. */
  onStop?: () => void
  /** Snooze was pressed, or Escape. It gets the snooze time, in minutes. */
  onSnooze?: (minutes: number) => void
  /** The snooze time ended. The alarm rings again. */
  onRing?: () => void
}

/**
 * The iOS 26 alarm alert, as AlarmKit shows it: full screen with Snooze and
 * a big Stop button (or a slide to stop), or a glass capsule at the top.
 * After Snooze, a capsule counts the snooze time down. Escape snoozes the
 * alarm, as the side button of an iPhone does; it never stops it.
 */
export function GlassAlarm({
  title,
  time,
  locale,
  hour12,
  banner = false,
  variant = 'buttons',
  snooze: snoozeMinutes = 9,
  countdown: counts = true,
  tint = '#ff9f0a',
  labels,
  open,
  defaultOpen = false,
  onOpenChange,
  onStop,
  onSnooze,
  onRing,
}: GlassAlarmProps) {
  const text: AlarmLabels = { ...ALARM_LABELS, ...labels }
  const name = title ?? text.alarm
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const uid = useId()
  const titleId = `${uid}-title`
  const timeId = `${uid}-time`

  // ————— The time: it changes at each minute —————
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let id = 0
    const next = () => {
      setNow(new Date())
      id = window.setTimeout(next, msToNextMinute())
    }
    id = window.setTimeout(next, msToNextMinute())
    return () => clearTimeout(id)
  }, [])
  const timeText = clockTime(time ?? now, locale, hour12)

  // ————— Snooze —————
  const [snoozed, setSnoozed] = useState(false)
  const [left, setLeft] = useState('')
  const latest = useRef({ onRing })
  latest.current = { onRing }
  const clock = useMemo(
    () =>
      countdown(
        (ms) => setLeft(formatCountdown(ms)),
        () => {
          setSnoozed(false)
          latest.current.onRing?.()
        },
      ),
    [],
  )
  useEffect(() => clock.stop, [clock])
  useEffect(() => {
    if (isOpen) return
    clock.stop()
    setSnoozed(false)
  }, [isOpen])
  function stop() {
    clock.stop()
    setSnoozed(false)
    onStop?.()
    setOpen(false)
  }
  function snooze() {
    if (snoozeMinutes <= 0 || snoozed) return
    onSnooze?.(snoozeMinutes)
    if (!counts) return setOpen(false)
    setSnoozed(true)
    clock.run(snoozeMinutes * 60_000)
  }
  const snoozeRef = useRef(snooze)
  snoozeRef.current = snooze

  // ————— Full screen: focus, Escape, page scroll —————
  const full = isOpen && !banner && !snoozed
  const capsule = isOpen && (banner || snoozed)
  const screenP = usePresence<HTMLElement>(full, 'lg-alarm')
  const scrimP = usePresence<HTMLDivElement>(full, 'lg-fade')
  const boxP = usePresence<HTMLDivElement>(capsule, 'lg-banner')
  useEffect(() => {
    if (!full) return
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || !keysFor(screenP.ref.current)) return
      e.preventDefault()
      snoozeRef.current()
    }
    document.addEventListener('keydown', esc)
    const release = holdPageScroll(() => [screenP.ref.current])
    return () => {
      document.removeEventListener('keydown', esc)
      release()
      // Give the focus back only when it is in the closing screen, or nowhere.
      const a = document.activeElement
      const back = backRef.current
      if (back && back !== document.body && (!a || a === document.body || screenP.ref.current?.contains(a))) requestAnimationFrame(() => focusBack(back))
    }
  }, [full])
  // The screen takes the focus when it mounts. Keep the control that had it.
  const backRef = useRef<HTMLElement | null>(null)
  const focusScreen = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const a = document.activeElement as HTMLElement | null
    if (!el.contains(a)) backRef.current = a
    focusOverlay(el)
  }, [])
  const screenRefs = useMergeRefs<HTMLElement>(screenP.ref, focusScreen)
  function capsuleKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Escape' || snoozed) return
    e.preventDefault()
    snooze()
  }

  // ————— Glass —————
  const dim = () => scrimDim(scrimP.ref.current)
  const snoozeGlass = useGlass(() => ({ material: 'tinted', tint, dim: dim() }))
  const stopGlass = useGlass(() => ({ material: 'regular', blur: 12, dim: dim() }))
  const boxGlass = useGlass({ material: 'regular' })
  const smallSnoozeGlass = useGlass({ material: 'tinted', tint })
  const smallStopGlass = useGlass({ material: 'regular' })
  const boxRefs = useMergeRefs<HTMLDivElement>(boxGlass, boxP.ref)
  const snoozePress = usePress()
  const stopPress = usePress()
  const tintStyle = { '--lg-alarm-tint': tint } as CSSProperties

  return (
    <Layer className={cx(!full && 'lg-layer--passive')}>
      {scrimP.mounted && <div ref={scrimP.ref} className={cx('lg-scrim lg-alarm__scrim', scrimP.className)} aria-hidden="true" />}
      {screenP.mounted && (
        <section
          ref={screenRefs}
          className={cx('lg-alarm', `is-${variant}`, screenP.className)}
          style={tintStyle}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={timeId}
          tabIndex={-1}
        >
          <div className="lg-alarm__head">
            <span id={titleId} className="lg-alarm__title">
              <IconAlarm />
              <span>{name}</span>
            </span>
            <span id={timeId} className="lg-alarm__time">
              {timeText}
            </span>
          </div>
          <div className="lg-alarm__actions">
            {snoozeMinutes > 0 && (
              <button ref={snoozeGlass} type="button" className={cx('lg-alarm__snooze lg-glass lg-interactive', snoozePress.pressed && 'is-pressed')} {...snoozePress.handlers} onClick={snooze}>
                <span>{text.snooze}</span>
              </button>
            )}
            {variant === 'buttons' ? (
              <button ref={stopGlass} type="button" className={cx('lg-alarm__stop lg-glass lg-interactive', stopPress.pressed && 'is-pressed')} {...stopPress.handlers} onClick={stop}>
                <span>{text.stop}</span>
              </button>
            ) : (
              <GlassSlideToConfirm dim={dim} className="lg-alarm__slide" label={text.slide} tint="#8e8e93" onConfirm={stop} />
            )}
          </div>
        </section>
      )}
      {!full && (
        <div className="lg-banner-layer lg-alarm-layer">
          <div role="alert" className="lg-banner-live">
            {boxP.mounted && (
              <div
                ref={boxRefs}
                className={cx('lg-glass lg-alarm-banner', snoozed && 'is-snoozed', boxP.className)}
                style={tintStyle}
                role="group"
                aria-labelledby={titleId}
                onKeyDown={capsuleKey}
              >
                <span className="lg-alarm-banner__icon" aria-hidden="true">
                  <IconAlarm />
                </span>
                <span className="lg-alarm-banner__text">
                  <span id={titleId} className="lg-alarm-banner__title">
                    {name}
                  </span>
                  {snoozed ? (
                    <span className="lg-alarm-banner__detail">
                      <span>{text.snoozed}</span> <span role="timer">{left}</span>
                    </span>
                  ) : (
                    <span className="lg-alarm-banner__detail">{timeText}</span>
                  )}
                </span>
                {snoozeMinutes > 0 && !snoozed && (
                  <button ref={smallSnoozeGlass} type="button" className="lg-alarm-banner__snooze lg-glass lg-interactive" onClick={snooze}>
                    <span>{text.snooze}</span>
                  </button>
                )}
                <button ref={smallStopGlass} type="button" className="lg-alarm-banner__stop lg-glass lg-interactive" aria-label={text.stop} onClick={stop}>
                  <IconXmark />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Layer>
  )
}
