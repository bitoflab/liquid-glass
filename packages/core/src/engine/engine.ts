// The glass engine.
//
// One WebGL2 context (on a canvas that is never in the page) draws every glass.
// Each glass element owns a plain 2D canvas behind its content; after a draw the
// engine copies the result into it. One context means no browser limit on the
// number of glass elements.
//
// A Surface is the region the glass bends: its content is rasterized into a
// texture (see snapshot.ts) whenever it changes. Scrolling needs no new
// raster: the engine samples the texture at the scroll offset.
//
// Live elements do not go into the raster. A `<video data-glass-live>` in the
// content paints each new frame into the raster at its place, and the engine
// uploads the result again. An `<img>` or `<canvas>` with `data-glass-live`
// paints the same way when it moves or changes: when one of its attributes
// changes (a `style` transform, for example), during its CSS transitions and
// animations, and on `refreshLive(el)`. Each paint starts from a clean copy of
// the raster, so a moved element leaves no old pixels. The pixels must be
// same-origin or CORS: otherwise the surface keeps the CSS look.
//
// Without WebGL2, or when the browser refuses to rasterize the DOM, nothing is
// drawn and the elements keep their CSS look (backdrop-filter).

import { FRAGMENT, VERTEX } from './shader'
import { rasterize } from './snapshot'
import { glassSettings, resolveLook, type GlassOptions, type GlassSettings, type GlassTheme } from './materials'

const MAX_TEX = 4096
const MAX_DPR = 2
/**
 * The largest area of the shared canvas, in device pixels (4096 × 4096). Safari
 * limits the area of a canvas to about this value, and iOS can limit it more.
 * A larger canvas gets a smaller drawing buffer, or no drawing.
 */
const MAX_CANVAS_AREA = 16_777_216

// ————— GL —————

interface Gl {
  gl: WebGL2RenderingContext
  canvas: HTMLCanvasElement
  u: Record<string, WebGLUniformLocation | null>
  /** The largest drawing buffer side that the GPU gives, in device pixels. */
  max: number
}

let glState: Gl | null | undefined

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('[liquid-glass] shader:', gl.getShaderInfoLog(s))
    return null
  }
  return s
}

function initGl(): Gl | null {
  if (glState !== undefined) return glState
  glState = null
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return null
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)
  if (!vs || !fs) return null
  const program = gl.createProgram()!
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.bindAttribLocation(program, 0, 'aPos')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const names = ['uTex', 'uTexSize', 'uTexScale', 'uSize', 'uPad', 'uRadius', 'uTail', 'uOrigin', 'uRectScale', 'uPx', 'uBlur', 'uRefract', 'uBezel', 'uDispersion', 'uSaturation', 'uLift', 'uTint', 'uSpecular', 'uLight', 'uMagnify', 'uDim', 'uCount', 'uBoxes', 'uRadii', 'uMerge', 'uBoxTint', 'uOuter', 'uOuterBlur', 'uOuterSaturation', 'uOuterLift', 'uOuterTint']
  const u: Gl['u'] = {}
  for (const n of names) u[n] = gl.getUniformLocation(program, n)
  gl.uniform1i(u.uTex, 0)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    glState = undefined
    for (const s of surfaces) s.dropTexture()
    for (const i of instances) i.unready()
  })
  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array
  const max = Math.min(viewport[0], viewport[1], gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number)
  glState = { gl, canvas, u, max }
  return glState
}

/** True when this browser can draw the glass (WebGL2 present). */
export function glassSupported(): boolean {
  return !!initGl()
}

// ————— Surfaces —————

export interface SurfaceOptions {
  theme: () => GlassTheme
  frost: () => number | undefined
}

const surfaces = new Set<Surface>()
const surfaceOfFrame = new WeakMap<Element, Surface>()

