
export type GlassMaterial = 'regular' | 'clear' | 'tinted' | 'thick'
export type GlassTheme = 'light' | 'dark'

/** What one glass draw needs. Lengths are CSS px. */
export interface GlassLook {
  blur: number
  refraction: number
  bezel: number
  dispersion: number
  saturation: number
  lift: number
  tint: [number, number, number, number]
  specular: number
  magnify: number
  /** A scrim over the backdrop, straight-alpha RGBA. Alpha 0 = none. */
  dim: [number, number, number, number]
}

export interface GlassOptions {
  material?: GlassMaterial
  /** Tint colour (any CSS colour). Used by `tinted`, and mixed lightly into the others. */
  tint?: string
  /** Overrides, in CSS px. */
  blur?: number
  refraction?: number
  bezel?: number
  /** Lens zoom, 1 = none. Toggle and slider thumbs use about 1.15 while held. */
  magnify?: number
  /**
   * Shows the backdrop from this offset, in CSS px, in place of the backdrop
   * under the glass. A loupe above the pointer uses it to show the text under
   * the pointer.
   */
  lens?: { x: number; y: number } | null
  /** A tail (popover arrow) on the top or bottom edge. `x` is from the left edge, in CSS px. */
  tail?: GlassTail | null
  /**
   * A colour that covers the backdrop under this glass, such as the scrim
   * behind a modal. The backdrop raster does not contain overlays, so a
   * modal glass needs this to show the dimmed page. Glass inside this glass
   * uses it too.
   */
  dim?: string | null
}

export interface GlassTail {
  side: 'top' | 'bottom'
  x: number
  /** Length, in CSS px. The base is about twice as wide. Default 11. */
  size?: number
}

/**
 * Global settings. `frost` follows the iOS 27 "Liquid Glass" slider:
 * 0 = clearest, 1 = most frosted. Every glass reads it on each frame.
 */
export interface GlassSettings {
  frost: number
  /** Light from the top left, as on iOS. Radians, screen space. */
  lightAngle: number
}
export const glassSettings: GlassSettings = { frost: 0.35, lightAngle: -2.3 }

const BASE: Record<GlassMaterial, Omit<GlassLook, 'tint' | 'magnify' | 'dim'> & { tintAlpha: number }> = {
  // Buttons, bars, controls: clear centre, strong rim.
  regular: { blur: 2.2, refraction: 16, bezel: 16, dispersion: 0.18, saturation: 1.45, lift: 0.1, tintAlpha: 0.1, specular: 0.9 },
  // Over photos and video: almost no frost.
  clear: { blur: 0.4, refraction: 18, bezel: 18, dispersion: 0.25, saturation: 1.25, lift: 0.04, tintAlpha: 0.02, specular: 1 },
  // iOS 27 made the tint much stronger.
  tinted: { blur: 3, refraction: 14, bezel: 14, dispersion: 0.12, saturation: 1.3, lift: 0, tintAlpha: 0.86, specular: 0.8 },
  // Sheets, alerts, menus: frosted body, softer rim.
  thick: { blur: 16, refraction: 22, bezel: 26, dispersion: 0.1, saturation: 1.7, lift: 0.22, tintAlpha: 0.18, specular: 0.7 },
}

let probe: CanvasRenderingContext2D | null = null
const colorCache = new Map<string, [number, number, number, number]>()

/** Any CSS colour to straight-alpha RGBA in 0..1. */
export function parseColor(css: string): [number, number, number, number] {
  const hit = colorCache.get(css)
  if (hit) return hit
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  let out: [number, number, number, number] = [1, 1, 1, 1]
  if (probe) {
    probe.clearRect(0, 0, 1, 1)
    probe.fillStyle = '#000'
    probe.fillStyle = css
    probe.fillRect(0, 0, 1, 1)
    const d = probe.getImageData(0, 0, 1, 1).data
    out = d[3] ? [d[0] / d[3], d[1] / d[3], d[2] / d[3], d[3] / 255] : [0, 0, 0, 0]
  }
  colorCache.set(css, out)
  return out
}

/** Resolves options, theme and the global frost into shader inputs. `nested`: inside other glass. */
export function resolveLook(o: GlassOptions, theme: GlassTheme, frost: number, nested = false): GlassLook {
  const m = o.material ?? 'regular'
  const b = BASE[m]
  const f = Math.min(1, Math.max(0, frost))
  const blurGain = 0.55 + 1.6 * f
  const veil = 0.55 + 1.3 * f
  let tint: [number, number, number, number]
  if (m === 'tinted' && o.tint) {
    const c = parseColor(o.tint)
    tint = [c[0], c[1], c[2], Math.min(0.95, b.tintAlpha * (0.9 + 0.2 * f))]
  } else if (o.tint) {
    const c = parseColor(o.tint)
    tint = [c[0], c[1], c[2], Math.min(0.9, c[3] * b.tintAlpha * 2 * veil)]
  } else {
    tint = theme === 'dark' ? [0.08, 0.08, 0.1, Math.min(0.9, (b.tintAlpha + 0.22) * veil)] : [1, 1, 1, Math.min(0.9, b.tintAlpha * veil)]
  }
  const look: GlassLook = {
    blur: o.blur ?? b.blur * blurGain,
    refraction: o.refraction ?? b.refraction,
    bezel: o.bezel ?? b.bezel,
    dispersion: b.dispersion,
    saturation: b.saturation,
    lift: theme === 'dark' ? -0.18 - 0.2 * f : b.lift * veil,
    tint,
    specular: theme === 'dark' ? b.specular * 0.7 : b.specular,
    magnify: o.magnify ?? 1,
    dim: o.dim ? parseColor(o.dim) : [0, 0, 0, 0],
  }
  // Inside other glass the backdrop is already saturated, lifted and tinted
  // by the outer glass: add only a little more, so the two do not stack up.
  if (nested && m !== 'tinted') {
    look.saturation = 1 + (look.saturation - 1) * 0.3
    look.lift *= 0.5
    look.tint = [tint[0], tint[1], tint[2], tint[3] * 0.6]
  }
  return look
}
