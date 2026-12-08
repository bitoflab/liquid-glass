import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Surface, coverMotion, dragToDismiss, focusOverlay, holdPageScroll, keysFor } from '@bitoflab/liquid-glass-core'
import { SurfaceContext, useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect } from '../hooks'
import { IconXmark } from '../icons'
import { Layer } from '../layer'
import { cx } from '../util'

export interface GlassFullScreenCoverProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The element it zooms out of, such as the card that opened it. */
  source?: HTMLElement | null
  /** A drag down, or Escape, closes it. The drag starts anywhere on the cover while its content is scrolled to the top. */
  dismissible?: boolean
  /** Adds a glass close button at the top left. */
  closable?: boolean
  label?: string
  className?: string
  children?: ReactNode
}

/**
 * A full-screen cover, as SwiftUI `fullScreenCover`: a page over the whole
 * surface. It slides up from the bottom edge. With a `source` element it
 * zooms out of that element, as the iOS zoom transition does, and shrinks
 * back into it when it closes.
 *
 * The cover is a glass surface: glass in it bends the cover's content.
 */
export function GlassFullScreenCover({ open, defaultOpen = false, onOpenChange, source = null, dismissible = true, closable = false, label, className, children }: GlassFullScreenCoverProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [mounted, setMounted] = useState(isOpen)
  if (isOpen && !mounted) setMounted(true)
  const cover = useRef<HTMLElement | null>(null)
  const latest = useRef({ source, setOpen, dismissible })
  latest.current = { source, setOpen, dismissible }
  const closeGlass = useGlass({ material: 'regular' })

  // Glass in the cover bends the cover's content, with the theme of the page.
  const outer = useSurface()
  const themeRef = useRef(outer.theme)
  themeRef.current = outer.theme
  const [body, setBody] = useState<HTMLDivElement | null>(null)
  // Menus, alerts and popovers opened in the cover go to its own overlay layer, so they bend the cover too.
  const [innerOverlay, setInnerOverlay] = useState<HTMLDivElement | null>(null)
  const inner = useMemo(() => ({ overlay: innerOverlay, theme: outer.theme, scroller: body }), [innerOverlay, outer.theme, body])

  // Drag down to close.
  const [dy, setDy] = useState(0)
  const [dragging, setDragging] = useState(false)

  const surfaceRef = useRef<Surface | null>(null)
  useEffect(() => {
    const el = cover.current
    if (!el || !body) return
    const surface = new Surface(el, body, { theme: () => themeRef.current, frost: () => undefined })
    surfaceRef.current = surface
    const undrag = dragToDismiss(el, body, {
      enabled: () => latest.current.dismissible,
      move: (d) => {
        setDragging(true)
        setDy(d)
      },
      end: (d) => {
        setDragging(false)
        setDy(0)
        if (d > 120) latest.current.setOpen(false)
      },
    })
    return () => {
      undrag()
      surface.destroy()
      surfaceRef.current = null
    }
  }, [body])
  useEffect(() => {
    surfaceRef.current?.invalidate(0)
  }, [outer.theme])

  // Open and close motion. The close motion ends before the cover unmounts.
  useIsoLayoutEffect(() => {
    const el = cover.current
    if (!el || !mounted) return
    const a = coverMotion(el, latest.current.source, isOpen)
    if (isOpen) focusOverlay(el)
    else a.finished.then(() => setMounted(false), () => {})
    return () => a.cancel()
  }, [isOpen, mounted])

  // Escape, page scroll, focus return.
  useEffect(() => {
    if (!isOpen) return
    const back = document.activeElement as HTMLElement | null
    const esc = (e: KeyboardEvent) => {
      // A dialog or a menu over the cover keeps its own Escape.
      if (e.key === 'Escape' && latest.current.dismissible && keysFor(cover.current)) latest.current.setOpen(false)
    }
    document.addEventListener('keydown', esc)
    const release = holdPageScroll(() => [cover.current])
    return () => {
      document.removeEventListener('keydown', esc)
      release()
      requestAnimationFrame(() => back?.focus?.({ preventScroll: true }))
    }
  }, [isOpen])

  const style: CSSProperties | undefined = dy ? { transform: `translateY(${dy}px) scale(${1 - Math.min(dy, 400) / 2000})`, borderRadius: 40, transition: 'none' } : undefined

  return (
    <Layer>
      {mounted && (
        <section ref={cover} className={cx('lg-cover', dragging && 'is-dragging', className)} style={style} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
          {closable && (
            <button ref={closeGlass} type="button" className="lg-glass lg-cover__close" aria-label="Close" onClick={() => setOpen(false)}>
              <IconXmark />
            </button>
          )}
          <div ref={setBody} className="lg-cover__body">
            <SurfaceContext.Provider value={inner}>{children}</SurfaceContext.Provider>
          </div>
          <div ref={setInnerOverlay} className="lg-surface__overlay" />
        </section>
      )}
    </Layer>
  )
}