export class Surface {
  texture: WebGLTexture | null = null
  texScale = 1
  texW = 0
  texH = 0
  version = 0
  failed = false
  /** The last raster. Live elements paint into it. */
  private base: HTMLCanvasElement | null = null
  /** A copy of the raster without live elements, while the content has some. */
  private pristine: HTMLCanvasElement | null = null
  private live = new Map<LiveElement, object>()
  private livePending = false
  private timer = 0
  private busy = false
  private again = false
  private mo: MutationObserver
  private ro: ResizeObserver
  private onLoad = () => this.invalidate()
  /** A CSS transition or animation in the content ended: the raster may show a middle frame of it. */
  private onMotionEnd = (e: Event) => {
    const t = e.target instanceof Element ? e.target : null
    if (t && (this.ignored(t) || this.live.has(t as LiveElement))) return
    this.invalidate()
  }
  private onScroll = (e: Event) => {
    if (e.target !== this.content && !this.ignored(e.target instanceof Element ? e.target : null)) this.invalidate()
  }

  /**
   * True when `t` is in glass or in a `data-glass-skip` subtree of this
   * surface's own content. A marker above the content does not count, so a
   * surface inside a skipped region still follows its own changes.
   */
  private ignored(t: Element | null) {
    const m = t?.closest('[data-glass],[data-glass-skip]')
    return !!m && m !== this.content && this.content.contains(m)
  }

  constructor(
    readonly frame: HTMLElement,
    readonly content: HTMLElement,
    readonly options: SurfaceOptions,
  ) {
    surfaces.add(this)
    surfaceOfFrame.set(frame, this)
    frame.setAttribute('data-glass-surface', '')
    this.mo = new MutationObserver((records) => {
      let repaint = false
      for (const r of records) {
        const t = r.target instanceof Element ? r.target : r.target.parentElement
        if (!t || this.ignored(t)) continue
        // A live element that moves or changes: paint it again, no new raster.
        if (r.type === 'attributes' && r.attributeName !== 'data-glass-live' && r.attributeName !== 'src' && this.live.has(t as LiveElement)) {
          repaint = true
          continue
        }
        return this.invalidate()
      }
      if (repaint) this.queueLive()
    })
    this.mo.observe(content, { subtree: true, childList: true, attributes: true, characterData: true })
    this.ro = new ResizeObserver(() => this.invalidate())
    this.ro.observe(content)
    content.addEventListener('load', this.onLoad, true)
    content.addEventListener('scroll', this.onScroll, true)
    content.addEventListener('transitionend', this.onMotionEnd, true)
    content.addEventListener('animationend', this.onMotionEnd, true)
    document.fonts?.ready.then(() => this.invalidate())
    document.fonts?.addEventListener('loadingdone', this.onLoad)
    this.invalidate(0)
  }

  get theme() {
    return this.options.theme()
  }

