import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type PointerEvent, type ReactNode, type Ref } from 'react'
import { capture } from '@bitoflab/liquid-glass-core'
import { useGlass, useMergeRefs } from '../hooks'
import { IconArrowRight } from '../icons'
import { cx } from '../util'

export interface GlassSlideToConfirmProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** The text in the track. It is also the accessible name. */
  label?: string
  /** Knob colour. Any CSS colour. */
  tint?: string
  disabled?: boolean
  /**
   * A colour that covers the page under the slider, such as the scrim of a
   * dimmed screen. The glass then shows the dimmed page. A getter is read
   * on each frame, so a fading scrim fades the dimming too.
   */
  dim?: string | null | (() => string | null)
  /** Fires when the knob reaches the end. */
  onConfirm?: () => void
  /** The knob icon. */
  icon?: ReactNode
  ref?: Ref<HTMLDivElement>
}

// Knob size and gap to the track edge, in px. Keep in step with the CSS.
const KNOB = 56
const PAD = 4

/** Drag the knob to the end to confirm, as in "slide to power off". */
export function GlassSlideToConfirm({ label = 'slide to confirm', tint = '#0a84ff', disabled = false, dim, onConfirm, icon, ref, className, style, ...rest }: GlassSlideToConfirmProps) {
  const root = useRef<HTMLDivElement | null>(null)
  const glass = useGlass(() => ({ material: 'regular', dim: typeof dim === 'function' ? dim() : dim }))
  const refs = useMergeRefs<HTMLDivElement>(glass, root, ref)
  // While held, the knob turns into a clear glass lens over the track. It sees the dim of the track.
  const knob = useGlass({ material: 'clear', magnify: 1.12, refraction: 10, bezel: 10 })

  const [x, setX] = useState(0)
  const [active, setActive] = useState(false)
  const [done, setDone] = useState(false)
  const drag = useRef({ active: false, startX: 0, x: 0, max: 1 })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const progress = Math.min(1, x / drag.current.max)

  function measure() {
    drag.current.max = Math.max(1, (root.current?.clientWidth ?? 0) - KNOB - PAD * 2)
  }
  function moveTo(v: number) {
    drag.current.x = v
    setX(v)
  }
  function finish() {
    moveTo(drag.current.max)
    setDone(true)
    onConfirm?.()
    // Hold at the end for a moment, then go back.
    timer.current = setTimeout(() => {
      setDone(false)
      moveTo(0)
    }, 700)
  }
  function down(e: PointerEvent<HTMLButtonElement>) {
    if (disabled || done || e.button !== 0) return
    capture(e)
    measure()
    drag.current.active = true
    drag.current.startX = e.clientX - drag.current.x
    setActive(true)
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (d.active) moveTo(Math.max(0, Math.min(d.max, e.clientX - d.startX)))
  }
  function up() {
    const d = drag.current
    if (!d.active) return
    d.active = false
    setActive(false)
    if (d.x >= d.max - 2) finish()
    else moveTo(0)
  }
  function cancel() {
    drag.current.active = false
    setActive(false)
    moveTo(0)
  }

  return (
    <div
      {...rest}
      ref={refs}
      className={cx('lg-glass lg-slide', active && 'is-active', done && 'is-done', disabled && 'is-disabled', className)}
      style={{ '--lg-tint': tint, '--lg-p': progress, ...style } as CSSProperties}
    >
      <span className="lg-slide__label" aria-hidden="true">
        {label}
      </span>
      <button
        ref={knob}
        type="button"
        className="lg-slide__knob lg-lens"
        style={{ transform: `translateX(${x}px)` }}
        aria-label={label}
        disabled={disabled}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        // Keyboard (Space / Enter) arrives as a click with detail 0: confirm at once.
        onClick={(e) => {
          if (e.detail !== 0 || disabled || done) return
          measure()
          finish()
        }}
      >
        <span className="lg-lens__cover" />
        <span className="lg-slide__icon">{icon ?? <IconArrowRight />}</span>
      </button>
    </div>
  )
}
