import { useEffect, useImperativeHandle, useMemo, useRef, type ReactNode, type Ref } from 'react'
import { hudTimer } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassControlSlider } from './GlassControlSlider'

export interface GlassHudHandle {
  /** Shows the HUD and starts the hide timer again. */
  show: () => void
}

export interface GlassHudProps {
  /** The value of the bar. Leave it and `defaultValue` out for a pill without a bar. */
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  placement?: 'top' | 'leading'
  /** How long it stays after the last change, in ms. */
  duration?: number
  /** The text of the pill, and the accessible name. */
  label?: string
  min?: number
  max?: number
  step?: number
  /** The fill colour of the bar. Any CSS colour. */
  tint?: string
  /** The icon. */
  children?: ReactNode
  ref?: Ref<GlassHudHandle>
}

/**
 * A system HUD, such as the volume indicator: a glass bar over the top edge
 * (`placement="top"`) or the leading edge (`placement="leading"`) of the
 * surface. It shows when its value changes, and hides `duration` ms after the
 * last change. A drag on the bar or the arrow keys change the value; the HUD
 * stays while the pointer is down or the focus is in it.
 *
 * Without a value, it is a pill with the icon and `label`, such as Silent
 * Mode. Show it with `open` or the `show()` of the ref handle.
 */
export function GlassHud({
  value,
  defaultValue,
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
  placement = 'top',
  duration = 1500,
  label,
  min = 0,
  max = 1,
  step = 0,
  tint,
  children,
  ref,
}: GlassHudProps) {
  const bar = value !== undefined || defaultValue !== undefined
  const [current, setCurrent] = useControllable(value, defaultValue ?? min, onChange)
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const latest = useRef({ setOpen, duration })
  latest.current = { setOpen, duration }

  const timer = useMemo(
    () =>
      hudTimer(
        () => latest.current.setOpen(false),
        () => latest.current.duration,
      ),
    [],
  )
  const show = () => {
    latest.current.setOpen(true)
    timer.poke()
  }
  useImperativeHandle(ref, () => ({ show }), [])

  // A new value shows the HUD.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else if (bar) show()
  }, [current])
  useEffect(() => {
    if (isOpen) timer.poke()
    else timer.stop()
  }, [isOpen])

  // It stays while the pointer is down on it.
  const release = useMemo(() => {
    const r = () => {
      removeEventListener('pointerup', r)
      removeEventListener('pointercancel', r)
      timer.hold(false)
    }
    return r
  }, [])
  const down = () => {
    timer.hold(true)
    addEventListener('pointerup', release)
    addEventListener('pointercancel', release)
  }
  useEffect(
    () => () => {
      release()
      timer.stop()
    },
    [],
  )

  const p = usePresence<HTMLDivElement>(isOpen, 'lg-hud')
  const pillGlass = useGlass({ material: 'regular' })
  const pillRefs = useMergeRefs<HTMLDivElement>(pillGlass)

  return (
    <Layer className="lg-layer--passive">
      {p.mounted && (
        <div
          ref={p.ref}
          className={cx('lg-hud', `lg-hud--${placement}`, p.className)}
          onPointerDown={down}
          onFocus={() => timer.hold(true)}
          onBlur={() => timer.hold(false)}
        >
          {bar ? (
            <GlassControlSlider value={current} onChange={setCurrent} orientation={placement === 'top' ? 'horizontal' : 'vertical'} min={min} max={max} step={step} tint={tint} label={label}>
              {children}
            </GlassControlSlider>
          ) : (
            <div ref={pillRefs} className="lg-glass lg-hud__pill" role="status">
              {children && (
                <span className="lg-hud__icon" aria-hidden="true">
                  {children}
                </span>
              )}
              {label}
            </div>
          )}
        </div>
      )}
    </Layer>
  )
}
