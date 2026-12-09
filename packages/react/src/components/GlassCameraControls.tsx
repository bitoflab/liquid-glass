import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import {
  CAMERA_LABELS,
  CAMERA_MODES,
  CAMERA_VIDEO_MODES,
  CAMERA_ZOOMS,
  Surface,
  cameraTime,
  centerChild,
  dialDrag,
  filterKey,
  shutterFlash,
  trackCentered,
  zoomDialX,
  zoomDrag,
  zoomStop,
  zoomText,
  type CameraLabels,
} from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconCameraFlip } from '../icons'
import { cx } from '../util'

export interface GlassCameraControlsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The viewfinder: a picture or a video. */
  children?: ReactNode
  /** The modes in the strip, left to right. */
  modes?: string[]
  /** The modes that record a video. The other modes take a photo. */
  videoModes?: string[]
  mode?: string
  defaultMode?: string
  onModeChange?: (mode: string) => void
  /** The zoom buttons. */
  zooms?: number[]
  /** The highest zoom of the zoom dial. */
  maxZoom?: number
  zoom?: number
  defaultZoom?: number
  onZoomChange?: (zoom: number) => void
  recording?: boolean
  defaultRecording?: boolean
  onRecordingChange?: (recording: boolean) => void
  /** The picture of the last photo. */
  thumbnail?: string
  labels?: Partial<CameraLabels>
  /** The shutter took a photo, in a photo mode. */
  onCapture?: (mode: string) => void
  /** The shutter started a video. */
  onRecord?: (mode: string) => void
  /** The shutter stopped the video. Gives the length in seconds. */
  onStop?: (seconds: number) => void
  onFlip?: () => void
  onGallery?: () => void
}

const LOOK = { material: 'regular' } as const

/**
 * The controls of the Camera app over a viewfinder: the shutter, a strip of
 * modes, the zoom buttons, the last photo and the flip button. Put a picture
 * or a video in `children` as the viewfinder. The component does not open a camera.
 */
