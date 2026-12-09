/**
 * Cropper helpers: the geometry of the crop frame and the image under it,
 * the pan and pinch gestures, and a canvas with the cropped picture.
 *
 * The crop is a rectangle in the px of the image after the quarter turns
 * (`rotation`) and the mirror (`flip`). The straighten `angle` turns the image
 * around the centre of the crop. The crop always stays on the image.
 */
import { reduced } from './cover'

/** A rectangle in image px. */
export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

/** A box in px of the stage, from its top left corner. */
export interface CropBox {
  left: number
  top: number
  width: number
  height: number
}

/** A size in px. */
export interface CropSize {
  w: number
  h: number
}

/** The edit of a picture: the crop, the straighten angle, the quarter turns and the mirror. */
export interface CropState {
  crop: CropRect
  /** Degrees, clockwise. */
  angle: number
  /** Quarter turns in degrees, clockwise: 0, 90, 180 or 270. */
  rotation: number
  /** Mirrored left to right. */
  flip: boolean
}

/**
 * How the image shows on the stage: `k` stage px for each image px, and the
 * stage point (`sx`, `sy`) that shows the image point (`ix`, `iy`).
 */
export interface CropView {
  k: number
  sx: number
  sy: number
  ix: number
  iy: number
}

/** A handle of the crop frame: a corner or an edge, by compass direction. */
export type CropHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

/** The handles, clockwise from the top left corner. */
export const CROP_HANDLES: CropHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

/**
 * The aspect ratios of the aspect menu, in landscape form. `original` is the
 * ratio of the picture, `free` has no fixed ratio. A ratio `w:h` with `w < h`
 * is the portrait form.
 */
export const CROP_ASPECTS = ['original', 'free', 'square', '16:9', '10:8', '7:5', '4:3', '5:3', '3:2']

/** The texts of the cropper. Replace them to translate the cropper. */
export interface CropperLabels {
  /** The accessible name of the cropper. */
  label: string
  reset: string
  rotate: string
  flip: string
  aspect: string
  straighten: string
  original: string
  free: string
  square: string
  portrait: string
  landscape: string
  /** The accessible name of a handle. */
  handle: (handle: CropHandle) => string
}

const HANDLE_NAMES: Record<CropHandle, string> = {
  nw: 'Top left corner',
  n: 'Top edge',
  ne: 'Top right corner',
  e: 'Right edge',
  se: 'Bottom right corner',
  s: 'Bottom edge',
  sw: 'Bottom left corner',
  w: 'Left edge',
}

export const CROPPER_LABELS: CropperLabels = {
  label: 'Crop',
  reset: 'Reset',
  rotate: 'Rotate',
  flip: 'Flip',
  aspect: 'Aspect Ratio',
  straighten: 'Straighten',
  original: 'Original',
  free: 'Freeform',
  square: 'Square',
  portrait: 'Portrait',
  landscape: 'Landscape',
  handle: (h) => HANDLE_NAMES[h],
}

const rad = (deg: number) => (deg * Math.PI) / 180
/** Turns a vector clockwise (on screen) by `deg`. */
function turn(x: number, y: number, deg: number): [number, number] {
  const c = Math.cos(rad(deg))
  const s = Math.sin(rad(deg))
  return [x * c - y * s, x * s + y * c]
}
/** Half the width and the height of the box around a `w` × `h` rectangle turned by `deg`. */
function extents(w: number, h: number, deg: number) {
  const c = Math.abs(Math.cos(rad(deg)))
  const s = Math.abs(Math.sin(rad(deg)))
  return { x: (w * c + h * s) / 2, y: (w * s + h * c) / 2 }
}
const centre = (r: CropRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })

/** A rotation as 0, 90, 180 or 270. */
export function quarterTurn(rotation: number): number {
  return ((Math.round(rotation / 90) * 90) % 360 + 360) % 360
}

/** The size of the image after the quarter turns. */
export function orientedSize(natural: CropSize, rotation: number): CropSize {
  return quarterTurn(rotation) % 180 ? { w: natural.h, h: natural.w } : { w: natural.w, h: natural.h }
}

/**
 * The width / height of an aspect, or null for `free`. `original` is the
 * ratio of `size`, the image after the quarter turns.
 */
