/**
 * Helpers for map controls (`MapUserLocationButton`, `MapPitchToggle`, `MapCompass` in SwiftUI).
 */

/** How the map follows the user: not at all, the position, or the position and the heading. */
export type MapTracking = 'none' | 'follow' | 'heading'

/** The next tracking mode after a press on the location button, as in Apple Maps. */
export function nextTracking(t: MapTracking): MapTracking {
  return t === 'follow' ? 'heading' : 'follow'
}

/** True when the map is turned away from north by more than half a degree. */
export function isTurned(heading: number): boolean {
  const h = ((heading % 360) + 360) % 360
  return h > 0.5 && h < 359.5
}

/** The tick marks of the compass dial: one SVG path on a 44 × 44 grid, one tick each 30°, none at north. */
export const COMPASS_TICKS = Array.from({ length: 11 }, (_, i) => {
  const a = ((i + 1) * 30 * Math.PI) / 180
  const p = (r: number) => `${(22 + r * Math.sin(a)).toFixed(2)} ${(22 - r * Math.cos(a)).toFixed(2)}`
  return `M${p(15.5)}L${p(19)}`
}).join('')

/** The north marker of the compass dial, on the same grid. */
export const COMPASS_NORTH = 'M22 2.5 25 8h-6Z'

/** The accessible names of the map controls. Replace them to translate. */
export interface MapControlLabels {
  location: string
  show3d: string
  show2d: string
  /** `{heading}` is the heading in whole degrees. */
  compass: string
  zoomIn: string
  zoomOut: string
}

export const MAP_LABELS: MapControlLabels = {
  location: 'My location',
  show3d: 'Show 3D map',
  show2d: 'Show 2D map',
  compass: 'Compass, {heading}°. Turn the map to north',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
}
