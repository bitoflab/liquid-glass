import { useEffect, useImperativeHandle, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { SIGNATURE_LABELS, createSignaturePad, type SignatureLabels, type SignaturePad } from '@bitoflab/liquid-glass-core'
import { chain, useGlass } from '../hooks'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { IconUndo } from '../icons'

export interface GlassSignatureHandle {
  clear(): void
  /** Removes the last stroke. */
  undo(): void
  isEmpty(): boolean
  /** A data URL of the drawing. An empty pad gives `''`. */
  toDataURL(type?: string, quality?: number): string
  /** A Blob of the drawing. An empty pad gives `null`. */
  toBlob(type?: string, quality?: number): Promise<Blob | null>
  /** Draws again at the current size and device pixel ratio. */
  resize(): void
}

export interface GlassSignatureProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSubmit'> {
  /** The ink colour. Empty: black in the light theme, white in the dark theme. */
  penColor?: string
  /** The mean line width in CSS px. Speed or pen pressure changes it. */
  lineWidth?: number
  /** A colour under the ink, also in the image. Empty: transparent. */
  backgroundColor?: string
  /** The image type of `onSubmit`, `toDataURL` and `toBlob`. */
  type?: string
  /** The quality of a JPEG or WebP image, 0 to 1. */
  quality?: number
  /** Cut the image to the drawn area. */
  trim?: boolean
  disabled?: boolean
  labels?: Partial<SignatureLabels>
  /** Content over the pad, such as a GlassToolPicker. */
  tools?: ReactNode
  /** A stroke started. */
  onStart?: () => void
  /** A stroke ended. */
  onEnd?: () => void
  /** Done was pressed. `image` is a data URL, and `canvas` holds the same image. */
  onSubmit?: (result: { image: string; canvas: HTMLCanvasElement }) => void
  /** Clear was pressed, or `clear()` was called. */
  onClear?: () => void
  ref?: Ref<GlassSignatureHandle>
}

/**
 * A signature pad: a glass frame with a canvas that draws smooth strokes from
 * a mouse, a finger or a pen, and a toolbar with Clear, Undo and Done.
 */
export function GlassSignature({
  penColor = '',
  lineWidth = 3,
  backgroundColor = '',
  type = 'image/png',
  quality,
  trim = false,
  disabled = false,
  labels,
  tools,
  onStart,
  onEnd,
  onSubmit,
  onClear,
  className,
  ref,
  ...rest
}: GlassSignatureProps) {
  const text: SignatureLabels = { ...SIGNATURE_LABELS, ...labels }
  const glass = useGlass({ material: 'regular' })
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const sig = useRef<SignaturePad | null>(null)
  const [count, setCount] = useState(0)
  const events = useRef({ onStart, onEnd })
  events.current = { onStart, onEnd }
  const options = { penColor, lineWidth, backgroundColor, disabled }

  useEffect(() => {
    const pad = createSignaturePad(canvas.current!, {
      ...options,
      onStart: () => events.current.onStart?.(),
      onEnd: () => events.current.onEnd?.(),
      onChange: setCount,
    })
    sig.current = pad
    return () => {
      pad.destroy()
      sig.current = null
    }
  }, [])
  useEffect(() => sig.current?.setOptions(options), [penColor, lineWidth, backgroundColor, disabled])

  const exportOptions = { trim, padding: 4 }
  function clear() {
    sig.current?.clear()
    onClear?.()
  }
  const undo = () => sig.current?.undo()
  function submit() {
    const s = sig.current
    if (!s || disabled) return
    const out = s.toCanvas(exportOptions)
    onSubmit?.({ image: s.isEmpty() ? '' : out.toDataURL(type, quality), canvas: out })
  }
  useImperativeHandle(ref, () => ({
    clear,
    undo,
    isEmpty: () => sig.current?.isEmpty() ?? true,
    toDataURL: (t = type, q = quality) => sig.current?.toDataURL(t, q, exportOptions) ?? '',
    toBlob: (t = type, q = quality) => sig.current?.toBlob(t, q, exportOptions) ?? Promise.resolve(null),
    resize: () => sig.current?.resize(),
  }))

  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && count && !disabled) {
      e.preventDefault()
      undo()
    }
  }

  return (
    <div {...rest} className={cx('lg-signature', !count && 'is-empty', disabled && 'is-disabled', className)} onKeyDown={chain(rest.onKeyDown, keydown)}>
      {tools != null && <div className="lg-signature__tools">{tools}</div>}
      <div ref={glass} className="lg-signature__pad lg-glass">
        {/* The line and the placeholder are over the canvas, so a background colour does not hide them. */}
        <canvas ref={canvas} className="lg-signature__canvas" role="img" aria-label={`${text.label}: ${text.status(count)}`} />
        <span className="lg-signature__line" aria-hidden="true" />
        <span className="lg-signature__placeholder" aria-hidden="true">
          {text.placeholder}
        </span>
      </div>
      <div className="lg-signature__bar">
        <GlassButton disabled={disabled || !count} onClick={clear}>
          {text.clear}
        </GlassButton>
        <GlassButton shape="circle" label={text.undo} disabled={disabled || !count} onClick={undo}>
          <IconUndo />
        </GlassButton>
        <GlassButton className="lg-signature__confirm" variant="prominent" disabled={disabled || !count} onClick={submit}>
          {text.confirm}
        </GlassButton>
      </div>
    </div>
  )
}