  /** Schedules a new raster of the content. */
  invalidate(delay = 90) {
    if (this.failed) return
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.capture(), delay)
  }

  private async capture() {
    if (this.busy) {
      this.again = true
      return
    }
    const gl = initGl()
    if (!gl) return
    this.busy = true
    try {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      const raster = await rasterize(this.content, MAX_TEX, dpr, this.frame)
      const g = initGl()
      if (!g) return
      const { gl: c } = g
      this.texture ??= c.createTexture()
      c.activeTexture(c.TEXTURE0)
      c.bindTexture(c.TEXTURE_2D, this.texture)
      c.pixelStorei(c.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      c.texImage2D(c.TEXTURE_2D, 0, c.RGBA, c.RGBA, c.UNSIGNED_BYTE, raster.canvas)
      c.generateMipmap(c.TEXTURE_2D)
      c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MIN_FILTER, c.LINEAR_MIPMAP_LINEAR)
      c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MAG_FILTER, c.LINEAR)
      c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_S, c.CLAMP_TO_EDGE)
      c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_T, c.CLAMP_TO_EDGE)
      this.texScale = raster.scale
      this.texW = raster.canvas.width
      this.texH = raster.canvas.height
      this.base = raster.canvas
      this.pristine = null
      if (this.content.querySelector('[data-glass-live]')) {
        const copy = document.createElement('canvas')
        copy.width = raster.canvas.width
        copy.height = raster.canvas.height
        copy.getContext('2d')?.drawImage(raster.canvas, 0, 0)
        this.pristine = copy
      }
      this.version++
      wake(200)
      this.watchLive()
    } catch (err) {
      this.failed = true
      this.frame.setAttribute('data-glass-fallback', '')
      console.info('[liquid-glass] Glass falls back to CSS here:', err)
      for (const i of instances) if (i.surface === this) i.unready()
    } finally {
      this.busy = false
      if (this.again) {
        this.again = false
        this.invalidate(0)
      }
    }
  }

  /**
   * Follows each live element in the content. A video paints each new frame.
   * An image or a canvas paints while a CSS transition or animation runs on it.
   * An element stops when it loses the attribute. The attribute change re-reads
   * the content, and the element starts again when it gets the attribute back.
   */
  private watchLive() {
    for (const el of this.content.querySelectorAll<LiveElement>('video[data-glass-live], img[data-glass-live], canvas[data-glass-live]')) {
      if (this.live.has(el) || this.ignored(el)) continue
      const loop = {}
      this.live.set(el, loop)
      const alive = () => this.live.get(el) === loop && el.isConnected && el.hasAttribute('data-glass-live')
      if (!(el instanceof HTMLVideoElement)) {
        if (!motionHooked.has(el)) {
          motionHooked.add(el)
          let running = 0
          const frame = () => {
            const s = surfaceFor(el)
            if (!running || !s) return
            s.queueLive()
            requestAnimationFrame(frame)
          }
          const start = (e: Event) => {
            if (e.target !== el) return
            if (!running++) frame()
          }
          const stop = (e: Event) => {
            if (e.target !== el) return
            running = Math.max(0, running - 1)
            surfaceFor(el)?.queueLive()
          }
          el.addEventListener('transitionrun', start)
          el.addEventListener('animationstart', start)
          for (const t of ['transitionend', 'transitioncancel', 'animationend', 'animationcancel']) el.addEventListener(t, stop)
        }
        continue
      }
      const v = el
      if (!seekHooked.has(v)) {
        seekHooked.add(v)
        v.addEventListener('seeked', () => surfaceFor(v)?.queueLive())
      }
      // Without requestVideoFrameCallback: each animation frame while the video plays.
      const rvfc = typeof v.requestVideoFrameCallback === 'function'
      const tick = () => {
        if (!alive()) return void (this.live.get(v) === loop && this.live.delete(v))
        if (rvfc || !v.paused) this.queueLive()
        if (rvfc) v.requestVideoFrameCallback(tick)
        else requestAnimationFrame(tick)
      }
      tick()
    }
    this.queueLive()
  }

  /** One texture upload per frame, however many videos changed. */
  queueLive() {
    if (this.livePending) return
    this.livePending = true
    requestAnimationFrame(() => {
      this.livePending = false
      this.paintLive()
    })
  }

  private paintLive() {
    const g = glState
    const base = this.base
    if (!g || !base || !this.texture || this.failed) return
    const ctx = base.getContext('2d')
    if (!ctx) return
    // Start from the raster without live elements: a moved element leaves no old pixels.
    if (this.pristine) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, base.width, base.height)
      ctx.drawImage(this.pristine, 0, 0)
    }
    const cr = this.content.getBoundingClientRect()
    const k = this.texScale
    let painted = !!this.pristine
    for (const el of [...this.live.keys()]) {
      if (!el.isConnected || !el.hasAttribute('data-glass-live')) {
        if (!(el instanceof HTMLVideoElement)) this.live.delete(el)
        continue
      }
      const size = liveSize(el)
      if (!size) continue
      if (!readable(el)) {
        // Cross-origin pixels without CORS: the glass cannot read them. CSS glass can.
        this.live.clear()
        this.failed = true
        this.frame.setAttribute('data-glass-fallback', '')
        for (const i of instances) if (i.surface === this) i.unready()
        return
      }
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const x = r.left - cr.left - this.content.clientLeft + this.content.scrollLeft
      const y = r.top - cr.top - this.content.clientTop + this.content.scrollTop
      // object-fit: the picture's box within the element box (centred).
      const fit = cs.objectFit
      const ar = size.w / size.h
      let fw = r.width, fh = r.height
      if (fit === 'contain' || fit === 'cover' || (fit === 'scale-down' && (size.w > r.width || size.h > r.height))) {
        const wide = r.width / r.height > ar
        if ((fit !== 'cover') === wide) fw = fh * ar
        else fh = fw / ar
      } else if (fit === 'none' || fit === 'scale-down') {
        fw = size.w
        fh = size.h
      }
      ctx.save()
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.globalAlpha = Number(cs.opacity) || 0
      ctx.beginPath()
      ctx.rect(x, y, r.width, r.height)
      ctx.clip()
      ctx.drawImage(el, x + (r.width - fw) / 2, y + (r.height - fh) / 2, fw, fh)
      painted = true
      ctx.restore()
    }
    if (!painted) return
    const { gl: c } = g
    c.activeTexture(c.TEXTURE0)
    c.bindTexture(c.TEXTURE_2D, this.texture)
    c.texSubImage2D(c.TEXTURE_2D, 0, 0, 0, c.RGBA, c.UNSIGNED_BYTE, base)
    c.generateMipmap(c.TEXTURE_2D)
    this.version++
    wake(100)
  }

  dropTexture() {
    this.texture = null
    this.invalidate(0)
  }

  destroy() {
    clearTimeout(this.timer)
    this.live.clear()
    this.mo.disconnect()
    this.ro.disconnect()
    this.content.removeEventListener('load', this.onLoad, true)
    this.content.removeEventListener('scroll', this.onScroll, true)
    this.content.removeEventListener('transitionend', this.onMotionEnd, true)
    this.content.removeEventListener('animationend', this.onMotionEnd, true)
    document.fonts?.removeEventListener('loadingdone', this.onLoad)
    const g = glState
    if (g && this.texture) g.gl.deleteTexture(this.texture)
    surfaces.delete(this)
    surfaceOfFrame.delete(this.frame)
  }
}

