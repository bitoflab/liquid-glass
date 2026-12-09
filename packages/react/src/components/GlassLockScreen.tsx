import { useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref } from 'react'
import { LOCK_SCREEN_LABELS, holdGesture, liftGesture, lockClock, msToNextMinute, unlockDuration, type LockScreenLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { IconCamera, IconFlashlight } from '../icons'
import { cx } from '../util'

export interface GlassLockScreenProps extends Omit<HTMLAttributes<HTMLElement>, 'onChange'> {
  /** A fixed time, such as for a demo. Without it, the clock follows the time of day. */
  time?: Date | number
  /** The locale of the date and the time, such as `en-GB`. Defaults to the browser locale. */
  locale?: string
  /** Overrides the 12- or 24-hour clock of the locale. */
  hour12?: boolean
  /** Draws the digits of the clock as glass. */
  glassClock?: boolean
  labels?: Partial<LockScreenLabels>
  /** The flashlight is on. A long press on the Flashlight button changes it. */
  flashlight?: boolean
  defaultFlashlight?: boolean
  onFlashlightChange?: (on: boolean) => void
  /** A drag up from the home indicator, or Enter on it. It fires after the screen slid up. */
  onUnlock?: () => void
  /** A long press on the Camera button. */
  onCamera?: () => void
  /** Notifications or widgets under the clock. */
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

type Corner = 'flashlight' | 'camera'

/**
 * The iOS 26 Lock Screen: the date over a large clock, your content under the
 * clock, the Flashlight and Camera buttons in the bottom corners, and the home
 * indicator. A drag up from the home indicator fires `onUnlock`.
 */
export function GlassLockScreen({
  time,
  locale,
  hour12,
  glassClock = false,
  labels,
  flashlight: flashlightProp,
  defaultFlashlight = false,
  onFlashlightChange,
  onUnlock,
  onCamera,
  children,
  className,
  style,
  ref,
  ...rest
}: GlassLockScreenProps) {
  const text: LockScreenLabels = { ...LOCK_SCREEN_LABELS, ...labels }
  const [flashlight, setFlashlight] = useControllable(flashlightProp, defaultFlashlight, onFlashlightChange)
  const root = useRef<HTMLElement | null>(null)
  const refs = useMergeRefs(root, ref)

  // ————— Clock —————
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
  const date = new Date(time ?? now)
  const clock = lockClock(date, locale, hour12)

  // ————— Flashlight and Camera —————
  // On, the flashlight button is white, as on iOS.
  const flashGlass = useGlass(flashlight ? { material: 'tinted', tint: '#ffffff' } : { material: 'regular' })
  const cameraGlass = useGlass({ material: 'regular' })
  const flashPress = usePress()
  const cameraPress = usePress()
  const [bounce, setBounce] = useState<Corner | null>(null)
  const latest = useRef({ flashlight, setFlashlight, onCamera, onUnlock })
  latest.current = { flashlight, setFlashlight, onCamera, onUnlock }
  const fire = useMemo(
    () => ({
      flashlight: () => latest.current.setFlashlight(!latest.current.flashlight),
      camera: () => latest.current.onCamera?.(),
    }),
    [],
  )
  const holds = useMemo(() => ({ flashlight: holdGesture(fire.flashlight), camera: holdGesture(fire.camera) }), [fire])
  const timers = useRef({ bounce: 0, unlock: 0, hint: 0 })
  useEffect(
    () => () => {
      holds.flashlight.end()
      holds.camera.end()
      clearTimeout(timers.current.bounce)
      clearTimeout(timers.current.unlock)
      clearTimeout(timers.current.hint)
    },
    [holds],
  )
  function corner(e: MouseEvent, which: Corner) {
    if (holds[which].consumed()) return
    // Keyboard (Enter or Space) arrives as a click with detail 0: fire at once.
    if (e.detail === 0) {
      fire[which]()
      return
    }
    // A short tap only bounces.
    setBounce(null)
    requestAnimationFrame(() => setBounce(which))
    clearTimeout(timers.current.bounce)
    timers.current.bounce = window.setTimeout(() => setBounce(null), 500)
  }

  // ————— Unlock —————
  const [lift, setLift] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [hinting, setHinting] = useState(false)
  const drag = useMemo(() => {
    const unlock = () => {
      // The screen slides up and out, then `onUnlock` fires.
      setLeaving(true)
      setLift(root.current?.clientHeight ?? 800)
      clearTimeout(timers.current.unlock)
      timers.current.unlock = window.setTimeout(() => {
        latest.current.onUnlock?.()
        // A screen that stays comes back for the next time.
        timers.current.unlock = window.setTimeout(() => {
          setLeaving(false)
          setLift(0)
        }, 300)
      }, unlockDuration())
    }
    const gesture = liftGesture({
      move: (y) => {
        setDragging(true)
        setLift(y)
      },
      release: (ok) => {
        setDragging(false)
        if (ok) unlock()
        else setLift(0)
      },
    })
    return { gesture, unlock }
  }, [])
  function unlockClick(e: MouseEvent) {
    if (drag.gesture.consumed()) return
    if (e.detail === 0) {
      drag.unlock()
      return
    }
    // A tap: the screen hops up a little, to show the way.
    setHinting(false)
    requestAnimationFrame(() => setHinting(true))
    clearTimeout(timers.current.hint)
    timers.current.hint = window.setTimeout(() => setHinting(false), 600)
  }

  const cornerProps = (which: Corner) => ({
    onPointerDown: (e: ReactPointerEvent) => holds[which].down(e.nativeEvent),
    onPointerMove: (e: ReactPointerEvent) => holds[which].move(e.nativeEvent),
    onPointerUp: holds[which].end,
    onPointerCancel: holds[which].end,
    onPointerLeave: holds[which].end,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClick: (e: MouseEvent) => corner(e, which),
  })
  // usePress and the hold both listen to the pointer.
  const both = (a: ReturnType<typeof usePress>['handlers'], b: ReturnType<typeof cornerProps>) => ({
    ...b,
    onPointerDown: (e: ReactPointerEvent) => (a.onPointerDown(e), b.onPointerDown(e)),
    onPointerUp: () => (a.onPointerUp(), b.onPointerUp()),
    onPointerCancel: () => (a.onPointerCancel(), b.onPointerCancel()),
    onPointerLeave: () => (a.onPointerLeave(), b.onPointerLeave()),
  })

  return (
    <section
      {...rest}
      ref={refs}
      className={cx('lg-lock', glassClock && 'is-glass-clock', dragging && 'is-dragging', leaving && 'is-leaving', hinting && 'is-hinting', className)}
      style={{ '--lg-lift': lift, ...style } as CSSProperties}
      aria-label={text.region}
    >
      <div className="lg-lock__body">
        <time className="lg-lock__clock" dateTime={date.toISOString()}>
          <span className="lg-lock__date">{clock.date}</span>
          <span className="lg-lock__time" data-time={clock.time}>{clock.time}</span>
        </time>
        {children != null && children !== false && <div className="lg-lock__content">{children}</div>}
      </div>
      <div className="lg-lock__footer">
        <button
          ref={flashGlass}
          type="button"
          className={cx('lg-lock__corner lg-glass lg-interactive', flashlight && 'is-on', bounce === 'flashlight' && 'is-bounce', flashPress.pressed && 'is-pressed')}
          aria-label={text.flashlight}
          aria-pressed={flashlight}
          {...both(flashPress.handlers, cornerProps('flashlight'))}
        >
          <IconFlashlight />
        </button>
        <button
          type="button"
          className="lg-lock__unlock"
          onPointerDown={drag.gesture.down}
          onPointerMove={drag.gesture.move}
          onPointerUp={drag.gesture.up}
          onPointerCancel={drag.gesture.cancel}
          onClick={unlockClick}
        >
          <span className="lg-lock__hint">{text.unlock}</span>
          <span className="lg-lock__bar" />
        </button>
        <button
          ref={cameraGlass}
          type="button"
          className={cx('lg-lock__corner lg-glass lg-interactive', bounce === 'camera' && 'is-bounce', cameraPress.pressed && 'is-pressed')}
          aria-label={text.camera}
          {...both(cameraPress.handlers, cornerProps('camera'))}
        >
          <IconCamera />
        </button>
      </div>
    </section>
  )
}
