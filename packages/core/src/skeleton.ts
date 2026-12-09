/**
 * Skeleton: the helpers of GlassSkeleton. Placeholder bars while content
 * loads, and the redaction of content in place, as SwiftUI
 * `.redacted(reason: .placeholder)`.
 */

/** The texts of the skeleton. Replace them to translate it. */
export interface SkeletonLabels {
  /** The hidden text for screen readers while the content loads. */
  loading: string
}

export const SKELETON_LABELS: SkeletonLabels = {
  loading: 'Loading',
}

/** A CSS length: a number is in px. */
export function cssLength(v: number | string): string {
  return typeof v === 'number' ? `${v}px` : v
}

/**
 * The width of paragraph row `index` of `rows`. `rowWidth` is one width for
 * all rows, or a list with one width per row. With one width, the last row
 * of two or more is 60% wide, as the end of a paragraph.
 */
export function skeletonRowWidth(rowWidth: number | string | (number | string)[], index: number, rows: number): string {
  if (Array.isArray(rowWidth)) return cssLength(rowWidth[index] ?? '100%')
  if (rows > 1 && index === rows - 1 && (rowWidth === '100%' || rowWidth === undefined)) return '60%'
  return cssLength(rowWidth)
}

/** Elements that show as one block, not as lines of text. */
const BLOCKS = 'img,svg,video,canvas,picture,input,textarea,select,progress,meter,[data-redact]'

interface Bar {
  x: number
  y: number
  w: number
  h: number
  block: boolean
}

/**
 * The bars that stand in for the content of `root`: one rounded bar for each
 * line of text, and one block for each picture, form control or element with
 * `data-redact`. The positions are relative to `origin`.
 */
export function redactBars(root: HTMLElement, origin: HTMLElement): Bar[] {
  const o = origin.getBoundingClientRect()
  const bars: Bar[] = []
  for (const el of root.querySelectorAll(BLOCKS)) {
    // A block inside another block (an svg in a picture) is already covered.
    if (el.parentElement?.closest(BLOCKS)) continue
    const r = el.getBoundingClientRect()
    if (r.width >= 1 && r.height >= 1) bars.push({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, block: true })
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement
    if (!n.textContent?.trim() || !parent || parent.closest(BLOCKS)) continue
    range.selectNodeContents(n)
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue
      // A bar is about the height of the letters, not of the line box.
      const h = Math.max(6, Math.round(r.height * 0.62))
      const bar = { x: r.left - o.left, y: r.top - o.top + (r.height - h) / 2, w: r.width, h, block: false }
      // Text on one line in several nodes (a link in a sentence) is one bar.
      const last = bars[bars.length - 1]
      if (last && !last.block && Math.abs(last.y - bar.y) < 2 && bar.x - (last.x + last.w) < 8 && bar.x >= last.x) {
        last.w = bar.x + bar.w - last.x
      } else bars.push(bar)
    }
  }
  range.detach()
  return bars
}

/**
 * Paints the bars of `content` into `layer`, and paints them again when the
 * content changes or changes size. `layer` is an empty element with
 * `position: absolute` over the content. Returns a function that stops it and clears
 * the layer.
 */
export function attachRedact(content: HTMLElement, layer: HTMLElement): () => void {
  let frame = 0
  let live = true
  const paint = () => {
    frame = 0
    if (!live) return
    const bars = redactBars(content, layer)
    const spans = bars.map((b) => {
      const s = document.createElement('span')
      s.className = b.block ? 'lg-skeleton__bar is-block' : 'lg-skeleton__bar'
      s.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`
      return s
    })
    layer.replaceChildren(...spans)
  }
  const later = () => (frame ||= requestAnimationFrame(paint))
  paint()
  const ro = new ResizeObserver(later)
  ro.observe(content)
  const mo = new MutationObserver(later)
  mo.observe(content, { childList: true, subtree: true, characterData: true })
  document.fonts?.ready.then(later, () => {})
  return () => {
    live = false
    cancelAnimationFrame(frame)
    ro.disconnect()
    mo.disconnect()
    layer.replaceChildren()
  }
}