export function cropRatio(aspect: string, size: CropSize): number | null {
  if (aspect === 'free') return null
  if (aspect === 'original') return size.h ? size.w / size.h : 1
  if (aspect === 'square') return 1
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(aspect)
  return m && +m[1] > 0 && +m[2] > 0 ? +m[1] / +m[2] : null
}

/** `portrait` or `landscape` for a `w:h` aspect; null for the other aspects and for squares. */
export function aspectOrientation(aspect: string): 'portrait' | 'landscape' | null {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(aspect)
  if (!m || +m[1] === +m[2]) return null
  return +m[1] < +m[2] ? 'portrait' : 'landscape'
}

/** A `w:h` aspect turned a quarter: 16:9 becomes 9:16. Other aspects stay. */
export function turnAspect(aspect: string): string {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(aspect)
  return m ? `${m[2]}:${m[1]}` : aspect
}

/** True when the crop turned by `angle` is on the image of `size`. */
export function cropFits(r: CropRect, size: CropSize, angle: number, slack = 0.5): boolean {
  const e = extents(r.width, r.height, angle)
  const c = centre(r)
  return c.x - e.x >= -slack && c.x + e.x <= size.w + slack && c.y - e.y >= -slack && c.y + e.y <= size.h + slack
}

/**
 * The crop moved onto the image of `size`, and made smaller around its centre
 * when it is too large at `angle`. The ratio stays.
 */
export function clampCrop(r: CropRect, size: CropSize, angle: number): CropRect {
  const e = extents(r.width, r.height, angle)
  const s = Math.min(1, size.w / 2 / (e.x || 1), size.h / 2 / (e.y || 1))
  const w = r.width * s
  const h = r.height * s
  const e2 = extents(w, h, angle)
  const c = centre(r)
  const cx = Math.min(size.w - e2.x, Math.max(e2.x, c.x))
  const cy = Math.min(size.h - e2.y, Math.max(e2.y, c.y))
  return { x: cx - w / 2, y: cy - h / 2, width: w, height: h }
}

/**
 * The largest crop with `ratio` (width / height; null: the ratio of the
 * image) on the image of `size` at `angle`, near `at` (default: the centre).
 */
export function largestCrop(size: CropSize, angle: number, ratio: number | null, at?: { x: number; y: number }): CropRect {
  const a = ratio ?? size.w / size.h
  const c = Math.abs(Math.cos(rad(angle)))
  const s = Math.abs(Math.sin(rad(angle)))
  const h = Math.min(size.w / (a * c + s), size.h / (a * s + c))
  const w = a * h
  const p = at ?? { x: size.w / 2, y: size.h / 2 }
  return clampCrop({ x: p.x - w / 2, y: p.y - h / 2, width: w, height: h }, size, angle)
}

/** True when two crops are the same to `slack` px. */
export function sameCrop(a: CropRect | null | undefined, b: CropRect | null | undefined, slack = 0.5): boolean {
  if (!a || !b) return a === b
  return Math.abs(a.x - b.x) <= slack && Math.abs(a.y - b.y) <= slack && Math.abs(a.width - b.width) <= slack && Math.abs(a.height - b.height) <= slack
}

/** The view that shows the crop as large as fits in `area`, in its centre. */
export function fitCrop(r: CropRect, area: CropBox): CropView {
  const k = Math.min(area.width / r.width, area.height / r.height)
  const c = centre(r)
  return { k: Number.isFinite(k) && k > 0 ? k : 1, sx: area.left + area.width / 2, sy: area.top + area.height / 2, ix: c.x, iy: c.y }
}

/** The crop frame on the stage. */
export function cropFrame(r: CropRect, view: CropView, angle: number): CropBox {
  const c = centre(r)
  const [dx, dy] = turn(c.x - view.ix, c.y - view.iy, angle)
  const w = r.width * view.k
  const h = r.height * view.k
  return { left: view.sx + dx * view.k - w / 2, top: view.sy + dy * view.k - h / 2, width: w, height: h }
}

/** The crop that a frame on the stage shows. */
export function frameCrop(b: CropBox, view: CropView, angle: number): CropRect {
  const [dx, dy] = turn(b.left + b.width / 2 - view.sx, b.top + b.height / 2 - view.sy, -angle)
  const w = b.width / view.k
  const h = b.height / view.k
  return { x: view.ix + dx / view.k - w / 2, y: view.iy + dy / view.k - h / 2, width: w, height: h }
}

