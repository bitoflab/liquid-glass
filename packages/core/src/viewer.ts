/**
 * Gestures for a full-screen image viewer (Quick Look, the Photos viewer):
 * pinch, wheel and double-tap zoom, pan while zoomed, a tap, and a drag down
 * to close while not zoomed. One code path for mouse, pen and touch (pointer
 * events; the stage needs `touch-action: none`).
 */
import { refreshLive, surfaceFor } from './engine/engine'
import { reduced, spring } from './cover'

/** The image transform: a translation in px from the centred position, then a scale. */
export interface ViewTransform {
  scale: number
  x: number
  y: number
}

export interface ViewerGestureOptions {
  /** The largest scale. */
  maxScale: () => number
  /** The scale that a double tap zooms to. */
  tapScale?: () => number
  /** The size of the picture (its natural size), for the pan limits. Null before it loads. */
  picture: () => { w: number; h: number } | null
  /** The new transform. `animate`: a jump (double tap, release), not a finger move. */
  change: (t: ViewTransform, animate: boolean) => void
  /** A single tap, after the double-tap time. */
  tap?: () => void
  /** A drag down while not zoomed: the distance in px, and `end` on release. */
  dismiss?: (dy: number, end: boolean) => void
}

export interface ViewerGestures {
  get(): ViewTransform
  /** Sets the transform; the scale and the pan go into their limits. */
  set(t: ViewTransform, animate?: boolean): void
  /** Zooms to `scale` around a point in stage px from the top left (default: the centre). */
  zoomTo(scale: number, at?: { x: number; y: number }, animate?: boolean): void
  destroy(): void
}

const TAP_MOVE = 8
const TAP_TIME = 300
const DOUBLE_TIME = 280

