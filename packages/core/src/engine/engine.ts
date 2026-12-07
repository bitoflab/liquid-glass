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
// Without WebGL2, or when the browser refuses to rasterize the DOM, nothing is
// drawn and the elements keep their CSS look (backdrop-filter).

import { FRAGMENT, VERTEX } from './shader'
import { rasterize } from './snapshot'
import { glassSettings, resolveLook, type GlassOptions, type GlassSettings, type GlassTheme } from './materials'

const MAX_TEX = 4096
const MAX_DPR = 2

// ————— GL —————

interface Gl {
  gl: WebGL2RenderingContext
  canvas: HTMLCanvasElement
  u: Record<string, WebGLUniformLocation | null>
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
  glState = { gl, canvas, u }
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
  private timer = 0
  private busy = false
  private again = false
  private mo: MutationObserver
  private ro: ResizeObserver
  private onLoad = () => this.invalidate()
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
      for (const r of records) {
        const t = r.target instanceof Element ? r.target : r.target.parentElement
        if (t && !this.ignored(t)) return this.invalidate()
      }
    })
    this.mo.observe(content, { subtree: true, childList: true, attributes: true, characterData: true })
    this.ro = new ResizeObserver(() => this.invalidate())
    this.ro.observe(content)
    content.addEventListener('load', this.onLoad, true)
    content.addEventListener('scroll', this.onScroll, true)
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
      this.version++
      wake(200)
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

  dropTexture() {
    this.texture = null
    this.invalidate(0)
  }

  destroy() {
    clearTimeout(this.timer)
    this.mo.disconnect()
    this.ro.disconnect()
    this.content.removeEventListener('load', this.onLoad, true)
    this.content.removeEventListener('scroll', this.onScroll, true)
    document.fonts?.removeEventListener('loadingdone', this.onLoad)
    const g = glState
    if (g && this.texture) g.gl.deleteTexture(this.texture)
    surfaces.delete(this)
    surfaceOfFrame.delete(this.frame)
  }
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
    }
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
    const ox = rect.left - cr.left - s.content.clientLeft + s.content.scrollLeft
    const oy = rect.top - cr.top - s.content.clientTop + s.content.scrollTop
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
    const bw = Math.max(1, Math.round(cw * dpr))
    const bh = Math.max(1, Math.round(ch * dpr))
    const { gl, canvas: glc, u } = g
    if (glc.width < bw || glc.height < bh) {
      glc.width = Math.max(glc.width, Math.ceil(bw / 256) * 256)
      glc.height = Math.max(glc.height, Math.ceil(bh / 256) * 256)
    }
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw
      canvas.height = bh
    }
    gl.viewport(0, glc.height - bh, bw, bh)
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
    gl.uniform1f(u.uPx, 1 / dpr)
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
    this.host.removeAttribute('data-glass-ready')
    if (this.group) for (const m of this.host.querySelectorAll('[data-glass-member][data-glass-ready]')) m.removeAttribute('data-glass-ready')
  }

  destroy() {
    this.io.disconnect()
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
