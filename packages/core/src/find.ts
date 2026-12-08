/**
 * Find in page: the matches of a query in text or in the text of an element,
 * and the highlights that show them (CSS Custom Highlight API).
 */

export interface FindOptions {
  /** Upper and lower case must match. */
  caseSensitive?: boolean
  /** Only whole words match. */
  wholeWords?: boolean
}

export interface TextMatch {
  start: number
  end: number
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function pattern(query: string, o: FindOptions) {
  const src = escape(query)
  const body = o.wholeWords ? `(?<![\\p{L}\\p{N}_])${src}(?![\\p{L}\\p{N}_])` : src
  return new RegExp(body, o.caseSensitive ? 'gu' : 'giu')
}

/** The matches of `query` in `text`. An empty query has no matches. */
export function findInText(text: string, query: string, options: FindOptions = {}): TextMatch[] {
  if (!query) return []
  const out: TextMatch[] = []
  for (const m of text.matchAll(pattern(query, options))) out.push({ start: m.index, end: m.index + m[0].length })
  return out
}

/**
 * Replaces one match (its index, from 0) or every match (`'all'`) of `query`
 * in `text`. Returns the new text.
 */
export function replaceInText(text: string, query: string, replacement: string, options: FindOptions = {}, which: number | 'all' = 'all'): string {
  const matches = findInText(text, query, options)
  const chosen = which === 'all' ? matches : matches[which] ? [matches[which]] : []
  let out = text
  for (let i = chosen.length - 1; i >= 0; i--) out = out.slice(0, chosen[i].start) + replacement + out.slice(chosen[i].end)
  return out
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'TEMPLATE'])

/**
 * The matches of `query` in the text of `root`, as DOM ranges. A match can
 * cross inline elements, such as a word with a bold part. It does not cross
 * the edge of a block, such as a paragraph. Text in `[data-find-skip]` and in
 * hidden elements is left out.
 */
export function findRanges(root: Element, query: string, options: FindOptions = {}): Range[] {
  if (!query) return []
  const blocks = new Map<Element, Element>()
  const blockOf = (el: Element): Element => {
    const known = blocks.get(el)
    if (known) return known
    let b = el
    while (b !== root && b.parentElement && getComputedStyle(b).display.startsWith('inline')) b = b.parentElement
    blocks.set(el, b)
    return b
  }
  const nodes: Text[] = []
  const starts: number[] = []
  let text = ''
  let lastBlock: Element | null = null
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement
      if (!p || !n.nodeValue) return NodeFilter.FILTER_REJECT
      if (SKIP.has(p.tagName) || p.closest('[data-find-skip]')) return NodeFilter.FILTER_REJECT
      if (p.checkVisibility && !p.checkVisibility({ visibilityProperty: true })) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    },
  })
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const block = blockOf(n.parentElement!)
    // A character that no query has: a match never runs from one block into the next.
    if (lastBlock && block !== lastBlock) text += '\u0000'
    lastBlock = block
    nodes.push(n)
    starts.push(text.length)
    text += n.nodeValue
  }
  const at = (pos: number, end: boolean): [Text, number] => {
    let i = starts.length - 1
    while (i > 0 && (starts[i] > pos || (end && starts[i] === pos))) i--
    return [nodes[i], pos - starts[i]]
  }
  return findInText(text, query, options).map((m) => {
    const r = document.createRange()
    r.setStart(...at(m.start, false))
    r.setEnd(...at(m.end, true))
    return r
  })
}

type HighlightRegistry = Map<string, unknown>
const registry = () => (typeof CSS !== 'undefined' && 'highlights' in CSS ? (CSS as unknown as { highlights: HighlightRegistry }).highlights : null)

/** The matches of each owner (one find bar each). The highlights show them all. */
const painted = new Map<object, { ranges: Range[]; current: number }>()
const ANY = {}

function repaint(reg: HighlightRegistry) {
  const rest: Range[] = []
  const current: Range[] = []
  for (const p of painted.values()) p.ranges.forEach((r, i) => (i === p.current ? current : rest).push(r))
  if (rest.length) reg.set('lg-find', new Highlight(...rest))
  else reg.delete('lg-find')
  if (current.length) reg.set('lg-find-current', new Highlight(...current))
  else reg.delete('lg-find-current')
}

/**
 * Shows the matches with the `lg-find` highlight, and the current one with
 * `lg-find-current`. Returns false when the browser has no Custom Highlight API.
 * Give each find bar its own `owner` object: then the bars do not replace or
 * clear the matches of the others.
 */
export function paintMatches(ranges: Range[], current: number, owner: object = ANY): boolean {
  const reg = registry()
  if (!reg || typeof Highlight === 'undefined') return false
  painted.set(owner, { ranges, current })
  repaint(reg)
  return true
}

/** Removes the find highlights of `owner`. */
export function clearMatches(owner: object = ANY) {
  const reg = registry()
  if (!painted.delete(owner) || !reg || typeof Highlight === 'undefined') return
  repaint(reg)
}

/**
 * Scrolls the nearest scroll box so the range is in view. `bottom` keeps
 * space free at the bottom edge, for a bar over the content.
 */
export function revealRange(range: Range, top = 60, bottom = 150) {
  const r = range.getBoundingClientRect()
  if (!r.width && !r.height) return
  let box: Element | null = range.startContainer.parentElement
  while (box) {
    const cs = getComputedStyle(box)
    if (/(auto|scroll)/.test(cs.overflowY) && box.scrollHeight > box.clientHeight) break
    box = box.parentElement
  }
  const edge = box ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight }
  const up = r.top - edge.top - top
  const down = r.bottom - edge.bottom + bottom
  const dy = up < 0 ? up : down > 0 ? Math.min(down, up) : 0
  if (!dy) return
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
  ;(box ?? document.scrollingElement ?? document.documentElement).scrollBy({ top: dy, behavior: smooth ? 'smooth' : 'auto' })
}
