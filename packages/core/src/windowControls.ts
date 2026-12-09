// The window controls of iPadOS 26: the texts and the tile layouts.

import { rovingKey } from './roving'

/** A place on the screen for a window. */
export type TileLayout = 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'fill'

/** The texts of the window controls. Replace them to translate the controls. */
export interface WindowControlLabels {
  /** The accessible name of the group. */
  group: string
  close: string
  minimize: string
  fullscreen: string
  /** The title of the tile panel. */
  tile: string
  layouts: Record<TileLayout, string>
}

/** The `labels` prop of the window controls: any of the texts, and any of the layout names. */
export type WindowControlLabelsPatch = Partial<Omit<WindowControlLabels, 'layouts'>> & { layouts?: Partial<Record<TileLayout, string>> }

export const WINDOW_LABELS: WindowControlLabels = {
  group: 'Window',
  close: 'Close',
  minimize: 'Minimize',
  fullscreen: 'Full Screen',
  tile: 'Move & Resize',
  layouts: {
    left: 'Left',
    right: 'Right',
    top: 'Top',
    bottom: 'Bottom',
    'top-left': 'Top Left',
    'top-right': 'Top Right',
    'bottom-left': 'Bottom Left',
    'bottom-right': 'Bottom Right',
    fill: 'Fill Screen',
  },
}

/**
 * One tile layout: its row in the tile panel, and the part of the screen it
 * takes, in percent. A `wide` tile shows its name beside the picture.
 */
export interface WindowTile {
  layout: TileLayout
  row: number
  wide?: boolean
  left: number
  top: number
  width: number
  height: number
}

/** The tile layouts, in the order the tile panel shows them: halves, quarters, then the whole screen. */
export const WINDOW_TILES: WindowTile[] = [
  { layout: 'left', row: 0, left: 0, top: 0, width: 50, height: 100 },
  { layout: 'right', row: 0, left: 50, top: 0, width: 50, height: 100 },
  { layout: 'top', row: 0, left: 0, top: 0, width: 100, height: 50 },
  { layout: 'bottom', row: 0, left: 0, top: 50, width: 100, height: 50 },
  { layout: 'top-left', row: 1, left: 0, top: 0, width: 50, height: 50 },
  { layout: 'top-right', row: 1, left: 50, top: 0, width: 50, height: 50 },
  { layout: 'bottom-left', row: 1, left: 0, top: 50, width: 50, height: 50 },
  { layout: 'bottom-right', row: 1, left: 50, top: 50, width: 50, height: 50 },
  { layout: 'fill', row: 2, wide: true, left: 0, top: 0, width: 100, height: 100 },
]

/** The tiles of `layouts`, in panel order. Without `layouts`, all tiles. */
export function windowTiles(layouts?: readonly TileLayout[] | null): WindowTile[] {
  return layouts ? WINDOW_TILES.filter((t) => layouts.includes(t.layout)) : WINDOW_TILES
}

/**
 * The tile that a key moves to in the tile panel `panel`: Arrow Left and
 * Arrow Right go along all tiles, Arrow Up and Arrow Down go to the nearest
 * tile in the row above or below, Home and End go to the first or the last
 * tile. Returns null for other keys.
 */
export function tileKey(panel: HTMLElement, key: string): HTMLElement | null {
  const rows = [...panel.querySelectorAll<HTMLElement>('.lg-winctl__row')]
  const tiles = rows.flatMap((r) => [...r.querySelectorAll<HTMLElement>('.lg-winctl__tile')])
  const at = document.activeElement as HTMLElement
  const d = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0
  if (!d) {
    const rtl = getComputedStyle(panel).direction === 'rtl'
    const i = rovingKey(tiles.length, tiles.indexOf(at), key, { rtl })
    return i < 0 ? null : tiles[i]
  }
  const r = rows.findIndex((row) => row.contains(at))
  if (r < 0) return tiles[d > 0 ? 0 : tiles.length - 1] ?? null
  const next = [...rows[(r + d + rows.length) % rows.length].querySelectorAll<HTMLElement>('.lg-winctl__tile')]
  const box = at.getBoundingClientRect()
  const x = box.left + box.width / 2
  const dist = (t: HTMLElement) => {
    const b = t.getBoundingClientRect()
    return Math.abs(b.left + b.width / 2 - x)
  }
  return next.reduce<HTMLElement | null>((best, t) => (!best || dist(t) < dist(best) ? t : best), null)
}