type LiveElement = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement

const seekHooked = new WeakSet<HTMLVideoElement>()
const motionHooked = new WeakSet<Element>()

/** The picture size of a live element, or null when it has no picture yet. */
function liveSize(el: LiveElement): { w: number; h: number } | null {
  if (el instanceof HTMLVideoElement) return el.readyState >= 2 && el.videoWidth ? { w: el.videoWidth, h: el.videoHeight } : null
  if (el instanceof HTMLImageElement) return el.complete && el.naturalWidth ? { w: el.naturalWidth, h: el.naturalHeight } : null
  return el.width && el.height ? { w: el.width, h: el.height } : null
}

/**
 * True when the page may read the pixels of `el` (same origin, or CORS).
 * Checked once per source; a canvas is checked each time, because it can change.
 */
const readableSrc = new Map<string, boolean>()
function readable(el: LiveElement) {
  const src = el instanceof HTMLCanvasElement ? '' : el.currentSrc
  let ok = src ? readableSrc.get(src) : undefined
  if (ok === undefined) {
    const probe = document.createElement('canvas').getContext('2d')!
    probe.canvas.width = probe.canvas.height = 1
    probe.drawImage(el, 0, 0, 1, 1)
    try {
      probe.getImageData(0, 0, 1, 1)
      ok = true
    } catch {
      ok = false
    }
    if (src) readableSrc.set(src, ok)
  }
  return ok
}

/**
 * Paints a live element (`data-glass-live` on an `img`, `canvas` or `video`) into
 * its surface again. Call it after you draw into a live canvas, or after you move
 * a live element without a change to its own attributes.
 */
export function refreshLive(el: Element) {
  surfaceFor(el)?.queueLive()
}

export function surfaceFor(el: Element): Surface | null {
  const frame = el.closest('[data-glass-surface]')
  return frame ? (surfaceOfFrame.get(frame) ?? null) : null
}

// ————— Glass instances —————

const instances = new Set<Instance>()
const instanceOf = new WeakMap<Element, Instance>()

/** The most glass elements one group can merge. The shader has room for this many boxes. */
export const MAX_MEMBERS = 8
const GROUP_PAD = 16
const boxData = new Float32Array(MAX_MEMBERS * 4)
const radiusData = new Float32Array(MAX_MEMBERS)
const tintData = new Float32Array(MAX_MEMBERS * 4)

