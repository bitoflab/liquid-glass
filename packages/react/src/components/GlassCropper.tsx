import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import {
  CROPPER_LABELS,
  CROP_ASPECTS,
  CROP_HANDLES,
  aspectOrientation,
  clampCrop,
  cropFits,
  cropFrame,
  cropGesture,
  cropHandleKey,
  cropImageTransform,
  cropRatio,
  cropToCanvas,
  cropTurnMotion,
  fitCrop,
  flipCrop,
  frameCrop,
  largestCrop,
  orientedSize,
  panCrop,
  quarterTurn,
  resizeCropFrame,
  sameCrop,
  turnAspect,
  turnCropLeft,
  zoomCrop,
  type CropBox,
  type CropCanvasOptions,
  type CropHandle,
  type CropperLabels,
  type CropRect,
  type CropSize,
  type CropView,
} from '@bitoflab/liquid-glass-core'
import { useControllable } from '../hooks'
import { IconAspectRatio, IconFlipHorizontal, IconRotateLeft } from '../icons'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassDial } from './GlassDial'
import { GlassMenu, type MenuItem } from './GlassMenu'

export interface GlassCropperHandle {
  /** Back to the whole picture: no angle, no turns, no mirror. The aspect stays. */
  reset(): void
  /** The cropped picture in a canvas. Null before the picture loads. */
  toCanvas(options?: CropCanvasOptions): HTMLCanvasElement | null
}

export interface GlassCropperProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  src: string
  alt?: string
  /** The `crossorigin` of the picture. Set it for `toCanvas()` with a picture from another origin. */
  crossOrigin?: '' | 'anonymous' | 'use-credentials'
  /** The crop in px of the picture after the quarter turns and the mirror. Null: the largest crop. */
  crop?: CropRect | null
  defaultCrop?: CropRect | null
  onCropChange?: (crop: CropRect | null) => void
  /** The straighten angle in degrees, from -45 to 45. */
  angle?: number
  defaultAngle?: number
  onAngleChange?: (angle: number) => void
  /** `original`, `free`, `square` or `w:h`, such as `16:9` or `9:16`. */
  aspect?: string
  defaultAspect?: string
  onAspectChange?: (aspect: string) => void
  /** The quarter turns in degrees, clockwise: 0, 90, 180 or 270. */
  rotation?: number
  defaultRotation?: number
  onRotationChange?: (rotation: number) => void
  /** Mirrored left to right. */
  flip?: boolean
  defaultFlip?: boolean
  onFlipChange?: (flip: boolean) => void
  /** The aspect ratios of the menu, in landscape form. */
  aspects?: string[]
  labels?: Partial<CropperLabels>
  disabled?: boolean
  ref?: Ref<GlassCropperHandle>
}

const MIN = 56
const deg = (v: number) => `${v}°`

/**
 * The crop tool of Photos: the picture under a crop frame with corner and
 * edge handles, a dimmed area outside the frame, a straighten dial, rotate
 * and flip buttons, and an aspect ratio menu. The picture moves and zooms
 * under the frame (drag, wheel, pinch).
 */
