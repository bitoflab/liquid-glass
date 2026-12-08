import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { Surface, focusOverlay, holdPageScroll, isTextEntry, keysFor, viewerGestures, viewerMotion, viewTransformCss, type ViewTransform, type ViewerGestures } from '@bitoflab/liquid-glass-core'
import { SurfaceContext, useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect } from '../hooks'
import { IconXmark } from '../icons'
import { Layer } from '../layer'
import { cx } from '../util'

export interface GlassImageViewerHandle {
  /** Zooms to `scale` around the centre of the viewer. */
  zoomTo(scale: number): void
  /** Zooms out to fit. */
  reset(): void
}

export interface GlassImageViewerProps {
  src: string
  alt?: string
  /** The title text, or a node such as a menu. */
  title?: ReactNode
  /** The element the picture moves out of, such as the thumbnail that opened it. */
  source?: HTMLElement | null
  /** The largest zoom. */
  maxScale?: number
  /** A drag down while not zoomed, or Escape, closes it. */
  dismissible?: boolean
  crossOrigin?: '' | 'anonymous' | 'use-credentials'
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** True while the bars are hidden and the background is black. A tap toggles it. */
  immersive?: boolean
  defaultImmersive?: boolean
  onImmersiveChange?: (immersive: boolean) => void
  onZoomChange?: (scale: number) => void
  /** Content at the top trailing edge. */
  top?: ReactNode
  /** The leading side of the bottom bar. */
  leading?: ReactNode
  /** The trailing side of the bottom bar. */
  trailing?: ReactNode
  className?: string
  /** Dialogs, alerts and menus that open from the viewer: they show over it and bend the picture. */
  children?: ReactNode
  ref?: Ref<GlassImageViewerHandle>
}

/**
 * A full-screen image viewer, as Quick Look and the Photos viewer on iOS.
 * Pinch, the wheel or a double tap zooms; a drag pans the zoomed picture.
 * A tap hides the bars and turns the background black (immersive mode).
 * A drag down while not zoomed, or Escape, closes it.
 * With a `source` element (the thumbnail) the picture moves out of it and back.
 *
 * The glass bars bend the picture, also while it zooms and pans.
 * The picture must be same-origin or CORS (`crossOrigin`); otherwise the bars keep the CSS glass look.
 */