/** A member's own options. Only its tint is used (a `tinted` member keeps its colour). */
const memberOptions = new WeakMap<Element, () => GlassOptions>()

/** Makes `el` a member of the glass group around it. The group draws its glass. */
export function joinGroup(el: HTMLElement, options: () => GlassOptions) {
  memberOptions.set(el, options)
  el.setAttribute('data-glass-member', '')
  wake(300)
  return () => {
    memberOptions.delete(el)
    el.removeAttribute('data-glass-member')
    el.removeAttribute('data-glass-ready')
    wake(300)
  }
}

/** A glass group: its member elements are drawn as one merged shape. */
export interface GroupOptions {
  /** How far apart, in CSS px, two members still melt together. */
  merge: () => number
}

class Instance {
  canvas: HTMLCanvasElement | null = null
  ctx: CanvasRenderingContext2D | null = null
  surface: Surface | null = null
  /** The glass this one sits inside, if any. */
  outer: Instance | null = null
  key = ''
  visible = true
  private pad = ''
  private io: IntersectionObserver
  private ro: ResizeObserver
  /** Watches the host's children, so that the canvas stays in the host. */
  private mo: MutationObserver | null = null

  constructor(
    readonly host: HTMLElement,
    readonly options: () => GlassOptions,
    readonly group: GroupOptions | null = null,
  ) {
    host.setAttribute('data-glass', '')
    instanceOf.set(host, this)
    this.io = new IntersectionObserver((entries) => {
      this.visible = entries[entries.length - 1].isIntersecting
      if (this.visible) wake(100)
    })
    this.io.observe(host)
    // A change of size with no input (a label set by a timer) must redraw too.
    this.ro = new ResizeObserver(() => wake(300))
    this.ro.observe(host)
    this.connect()
  }

  /** Forces a full redraw. Called when the element moved (teleport, v-if). */
  connect() {
    this.key = ''
    wake(300)
  }

  /** Group members: `[data-glass-member]` elements whose nearest glass is this group. */
  private members(): HTMLElement[] {
    const out: HTMLElement[] = []
    for (const m of this.host.querySelectorAll<HTMLElement>('[data-glass-member]')) {
      if (m.parentElement?.closest('[data-glass]') !== this.host) continue
      if (!m.offsetWidth || !m.offsetHeight) continue
      out.push(m)
      if (out.length === MAX_MEMBERS) break
    }
    return out
  }

  /**
   * Finds the surface and the outer glass. Done on every frame: elements move
   * (teleports), and parents and children mount in any order.
   */
  private resolve() {
    const outerHost = this.host.parentElement?.closest('[data-glass]') ?? null
    this.outer = outerHost ? (instanceOf.get(outerHost) ?? null) : null
    if (this.host.hasAttribute('data-glass-nested') !== !!outerHost) this.host.toggleAttribute('data-glass-nested', !!outerHost)
    this.surface = surfaceFor(this.host)
    if (this.surface && !this.canvas && initGl()) {
      const c = document.createElement('canvas')
      c.setAttribute('aria-hidden', 'true')
      c.setAttribute('data-glass-canvas', '')
      this.host.prepend(c)
      this.canvas = c
      this.ctx = c.getContext('2d')
      // A framework that sets the host's text (Vue `{{ label }}`, React `{label}`)
      // sets `textContent`, and that removes the canvas. The observer puts it back
      // before the next paint. The canvas keeps its pixels, so no redraw is necessary.
      this.mo = new MutationObserver(() => this.keepCanvas())
      this.mo.observe(this.host, { childList: true })
    }
    this.keepCanvas()
  }

  /** Puts the canvas back as the first child of the host, if something removed it. */
  private keepCanvas() {
    // Our own prepend adds a record too; then the canvas is in the host and nothing happens.
    if (this.canvas && this.canvas.parentNode !== this.host) this.host.prepend(this.canvas)
  }