export function GlassCropper({
  src,
  alt,
  crossOrigin,
  crop: cropProp,
  defaultCrop = null,
  onCropChange,
  angle: angleProp,
  defaultAngle = 0,
  onAngleChange,
  aspect: aspectProp,
  defaultAspect = 'free',
  onAspectChange,
  rotation: rotationProp,
  defaultRotation = 0,
  onRotationChange,
  flip: flipProp,
  defaultFlip = false,
  onFlipChange,
  aspects = CROP_ASPECTS,
  labels,
  disabled = false,
  className,
  ref,
  ...rest
}: GlassCropperProps) {
  const [crop, setCropValue] = useControllable<CropRect | null>(cropProp, defaultCrop, onCropChange)
  const [angle, setAngle] = useControllable(angleProp, defaultAngle, onAngleChange)
  const [aspect, setAspect] = useControllable(aspectProp, defaultAspect, onAspectChange)
  const [rotation, setRotation] = useControllable(rotationProp, defaultRotation, onRotationChange)
  const [flip, setFlip] = useControllable(flipProp, defaultFlip, onFlipChange)
  const text: CropperLabels = { ...CROPPER_LABELS, ...labels }

  const stage = useRef<HTMLDivElement | null>(null)
  const content = useRef<HTMLDivElement | null>(null)
  const img = useRef<HTMLImageElement | null>(null)
  const [natural, setNatural] = useState<CropSize | null>(null)
  const [area, setArea] = useState<CropBox>({ left: 0, top: 0, width: 0, height: 0 })
  const [drag, setDrag] = useState<{ handle: CropHandle; view: CropView; start: CropBox; box: CropBox; x: number; y: number } | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  const [settling, setSettling] = useState(false)

  const size = natural ? orientedSize(natural, rotation) : null
  const ratio = size ? cropRatio(aspect, size) : null
  const shown = crop ?? (size ? largestCrop(size, angle, ratio) : null)
  const view = drag?.view ?? (shown && area.width ? fitCrop(shown, area) : null)
  const frame = drag?.box ?? (shown && view ? cropFrame(shown, view, angle) : null)
  const imageStyle: CSSProperties =
    natural && view ? { width: `${natural.w}px`, height: `${natural.h}px`, transform: cropImageTransform(view, angle, rotation, flip, natural) } : { visibility: 'hidden' }
  const frameStyle: CSSProperties = frame ? { left: `${frame.left}px`, top: `${frame.top}px`, width: `${frame.width}px`, height: `${frame.height}px` } : { visibility: 'hidden' }
  const changed = !!(angle || quarterTurn(rotation) || flip) || (!!natural && !!crop && !sameCrop(crop, largestCrop(natural, 0, cropRatio(aspect, natural)), 1))

  // The newest values, for the gesture and the timers that the component makes once.
  const live = useRef({ shown, view, size, angle, ratio, area, disabled, natural, rotation, flip })
  live.current = { shown, view, size, angle, ratio, area, disabled, natural, rotation, flip }

  // The crop before the straighten angle changed it. Back at a smaller angle, the crop grows back.
  const base = useRef<CropRect | null>(null)
  const mine = useRef<CropRect | null>(null)
  function setCrop(next: CropRect | null, keepBase = false) {
    if (!keepBase) base.current = null
    mine.current = next
    live.current.shown = next ?? live.current.shown
    setCropValue(next)
  }
  // A crop from the parent (not an echo of ours) starts a new base.
  useEffect(() => {
    if (!sameCrop(crop, mine.current, 1e-6)) base.current = null
  }, [crop])

  function onLoad() {
    const el = img.current
    if (!el?.naturalWidth) return
    const n = { w: el.naturalWidth, h: el.naturalHeight }
    setNatural(n)
    const s = orientedSize(n, rotation)
    if (!crop) setCrop(largestCrop(s, angle, cropRatio(aspect, s)))
    else if (!cropFits(crop, s, angle)) setCrop(clampCrop(crop, s, angle))
  }
  useEffect(() => setNatural(null), [src])

  // The angle that the crop fits. A new angle makes the crop smaller where needed.
  const fitted = useRef(angle)
  function fitAngle(a: number) {
    fitted.current = a
    const { size: s, shown: c } = live.current
    if (!s || !c) return
    base.current ??= c
    setCrop(clampCrop(base.current, s, a), true)
  }
  function changeAngle(a: number) {
    setAngle(a)
    fitAngle(a)
  }
  // Also for an angle from the parent, a flip or a reset.
  useEffect(() => {
    if (angle !== fitted.current) fitAngle(angle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [angle])

  const settleTimer = useRef(0)
  function settle() {
    setSettling(true)
    clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => setSettling(false), 420)
  }

  const fits = (v: CropView) => (b: CropBox) => !!size && cropFits(frameCrop(b, v, angle), size, angle)
  function handleDown(e: PointerEvent<HTMLButtonElement>, h: CropHandle) {
    if (disabled || e.button !== 0 || !view || !frame) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setDrag({ handle: h, view, start: frame, box: frame, x: e.clientX, y: e.clientY })
    setAdjusting(true)
  }
  function handleMove(e: PointerEvent<HTMLButtonElement>) {
    if (!drag) return
    setDrag({ ...drag, box: resizeCropFrame(drag.start, drag.handle, e.clientX - drag.x, e.clientY - drag.y, ratio, area, MIN, fits(drag.view)) })
  }
  function handleUp() {
    if (!drag) return
    setDrag(null)
    setAdjusting(false)
    setCrop(frameCrop(drag.box, drag.view, angle))
    settle()
  }
  const keyTimer = useRef(0)
  const keyView = useRef<CropView | null>(null)
  function handleKey(e: KeyboardEvent<HTMLButtonElement>, h: CropHandle) {
    const k = cropHandleKey(e.key, e.shiftKey)
    if (disabled || !k || !view || !shown) return
    e.preventDefault()
    // The view stays still while the keys repeat; then the frame fills the area again.
    const v = (keyView.current ??= view)
    const start = cropFrame(shown, v, angle)
    const box = resizeCropFrame(start, h, k.dx, k.dy, ratio, area, MIN, fits(v))
    setDrag({ handle: h, view: v, start: box, box, x: 0, y: 0 })
    setCrop(frameCrop(box, v, angle))
    clearTimeout(keyTimer.current)
    keyTimer.current = window.setTimeout(() => {
      keyView.current = null
      setDrag(null)
      settle()
    }, 700)
  }

  // The area for the frame: the stage, less room for the handles.
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = () => {
      const pad = Math.min(24, el.clientWidth / 10)
      setArea({ left: pad, top: pad, width: Math.max(1, el.clientWidth - 2 * pad), height: Math.max(1, el.clientHeight - 2 * pad) })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (img.current?.complete) onLoad()
    const stop = cropGesture(el, {
      skip: (e) => live.current.disabled || !!(e.target as Element).closest?.('.lg-cropper__handle'),
      start: () => setAdjusting(true),
      pan(dx, dy) {
        const l = live.current
        if (!l.shown || !l.view || !l.size) return
        setCrop(panCrop(l.shown, dx, dy, l.view.k, l.angle, l.size))
      },
      zoom(f, at) {
        const l = live.current
        if (l.disabled || !l.shown || !l.view || !l.size) return
        // The view of the new crop, for the next event before the next render.
        const next = zoomCrop(l.shown, f, at, l.view, l.angle, l.size, Math.min(l.size.w, l.size.h) / 10)
        l.view = fitCrop(next, l.area)
        setCrop(next)
      },
      end: () => setAdjusting(false),
    })
    return () => {
      stop()
      ro.disconnect()
      clearTimeout(settleTimer.current)
      clearTimeout(keyTimer.current)
    }
    // The gesture reads the newest values from `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function rotateLeft() {
    if (!size || !shown) return
    const next = turnCropLeft(shown, size)
    setRotation((quarterTurn(rotation) + 270) % 360)
    setAspect(turnAspect(aspect))
    setCrop(next)
    const after = cropFrame(next, fitCrop(next, area), angle)
    cropTurnMotion(content.current, 'rotate', frame ? frame.width / after.height : 1)
  }
  function flipIt() {
    if (!size || !shown) return
    const next = flipCrop(shown, size)
    setFlip(!flip)
    setRotation((360 - quarterTurn(rotation)) % 360)
    setAngle(angle ? -angle : 0)
    setCrop(next)
    cropTurnMotion(content.current, 'flip')
  }

  const aspectText = (a: string) => (a === 'original' ? text.original : a === 'free' ? text.free : a === 'square' ? text.square : a)
  const orientation = aspectOrientation(aspect)
  const menu: MenuItem[] = [
    { label: text.portrait, value: 'portrait', checked: orientation === 'portrait', disabled: !orientation },
    { label: text.landscape, value: 'landscape', checked: orientation === 'landscape', disabled: !orientation },
    ...aspects.map((a, i) => {
      const v = orientation === 'portrait' ? turnAspect(a) : a
      return { label: aspectText(v), value: v, checked: v === aspect, divider: i === 0 }
    }),
  ]
  function choose(item: MenuItem) {
    const v = item.value ?? item.label
    const next = v === 'portrait' || v === 'landscape' ? (orientation === v ? aspect : turnAspect(aspect)) : v
    if (next === aspect) return
    setAspect(next)
    const r = size ? cropRatio(next, size) : null
    if (!size || !shown || r == null) return
    setCrop(largestCrop(size, angle, r, { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 }))
    settle()
  }

  function reset() {
    setAngle(0)
    setRotation(0)
    setFlip(false)
    if (!natural) return setCrop(null)
    setCrop(largestCrop(natural, 0, cropRatio(aspect, natural)))
    settle()
  }
  useImperativeHandle(ref, () => ({
    reset,
    toCanvas(options?: CropCanvasOptions) {
      const l = live.current
      if (!img.current || !l.natural || !l.shown) return null
      return cropToCanvas(img.current, { crop: l.shown, angle: l.angle, rotation: l.rotation, flip: l.flip }, options)
    },
  }))

  return (
    <div {...rest} className={cx('lg-cropper', disabled && 'is-disabled', className)} role="group" aria-label={text.label}>
      <div className="lg-cropper__bar">
        <GlassButton shape="circle" label={text.flip} disabled={disabled} onClick={flipIt}>
          <IconFlipHorizontal />
        </GlassButton>
        <GlassButton shape="circle" label={text.rotate} disabled={disabled} onClick={rotateLeft}>
          <IconRotateLeft />
        </GlassButton>
        <span className="lg-cropper__spacer" />
        <button type="button" className="lg-cropper__reset" disabled={disabled || !changed} onClick={reset}>
          {text.reset}
        </button>
        <span className="lg-cropper__spacer" />
        <GlassMenu
          items={menu}
          label={text.aspect}
          onSelect={choose}
          trigger={
            <GlassButton shape="circle" label={text.aspect} disabled={disabled}>
              <IconAspectRatio />
            </GlassButton>
          }
        />
      </div>
      <div ref={stage} className={cx('lg-cropper__stage', adjusting && 'is-adjusting', settling && 'is-settling')}>
        <div ref={content} className="lg-cropper__content">
          <img ref={img} className="lg-cropper__image" src={src} alt={alt ?? ''} crossOrigin={crossOrigin} style={imageStyle} draggable={false} onLoad={onLoad} />
          <div className="lg-cropper__frame" style={frameStyle}>
            <span className="lg-cropper__grid" aria-hidden="true" />
            {CROP_HANDLES.map((h) => (
              <button
                key={h}
                type="button"
                className={`lg-cropper__handle lg-cropper__handle--${h}`}
                aria-label={text.handle(h)}
                disabled={disabled}
                onPointerDown={(e) => handleDown(e, h)}
                onPointerMove={handleMove}
                onPointerUp={handleUp}
                onPointerCancel={handleUp}
                onKeyDown={(e) => handleKey(e, h)}
              />
            ))}
          </div>
        </div>
      </div>
      <GlassDial value={angle} onChange={changeAngle} className="lg-cropper__dial" label={text.straighten} min={-45} max={45} major={15} marks={deg} format={deg} disabled={disabled} />
    </div>
  )
}
