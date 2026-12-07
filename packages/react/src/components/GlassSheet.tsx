import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { capture, holdPageScroll, scrimDim } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export type SheetDetent = 'medium' | 'large'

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
  header,
  className,
  children,
}: GlassSheetProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [size, setSize] = useControllable(detent, defaultDetent, onDetentChange)
  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const sheet = usePresence<HTMLElement>(isOpen, 'lg-sheet')
  // The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))
  const sheetRefs = useMergeRefs<HTMLElement>(glass, sheet.ref)

  const [dy, setDy] = useState(0)
  const drag = useRef({ active: false, startY: 0, dy: 0 })
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    capture(e)
    drag.current = { active: true, startY: e.clientY, dy: 0 }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d.active) return
    const delta = e.clientY - d.startY
    // Pulling up past the top detent resists.
    d.dy = delta < 0 && (size === 'large' || !detents.includes('large')) ? delta / 4 : delta
    setDy(d.dy)
  }
  function up() {
    const d = drag.current
    if (!d.active) return
    d.active = false
    setDy(0)
    if (d.dy > 110) {
      if (size === 'large' && detents.includes('medium')) setSize('medium')
      else if (dismissible) setOpen(false)
    } else if (d.dy < -60 && size === 'medium' && detents.includes('large')) setSize('large')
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

  const style: CSSProperties | undefined = dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined
  return (
    <Layer>
      {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim', scrim.className)} onClick={() => dismissible && setOpen(false)} />}
      {sheet.mounted && (
        <section ref={sheetRefs} className={cx('lg-glass lg-sheet', `lg-sheet--${size}`, sheet.className, className)} style={style} role="dialog" aria-modal="true" aria-label={label}>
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