/**
 * The CSS transform of an `<img>` at the top left of the stage, at its
 * natural size, with `transform-origin: 0 0`.
 */
export function cropImageTransform(view: CropView, angle: number, rotation: number, flip: boolean, natural: CropSize): string {
  const { w, h } = natural
  const r = quarterTurn(rotation)
  const quarter = r === 90 ? `translate(${h}px, 0px) rotate(90deg)` : r === 180 ? `translate(${w}px, ${h}px) rotate(180deg)` : r === 270 ? `translate(0px, ${w}px) rotate(270deg)` : ''
  const mirror = flip ? `translate(${w}px, 0px) scale(-1, 1)` : ''
  return `translate(${view.sx}px, ${view.sy}px) scale(${view.k}) rotate(${angle}deg) translate(${-view.ix}px, ${-view.iy}px) ${quarter} ${mirror}`.trim()
}

/** The crop after the image moves `dx`, `dy` stage px under a fixed frame. `k`: stage px per image px. */
export function panCrop(r: CropRect, dx: number, dy: number, k: number, angle: number, size: CropSize): CropRect {
  const [ix, iy] = turn(-dx / k, -dy / k, -angle)
  return clampCrop({ ...r, x: r.x + ix, y: r.y + iy }, size, angle)
}

/**
 * The crop after a zoom by `factor` (above 1 zooms in) around the stage point
 * `at`. `view` shows `r`. The crop gets no narrower than `min` image px.
 */
export function zoomCrop(r: CropRect, factor: number, at: { x: number; y: number }, view: CropView, angle: number, size: CropSize, min: number): CropRect {
  const [dx, dy] = turn(at.x - view.sx, at.y - view.sy, -angle)
  const px = view.ix + dx / view.k
  const py = view.iy + dy / view.k
  const smallest = Math.min(r.width, r.height)
  const f = factor > 1 ? Math.min(factor, Math.max(1, smallest / min)) : factor
  const c = centre(r)
  const w = r.width / f
  const h = r.height / f
  const cx = px - (px - c.x) / f
  const cy = py - (py - c.y) / f
  return clampCrop({ x: cx - w / 2, y: cy - h / 2, width: w, height: h }, size, angle)
}

/**
 * The frame after a drag of `handle` by `dx`, `dy` stage px from `start`.
 * The frame keeps `ratio` (null: any ratio), stays in `bounds`, gets no
 * smaller than `min` px, and stops where `fits` returns false.
 */
