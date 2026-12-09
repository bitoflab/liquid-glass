import { useCallback, useEffect, useRef } from 'react'
import { POWER_OFF_LABELS, focusBack, focusOverlay, holdPageScroll, keysFor, scrimDim, type PowerOffLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { IconMedical, IconPower, IconXmark } from '../icons'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassSlideToConfirm } from './GlassSlideToConfirm'

export interface GlassPowerOffProps {
  /** The screen shows. Each slider and Cancel set it to false. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Shows the Medical ID slider. */
  medicalId?: boolean
  /** Shows the Emergency SOS slider. */
  sos?: boolean
  labels?: Partial<PowerOffLabels>
  /** The power-off slider reached the end. */
  onPowerOff?: () => void
  /** The Medical ID slider reached the end. */
  onMedicalId?: () => void
  /** The Emergency SOS slider reached the end. */
  onSos?: () => void
  /** Cancel was pressed, or Escape. */
  onCancel?: () => void
}

/**
 * The iOS power-off screen. The page dims and blurs. A "slide to power off"
 * slider is at the top, the Medical ID and Emergency SOS sliders are lower
 * (with `medicalId` and `sos`), and a round glass Cancel button is at the
 * bottom. Each slider and Cancel close the screen. Escape is Cancel.
 */
export function GlassPowerOff({ open, defaultOpen = false, onOpenChange, medicalId = false, sos = false, labels, onPowerOff, onMedicalId, onSos, onCancel }: GlassPowerOffProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const text: PowerOffLabels = { ...POWER_OFF_LABELS, ...labels }
  const latest = useRef({ isOpen, setOpen, onCancel })
  latest.current = { isOpen, setOpen, onCancel }
  const finish = (fire?: () => void) => {
    if (!latest.current.isOpen) return
    fire?.()
    latest.current.setOpen(false)
  }

  // ————— Focus, Escape, page scroll —————
  const screenP = usePresence<HTMLElement>(isOpen, 'lg-power')
  const scrimP = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const backRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!isOpen) return
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !keysFor(screenP.ref.current)) return
      e.preventDefault()
      if (!latest.current.isOpen) return
      latest.current.onCancel?.()
      latest.current.setOpen(false)
    }
    document.addEventListener('keydown', esc)
    const release = holdPageScroll(() => [screenP.ref.current, scrimP.ref.current])
    return () => {
      document.removeEventListener('keydown', esc)
      release()
      // Give the focus back only when it is in the closing screen, or nowhere.
      const a = document.activeElement
      const back = backRef.current
      if (back && back !== document.body && (!a || a === document.body || screenP.ref.current?.contains(a))) requestAnimationFrame(() => focusBack(back))
    }
  }, [isOpen])
  // The screen takes the focus when it mounts. Keep the control that had it.
  const focusScreen = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const a = document.activeElement as HTMLElement | null
    if (!el.contains(a)) backRef.current = a
    focusOverlay(el)
  }, [])
  const screenRefs = useMergeRefs<HTMLElement>(screenP.ref, focusScreen)

  // The backdrop raster has no scrim: the glass gets its colour, so it shows the dimmed page.
  const dim = () => scrimDim(scrimP.ref.current)
  const circle = useGlass(() => ({ material: 'regular', dim: dim() }))
  const cancelPress = usePress()

  return (
    <Layer>
      {scrimP.mounted && <div ref={scrimP.ref} className={cx('lg-scrim lg-power__scrim', scrimP.className)} aria-hidden="true" />}
      {screenP.mounted && (
        <section ref={screenRefs} className={cx('lg-power', screenP.className)} role="dialog" aria-modal="true" aria-label={text.title} tabIndex={-1}>
          <div className="lg-power__top">
            <GlassSlideToConfirm dim={dim} className="lg-power__slide lg-power__slide--off" label={text.powerOff} tint="#ffffff" icon={<IconPower />} onConfirm={() => finish(onPowerOff)} />
          </div>
          {(medicalId || sos) && (
            <div className="lg-power__middle">
              {medicalId && <GlassSlideToConfirm dim={dim} className="lg-power__slide lg-power__slide--medical" label={text.medicalId} tint="#ffffff" icon={<IconMedical />} onConfirm={() => finish(onMedicalId)} />}
              {sos && <GlassSlideToConfirm dim={dim} className="lg-power__slide lg-power__slide--sos" label={text.sos} tint="#ff3b30" icon={<span className="lg-power__sos">SOS</span>} onConfirm={() => finish(onSos)} />}
            </div>
          )}
          <div className="lg-power__bottom">
            <button type="button" className={cx('lg-power__cancel', cancelPress.pressed && 'is-pressed')} {...cancelPress.handlers} onClick={() => finish(onCancel)}>
              <span ref={circle} className="lg-power__circle lg-glass" aria-hidden="true">
                <IconXmark />
              </span>
              <span className="lg-power__label">{text.cancel}</span>
            </button>
          </div>
        </section>
      )}
    </Layer>
  )
}
