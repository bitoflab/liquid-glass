// Colour helpers for GlassColorPicker: parsing, hex output, the grid palette
// and the spectrum square.

/** Red, green and blue from 0 to 255, alpha from 0 to 1. */
export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

let probe: CanvasRenderingContext2D | null = null

/**
 * Reads any CSS colour. Returns null when the browser cannot read it.
 * The canvas gives the colour back as `#rrggbb` or `rgba(r, g, b, a)`.
 */
export function parseCss(css: string): Rgba | null {
  if (typeof document === 'undefined') return null
  probe ??= document.createElement('canvas').getContext('2d')
  if (!probe) return null
  probe.fillStyle = '#010203'
  probe.fillStyle = css
  const out = String(probe.fillStyle)
  if (out === '#010203' && css.trim().toLowerCase() !== '#010203') return null
  if (out.startsWith('#')) {
    const n = parseInt(out.slice(1, 7), 16)
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 }
  }
  const m = out.match(/[\d.]+/g)
  if (!m || m.length < 3) return null
  return { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] }
}

const hex2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')

/** `#rrggbb`, or `#rrggbbaa` when the colour is not opaque. */
export function toHex({ r, g, b, a }: Rgba): string {
  const base = `#${hex2(r)}${hex2(g)}${hex2(b)}`
  return a >= 1 ? base : base + hex2(a * 255)
}

/** The same colour, opaque. */
export const opaque = (c: Rgba): Rgba => ({ ...c, a: 1 })

export const sameRgb = (x: Rgba, y: Rgba) => Math.round(x.r) === Math.round(y.r) && Math.round(x.g) === Math.round(y.g) && Math.round(x.b) === Math.round(y.b)

function hslToRgb(h: number, s: number, l: number): Rgba {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a: 1 }
}

/** The pure colour of hue `h` (degrees). */
function hue(h: number): Rgba {
  return hslToRgb(((h % 360) + 360) % 360, 1, 0.5)
}

/** Hue (degrees), saturation and value (0 to 1). */
function toHsv({ r, g, b }: Rgba) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max ? d / max : 0, v: max / 255 }
}

// The grid: one row of greys, then nine rows from dark to light in 12 hues.
const GRID_HUES = [195, 218, 248, 278, 330, 4, 18, 34, 45, 56, 68, 96]
const GRID_LIGHT = [0.16, 0.24, 0.32, 0.41, 0.5, 0.6, 0.7, 0.8, 0.9]

/** The grid palette, as rows of hex colours. */
export const COLOR_GRID: string[][] = [
  Array.from({ length: 12 }, (_, i) => {
    const v = 255 * (1 - i / 11)
    return toHex({ r: v, g: v, b: v, a: 1 })
  }),
  ...GRID_LIGHT.map((l) => GRID_HUES.map((h) => toHex(hslToRgb(h, l > 0.85 ? 0.9 : 1, l)))),
]

/**
 * The colour at a point of the spectrum square, both from 0 to 1. Down the
 * square goes the hue; across, white, then the pure hue at the middle, then black.
 */
export function spectrumAt(x: number, y: number): Rgba {
  const p = hue(y * 360)
  if (x <= 0.5) {
    const t = x / 0.5
    return { r: 255 + (p.r - 255) * t, g: 255 + (p.g - 255) * t, b: 255 + (p.b - 255) * t, a: 1 }
  }
  const t = 1 - (x - 0.5) / 0.5
  return { r: p.r * t, g: p.g * t, b: p.b * t, a: 1 }
}

/** Where a colour sits on the spectrum square (the nearest point). */
export function spectrumPos(c: Rgba): { x: number; y: number } {
  const { h, s, v } = toHsv(c)
  // A tint of white has full value; a shade of black has full saturation.
  const x = v >= 0.999 ? s * 0.5 : 0.5 + (1 - v) * 0.5
  return { x: Math.min(1, Math.max(0, x)), y: h / 360 }
}

/** The CSS background of the spectrum square. */
export const SPECTRUM_BACKGROUND =
  'linear-gradient(to right, #fff, rgba(255,255,255,0) 50%, rgba(0,0,0,0) 50%, #000), ' +
  'linear-gradient(to bottom, #f00, #ff0 16.67%, #0f0 33.33%, #0ff 50%, #00f 66.67%, #f0f 83.33%, #f00)'
