/** Number text: the changed characters of a number roll to the new value, as SwiftUI `.numericText()`. */
import { reduced } from './cover'

export type NumberTextFormat = Intl.NumberFormatOptions | ((value: number | string) => string)
export type NumberTextDirection = 'auto' | 'up' | 'down'

/** The text of a value. A number without `format` and `locale` shows as `String(value)`. */
export function formatNumberText(value: number | string, format?: NumberTextFormat, locale?: string | string[]): string {
  if (typeof format === 'function') return format(value)
  if (typeof value === 'string') return value
  if (format || locale) return new Intl.NumberFormat(locale, format).format(value)
  return String(value)
}

/** The number in a value, or NaN. Group separators and units do not count. */
function numberOf(v: number | string): number {
  if (typeof v === 'number') return v
  const s = v.replace(/[^\d.,\-−]/g, '').replace(/−/g, '-').replace(/,(?=\d{3}\b)/g, '').replace(',', '.')
  return s ? parseFloat(s) : NaN
}

/** The roll direction for a change: up when the value grows. */
export function numberTextDirection(from: number | string, to: number | string, direction: NumberTextDirection = 'auto'): 'up' | 'down' {
  if (direction !== 'auto') return direction
  const a = numberOf(from), b = numberOf(to)
  return Number.isNaN(a) || Number.isNaN(b) || b >= a ? 'up' : 'down'
}

/** One character place. `char` is null when the place goes away, and `from` is null when it is new. */
export interface NumberTextCell {
  char: string | null
  from: string | null
}

const parts = (s: string): [string, string, string] => {
  const a = [...s]
  const first = a.findIndex((c) => /\d/.test(c))
  if (first < 0) return [s, '', '']
  let last = a.length - 1
  while (!/\d/.test(a[last])) last--
  return [a.slice(0, first).join(''), a.slice(first, last + 1).join(''), a.slice(last + 1).join('')]
}

function align(a: string, b: string, right: boolean): NumberTextCell[] {
  const x = [...a], y = [...b]
  const n = Math.max(x.length, y.length)
  const out: NumberTextCell[] = []
  for (let i = 0; i < n; i++) {
    const from = right ? x[x.length - n + i] : x[i]
    const char = right ? y[y.length - n + i] : y[i]
    out.push({ char: char ?? null, from: from ?? null })
  }
  return out
}

/**
 * Pairs the characters of two texts. The digits align from the right, so the
 * units, the tens and the decimals stay in their places. The text before and
 * after the digits aligns from the left.
 */
export function numberTextCells(prev: string, next: string): NumberTextCell[] {
  const [p0, p1, p2] = parts(prev)
  const [n0, n1, n2] = parts(next)
  return [...align(p0, n0, false), ...align(p1, n1, true), ...align(p2, n2, false)]
}

export interface NumberTextRollOptions {
  direction: 'up' | 'down'
  /** The time of one character roll, in ms. */
  duration: number
  /** The delay between two characters, in ms. */
  stagger: number
  /** `end`: the last character moves first. `start`: the first character moves first. */
  order?: 'start' | 'end'
}

export interface NumberTextRoller {
  /** Shows `text`. Without options, it changes at once. */
  set(text: string, options?: NumberTextRollOptions): void
  destroy(): void
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * Renders the characters of a text into `el`, one cell per character, and
 * rolls the changed cells on `set`. The element is for the eyes only: give it
 * `aria-hidden="true"`, and put the text for screen readers next to it.
 */
export function createNumberText(el: HTMLElement): NumberTextRoller {
  let text = ''
  let anims: Animation[] = []

  const span = (cls: string, s: string) => {
    const e = document.createElement('span')
    e.className = cls
    e.textContent = s
    return e
  }

  function set(next: string, o?: NumberTextRollOptions) {
    anims.forEach((a) => a.cancel())
    anims = []
    const cells = o ? numberTextCells(text, next) : [...next].map((c) => ({ char: c, from: c }))
    text = next
    el.replaceChildren()
    const moving: { cell: HTMLElement; now: HTMLElement; old: HTMLElement | null; gone: boolean }[] = []
    for (const c of cells) {
      const cell = span('lg-number-text__cell', '')
      // A place that goes away keeps its line height with an empty character.
      const now = span('lg-number-text__char', c.char ?? '​')
      cell.append(now)
      el.append(cell)
      if (c.char === c.from) continue
      const old = c.from === null ? null : span('lg-number-text__char is-old', c.from)
      if (old) cell.append(old)
      moving.push({ cell, now, old, gone: c.char === null })
    }
    if (!o || !moving.length) return
    if (o.order === 'start') moving.reverse()
    const fade = reduced()
    const up = o.direction === 'up' ? 1 : -1
    moving.reverse().forEach(({ cell, now, old, gone }, i) => {
      const delay = fade ? 0 : i * o.stagger
      const duration = fade ? 160 : o.duration
      const out = fade ? '0' : `${-up * 0.75}em`
      const into = fade ? '0' : `${up * 0.75}em`
      const blur = fade ? 'none' : 'blur(2px)'
      const run = (e: Element, k: Keyframe[], fill: FillMode) => anims.push(e.animate(k, { duration, delay, easing: fade ? 'linear' : EASE, fill }))
      // The width changes with the character, unless the figures are tabular.
      const w0 = old ? old.offsetWidth : 0
      const w1 = gone ? 0 : now.offsetWidth
      if (!fade && w0 !== w1) run(cell, [{ width: `${w0}px` }, { width: `${w1}px` }], 'backwards')
      if (old) {
        run(old, [{ transform: 'translate(-50%, 0)', opacity: 1, filter: 'none' }, { transform: `translate(-50%, ${out})`, opacity: 0, filter: blur }], 'forwards')
        anims[anims.length - 1].finished.then(() => old.remove(), () => {})
      }
      if (gone) {
        // The place goes away when its old character has rolled out.
        anims[anims.length - 1].finished.then(() => cell.remove(), () => {})
        return
      }
      run(now, [{ transform: `translateY(${into})`, opacity: 0, filter: blur }, { transform: 'none', opacity: 1, filter: 'none' }], 'backwards')
    })
  }

  return {
    set,
    destroy() {
      anims.forEach((a) => a.cancel())
      anims = []
    },
  }
}