/** Attaches the gestures to `stage`, the box that shows the picture with `object-fit: contain`. */
export function viewerGestures(stage: HTMLElement, o: ViewerGestureOptions): ViewerGestures {
  let t: ViewTransform = { scale: 1, x: 0, y: 0 }
  const pointers = new Map<number, { x: number; y: number }>()
  let start: { t: ViewTransform; mid: { x: number; y: number }; dist: number } | null = null
  let down: { x: number; y: number; time: number } | null = null
  let moved = false
  let dismissing = false
  let dy = 0
  let tapTimer = 0
  let lastTap: { x: number; y: number; time: number } | null = null

  const box = () => stage.getBoundingClientRect()
  /** The picture size at scale 1 (fitted in the stage). */
  const fitted = () => {
    const r = box()
    const p = o.picture()
    if (!p || !p.w || !p.h) return { w: r.width, h: r.height }
    const k = Math.min(r.width / p.w, r.height / p.h)
    return { w: p.w * k, h: p.h * k }
  }
  /** The largest pan at a scale: the picture edge stays at the stage edge. */
  const limits = (scale: number) => {
    const r = box()
    const f = fitted()
    return { x: Math.max(0, (f.w * scale - r.width) / 2), y: Math.max(0, (f.h * scale - r.height) / 2) }
  }
  const clamp = (v: ViewTransform): ViewTransform => {
    const scale = Math.min(Math.max(v.scale, 1), o.maxScale())
    const l = limits(scale)
    return { scale, x: Math.min(l.x, Math.max(-l.x, v.x)), y: Math.min(l.y, Math.max(-l.y, v.y)) }
  }
  /** A pan past the limit moves at half speed (rubber band). */
  const soft = (v: ViewTransform): ViewTransform => {
    const l = limits(v.scale)
    const band = (n: number, m: number) => (n > m ? m + (n - m) / 2 : n < -m ? -m + (n + m) / 2 : n)
    return { scale: v.scale, x: band(v.x, l.x), y: band(v.y, l.y) }
  }
  const emit = (v: ViewTransform, animate: boolean) => {
    t = v
    o.change(t, animate)
  }
  /** A point in stage px from the top left, as an offset from the centre. */
  const fromCentre = (p: { x: number; y: number }) => {
    const r = box()
    return { x: p.x - r.width / 2, y: p.y - r.height / 2 }
  }
  /** The transform that zooms to `scale` and keeps the stage point `p` (from the centre) still. */
  const around = (from: ViewTransform, scale: number, p: { x: number; y: number }): ViewTransform => {
    const k = scale / from.scale
    return { scale, x: p.x - k * (p.x - from.x), y: p.y - k * (p.y - from.y) }
  }
  const local = (e: { clientX: number; clientY: number }) => {
    const r = box()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const pair = () => {
    const [a, b] = [...pointers.values()]
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.hypot(a.x - b.x, a.y - b.y) || 1 }
  }

  function onDown(e: PointerEvent) {
    if (e.button > 0) return
    stage.setPointerCapture?.(e.pointerId)
    pointers.set(e.pointerId, local(e))
    if (pointers.size === 1) {
      down = { ...local(e), time: e.timeStamp }
      moved = false
      start = { t, mid: local(e), dist: 1 }
    } else if (pointers.size === 2) {
      // A second finger: a pinch from here. A drag to close stops.
      if (dismissing) {
        dismissing = false
        o.dismiss?.(0, true)
      }
      moved = true
      start = { t, ...pair() }
    }
  }
  function onMove(e: PointerEvent) {
    if (!pointers.has(e.pointerId) || !start) return
    pointers.set(e.pointerId, local(e))
    if (pointers.size >= 2) {
      const { mid, dist } = pair()
      let scale = start.t.scale * (dist / start.dist)
      // Past the limits the pinch slows down.
      const max = o.maxScale()
      if (scale < 1) scale = 1 - (1 - scale) / 3
      if (scale > max) scale = max + (scale - max) / 3
      const m0 = fromCentre(start.mid)
      const m1 = fromCentre(mid)
      const v = around(start.t, scale, m0)
      emit({ scale, x: v.x + m1.x - m0.x, y: v.y + m1.y - m0.y }, false)
      return
    }
    const p = local(e)
    const dx = p.x - start.mid.x
    const ddy = p.y - start.mid.y
    if (!moved && Math.hypot(dx, ddy) < TAP_MOVE) return
    moved = true
    if (start.t.scale > 1.01) {
      emit(soft({ scale: start.t.scale, x: start.t.x + dx, y: start.t.y + ddy }), false)
    } else if (o.dismiss && (dismissing || (ddy > 0 && ddy > Math.abs(dx)))) {
      dismissing = true
      dy = Math.max(0, ddy)
      o.dismiss(dy, false)
    }
  }
  function onUp(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return
    pointers.delete(e.pointerId)
    if (pointers.size === 1) {
      // One finger left after a pinch: it pans from here.
      const [p] = [...pointers.values()]
      start = { t, mid: p, dist: 1 }
      return
    }
    if (pointers.size) return
    if (dismissing) {
      dismissing = false
      o.dismiss?.(dy, true)
      dy = 0
    } else if (moved) {
      const c = clamp(t)
      if (c.scale !== t.scale || c.x !== t.x || c.y !== t.y) emit(c, true)
    } else if (e.type === 'pointerup' && down && e.timeStamp - down.time < TAP_TIME) {
      tapAt(down, e.timeStamp)
    }
    start = null
    down = null
  }
  function tapAt(p: { x: number; y: number }, time: number) {
    if (lastTap && time - lastTap.time < DOUBLE_TIME && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 40) {
      // A double tap: zoom in on the point, or back to fit.
      clearTimeout(tapTimer)
      lastTap = null
      if (t.scale > 1.01) emit({ scale: 1, x: 0, y: 0 }, true)
      else emit(clamp(around(t, o.tapScale?.() ?? Math.min(2.5, o.maxScale()), fromCentre(p))), true)
      return
    }
    lastTap = { ...p, time }
    clearTimeout(tapTimer)
    tapTimer = window.setTimeout(() => {
      lastTap = null
      o.tap?.()
    }, DOUBLE_TIME)
  }
  function onWheel(e: WheelEvent) {
    e.preventDefault()
    // A trackpad pinch comes as a wheel event with ctrlKey.
    const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))
    const scale = Math.min(Math.max(t.scale * k, 1), o.maxScale())
    emit(clamp(around(t, scale, fromCentre(local(e)))), false)
  }
  stage.addEventListener('pointerdown', onDown)
  stage.addEventListener('pointermove', onMove)
  stage.addEventListener('pointerup', onUp)
  stage.addEventListener('pointercancel', onUp)
  stage.addEventListener('wheel', onWheel, { passive: false })

  return {
    get: () => t,
    set: (v, animate = true) => emit(clamp(v), animate),
    zoomTo: (scale, at, animate = true) => {
      const r = box()
      const p = fromCentre(at ?? { x: r.width / 2, y: r.height / 2 })
      emit(clamp(around(t, Math.min(Math.max(scale, 1), o.maxScale()), p)), animate)
    },
    destroy: () => {
      clearTimeout(tapTimer)
        stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
      stage.removeEventListener('wheel', onWheel)
    },
  }
}

