/** Signature pad: pointer input, smooth strokes that vary in width, undo, resize and export. */

/** The texts of the signature pad. Replace them to translate the pad. */
export interface SignatureLabels {
  /** The accessible name of the pad. */
  label: string
  placeholder: string
  clear: string
  undo: string
  confirm: string
  /** The text alternative of the drawing. */
  status: (strokes: number) => string
}

export const SIGNATURE_LABELS: SignatureLabels = {
  label: 'Signature',
  placeholder: 'Sign here',
  clear: 'Clear',
  undo: 'Undo',
  confirm: 'Done',
  status: (n) => (n ? `Signed, ${n} ${n === 1 ? 'stroke' : 'strokes'}` : 'Empty. Draw with a mouse, a finger or a pen.'),
}

/** One point of a stroke, in CSS px from the top-left corner of the canvas. `w` is the line width at the point. */
export interface SignaturePoint {
  x: number
  y: number
  w: number
  t: number
}

export interface SignatureStroke {
  color: string
  points: SignaturePoint[]
}

export interface SignaturePadOptions {
  /** The ink colour. Empty: the CSS `color` of the canvas when the stroke starts. */
  penColor?: string
  /** The mean line width in CSS px. */
  lineWidth?: number
  /** A colour that fills the canvas under the ink, also in the export. Empty: transparent. */
  backgroundColor?: string
  disabled?: boolean
  onStart?: () => void
  onEnd?: () => void
  /** The number of strokes changed. */
  onChange?: (strokes: number) => void
}

export interface SignatureExportOptions {
  /** Cut the image to the drawn area, with `padding` CSS px around it. */
  trim?: boolean
  padding?: number
}

export interface SignaturePad {
  readonly strokes: SignatureStroke[]
  isEmpty(): boolean
  clear(): void
  /** Removes the last stroke. */
  undo(): void
  /** Draws again at the current size and device pixel ratio. */
  resize(): void
  setOptions(patch: Partial<SignaturePadOptions>): void
  /** A new canvas with the drawing at the device pixel ratio. */
  toCanvas(options?: SignatureExportOptions): HTMLCanvasElement
  /** A data URL of the drawing. An empty pad gives `''`. */
  toDataURL(type?: string, quality?: number, options?: SignatureExportOptions): string
  /** A Blob of the drawing. An empty pad gives `null`. */
  toBlob(type?: string, quality?: number, options?: SignatureExportOptions): Promise<Blob | null>
  destroy(): void
}

const MIN_DISTANCE = 1.5

/** The line width at a point: pressure from a pen, or else speed (fast is thin, as with a real pen). */
export function signatureWidth(lineWidth: number, velocity: number, pressure?: number): number {
  if (pressure !== undefined) return lineWidth * (0.35 + 1.3 * Math.min(1, Math.max(0, pressure)))
  return Math.min(lineWidth * 1.6, Math.max(lineWidth * 0.45, (lineWidth * 1.6) / (1 + velocity * 0.6)))
}

/** The box of the ink, in CSS px, or null without ink. */
export function signatureBounds(strokes: SignatureStroke[]): { x: number; y: number; width: number; height: number } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const s of strokes)
    for (const p of s.points) {
      const r = p.w / 2 + 1
      x0 = Math.min(x0, p.x - r)
      y0 = Math.min(y0, p.y - r)
      x1 = Math.max(x1, p.x + r)
      y1 = Math.max(y1, p.y + r)
    }
  return x0 === Infinity ? null : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

const mid = (a: SignaturePoint, b: SignaturePoint): SignaturePoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: (a.w + b.w) / 2, t: b.t })

/**
 * Fills a curve from `a` to `b` with round dots, so the width can change along it.
 * With `c`, the curve is quadratic with `c` as the control point.
 */
function dots(ctx: CanvasRenderingContext2D, a: SignaturePoint, b: SignaturePoint, c?: SignaturePoint) {
  const len = c ? Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y) : Math.hypot(b.x - a.x, b.y - a.y)
  const steps = Math.max(1, Math.ceil(len / Math.max(0.35, Math.min(a.w, b.w) / 5)))
  ctx.beginPath()
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    const x = c ? u * u * a.x + 2 * u * t * c.x + t * t * b.x : a.x + (b.x - a.x) * t
    const y = c ? u * u * a.y + 2 * u * t * c.y + t * t * b.y : a.y + (b.y - a.y) * t
    const r = (a.w + (b.w - a.w) * t) / 2
    ctx.moveTo(x + r, y)
    ctx.arc(x, y, r, 0, Math.PI * 2)
  }
  ctx.fill()
}

/** Draws the part of a stroke that point `i` adds. `end` closes the stroke at its last point. */
function drawStep(ctx: CanvasRenderingContext2D, s: SignatureStroke, i: number, end = false) {
  const p = s.points
  ctx.fillStyle = s.color
  if (end) {
    const n = p.length
    if (n === 1) dots(ctx, p[0], p[0])
    else dots(ctx, mid(p[n - 2], p[n - 1]), p[n - 1])
    return
  }
  if (i === 0) dots(ctx, p[0], p[0])
  else if (i === 1) dots(ctx, p[0], mid(p[0], p[1]))
  else dots(ctx, mid(p[i - 2], p[i - 1]), mid(p[i - 1], p[i]), p[i - 1])
}

