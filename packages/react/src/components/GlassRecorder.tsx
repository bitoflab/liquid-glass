import { useEffect, useImperativeHandle, useRef, useState, type HTMLAttributes, type Ref } from 'react'
import { RECORDER_LABELS, createRecorder, formatRecordTime, type Recorder, type RecorderLabels, type RecorderState } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { cx } from '../util'
import { GlassButton } from './GlassButton'

export interface GlassRecorderHandle {
  /** Gives a level (0–1). The highest level since the last bar makes the next bar. */
  push(level: number): void
  /** The elapsed seconds. */
  elapsed(): number
}

export interface GlassRecorderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** `idle`, `recording` or `paused`. */
  value?: RecorderState
  defaultValue?: RecorderState
  onChange?: (state: RecorderState) => void
  /** The audio level now, from 0 to 1. Without it, the levels come from `push`. */
  level?: number
  labels?: Partial<RecorderLabels>
  disabled?: boolean
  onRecord?: () => void
  onPause?: () => void
  onResume?: () => void
  /** The recording ended. Gives its length in seconds. */
  onDone?: (seconds: number) => void
  ref?: Ref<GlassRecorderHandle>
}

/**
 * The record control of Voice Memos: a large record button, a waveform that
 * scrolls, the elapsed time, and Pause / Resume and Done. The component does
 * not use the microphone: give it the levels in `level`, or call `push(level)`.
 */
export function GlassRecorder({ value, defaultValue = 'idle', onChange, level, labels, disabled = false, onRecord, onPause, onResume, onDone, className, ref, ...rest }: GlassRecorderProps) {
  const [state, setState] = useControllable(value, defaultValue, onChange)
  const text: RecorderLabels = { ...RECORDER_LABELS, ...labels }
  const glass = useGlass({ material: 'regular' })
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const [time, setTime] = useState(0)
  const levelRef = useRef(level)
  levelRef.current = level
  const rec = useRef<Recorder | null>(null)
  rec.current ??= createRecorder({ canvas: () => canvas.current, level: () => levelRef.current, onTime: setTime })

  // The recorder follows the state, also when the parent changes it.
  const before = useRef<RecorderState | null>(null)
  useEffect(() => {
    const r = rec.current!
    const prev = before.current
    before.current = state
    if (prev === null) {
      r.draw()
      if (state === 'recording') r.start()
    } else if (state === 'recording') prev === 'paused' ? r.resume() : r.start()
    else if (state === 'paused') r.pause()
    else r.stop()
  }, [state])
  useEffect(() => () => rec.current?.destroy(), [])

  useImperativeHandle(ref, () => ({ push: (l: number) => rec.current!.push(l), elapsed: () => rec.current!.elapsed() }))

  function done() {
    if (state === 'idle') return
    const s = rec.current!.stop()
    setState('idle')
    onDone?.(s)
  }
  function main() {
    if (state !== 'idle') return done()
    setState('recording')
    onRecord?.()
  }
  function pauseResume() {
    if (state === 'recording') {
      setState('paused')
      onPause?.()
    } else if (state === 'paused') {
      setState('recording')
      onResume?.()
    }
  }

  return (
    <div {...rest} ref={glass} className={cx('lg-glass lg-recorder', `is-${state}`, className)}>
      <div className="lg-recorder__wave">
        <canvas ref={canvas} className="lg-recorder__canvas" role="img" aria-label={text.waveform} />
        <span className="lg-recorder__head" aria-hidden="true" />
      </div>
      <span className="lg-recorder__time" role="timer">
        {formatRecordTime(time)}
      </span>
      <div className="lg-recorder__row">
        <GlassButton className="lg-recorder__side" size="sm" disabled={disabled || state === 'idle'} onClick={pauseResume}>
          {state === 'paused' ? text.resume : text.pause}
        </GlassButton>
        <button type="button" className="lg-recorder__button" disabled={disabled} aria-label={state === 'idle' ? text.record : text.stop} onClick={main}>
          <span className="lg-recorder__core" />
        </button>
        <GlassButton className="lg-recorder__side" size="sm" disabled={disabled || state === 'idle'} onClick={done}>
          {text.done}
        </GlassButton>
      </div>
    </div>
  )
}