/** The CSS transform for a view transform. */
export function viewTransformCss(t: ViewTransform): string {
  return `translate(${t.x}px, ${t.y}px) scale(${t.scale})`
}

/** The box of a picture fitted (`object-fit: contain`) in a box of size `w` × `h`. */
function fit(w: number, h: number, p: { w: number; h: number }) {
  const k = Math.min(w / p.w, h / p.h)
  return { w: p.w * k, h: p.h * k }
}

/**
 * The open or close motion of a viewer. The picture moves between the `source`
 * element (a thumbnail) and its fitted place, with the thumbnail's crop and
 * corner radius; the `fade` elements (the backdrop, the bars) fade.
 * Without a source, or before the picture has a size, everything fades.
 * `from` is the transform the close motion starts at (the current zoom).
 */
export function viewerMotion(
  img: HTMLImageElement,
  fade: (Element | null | undefined)[],
  source: Element | null | undefined,
  entering: boolean,
  from: ViewTransform = { scale: 1, x: 0, y: 0 },
): Promise<void> {
  const fast = reduced()
  const duration = fast ? 150 : entering ? 480 : 340
  const easing = entering ? spring() : 'cubic-bezier(0.4, 0, 0.6, 1)'
  const opts: KeyframeAnimationOptions = { duration, easing, fill: entering ? 'none' : 'forwards' }
  const anims: Animation[] = []
  // A close fade starts at the current opacity (a drag down has dimmed the backdrop).
  for (const el of fade) {
    if (!el) continue
    const now = getComputedStyle(el).opacity
    anims.push(el.animate(entering ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: now }, { opacity: 0 }], { ...opts, easing: 'ease' }))
  }

  const box = img.getBoundingClientRect()
  const pic = img.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : null
  const here = { transform: viewTransformCss(from), clipPath: 'inset(0px round 0px)', opacity: 1 }
  let there: Keyframe
  if (!fast && pic && source?.isConnected && box.width) {
    // The picture's untransformed box is the image element box; the source is in page px.
    const s = source.getBoundingClientRect()
    const f = fit(box.width / from.scale, box.height / from.scale, pic)
    const k = Math.max(s.width / f.w, s.height / f.h)
    const cx = box.left + box.width / 2 - from.x
    const cy = box.top + box.height / 2 - from.y
    const w = box.width / from.scale
    const h = box.height / from.scale
    const r = (parseFloat(getComputedStyle(source).borderTopLeftRadius) || 0) / k
    there = {
      transform: `translate(${s.left + s.width / 2 - cx}px, ${s.top + s.height / 2 - cy}px) scale(${k})`,
      clipPath: `inset(${(h - s.height / k) / 2}px ${(w - s.width / k) / 2}px round ${r}px)`,
      opacity: 1,
    }
  } else there = { transform: `${here.transform} scale(0.92)`, clipPath: here.clipPath, opacity: 0 }
  anims.push(img.animate(entering ? [there, here] : [here, there], opts))

  // Web animations fire no CSS events: paint the live picture each frame.
  let on = true
  const frame = () => {
    if (!on) return
    refreshLive(img)
    requestAnimationFrame(frame)
  }
  frame()
  // The raster may show the backdrop half faded in: take it again at the end.
  const end = () => {
    on = false
    if (entering) surfaceFor(img)?.invalidate(0)
  }
  return Promise.all(anims.map((a) => a.finished)).then(end, end)
}
