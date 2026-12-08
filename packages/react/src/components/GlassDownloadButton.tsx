import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type MouseEvent, type Ref } from 'react'
import { DOWNLOAD_LABELS, wake, type DownloadLabels, type DownloadState } from '@bitoflab/liquid-glass-core'
import { useGlass, useMergeRefs, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassDownloadButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  state?: DownloadState
  /** The download progress, 0 to 1, for `loading`. */
  progress?: number
  labels?: Partial<DownloadLabels>
  /** The colour of the text and the ring. */
  tint?: string
  /** A press on Get. */
  onStart?: () => void
  /** A press on the spinner or the ring. */
  onStop?: () => void
  /** A press on Open. */
  onOpen?: () => void
  ref?: Ref<HTMLButtonElement>
}

/**
 * The download button of the App Store: a glass capsule with "Get". It
 * becomes a circle with a spinner (`waiting`), then a progress ring with a
 * stop square (`loading`), then a capsule with "Open" (`done`). Your app sets
 * `state` and `progress`; the button fires `onStart`, `onStop` and `onOpen`.
 */
export function GlassDownloadButton({
  state = 'idle',
  progress = 0,
  labels,
  tint,
  disabled = false,
  onStart,
  onStop,
  onOpen,
  onClick,
  className,
  style,
  ref,
  ...rest
}: GlassDownloadButtonProps) {
  const text: DownloadLabels = { ...DOWNLOAD_LABELS, ...labels }
  const round = state === 'waiting' || state === 'loading'
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100)
  const name = state === 'waiting' ? text.waiting : state === 'loading' ? `${text.stop}, ${pct}%` : undefined

  const glass = useGlass({ material: 'regular' })
  const refs = useMergeRefs<HTMLButtonElement>(glass, ref)
  const { pressed, handlers } = usePress()
  // The button changes width: keep the glass drawing.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else wake(500)
  }, [round])

  const press = (e: MouseEvent<HTMLButtonElement>) => {
    onClick?.(e)
    if (disabled) return
    if (state === 'idle') onStart?.()
    else if (state === 'done') onOpen?.()
    else onStop?.()
  }

  return (
    <button
      ref={refs}
      type="button"
      className={cx('lg-glass lg-download lg-interactive', `is-${state}`, round && 'is-round', pressed && !disabled && 'is-pressed', className)}
      style={tint ? ({ ...style, '--lg-download-tint': tint } as CSSProperties) : style}
      disabled={disabled}
      aria-label={name}
      {...handlers}
      {...rest}
      onClick={press}
    >
      <span className="lg-download__text">
        {state === 'done' ? text.open : text.get}
      </span>
      <svg className="lg-download__ring" viewBox="0 0 30 30" aria-hidden="true">
        <circle className="lg-download__track" cx="15" cy="15" r="12.5" />
        <circle className="lg-download__arc" cx="15" cy="15" r="12.5" pathLength={100} style={{ strokeDasharray: state === 'loading' ? `${pct} 100` : '25 100' }} />
        <rect className="lg-download__stop" x="11" y="11" width="8" height="8" rx="1.5" />
      </svg>
    </button>
  )
}