export function GlassCameraControls({
  children,
  modes = CAMERA_MODES,
  videoModes = CAMERA_VIDEO_MODES,
  mode: modeProp,
  defaultMode = 'Photo',
  onModeChange,
  zooms = CAMERA_ZOOMS,
  maxZoom = 10,
  zoom: zoomProp,
  defaultZoom = 1,
  onZoomChange,
  recording: recordingProp,
  defaultRecording = false,
  onRecordingChange,
  thumbnail,
  labels,
  onCapture,
  onRecord,
  onStop,
  onFlip,
  onGallery,
  className,
  ...rest
}: GlassCameraControlsProps) {
  const [mode, setMode] = useControllable(modeProp, defaultMode, onModeChange)
  const [zoom, setZoom] = useControllable(zoomProp, defaultZoom, onZoomChange)
  const [recording, setRecording] = useControllable(recordingProp, defaultRecording, onRecordingChange)
  const text: CameraLabels = { ...CAMERA_LABELS, ...labels }
  const video = videoModes.includes(mode)
  const glass = useGlass(LOOK)

  const root = useRef<HTMLDivElement | null>(null)
  const stage = useRef<HTMLDivElement | null>(null)
  const flash = useRef<HTMLDivElement | null>(null)
  const strip = useRef<HTMLDivElement | null>(null)
  const active = Math.max(0, modes.indexOf(mode))
  // The newest values, for the listeners that the effects add once.
  const latest = useRef({ active, recording, modes, mode, setMode })
  latest.current = { active, recording, modes, mode, setMode }

  // ————— Viewfinder —————

  useEffect(() => {
    const surface = new Surface(root.current!, stage.current!, { theme: () => 'dark', frost: () => undefined })
    // The glass follows the frames of a video viewfinder.
    const live = () => stage.current?.querySelectorAll('video').forEach((v) => v.setAttribute('data-glass-live', ''))
    live()
    const mo = new MutationObserver(live)
    mo.observe(stage.current!, { childList: true, subtree: true })
    const s = strip.current!
    centerChild(s, latest.current.active, false)
    const stopTrack = trackCentered(s, (i) => {
      const l = latest.current
      if (l.recording) return
      const m = l.modes[i]
      if (m !== undefined && m !== l.mode) l.setMode(m)
    })
    const ro = new ResizeObserver(() => centerChild(s, latest.current.active, false))
    ro.observe(s)
    return () => {
      surface.destroy()
      mo.disconnect()
      stopTrack()
      ro.disconnect()
    }
  }, [])

  // ————— Modes —————

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (strip.current) centerChild(strip.current, active)
  }, [active])
  const pick = (m: string) => {
    if (!recording) setMode(m)
  }
  function modeKey(e: KeyboardEvent<HTMLDivElement>) {
    const kids = [...e.currentTarget.children] as HTMLElement[]
    const i = filterKey(kids, active, e.key, getComputedStyle(e.currentTarget).direction === 'rtl')
    if (i < 0) return
    e.preventDefault()
    pick(modes[i])
    kids[i]?.focus({ preventScroll: true })
  }

  // ————— Shutter —————

  const [elapsed, setElapsed] = useState(0)
  const started = useRef(0)
  useEffect(() => {
    setElapsed(0)
    if (!recording) return
    started.current = performance.now()
    const clock = window.setInterval(() => setElapsed((performance.now() - started.current) / 1000), 250)
    return () => clearInterval(clock)
  }, [recording])
  function shutter() {
    if (!video) {
      shutterFlash(flash.current)
      onCapture?.(mode)
    } else if (recording) {
      const s = (performance.now() - started.current) / 1000
      setRecording(false)
      onStop?.(s)
    } else {
      setRecording(true)
      onRecord?.(mode)
    }
  }

  // ————— Zoom —————

  const stop = zoomStop(zoom, zooms)
  const [dialing, setDialing] = useState(false)
  const dialTimer = useRef(0)
  useEffect(() => () => clearTimeout(dialTimer.current), [])
  const from = useRef(1)
  const latestZoom = useRef({ zooms, maxZoom, setZoom })
  latestZoom.current = { zooms, maxZoom, setZoom }
  // A drag to the side on the zoom buttons opens the zoom dial.
  const [dial] = useState(() =>
    dialDrag({
      move(dx) {
        const l = latestZoom.current
        clearTimeout(dialTimer.current)
        setDialing(true)
        l.setZoom(zoomDrag(from.current, dx, l.zooms, l.zooms[0] ?? 1, l.maxZoom))
      },
      end(moved) {
        if (moved) dialTimer.current = window.setTimeout(() => setDialing(false), 900)
      },
    }),
  )
  function zoomDown(e: PointerEvent<HTMLDivElement>) {
    from.current = zoom
    dial.down(e.nativeEvent, e.currentTarget)
  }
  function zoomTo(z: number) {
    // A drag on the buttons ends with a click: skip it.
    if (dial.consumed()) return
    setZoom(z)
  }
  // The numbers on the zoom dial: the stops, and whole numbers past the last stop.
  const marks = [...zooms]
  const last = zooms[zooms.length - 1] ?? 1
  for (let n = Math.floor(last) + 1; n <= maxZoom; n++) if (n % 5 === 0 || n === maxZoom) marks.push(n)

  return (
    <div {...rest} ref={root} className={cx('lg-camera', video && 'is-video', recording && 'is-recording', dialing && 'is-dialing', className)}>
      <div ref={stage} className="lg-camera__stage">
        {children}
      </div>
      <div ref={flash} className="lg-camera__flash" aria-hidden="true" />
      <div className="lg-camera__controls">
        <div className="lg-camera__top">
          {video && (
            <span className="lg-camera__time" role="timer" aria-label={recording ? text.recording(cameraTime(elapsed)) : undefined}>
              {cameraTime(elapsed)}
            </span>
          )}
        </div>
        <div className="lg-camera__zoom" role="group" aria-label={text.zoom} onPointerDown={zoomDown} onPointerMove={(e) => dial.move(e.nativeEvent, e.currentTarget)} onPointerUp={(e) => dial.up(e.nativeEvent)} onPointerCancel={() => dial.cancel()}>
          {zooms.map((z, i) => (
            <button
              key={z}
              ref={glass}
              type="button"
              className={cx('lg-glass lg-camera__zoombtn', i === stop && 'is-active')}
              aria-label={`${Math.round((i === stop ? zoom : z) * 10) / 10}×`}
              aria-pressed={i === stop}
              onClick={() => zoomTo(z)}
            >
              {/* A span: text set straight on the button would remove the glass canvas. */}
              <span>{i === stop ? `${zoomText(zoom)}×` : zoomText(z)}</span>
            </button>
          ))}
          <div className="lg-camera__dial" aria-hidden="true" style={{ '--lg-dial-x': `${zoomDialX(1, zoom)}px` } as CSSProperties}>
            <span className="lg-camera__dial-value">{zoomText(zoom)}×</span>
            {marks.map((m) => (
              <span key={m} className="lg-camera__dial-mark" style={{ '--lg-mark-x': `${zoomDialX(m, zoom)}px` } as CSSProperties}>
                {zoomText(m)}
              </span>
            ))}
          </div>
        </div>
        <div className="lg-camera__bottom">
          <div ref={strip} className="lg-camera__modes" role="radiogroup" aria-label={text.modes} onKeyDown={modeKey}>
            {modes.map((m, i) => (
              <button
                key={m}
                type="button"
                role="radio"
                className={cx('lg-camera__mode', i === active && 'is-active')}
                aria-checked={i === active}
                tabIndex={i === active ? 0 : -1}
                disabled={recording}
                onClick={() => pick(m)}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="lg-camera__bar">
            <button type="button" className="lg-camera__thumb" aria-label={text.gallery} style={{ backgroundImage: thumbnail ? `url(${JSON.stringify(thumbnail)})` : undefined }} onClick={() => onGallery?.()} />
            <button type="button" className="lg-camera__shutter" aria-label={!video ? text.shutter : recording ? text.stop : text.record} onClick={shutter}>
              <span className="lg-camera__core" />
            </button>
            <button ref={glass} type="button" className="lg-glass lg-camera__flip" aria-label={text.flip} onClick={() => onFlip?.()}>
              <IconCameraFlip />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
