import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { capture, dragBlocked, focusOverlay, holdPageScroll, scrimDim } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export type SheetDetent = 'small' | 'medium' | 'large'

const ORDER: SheetDetent[] = ['small', 'medium', 'large']

export interface GlassSheetProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The height the sheet rests at. */
  detent?: SheetDetent
  defaultDetent?: SheetDetent
  onDetentChange?: (detent: SheetDetent) => void
  detents?: SheetDetent[]
  /** A drag down, a press on the dimmed page or Escape closes it. */
  dismissible?: boolean
  label?: string
  /** False: no dimmed page, and the page behind stays in use, as the Maps place card. */
  modal?: boolean
  /** Content next to the grabber, such as a title and a Done button. */
  header?: ReactNode
  className?: string
  children?: ReactNode
}

/** The iOS sheet: a glass card from the bottom edge. Drag the grabber to resize or close it. */
export function GlassSheet({
  open,
  defaultOpen = false,
  onOpenChange,
  detent,
  defaultDetent = 'medium',
  onDetentChange,
  detents = ['medium', 'large'],
  dismissible = true,
  label,
  modal = true,
  header,
  className,
  children,
}: GlassSheetProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [size, setSize] = useControllable(detent, defaultDetent, onDetentChange)
  const scrim = usePresence<HTMLDivElement>(isOpen && modal, 'lg-fade')
  /** The detents of the sheet from low to high. */
  const steps = ORDER.filter((d) => detents.includes(d))
  const sheet = usePresence<HTMLElement>(isOpen, 'lg-sheet')
  // The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))
  const sheetRefs = useMergeRefs<HTMLElement>(glass, sheet.ref)

  const [dy, setDy] = useState(0)
  const drag = useRef({ pressed: false, active: false, startY: 0, dy: 0 })
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    drag.current = { pressed: true, active: false, startY: e.clientY, dy: 0 }
    // Capture at once, so a fast first move off the grabber still drags. A press
    // on a header control is not captured: a captured click goes to the handle.
    if (!dragBlocked(e.target)) capture(e)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d.pressed) return
    const delta = e.clientY - d.startY
    if (!d.active) {
      // A press becomes a drag only after a few px: a press on a header button stays a click.
      if (Math.abs(delta) < 6) return
      // A press on a header control is captured here.
      capture(e)
      d.active = true
    }
    // Pulling up past the top detent resists.
    d.dy = delta < 0 && steps.indexOf(size) >= steps.length - 1 ? delta / 4 : delta
    setDy(d.dy)
  }
  function up() {
    const d = drag.current
    d.pressed = false
    if (!d.active) return
    d.active = false
    setDy(0)
    // Down goes to the next lower detent, or closes the sheet from the lowest one. Up goes one detent higher.
    const i = steps.indexOf(size)
    if (d.dy > 110) {
      if (i > 0) setSize(steps[i - 1])
      else if (dismissible) setOpen(false)
    } else if (d.dy < -60 && i >= 0 && i < steps.length - 1) setSize(steps[i + 1])
  }

  useEffect(() => {
    if (!isOpen) return
    if (!detents.includes(size)) setSize(detents[0])
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) setOpen(false)
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [isOpen, dismissible])

  // While open, a drag on the sheet or the dimmed page does not scroll the page behind.
  useEffect(() => (isOpen ? holdPageScroll(() => [scrim.ref.current, sheet.ref.current]) : undefined), [isOpen])

  // Open: the focus goes into the sheet (an `autoFocus` or `data-autofocus` control, else the sheet).
  // Close: it goes back to the control that had it.
  const back = useRef<HTMLElement | null>(null)
  useIsoLayoutEffect(() => {
    if (isOpen) {
      back.current = document.activeElement as HTMLElement | null
      if (sheet.ref.current) focusOverlay(sheet.ref.current)
      return
    }
    const b = back.current
    back.current = null
    const a = document.activeElement
    // The sheet stays during its leave transition: the focus can still be in it.
    if (b?.isConnected && (!a || a === document.body || sheet.ref.current?.contains(a))) b.focus({ preventScroll: true })
    // Only when the sheet opens or closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const style: CSSProperties | undefined = dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined
  return (
    <Layer>
      {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim', scrim.className)} onClick={() => dismissible && setOpen(false)} />}
      {sheet.mounted && (
        <section ref={sheetRefs} className={cx('lg-glass lg-sheet', `lg-sheet--${size}`, sheet.className, className)} style={style} role="dialog" aria-modal={modal || undefined} aria-label={label} tabIndex={-1}>
          <div className="lg-sheet__handle" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <span className="lg-sheet__grabber" />
            {header}
          </div>
          <div className="lg-sheet__body">{children}</div>
        </section>
      )}
    </Layer>
  )
}