export function resizeCropFrame(start: CropBox, handle: CropHandle, dx: number, dy: number, ratio: number | null, bounds: CropBox, min: number, fits: (b: CropBox) => boolean): CropBox {
  const hx = handle.includes('w') ? -1 : handle.includes('e') ? 1 : 0
  const vy = handle.includes('n') ? -1 : handle.includes('s') ? 1 : 0
  const l0 = start.left
  const t0 = start.top
  const r0 = l0 + start.width
  const b0 = t0 + start.height
  const bl = bounds.left
  const bt = bounds.top
  const br = bounds.left + bounds.width
  const bb = bounds.top + bounds.height
  const box = (l: number, t: number, r: number, b: number): CropBox => ({ left: l, top: t, width: r - l, height: b - t })
  let target: CropBox
  if (ratio == null) {
    let l = l0
    let r = r0
    let t = t0
    let b = b0
    if (hx < 0) l = Math.min(r0 - min, Math.max(bl, l0 + dx))
    if (hx > 0) r = Math.max(l0 + min, Math.min(br, r0 + dx))
    if (vy < 0) t = Math.min(b0 - min, Math.max(bt, t0 + dy))
    if (vy > 0) b = Math.max(t0 + min, Math.min(bb, b0 + dy))
    // Each axis stops at the image edge on its own, so that a corner slides along an edge.
    const sx = box(l, t0, r, b0)
    const across = search(start, sx, fits)
    target = box(across.left, across.top, across.left + across.width, across.top + across.height)
    const down = box(target.left, t, target.left + target.width, b)
    return search(target, down, fits)
  }
  const lo = Math.max(min, min * ratio)
  if (hx && vy) {
    // A corner: the opposite corner stays.
    const ax = hx > 0 ? l0 : r0
    const ay = vy > 0 ? t0 : b0
    let w = Math.max(start.width + hx * dx, (start.height + vy * dy) * ratio)
    const maxW = Math.min(hx > 0 ? br - ax : ax - bl, (vy > 0 ? bb - ay : ay - bt) * ratio)
    w = Math.max(Math.min(lo, maxW), Math.min(w, maxW))
    const h = w / ratio
    const l = hx > 0 ? ax : ax - w
    const t = vy > 0 ? ay : ay - h
    target = { left: l, top: t, width: w, height: h }
  } else if (hx) {
    // A side edge: the opposite edge stays, and the height grows around the middle.
    const ax = hx > 0 ? l0 : r0
    const cy = t0 + start.height / 2
    const maxW = Math.min(hx > 0 ? br - ax : ax - bl, 2 * Math.min(cy - bt, bb - cy) * ratio)
    const w = Math.max(Math.min(lo, maxW), Math.min(start.width + hx * dx, maxW))
    const h = w / ratio
    target = { left: hx > 0 ? ax : ax - w, top: cy - h / 2, width: w, height: h }
  } else {
    const ay = vy > 0 ? t0 : b0
    const cx = l0 + start.width / 2
    const maxH = Math.min(vy > 0 ? bb - ay : ay - bt, (2 * Math.min(cx - bl, br - cx)) / ratio)
    const h = Math.max(Math.min(lo / ratio, maxH), Math.min(start.height + vy * dy, maxH))
    const w = h * ratio
    target = { left: cx - w / 2, top: vy > 0 ? ay : ay - h, width: w, height: h }
  }
  return search(start, target, fits)
}

/** The box on the way from `a` to `b` that is nearest to `b` and still fits. */
function search(a: CropBox, b: CropBox, fits: (b: CropBox) => boolean): CropBox {
  const at = (t: number): CropBox => ({
    left: a.left + (b.left - a.left) * t,
    top: a.top + (b.top - a.top) * t,
    width: a.width + (b.width - a.width) * t,
    height: a.height + (b.height - a.height) * t,
  })
  if (fits(b)) return b
  let lo = 0
  let hi = 1
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    if (fits(at(mid))) lo = mid
    else hi = mid
  }
  return at(lo)
}

/** The crop after a quarter turn to the left. `size` is the image size before the turn. */
export function turnCropLeft(r: CropRect, size: CropSize): CropRect {
  return { x: r.y, y: size.w - r.x - r.width, width: r.height, height: r.width }
}

/** The crop after a mirror left to right. `size` is the image size after the quarter turns. */
export function flipCrop(r: CropRect, size: CropSize): CropRect {
  return { ...r, x: size.w - r.x - r.width }
}

/** The options of `cropGesture`. */
export interface CropGestureOptions {
  /** True for a press that the gesture must leave alone, such as a press on a handle. */
  skip?: (e: PointerEvent) => boolean
  /** A drag, a pinch or a wheel zoom starts. */
  start?(): void
  /** The pointers moved `dx`, `dy` px. */
  pan(dx: number, dy: number): void
  /** A pinch or the wheel: zoom by `factor` (above 1 zooms in) around a stage point. */
  zoom(factor: number, at: { x: number; y: number }): void
  /** The gesture ends. */
  end?(): void
}

/**
 * Drag, pinch and wheel on the stage of a cropper, in stage px. One code
 * path for mouse, pen and touch: the stage needs `touch-action: none`.
 * Returns a function that removes the listeners.
 */
