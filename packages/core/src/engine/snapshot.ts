// Rasterizes the content of an element into a canvas, so the glass can bend it.
//
// How: clone the subtree, write every computed style into the clone as an
// inline style, swap images for data URLs, wrap the clone and the page's web
// fonts in an SVG <foreignObject>, and draw that SVG into a canvas. Glass
// elements are left as empty boxes: the glass never sees itself or other glass.

import { fontFaceCss } from './fonts'
import { toDataUrl } from './inline'

const GLASS_ATTR = 'data-glass'
const SKIP_ATTR = 'data-glass-skip'
const SKIP_PROPS = /^(transition|animation|will-change|cursor|pointer-events|user-select|-webkit-user-select|caret|view-transition|anchor|position-anchor)/

function styleText(cs: CSSStyleDeclaration): string {
  let out = ''
  for (let i = 0; i < cs.length; i++) {
    const name = cs[i]
    if (SKIP_PROPS.test(name)) continue
    const value = cs.getPropertyValue(name)
    if (value !== '') out += `${name}:${value};`
  }
  return out
}

/**
 * Chrome reports `auto` margins as `0px` in getComputedStyle, so a box
 * centred with `margin: 0 auto` would move to the left in the raster.
 * Typed OM still says `auto`: copy that. Only zero margins can be `auto`
 * there, so other elements skip the lookup.
 */
function autoMargins(el: Element, cs: CSSStyleDeclaration): string {
  if (cs.marginLeft !== '0px' && cs.marginRight !== '0px') return ''
  const map = (el as Element & { computedStyleMap?: () => StylePropertyMapReadOnly }).computedStyleMap?.()
  if (!map) return ''
  let out = ''
  for (const side of ['margin-left', 'margin-right']) {
    const v = map.get(side)
    if (v instanceof CSSKeywordValue && v.value === 'auto') out += `${side}:auto;`
  }
  return out
}

interface Job {
  pending: Promise<void>[]
}