  draw(g: Gl) {
    if (!this.visible || !this.host.isConnected) return
    this.resolve()
    const s = this.surface
    const ctx = this.ctx
    const canvas = this.canvas
    if (!s || !ctx || !canvas || !s.texture || s.failed) return
    const w = this.host.offsetWidth
    const h = this.host.offsetHeight
    if (!w || !h) return
    const rect = this.host.getBoundingClientRect()
    const o = this.options()
    const frost = s.options.frost() ?? glassSettings.frost
    // A group draws its members' boxes, in box-centred layout px.
    const members = this.group ? this.members() : []
    const boxes: number[] = []
    const tints: number[] = []
    if (this.group) {
      const sx = rect.width / w || 1
      const sy = rect.height / h || 1
      for (const m of members) {
        const r = m.getBoundingClientRect()
        const scale = r.width / m.offsetWidth || 1
        boxes.push(
          (r.left + r.width / 2 - rect.left) / sx - w / 2,
          (r.top + r.height / 2 - rect.top) / sy - h / 2,
          r.width / 2 / sx,
          r.height / 2 / sy,
          ((parseFloat(getComputedStyle(m).borderTopLeftRadius) || 0) * scale) / sx,
        )
        const mo = memberOptions.get(m)?.()
        tints.push(...(mo?.material === 'tinted' ? resolveLook(mo, s.theme, frost).tint : [0, 0, 0, 0]))
      }
    }
    const cr = s.content.getBoundingClientRect()
    // A lens offset shows the backdrop at another place, such as a loupe that shows the text under the pointer.
    const ox = rect.left - cr.left - s.content.clientLeft + s.content.scrollLeft + (o.lens?.x ?? 0)
    const oy = rect.top - cr.top - s.content.clientTop + s.content.scrollTop + (o.lens?.y ?? 0)
    const nested = !!this.outer
    const look = resolveLook(o, s.theme, frost, nested)
    const outer = this.outer ? resolveLook(this.outer.options(), s.theme, frost) : null
    // Glass inside a dimmed glass sees the same dimmed page.
    if (outer && look.dim[3] === 0) look.dim = outer.dim
    const radius = parseFloat(getComputedStyle(this.host).borderTopLeftRadius) || 0
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)

    // A tail needs canvas room outside the box.
    const tail = o.tail ?? null
    const tailLen = tail ? (tail.size ?? 11) : 0
    const tailX = tail ? Math.max(radius * 0.6 + tailLen, Math.min(w - radius * 0.6 - tailLen, tail.x)) : 0
    // A group's members swell on press and bridge across gaps: room on every side.
    const gp = this.group ? GROUP_PAD : 0
    const padL = gp
    const padR = gp
    const padT = tail?.side === 'top' ? tailLen + 2 : gp
    const padB = tail?.side === 'bottom' ? tailLen + 2 : gp
    const merge = this.group ? this.group.merge() : 0

    const key = [w, h, ox.toFixed(2), oy.toFixed(2), rect.width.toFixed(2), rect.height.toFixed(2), radius, s.version, dpr, JSON.stringify(look), JSON.stringify(outer), tail?.side, tailX.toFixed(1), tailLen, glassSettings.lightAngle, merge, boxes.map((v) => v.toFixed(2)).join(','), tints.join(',')].join('|')
    if (key === this.key) return
    this.key = key

