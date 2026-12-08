import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { loupeGesture, loupePlace, wake } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { usePresence } from '../transition'
import { createPortal } from 'react-dom'
import { cx } from '../util'

export interface GlassLoupeProps {
  /** The element where a press and hold shows the loupe. */
  target?: HTMLElement | null
  trigger?: 'hold' | 'manual'
  /** `trigger="manual"`: the point to show, in client coordinates. */
  x?: number
  y?: number
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The zoom of the lens. */
  magnify?: number
  /** How long a press must be held, in ms. */
  delay?: number
  /** The space between the pointer and the loupe, in px. */
  gap?: number
  /** The pointer moved while the loupe shows, in client coordinates. */
  onMove?: (x: number, y: number) => void
  /** The press ended and the loupe closed. */
  onEnd?: () => void
}

/**
 * The iOS text loupe: a glass lens over the pointer that shows the content
 * under the pointer, larger. Press and hold on `target`, then move: the loupe
 * follows the pointer until the press ends. A move before `delay` cancels the
 * hold, so a touch can still scroll.
 *
 * With `trigger="manual"`, set `x`, `y` (client coordinates) and `open`
 * yourself. Set `--lg-loupe-width` and `--lg-loupe-height` to change its size.
 */
export function GlassLoupe({ target = null, trigger = 'hold', x, y, open, defaultOpen = false, onOpenChange, magnify = 1.6, delay = 350, gap = 36, onMove, onEnd }: GlassLoupeProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const { overlay, inSurface } = useSurface()
  const [layer, setLayer] = useState<HTMLDivElement | null>(null)
  const el = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState({ left: 0, top: 0 })
  const lens = useRef({ x: 0, y: 0 })
  const look = useRef({ magnify })
  look.current = { magnify }
  // A thin rim with little bending, so the text in the lens stays sharp.
  const glass = useGlass(() => ({ material: 'clear', magnify: look.current.magnify, lens: lens.current, blur: 0, refraction: 4, bezel: 6 }))
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-loupe')
  const refs = useMergeRefs<HTMLDivElement>(el, glass, p.ref)
  const latest = useRef({ setOpen, onMove, onEnd, delay, gap, layer })
  latest.current = { setOpen, onMove, onEnd, delay, gap, layer }
  const last = useRef<[number, number]>([0, 0])

  const place = (px: number, py: number) => {
    last.current = [px, py]
    const l = latest.current.layer
    if (!l) return
    const b = l.getBoundingClientRect()
    const r = loupePlace(px, py, el.current?.offsetWidth || 120, el.current?.offsetHeight || 44, latest.current.gap, b)
    lens.current = r.lens
    setPos({ left: r.left - b.left, top: r.top - b.top })
    wake(200)
  }

  useEffect(() => {
    if (!target || trigger !== 'hold') return
    return loupeGesture(target, {
      delay: () => latest.current.delay,
      start: (px, py) => {
        place(px, py)
        latest.current.setOpen(true)
        latest.current.onMove?.(px, py)
      },
      move: (px, py) => {
        place(px, py)
        latest.current.onMove?.(px, py)
      },
      end: () => {
        latest.current.setOpen(false)
        latest.current.onEnd?.()
      },
    })
  }, [target, trigger])

  // Place it again with its real size once it shows; in manual mode, follow x and y.
  useIsoLayoutEffect(() => {
    if (!isOpen) return
    if (trigger === 'manual') {
      if (x !== undefined && y !== undefined) place(x, y)
    } else place(...last.current)
  }, [isOpen, p.mounted, x, y, trigger, layer])

  if (!overlay) return null
  return createPortal(
    <div ref={setLayer} className={cx('lg-layer lg-layer--passive', !inSurface && 'lg-layer--fixed')}>
      {p.mounted && <div ref={refs} className={cx('lg-glass lg-loupe', p.className)} style={{ left: `${pos.left}px`, top: `${pos.top}px` } as CSSProperties} aria-hidden="true" />}
    </div>,
    overlay,
  )
}