export function GlassImageViewer({
  src,
  alt = '',
  title,
  source = null,
  maxScale = 4,
  dismissible = true,
  crossOrigin,
  open,
  defaultOpen = false,
  onOpenChange,
  immersive,
  defaultImmersive = false,
  onImmersiveChange,
  onZoomChange,
  top,
  leading,
  trailing,
  className,
  children,
  ref,
}: GlassImageViewerProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [isImmersive, setImmersive] = useControllable(immersive, defaultImmersive, onImmersiveChange)
  const [mounted, setMounted] = useState(isOpen)
  if (isOpen && !mounted) setMounted(true)

  const viewer = useRef<HTMLElement | null>(null)
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const backdrop = useRef<HTMLDivElement | null>(null)
  const img = useRef<HTMLImageElement | null>(null)
  const topBar = useRef<HTMLDivElement | null>(null)
  const bottomBar = useRef<HTMLDivElement | null>(null)
  const closeGlass = useGlass({ material: 'regular' })

  const [view, setView] = useState<ViewTransform>({ scale: 1, x: 0, y: 0 })
  const [animate, setAnimate] = useState(false)
  const [dy, setDy] = useState(0)
  const [dragging, setDragging] = useState(false)
  const zoomed = view.scale > 1.01
  const latest = useRef({ source, setOpen, setImmersive, isImmersive, dismissible, maxScale, onZoomChange, view })
  latest.current = { source, setOpen, setImmersive, isImmersive, dismissible, maxScale, onZoomChange, view }

  // Glass in the viewer bends the picture, with the theme of the page.
  const outer = useSurface()
  const themeRef = useRef(outer.theme)
  themeRef.current = outer.theme
  // Menus, alerts and popovers opened in the viewer go to its own overlay layer: their glass bends the picture.
  const [innerOverlay, setInnerOverlay] = useState<HTMLDivElement | null>(null)
  const inner = useMemo(() => ({ overlay: innerOverlay, theme: outer.theme, scroller: null }), [innerOverlay, outer.theme])

  // Zoom, pan, tap and drag down.
  const surfaceRef = useRef<Surface | null>(null)
  const gestures = useRef<ViewerGestures | null>(null)
  useEffect(() => {
    const el = viewer.current
    if (!el || !stage) return
    setView({ scale: 1, x: 0, y: 0 })
    const surface = new Surface(el, stage, { theme: () => themeRef.current, frost: () => undefined })
    surfaceRef.current = surface
    const g = viewerGestures(stage, {
      maxScale: () => latest.current.maxScale,
      picture: () => (img.current?.naturalWidth ? { w: img.current.naturalWidth, h: img.current.naturalHeight } : null),
      change: (t, a) => {
        setAnimate(a)
        if (t.scale !== latest.current.view.scale) latest.current.onZoomChange?.(t.scale)
        latest.current.view = t
        setView(t)
      },
      tap: () => latest.current.setImmersive(!latest.current.isImmersive),
      dismiss: (d, end) => {
        if (!latest.current.dismissible) return
        if (end && d > 110) {
          // Close from where the drag left the picture.
          const t = { scale: 1 - Math.min(d, 600) / 1500, x: 0, y: d }
          latest.current.view = t
          setView(t)
          latest.current.setOpen(false)
          return
        }
        setDragging(!end)
        setDy(end ? 0 : d)
      },
    })
    gestures.current = g
    return () => {
      g.destroy()
      surface.destroy()
      gestures.current = null
      surfaceRef.current = null
    }
  }, [stage])
  useEffect(() => {
    surfaceRef.current?.invalidate(0)
  }, [outer.theme])

  useImperativeHandle(ref, () => ({
    zoomTo: (scale) => gestures.current?.zoomTo(scale),
    reset: () => gestures.current?.set({ scale: 1, x: 0, y: 0 }),
  }))

  // Open and close motion. The close motion ends before the viewer unmounts.
  useIsoLayoutEffect(() => {
    const el = viewer.current
    const pic = img.current
    if (!el || !pic || !mounted) return
    let live = true
    const fade = [backdrop.current, topBar.current, bottomBar.current]
    if (isOpen) {
      focusOverlay(el)
      // The motion needs the picture size: wait for it a little.
      const run = () => live && viewerMotion(pic, fade, latest.current.source, true)
      if (pic.complete) run()
      else {
        let started = false
        const go = () => !started && (started = true) && run()
        pic.addEventListener('load', go, { once: true })
        setTimeout(go, 250)
      }
    } else viewerMotion(pic, fade, latest.current.source, false, latest.current.view).then(() => live && setMounted(false))
    return () => {
      live = false
    }
  }, [isOpen, mounted])

  // Keys, page scroll, focus return. A new open starts with the bars.
  useEffect(() => {
    if (!isOpen) return
    latest.current.setImmersive(false)
    const back = document.activeElement as HTMLElement | null
    const keys = (e: KeyboardEvent) => {
      // A dialog or a menu over the viewer keeps its own keys.
      if (!keysFor(viewer.current)) return
      const g = gestures.current
      const s = latest.current.view.scale
      if (e.key === 'Escape') {
        if (s > 1.01) g?.set({ scale: 1, x: 0, y: 0 })
        else if (latest.current.dismissible) latest.current.setOpen(false)
        return
      }
      // Typing in a field is not a zoom key.
      if (isTextEntry(document.activeElement)) return
      if (e.key === '+' || e.key === '=') g?.zoomTo(s * 1.5)
      else if (e.key === '-') g?.zoomTo(s / 1.5)
      else if (e.key === '0') g?.set({ scale: 1, x: 0, y: 0 })
    }
    document.addEventListener('keydown', keys)
    const release = holdPageScroll(() => [viewer.current])
    return () => {
      document.removeEventListener('keydown', keys)
      release()
      requestAnimationFrame(() => back?.focus?.({ preventScroll: true }))
    }
  }, [isOpen])

  const t = dragging ? { scale: 1 - Math.min(dy, 600) / 1500, x: 0, y: dy } : view
  const hidden = isImmersive || dragging
  const bars = (
    <>
      <div ref={topBar} className="lg-viewer__bar lg-viewer__bar--top" inert={hidden}>
        <button ref={closeGlass} type="button" className="lg-glass lg-viewer__close" aria-label="Close" onClick={() => setOpen(false)}>
          <IconXmark />
        </button>
        <div className="lg-viewer__title">{title}</div>
        <div className="lg-viewer__end">{top}</div>
      </div>
      {(leading != null || trailing != null) && (
        <div ref={bottomBar} className="lg-viewer__bar lg-viewer__bar--bottom" inert={hidden}>
          <div className="lg-viewer__start">{leading}</div>
          <div className="lg-viewer__end">{trailing}</div>
        </div>
      )}
    </>
  )

  return (
    <Layer>
      {mounted && (
        <section
          ref={viewer}
          className={cx('lg-viewer', isImmersive && 'is-immersive', dragging && 'is-dragging', zoomed && 'is-zoomed', className)}
          role="dialog"
          aria-modal="true"
          aria-label={typeof title === 'string' ? title : alt || undefined}
          tabIndex={-1}
        >
          <div ref={setStage} className={cx('lg-viewer__stage', isImmersive && 'is-immersive')}>
            <div ref={backdrop} className="lg-viewer__backdrop" style={dragging ? { opacity: Math.max(0, 1 - dy / 400) } : undefined} />
            <img
              ref={img}
              className="lg-viewer__img"
              src={src}
              alt={alt}
              crossOrigin={crossOrigin}
              draggable={false}
              data-glass-live=""
              style={{ transform: viewTransformCss(t), transition: animate && !dragging ? undefined : 'none' }}
            />
          </div>
          <SurfaceContext.Provider value={inner}>
            {bars}
            {children}
          </SurfaceContext.Provider>
          <div ref={setInnerOverlay} className="lg-surface__overlay" />
        </section>
      )}
    </Layer>
  )
}