    const cw = w + padL + padR
    const ch = h + padT + padB
    // A padded canvas gets an explicit size: a canvas with \`auto\` width and
    // height takes its pixel size, which is the CSS size times the pixel ratio.
    const pad = padL || padT || padR || padB ? `${padL}|${padT}|${cw}|${ch}` : ''
    if (pad !== this.pad) {
      this.pad = pad
      canvas.style.cssText = pad ? `left:${-padL}px;top:${-padT}px;width:${cw}px;height:${ch}px;border-radius:0` : ''
    }
    // An empty group shows nothing.
    if (this.group && !members.length) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    const { gl, canvas: glc, u } = g
    // The shared canvas cannot grow past the GPU limit. A taller or wider glass draws at a lower pixel ratio.
    let px = Math.min(dpr, g.max / cw, g.max / ch)
    let bw = Math.max(1, Math.min(g.max, Math.round(cw * px)))
    let bh = Math.max(1, Math.min(g.max, Math.round(ch * px)))
    // A very large glass draws at a lower pixel ratio too, so that it alone stays under the area limit.
    if (bw * bh > MAX_CANVAS_AREA) {
      px = Math.sqrt(MAX_CANVAS_AREA / (cw * ch))
      bw = Math.max(1, Math.min(g.max, Math.floor(cw * px)))
      bh = Math.max(1, Math.min(g.max, Math.floor(ch * px)))
    }
    if (glc.width < bw || glc.height < bh) {
      const fit = (n: number) => Math.min(g.max, Math.ceil(n / 256) * 256)
      let gw = Math.max(glc.width, fit(bw))
      let gh = Math.max(glc.height, fit(bh))
      // A wide glass and a tall glass together can pass the area limit. Then the canvas fits just this glass.
      if (gw * gh > MAX_CANVAS_AREA) {
        gw = fit(bw)
        gh = fit(bh)
        if (gw * gh > MAX_CANVAS_AREA) {
          gw = bw
          gh = bh
        }
      }
      glc.width = gw
      glc.height = gh
      // A browser can still give a smaller drawing buffer. Then the canvas takes the size of
      // the buffer, so that the viewport and the copy below use the same pixels.
      if (gl.drawingBufferWidth && gl.drawingBufferHeight && (gl.drawingBufferWidth !== gw || gl.drawingBufferHeight !== gh)) {
        glc.width = gl.drawingBufferWidth
        glc.height = gl.drawingBufferHeight
      }
    }
    // A glass that does not fit in the drawing buffer draws at a lower pixel ratio.
    const shrink = Math.min(1, glc.width / bw, glc.height / bh)
    if (shrink > 0 && shrink < 1) {
      px *= shrink
      bw = Math.max(1, Math.min(glc.width, Math.floor(cw * px)))
      bh = Math.max(1, Math.min(glc.height, Math.floor(ch * px)))
    }
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw
      canvas.height = bh
    }
    // The drawing buffer can be smaller than the canvas size: place the viewport from its real height.
    gl.viewport(0, gl.drawingBufferHeight - bh, bw, bh)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, s.texture)
    gl.uniform2f(u.uTexSize, s.texW, s.texH)
    gl.uniform1f(u.uTexScale, s.texScale)
    gl.uniform2f(u.uSize, w, h)
    gl.uniform4f(u.uPad, padL, padT, padR, padB)
    gl.uniform1f(u.uRadius, radius)
    gl.uniform4f(u.uTail, tailX, tail ? (tail.side === 'top' ? -1 : 1) : 0, tailLen * 2.2, tailLen)
    gl.uniform2f(u.uOrigin, ox, oy)
    gl.uniform2f(u.uRectScale, rect.width / w, rect.height / h)
    gl.uniform1f(u.uPx, 1 / px)
    gl.uniform1f(u.uBlur, look.blur)
    gl.uniform1f(u.uRefract, look.refraction)
    gl.uniform1f(u.uBezel, look.bezel)
    gl.uniform1f(u.uDispersion, look.dispersion)
    gl.uniform1f(u.uSaturation, look.saturation)
    gl.uniform1f(u.uLift, look.lift)
    gl.uniform4f(u.uTint, ...look.tint)
    gl.uniform1f(u.uSpecular, look.specular)
    gl.uniform2f(u.uLight, Math.cos(glassSettings.lightAngle), Math.sin(glassSettings.lightAngle))
    gl.uniform1f(u.uMagnify, look.magnify)
    gl.uniform4f(u.uDim, ...look.dim)
    // Uniforms keep their values between draws: reset the group inputs every time.
    gl.uniform1i(u.uCount, members.length)
    if (members.length) {
      boxData.fill(0)
      radiusData.fill(0)
      tintData.fill(0)
      tintData.set(tints)
      for (let i = 0; i < members.length; i++) {
        boxData.set(boxes.slice(i * 5, i * 5 + 4), i * 4)
        radiusData[i] = boxes[i * 5 + 4]
      }
      gl.uniform4fv(u.uBoxes, boxData)
      gl.uniform1fv(u.uRadii, radiusData)
      gl.uniform4fv(u.uBoxTint, tintData)
      // smin(k) joins two shapes when their gap is below k / 2.
      gl.uniform1f(u.uMerge, Math.max(0.5, merge * 2))
    }
    gl.uniform1f(u.uOuter, outer ? 1 : 0)
    if (outer) {
      gl.uniform1f(u.uOuterBlur, outer.blur)
      gl.uniform1f(u.uOuterSaturation, outer.saturation)
      gl.uniform1f(u.uOuterLift, outer.lift)
      gl.uniform4f(u.uOuterTint, ...outer.tint)
    }
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    ctx.clearRect(0, 0, bw, bh)
    ctx.drawImage(glc, 0, 0, bw, bh, 0, 0, bw, bh)
    this.host.setAttribute('data-glass-ready', '')
    for (const m of members) if (!m.hasAttribute('data-glass-ready')) m.setAttribute('data-glass-ready', '')
  }

  /** Back to the CSS look: for this glass and, in a group, its members. */
  unready() {
    // The CSS look shows again: drop the last frame, and draw anew when ready.
    if (this.canvas) this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.key = ''
    this.host.removeAttribute('data-glass-ready')
    if (this.group) for (const m of this.host.querySelectorAll('[data-glass-member][data-glass-ready]')) m.removeAttribute('data-glass-ready')
  }

  destroy() {
    this.io.disconnect()
    this.ro.disconnect()
    // Stop the observer first: it must not put the canvas back.
    this.mo?.disconnect()
    this.mo = null
    this.canvas?.remove()
    this.unready()
    this.host.removeAttribute('data-glass')
    this.host.removeAttribute('data-glass-nested')
    instanceOf.delete(this.host)
    instances.delete(this)
  }
}

