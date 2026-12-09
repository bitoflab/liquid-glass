/** Video trimmer helpers: the labels, the keys of the handles and the frames of a video. */

/** The texts of the video trimmer. Replace them to translate the trimmer. */
export interface TrimmerLabels {
  /** The accessible name of the trimmer. */
  label: string
  start: string
  end: string
  playhead: string
}

export const TRIMMER_LABELS: TrimmerLabels = {
  label: 'Trim Video',
  start: 'Start',
  end: 'End',
  playhead: 'Playhead',
}

/** Rounds a time to 1/100 s. */
export const trimRound = (t: number) => Math.round(t * 100) / 100

/**
 * The new time of a key on a trimmer handle, or null for other keys. The
 * arrows move 1/100 of the duration, Page Up and Page Down 1/10, Home and End
 * go to `min` and `max`. The result stays in `[min, max]`.
 */
export function trimKey(key: string, value: number, min: number, max: number, duration: number): number | null {
  const s = duration / 100
  const map: Record<string, number> = { ArrowRight: s, ArrowUp: s, ArrowLeft: -s, ArrowDown: -s, PageUp: s * 10, PageDown: -s * 10 }
  let v: number
  if (key === 'Home') v = min
  else if (key === 'End') v = max
  else if (key in map) v = value + map[key]
  else return null
  return trimRound(Math.min(max, Math.max(min, v)))
}

/**
 * Draws `count` frames of a video, evenly spaced, as JPEG data URLs of
 * `height` px. Also gives the duration of the video. The video must be
 * same-origin or served with CORS: otherwise `frames` is empty.
 * One video element decodes the frames, in order from left to right.
 * When `signal` aborts, the work stops at once and the video is released.
 * `progress` gets the frames so far: first with none, when the duration is
 * known, then after each frame. `gate`, when given, is awaited before the
 * video loads and before each frame: use it to pause the work.
 */
export async function videoFrames(
  src: string,
  count: number,
  height = 96,
  signal?: AbortSignal,
  progress?: (frames: string[], duration: number) => void,
  gate?: () => Promise<void>,
): Promise<{ frames: string[]; duration: number }> {
  const frames: string[] = []
  let duration = 0
  if (signal?.aborted) return { frames, duration }
  const v = document.createElement('video')
  v.crossOrigin = 'anonymous'
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  const once = (name: string) =>
    new Promise<void>((resolve, reject) => {
      const ok = () => (off(), resolve())
      const fail = () => (off(), reject(new Error(`Cannot load the video ${src}`)))
      const off = () => {
        v.removeEventListener(name, ok)
        v.removeEventListener('error', fail)
        signal?.removeEventListener('abort', fail)
      }
      v.addEventListener(name, ok)
      v.addEventListener('error', fail)
      signal?.addEventListener('abort', fail)
    })
  const wait = async () => {
    await gate?.()
    if (signal?.aborted) throw new Error('aborted')
  }
  try {
    await wait()
    const meta = once('loadedmetadata')
    v.src = src
    await meta
    duration = Number.isFinite(v.duration) ? v.duration : 0
    if (!duration || !v.videoWidth || count < 1) return { frames, duration }
    progress?.([], duration)
    const canvas = document.createElement('canvas')
    canvas.height = Math.round(height)
    canvas.width = Math.round((height * v.videoWidth) / v.videoHeight)
    const ctx = canvas.getContext('2d')
    if (!ctx) return { frames, duration }
    for (let i = 0; i < count; i++) {
      await wait()
      const seeked = once('seeked')
      v.currentTime = ((i + 0.5) / count) * duration
      await seeked
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
      // A video from another origin without CORS taints the canvas: this throws.
      frames.push(canvas.toDataURL('image/jpeg', 0.72))
      if (!signal?.aborted) progress?.([...frames], duration)
    }
  } catch {
    frames.length = 0
  } finally {
    v.removeAttribute('src')
    v.load()
  }
  return { frames, duration }
}

/**
 * Draws the frames of a trimmer with `videoFrames`, but only while `el` is in
 * view (or near it). Out of view, the work pauses after the current frame.
 * `show` gets the frames so far, and `done` is true at the end. Returns a
 * function that stops the work, for an unmount or a new source.
 */
export function trimmerFrames(
  el: Element,
  src: string,
  count: number,
  height: number,
  show: (frames: string[], duration: number, done: boolean) => void,
): () => void {
  const abort = new AbortController()
  let visible = typeof IntersectionObserver === 'undefined'
  let resume: (() => void) | null = null
  const io = visible
    ? null
    : new IntersectionObserver(
        (entries) => {
          visible = entries[entries.length - 1].isIntersecting
          if (visible) resume?.()
        },
        { rootMargin: '200px' },
      )
  io?.observe(el)
  const gate = () =>
    visible || abort.signal.aborted
      ? Promise.resolve()
      : new Promise<void>((r) => {
          resume = () => {
            resume = null
            r()
          }
        })
  const stop = () => {
    abort.abort()
    resume?.()
    io?.disconnect()
  }
  void videoFrames(src, count, height, abort.signal, (f, d) => show(f, d, false), gate).then((r) => {
    if (!abort.signal.aborted) show(r.frames, r.duration, true)
    io?.disconnect()
  })
  return stop
}