function drawStroke(ctx: CanvasRenderingContext2D, s: SignatureStroke) {
  for (let i = 0; i < s.points.length; i++) drawStep(ctx, s, i)
  drawStep(ctx, s, 0, true)
}

/**
 * Turns a canvas into a signature pad. The pad keeps the strokes as points,
 * so it draws them again after a resize or a change of the device pixel ratio.
 * Give the canvas `touch-action: none`.
 */
export function createSignaturePad(canvas: HTMLCanvasElement, options: SignaturePadOptions = {}): SignaturePad {
  let opts: SignaturePadOptions = { lineWidth: 3, ...options }
  const ctx = canvas.getContext('2d')!
  const strokes: SignatureStroke[] = []
  let current: SignatureStroke | null = null
  let pointer = -1
  let rect: DOMRect | null = null
  let velocity = 0
  let width = 0, height = 0, dpr = 0

  function paint() {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (opts.backgroundColor) {
      ctx.fillStyle = opts.backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    strokes.forEach((s) => drawStroke(ctx, s))
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, r = window.devicePixelRatio || 1
    if (w === width && h === height && r === dpr) return
    width = w
    height = h
    dpr = r
    canvas.width = Math.max(1, Math.round(w * r))
    canvas.height = Math.max(1, Math.round(h * r))
    paint()
    watchRatio()
  }

  // A change of the device pixel ratio (zoom, another screen) does not resize the box.
  let ratioQuery: MediaQueryList | null = null
  function watchRatio() {
    ratioQuery?.removeEventListener('change', resize)
    ratioQuery = matchMedia(`(resolution: ${dpr}dppx)`)
    ratioQuery.addEventListener('change', resize)
  }
  const ro = new ResizeObserver(() => resize())
  ro.observe(canvas)

  function point(e: PointerEvent, last?: SignaturePoint): SignaturePoint | null {
    const x = e.clientX - rect!.left, y = e.clientY - rect!.top, t = e.timeStamp
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : undefined
    const lw = opts.lineWidth ?? 3
    if (!last) {
      velocity = 0
      return { x, y, t, w: signatureWidth(lw, 0.8, pressure) }
    }
    const d = Math.hypot(x - last.x, y - last.y)
    if (d < MIN_DISTANCE) return null
    const v = d / Math.max(1, t - last.t)
    velocity = 0.7 * v + 0.3 * velocity
    // Ease the width, so it does not jump between two points.
    return { x, y, t, w: last.w * 0.55 + signatureWidth(lw, velocity, pressure) * 0.45 }
  }

  function add(p: SignaturePoint) {
    current!.points.push(p)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawStep(ctx, current!, current!.points.length - 1)
  }

  function down(e: PointerEvent) {
    if (opts.disabled || current || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.preventDefault()
    resize()
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {
      /* synthetic pointer */
    }
    pointer = e.pointerId
    rect = canvas.getBoundingClientRect()
    current = { color: opts.penColor || getComputedStyle(canvas).color, points: [] }
    strokes.push(current)
    add(point(e)!)
    opts.onStart?.()
    opts.onChange?.(strokes.length)
  }
  function move(e: PointerEvent) {
    if (!current || e.pointerId !== pointer) return
    const list = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : []
    for (const c of list.length ? list : [e]) {
      const p = point(c, current.points[current.points.length - 1])
      if (p) add(p)
    }
  }
  function up(e: PointerEvent) {
    if (!current || e.pointerId !== pointer) return
    if (e.type === 'pointerup') {
      const p = point(e, current.points[current.points.length - 1])
      if (p) add(p)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawStep(ctx, current, 0, true)
    current = null
    pointer = -1
    opts.onEnd?.()
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  resize()

  function toCanvas(o: SignatureExportOptions = {}) {
    const out = document.createElement('canvas')
    let x = 0, y = 0, w = width, h = height
    const box = o.trim ? signatureBounds(strokes) : null
    if (box) {
      const pad = o.padding ?? 0
      x = Math.max(0, Math.floor(box.x - pad))
      y = Math.max(0, Math.floor(box.y - pad))
      w = Math.min(width, Math.ceil(box.x + box.width + pad)) - x
      h = Math.min(height, Math.ceil(box.y + box.height + pad)) - y
    }
    out.width = Math.max(1, Math.round(w * dpr))
    out.height = Math.max(1, Math.round(h * dpr))
    out.getContext('2d')!.drawImage(canvas, Math.round(x * dpr), Math.round(y * dpr), out.width, out.height, 0, 0, out.width, out.height)
    return out
  }

  return {
    strokes,
    isEmpty: () => strokes.length === 0,
    clear() {
      strokes.length = 0
      current = null
      paint()
      opts.onChange?.(0)
    },
    undo() {
      if (!strokes.length) return
      if (strokes.pop() === current) current = null
      paint()
      opts.onChange?.(strokes.length)
    },
    resize,
    setOptions(patch) {
      const bg = opts.backgroundColor
      opts = { ...opts, ...patch }
      if (opts.backgroundColor !== bg) paint()
    },
    toCanvas,
    toDataURL: (type = 'image/png', quality, o) => (strokes.length ? toCanvas(o).toDataURL(type, quality) : ''),
    toBlob: (type = 'image/png', quality, o) =>
      strokes.length ? new Promise((r) => toCanvas(o).toBlob(r, type, quality)) : Promise.resolve(null),
    destroy() {
      ro.disconnect()
      ratioQuery?.removeEventListener('change', resize)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    },
  }
}