export interface GlassHandle {
  /** Call after the element moved in the DOM (teleport) or its options changed. */
  refresh(): void
  destroy(): void
}

/** Makes `host` a glass element. Its CSS look stays until the first frame is drawn. */
export function attachGlass(host: HTMLElement, options: () => GlassOptions, group?: GroupOptions): GlassHandle {
  const inst = new Instance(host, options, group ?? null)
  instances.add(inst)
  listen()
  return {
    refresh: () => inst.connect(),
    destroy: () => inst.destroy(),
  }
}

// ————— Frame loop —————
// The loop runs only while something may be moving: after input, scroll,
// resize, transitions, animations, or a new raster. Then it stops.

let raf = 0
let awakeUntil = 0

export function wake(ms = 600) {
  awakeUntil = Math.max(awakeUntil, performance.now() + ms)
  if (!raf && typeof requestAnimationFrame !== 'undefined') raf = requestAnimationFrame(tick)
}

function tick(now: number) {
  raf = 0
  const g = initGl()
  if (g) for (const i of instances) i.draw(g)
  if (now < awakeUntil && instances.size) raf = requestAnimationFrame(tick)
}

let listening = false
function listen() {
  if (listening) return
  listening = true
  const short = () => wake(400)
  const long = () => wake(1200)
  addEventListener('scroll', short, { capture: true, passive: true })
  addEventListener('resize', short, { passive: true })
  addEventListener('pointerdown', long, { passive: true })
  addEventListener('pointermove', short, { passive: true })
  addEventListener('pointerup', long, { passive: true })
  addEventListener('keydown', long, { passive: true })
  addEventListener('transitionrun', long, { capture: true, passive: true })
  addEventListener('animationstart', long, { capture: true, passive: true })
  addEventListener('wheel', short, { passive: true })
}

const settingsListeners = new Set<() => void>()

/**
 * Changes the global settings and redraws every glass. A framework wrapper
 * that writes `glassSettings` directly must call `wake()` itself.
 */
export function setGlassSettings(patch: Partial<GlassSettings>) {
  Object.assign(glassSettings, patch)
  wake(300)
  for (const fn of settingsListeners) fn()
}

/** Calls `fn` after each `setGlassSettings`. Returns a function that stops it. */
export function onGlassSettings(fn: () => void) {
  settingsListeners.add(fn)
  return () => {
    settingsListeners.delete(fn)
  }
}
