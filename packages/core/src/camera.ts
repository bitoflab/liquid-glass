/** Camera controls: the modes, the zoom stops, the zoom dial and the mode strip. */
import { reduced } from './cover'

/** The modes of the Camera app, left to right. */
export const CAMERA_MODES = ['Time-lapse', 'Slo-mo', 'Video', 'Photo', 'Portrait', 'Pano']

/** The modes that record a video. The shutter of the other modes takes a photo. */
export const CAMERA_VIDEO_MODES = ['Time-lapse', 'Slo-mo', 'Video', 'Cinematic']

/** The zoom buttons of the Camera app. */
export const CAMERA_ZOOMS = [0.5, 1, 2, 3]

/** The texts of the camera controls. Replace them to translate the controls. */
export interface CameraLabels {
  shutter: string
  record: string
  stop: string
  flip: string
  gallery: string
  modes: string
  zoom: string
  /** The accessible text of the recording time. */
  recording: (time: string) => string
}

export const CAMERA_LABELS: CameraLabels = {
  shutter: 'Take Photo',
  record: 'Record Video',
  stop: 'Stop Recording',
  flip: 'Switch Camera',
  gallery: 'Photo Library',
  modes: 'Camera Mode',
  zoom: 'Zoom',
  recording: (time) => `Recording, ${time}`,
}

/** A zoom factor as the Camera app writes it: .5, 1, 2, 1.4. */
export function zoomText(z: number): string {
  const r = Math.round(z * 10) / 10
  const s = Number.isInteger(r) ? String(r) : r.toFixed(1)
  return s.startsWith('0.') ? s.slice(1) : s
}

/** The index of the zoom button that shows the zoom: the last stop at or under it. */
export function zoomStop(z: number, stops: number[]): number {
  let i = 0
  for (let k = 0; k < stops.length; k++) if (z >= stops[k] - 1e-6) i = k
  return i
}

/** Pixels of drag for a factor of 2 on the zoom dial. */
export const ZOOM_DIAL_STEP = 90

/**
 * The zoom after a drag of `dx` px on the zoom dial. A drag to the left zooms
 * in. Near a stop, the zoom snaps to the stop. The result stays in `[min, max]`.
 */
export function zoomDrag(from: number, dx: number, stops: number[], min: number, max: number): number {
  const z = Math.min(max, Math.max(min, from * 2 ** (-dx / ZOOM_DIAL_STEP)))
  for (const s of stops) if (Math.abs(Math.log2(z / s)) < 0.06) return s
  return Math.round(z * 10) / 10
}

/** The position of zoom `z` on the dial, in px from the dial centre at zoom `at`. */
export function zoomDialX(z: number, at: number): number {
  return Math.log2(z / at) * ZOOM_DIAL_STEP
}

/** The index of the child whose centre is nearest to the centre of the track. */
export function centeredChild(track: HTMLElement): number {
  const mid = track.scrollLeft + track.clientWidth / 2
  let best = 0
  let dist = Infinity
  for (let i = 0; i < track.children.length; i++) {
    const k = track.children[i] as HTMLElement
    const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - mid)
    if (d < dist) {
      dist = d
      best = i
    }
  }
  return best
}

/** Scrolls the track so the centre of child `i` is at the centre of the track. */
export function centerChild(track: HTMLElement, i: number, animate = true) {
  const k = track.children[i] as HTMLElement | undefined
  if (!k) return
  const left = k.offsetLeft + k.offsetWidth / 2 - track.clientWidth / 2
  track.scrollTo({ left, behavior: animate && !reduced() ? 'smooth' : 'auto' })
}

/**
 * Calls `onPick` with the centred child when the track stops scrolling.
 * The track must be positioned. Returns a function that stops it.
 */
export function trackCentered(track: HTMLElement, onPick: (i: number) => void): () => void {
  let timer = 0
  const pick = () => {
    clearTimeout(timer)
    timer = 0
    onPick(centeredChild(track))
  }
  // `scrollend` is not in every browser: a short quiet time also ends the scroll.
  const scroll = () => {
    clearTimeout(timer)
    timer = window.setTimeout(pick, 160)
  }
  track.addEventListener('scroll', scroll, { passive: true })
  track.addEventListener('scrollend', pick)
  return () => {
    clearTimeout(timer)
    track.removeEventListener('scroll', scroll)
    track.removeEventListener('scrollend', pick)
  }
}

/** A recording time as the Camera app shows it: 00:00:07. */
export function cameraTime(seconds: number): string {
  const t = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`
}

/** Blinks the element in and out, as the viewfinder does when it takes a photo. */
export function shutterFlash(el: Element | null | undefined) {
  if (!el || reduced()) return
  el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' })
}