export function cropGesture(stage: HTMLElement, o: CropGestureOptions): () => void {
  const pointers = new Map<number, { x: number; y: number }>()
  let last: { x: number; y: number; d: number } | null = null
  let wheelTimer = 0
  const local = (e: { clientX: number; clientY: number }) => {
    const r = stage.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const now = () => {
    const ps = [...pointers.values()]
    const x = ps.reduce((s, p) => s + p.x, 0) / ps.length
    const y = ps.reduce((s, p) => s + p.y, 0) / ps.length
    const d = ps.length > 1 ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0
    return { x, y, d }
  }
  function down(e: PointerEvent) {
    if (e.button > 0 || o.skip?.(e)) return
    stage.setPointerCapture?.(e.pointerId)
    pointers.set(e.pointerId, local(e))
    if (pointers.size === 1) o.start?.()
    last = now()
  }
  function move(e: PointerEvent) {
    if (!pointers.has(e.pointerId) || !last) return
    pointers.set(e.pointerId, local(e))
    const n = now()
    if (n.d && last.d) o.zoom(n.d / last.d, n)
    if (n.x !== last.x || n.y !== last.y) o.pan(n.x - last.x, n.y - last.y)
    last = n
  }
  function up(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return
    if (pointers.size) {
      last = now()
      return
    }
    last = null
    o.end?.()
  }
  function wheel(e: WheelEvent) {
    e.preventDefault()
    if (!wheelTimer) o.start?.()
    clearTimeout(wheelTimer)
    wheelTimer = window.setTimeout(() => {
      wheelTimer = 0
      o.end?.()
    }, 250)
    // A trackpad pinch comes as a wheel event with ctrlKey.
    o.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), local(e))
  }
  stage.addEventListener('pointerdown', down)
  stage.addEventListener('pointermove', move)
  stage.addEventListener('pointerup', up)
  stage.addEventListener('pointercancel', up)
  stage.addEventListener('wheel', wheel, { passive: false })
  return () => {
    clearTimeout(wheelTimer)
    stage.removeEventListener('pointerdown', down)
    stage.removeEventListener('pointermove', move)
    stage.removeEventListener('pointerup', up)
    stage.removeEventListener('pointercancel', up)
    stage.removeEventListener('wheel', wheel)
  }
}

/** The px that an arrow key moves a handle: `step`, or 5 × `step` with Shift. Null for other keys. */
export function cropHandleKey(key: string, shift: boolean, step = 4): { dx: number; dy: number } | null {
  const d = shift ? step * 5 : step
  if (key === 'ArrowLeft') return { dx: -d, dy: 0 }
  if (key === 'ArrowRight') return { dx: d, dy: 0 }
  if (key === 'ArrowUp') return { dx: 0, dy: -d }
  if (key === 'ArrowDown') return { dx: 0, dy: d }
  return null
}

/**
 * Turns the element from a quarter turn to the right (after a turn to the
 * left), or from a mirror (after a flip), to where it is now. `scale` is the
 * size before / the size now. Off with reduced motion.
 */
export function cropTurnMotion(el: Element | null | undefined, kind: 'rotate' | 'flip', scale = 1) {
  if (!el || reduced()) return
  const from = kind === 'rotate' ? `rotate(90deg) scale(${scale})` : 'scaleX(-1)'
  el.animate([{ transform: from }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' })
}

/** The options of `cropToCanvas`. */
export interface CropCanvasOptions {
  /** Canvas px for each image px. Default: 1. */
  scale?: number
  /** Draw into this canvas. Default: a new canvas. */
  canvas?: HTMLCanvasElement
}

/**
 * Draws the cropped picture into a canvas, with the angle, the quarter turns
 * and the mirror. The canvas is `crop.width` × `crop.height` px (times
 * `scale`). A picture from another origin needs CORS (`crossorigin`), or the
 * canvas cannot export.
 */
export function cropToCanvas(img: HTMLImageElement | HTMLCanvasElement | ImageBitmap, state: CropState, options: CropCanvasOptions = {}): HTMLCanvasElement {
  const scale = options.scale ?? 1
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height
  const canvas = options.canvas ?? document.createElement('canvas')
  const { crop, angle, flip } = state
  canvas.width = Math.max(1, Math.round(crop.width * scale))
  canvas.height = Math.max(1, Math.round(crop.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.translate(crop.width / 2, crop.height / 2)
  ctx.rotate(rad(angle))
  ctx.translate(-(crop.x + crop.width / 2), -(crop.y + crop.height / 2))
  const r = quarterTurn(state.rotation)
  if (r === 90) ctx.translate(h, 0)
  else if (r === 180) ctx.translate(w, h)
  else if (r === 270) ctx.translate(0, w)
  ctx.rotate(rad(r))
  if (flip) {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  return canvas
}