const URL_RE = /url\((['"]?)(.*?)\1\)/g

function inlineUrls(css: string, job: Job, apply: (css: string) => void) {
  if (!css.includes('url(')) return apply(css)
  const urls = [...css.matchAll(URL_RE)].map((m) => m[2]).filter((u) => !u.startsWith('data:') && !u.startsWith('#'))
  if (!urls.length) return apply(css)
  job.pending.push(
    Promise.all(urls.map((u) => toDataUrl(new URL(u, location.href).href).then((d) => [u, d] as const))).then((pairs) => {
      let next = css
      for (const [u, d] of pairs) next = next.split(u).join(d || 'about:blank')
      apply(next)
    }),
  )
}

function pseudo(src: Element, which: '::before' | '::after', job: Job): HTMLElement | null {
  const cs = getComputedStyle(src, which)
  const content = cs.getPropertyValue('content')
  if (!content || content === 'none' || content === 'normal') return null
  const el = document.createElement('span')
  inlineUrls(styleText(cs), job, (css) => el.setAttribute('style', css))
  const text = content.match(/^"(.*)"$/)
  if (text) el.textContent = text[1]
  return el
}

function cloneTree(src: Node, job: Job, isRoot = false): Node | null {
  if (src.nodeType === Node.TEXT_NODE) return document.createTextNode(src.textContent ?? '')
  if (src.nodeType !== Node.ELEMENT_NODE) return null
  const el = src as HTMLElement
  const tag = el.tagName
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'TEMPLATE' || tag === 'NOSCRIPT') return null
  if (el.hasAttribute(SKIP_ATTR)) return null
  const cs = getComputedStyle(el)
  if (cs.display === 'none') return null

  // Glass and its content: keep the box (layout), drop the paint.
  if (el.hasAttribute(GLASS_ATTR)) {
    const box = document.createElement('div')
    box.setAttribute('style', styleText(cs) + 'visibility:hidden;')
    return box
  }

  if (el instanceof SVGElement && tag.toLowerCase() === 'svg') {
    const svg = el.cloneNode(true) as SVGElement
    svg.setAttribute('style', styleText(cs))
    return svg
  }

  let out: HTMLElement
  if (el.hasAttribute('data-glass-live')) {
    // A live element paints itself into the raster (see the engine): keep only its box.
    out = document.createElement('div')
  } else if (tag === 'IMG') {
    const img = el as HTMLImageElement
    out = document.createElement('img')
    const src = img.currentSrc || img.src
    if (src) job.pending.push(toDataUrl(src).then((d) => { if (d) out.setAttribute('src', d) }))
  } else if (tag === 'CANVAS') {
    out = document.createElement('img')
    try {
      out.setAttribute('src', (el as HTMLCanvasElement).toDataURL())
    } catch {
      /* a tainted canvas paints as an empty box */
    }
  } else if (tag === 'VIDEO') {
    out = document.createElement('div')
  } else if (tag === 'INPUT' || tag === 'TEXTAREA') {
    out = document.createElement('div')
    out.textContent = (el as HTMLInputElement).value || (el as HTMLInputElement).placeholder || ''
  } else if (tag === 'IFRAME') {
    out = document.createElement('div')
  } else {
    out = document.createElement(tag === 'BODY' || tag === 'HTML' ? 'div' : tag.toLowerCase())
  }

  inlineUrls(styleText(cs) + autoMargins(el, cs), job, (css) => out.setAttribute('style', css))

  // A scrolled box shows its content shifted.
  const shiftX = el.scrollLeft
  const shiftY = el.scrollTop
  let host: HTMLElement = out
  if ((shiftX || shiftY) && tag !== 'IMG' && !isRoot) {
    host = document.createElement('div')
    host.setAttribute('style', `transform:translate(${-shiftX}px,${-shiftY}px);`)
    out.appendChild(host)
  }

  const before = pseudo(el, '::before', job)
  if (before) host.appendChild(before)
  if (tag !== 'IMG' && tag !== 'CANVAS' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
    for (const child of el.childNodes) {
      const c = cloneTree(child, job)
      if (c) host.appendChild(c)
    }
  }
  const after = pseudo(el, '::after', job)
  if (after) host.appendChild(after)
  return out
}

export interface Raster {
  canvas: HTMLCanvasElement
  /** Content size in CSS px. */
  width: number
  height: number
  /** Canvas pixels per CSS px. */
  scale: number
}

const CLEAR = /^transparent$|^rgba\(.*,\s*0\)$/

/**
 * The background colour the page shows behind `el`: the colour of `el` or of
 * its nearest ancestor with one. Without one, the colour of the page canvas.
 * Background images of ancestors are not used: they are placed for the
 * ancestor, not for `el`.
 */
function colourBehind(el: HTMLElement): string {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor
    if (!CLEAR.test(c)) return c
  }
  // The page canvas follows the root's color-scheme.
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden;background-color:Canvas'
  document.documentElement.appendChild(probe)
  const c = getComputedStyle(probe).backgroundColor
  probe.remove()
  return CLEAR.test(c) ? '#fff' : c
}

/**
 * Draws the full scrollable content of `root` (not only what is in view).
 * Rejects when the browser will not let a page read the pixels back.
 */
export async function rasterize(root: HTMLElement, maxSide: number, maxScale: number, paintBehind?: HTMLElement): Promise<Raster> {
  const contentW = Math.max(1, Math.ceil(Math.max(root.scrollWidth, root.clientWidth)))
  const contentH = Math.max(1, Math.ceil(Math.max(root.scrollHeight, root.clientHeight)))
  // The raster can be larger than the content: see the background of the element behind.
  let width = contentW
  let height = contentH

  const job: Job = { pending: [] }
  const clone = cloneTree(root, job, true) as HTMLElement | null
  if (!clone) throw new Error('nothing to draw')
  // The root: drawn at its full content size, from its own top-left corner.
  const cs = getComputedStyle(root)
  clone.style.cssText += `;margin:0;position:relative;left:0;top:0;right:auto;bottom:auto;transform:none;translate:none;scale:none;rotate:none;width:${contentW}px;height:${contentH}px;overflow:visible;border-color:transparent;`
  if (cs.borderTopWidth !== '0px') clone.style.borderWidth = '0'
  // The root has no paint of its own: use the background of the element behind it.
  let backdrop: HTMLElement | null = null
  if (paintBehind && cs.backgroundImage === 'none' && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) {
    const behind = getComputedStyle(paintBehind)
    const paint = `background-color:${behind.backgroundColor};background-image:${behind.backgroundImage};background-size:${behind.backgroundSize};background-position:${behind.backgroundPosition};background-repeat:${behind.backgroundRepeat};`
    const fr = paintBehind.getBoundingClientRect()
    const rr = root.getBoundingClientRect()
    const fw = paintBehind.clientWidth
    const fh = paintBehind.clientHeight
    // Where the root sits in the padding box of the element behind.
    const dx = rr.left - fr.left - paintBehind.clientLeft
    const dy = rr.top - fr.top - paintBehind.clientTop
    if (contentW <= fw - dx + 1 && contentH <= fh - dy + 1) {
      // The content fits in the element behind: draw its background on a box of
      // its own size and place, so that `cover`, `center` and the like give the
      // same picture as on the page. The raster covers the whole box.
      width = Math.max(contentW, Math.ceil(fw - dx))
      height = Math.max(contentH, Math.ceil(fh - dy))
      const layer = document.createElement('div')
      layer.style.cssText = `position:absolute;left:${-dx}px;top:${-dy}px;width:${fw}px;height:${fh}px;`
      inlineUrls(paint, job, (css) => (layer.style.cssText += ';' + css))
      backdrop = layer
    } else {
      // Content that scrolls past the element behind: paint the background on the content.
      inlineUrls(paint, job, (css) => (clone.style.cssText += ';' + css))
    }
  }
  const scale = Math.max(0.25, Math.min(maxScale, maxSide / width, maxSide / height))
  const [fonts] = await Promise.all([fontFaceCss().catch(() => ''), ...job.pending])

  const wrap = document.createElement('div')
  wrap.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml')
  wrap.setAttribute('style', `position:relative;width:${width}px;height:${height}px;overflow:hidden;`)
  if (fonts) {
    const style = document.createElement('style')
    style.textContent = fonts
    wrap.appendChild(style)
  }
  // The backdrop comes first: the content, also positioned, paints over it.
  if (backdrop) wrap.appendChild(backdrop)
  wrap.appendChild(clone)
  const html = new XMLSerializer().serializeToString(wrap)
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%">${html}</foreignObject></svg>`

  const img = new Image()
  img.decoding = 'async'
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()

  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: false })
  if (!ctx) throw new Error('no 2d context')
  // The raster is transparent where the page has no paint. The shader reads
  // only the colour, so those pixels would show as black: fill them with the
  // colour the page really shows there.
  ctx.fillStyle = colourBehind(paintBehind ?? root)
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.drawImage(img, 0, 0, width, height)
  ctx.getImageData(0, 0, 1, 1) // throws if the browser marked the canvas as tainted
  return { canvas, width, height, scale }
}
