/** Thumbnail strip helpers: the item type, the labels and the position of the row. */

/** One picture of the thumbnail strip. */
export interface ThumbnailItem {
  id: string | number
  src: string
  alt?: string
  /** Width / height of the picture. The selected thumbnail shows it. Default: 1. */
  aspect?: number
}

/** The texts of the thumbnail strip. Replace them to translate the strip. */
export interface ThumbnailStripLabels {
  /** The accessible name of the strip. */
  label: string
  /** The accessible name of a picture without `alt`. */
  item: (index: number, count: number) => string
}

export const THUMBNAIL_STRIP_LABELS: ThumbnailStripLabels = {
  label: 'Photos',
  item: (index, count) => `Photo ${index + 1} of ${count}`,
}

/** The widest a selected thumbnail gets, as a ratio of its height. */
export const THUMBNAIL_MAX_ASPECT = 2.4

/** The aspect of a selected thumbnail, kept in a range that fits the strip. */
export function thumbnailAspect(aspect: number | undefined): number {
  const a = aspect && Number.isFinite(aspect) && aspect > 0 ? aspect : 1
  return Math.min(THUMBNAIL_MAX_ASPECT, Math.max(0.5, a))
}

/**
 * The px from one thumbnail to the next in the strip: the width of a thin
 * thumbnail and the gap. Reads it from an end item that is not selected.
 */
export function thumbnailPitch(track: HTMLElement, selected: number): number {
  const kids = track.children
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0
  if (kids.length < 2) return 0
  // An end item: it is not selected, and seldom changes width at this time.
  const k = kids[selected === 0 ? kids.length - 1 : 0] as HTMLElement
  return k.offsetWidth + gap
}

/**
 * The px from the start of the track to the place `p` items along the row,
 * in the current layout. A whole `p` is the centre of an item, and a half
 * step is the middle of the gap to the next item. So the item under the
 * place is always `Math.round(p)`, also while a thumbnail changes width.
 */
export function thumbnailOffset(track: HTMLElement, p: number): number {
  const kids = track.children
  const n = kids.length
  if (!n) return 0
  // Layout px: a scaled parent does not change them.
  const t = track.getBoundingClientRect()
  const s = t.width / track.offsetWidth || 1
  const c = Math.min(n - 1, Math.max(0, p))
  const i = Math.floor(c)
  const f = c - i
  const a = kids[i].getBoundingClientRect()
  const ca = a.left + a.width / 2 - t.left
  if (!f || i + 1 >= n) return ca / s
  const b = kids[i + 1].getBoundingClientRect()
  const cb = b.left + b.width / 2 - t.left
  const edge = (a.right + b.left) / 2 - t.left
  return (f < 0.5 ? ca + (edge - ca) * f * 2 : edge + (cb - edge) * (f - 0.5) * 2) / s
}

/**
 * Moves the track during a drag so that the place `p` is on the centre line.
 * It sets `--lg-x` on the track. The selected thumbnail changes width with a
 * CSS transition, so after each `to` it follows the layout for a short time.
 */
export function thumbnailFollow(track: () => HTMLElement | null | undefined) {
  let p = 0
  let until = 0
  let raf = 0
  const write = () => {
    const el = track()
    if (el) el.style.setProperty('--lg-x', `${thumbnailOffset(el, p).toFixed(2)}px`)
  }
  const tick = () => {
    raf = 0
    write()
    if (performance.now() < until) raf = requestAnimationFrame(tick)
  }
  return {
    /** Puts the place `p` (in items) on the centre line. */
    to(next: number) {
      p = next
      // A little longer than the width transition (0.35 s).
      until = performance.now() + 450
      write()
      if (!raf) raf = requestAnimationFrame(tick)
    },
    stop() {
      cancelAnimationFrame(raf)
      raf = 0
    },
  }
}
