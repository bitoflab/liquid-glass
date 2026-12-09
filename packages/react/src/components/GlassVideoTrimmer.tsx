import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react'
import { TRIMMER_LABELS, capture, formatTime, trimKey, trimRound, trimmerFrames, type TrimmerLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconChevronLeft, IconChevronRight } from '../icons'
import { cx } from '../util'

type Part = 'start' | 'end' | 'time'

export interface GlassVideoTrimmerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The length of the video in seconds. Without it, the trimmer reads the length of `video`. */
  duration?: number
  /** The shortest range in seconds. */
  minLength?: number
  /** The frame pictures, left to right. */
  frames?: string[]
  /** A video URL. Without `frames`, the trimmer draws frames from it. The video must be same-origin or served with CORS. */
  video?: string
  /** The start of the range in seconds. */
  start?: number
  defaultStart?: number
  onStartChange?: (start: number) => void
  /** The end of the range in seconds. Default: `duration`. */
  end?: number
  defaultEnd?: number
  onEndChange?: (end: number) => void
  /** The playhead in seconds. A handle drag moves it to the handle. */
  time?: number
  defaultTime?: number
  onTimeChange?: (time: number) => void
  labels?: Partial<TrimmerLabels>
  disabled?: boolean
}

/**
 * The video trim bar of Photos: a strip of frames, yellow start and end
 * handles, a dimmed area outside the range and a white playhead. A glass
 * pop-up shows the time of a handle while it moves.
 */
export function GlassVideoTrimmer({
  duration,
  minLength = 1,
  frames,
  video,
  start: startProp,
  defaultStart = 0,
  onStartChange,
  end: endProp,
  defaultEnd,
  onEndChange,
  time: timeProp,
  defaultTime = 0,
  onTimeChange,
  labels,
  disabled = false,
  className,
  style,
  ...rest
}: GlassVideoTrimmerProps) {
  const [start, setStart] = useControllable(startProp, defaultStart, onStartChange)
  const [end, setEnd] = useControllable<number | undefined>(endProp, defaultEnd, onEndChange as ((v: number | undefined) => void) | undefined)
  const [time, setTime] = useControllable(timeProp, defaultTime, onTimeChange)
  const text: TrimmerLabels = { ...TRIMMER_LABELS, ...labels }
  const track = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'regular' })

  // ————— Frames —————

  const [drawn, setDrawn] = useState<string[]>([])
  const [videoLength, setVideoLength] = useState(0)
  const hasFrames = !!frames?.length
  useEffect(() => {
    setDrawn([])
    if (hasFrames || !video || !track.current) return
    const h = track.current.clientHeight || 48
    const count = Math.max(3, Math.ceil(track.current.clientWidth / h))
    // Empty slots show a light placeholder until their frame is ready.
    setDrawn(Array<string>(count).fill(''))
    // The frames show one by one, as they are drawn, and only while the trimmer is in view.
    return trimmerFrames(track.current, video, count, h * 2, (frames, duration, done) => {
      setDrawn(done && !frames.length ? [] : [...frames, ...Array<string>(Math.max(0, count - frames.length)).fill('')])
      setVideoLength(duration)
    })
  }, [video, hasFrames])
  const pictures = frames?.length ? frames : drawn

  // ————— Values —————

  const total = duration ?? videoLength
  const a = Math.min(total, Math.max(0, start))
  const b = Math.min(total, Math.max(a, end ?? total))
  const t = Math.min(b, Math.max(a, time))
  const frac = (v: number) => (total > 0 ? v / total : 0)
  const limits = (p: Part): [number, number] => (p === 'start' ? [0, Math.max(0, b - minLength)] : p === 'end' ? [Math.min(total, a + minLength), total] : [a, b])
  const valueOf = (p: Part) => (p === 'start' ? a : p === 'end' ? b : t)

  // The newest values, for moves that come before the next render.
  const latest = useRef({ a, b, t })
  latest.current = { a, b, t }
  function set(p: Part, v: number) {
    const l = latest.current
    const [lo, hi] = p === 'start' ? [0, Math.max(0, l.b - minLength)] : p === 'end' ? [Math.min(total, l.a + minLength), total] : [l.a, l.b]
    const next = trimRound(Math.min(hi, Math.max(lo, v)))
    if (p === 'start') {
      l.a = next
      setStart(next)
    } else if (p === 'end') {
      l.b = next
      setEnd(next)
    }
    // The playhead shows the frame at the handle that moves.
    l.t = next
    setTime(next)
  }

  // ————— Drag and keys —————

  /** The part that a drag moves, or that a key moved a short time ago. */
  const [active, setActive] = useState<Part | null>(null)
  const [dragging, setDragging] = useState(false)
  const grab = useRef({ x: 0, v: 0, width: 1, part: 'time' as Part, on: false })
  const quiet = useRef(0)
  useEffect(() => () => clearTimeout(quiet.current), [])
  function down(e: PointerEvent<HTMLDivElement>) {
    if (disabled || e.button !== 0 || !total) return
    const el = (e.target as Element).closest<HTMLElement>('[data-part]')
    const p = (el?.dataset.part as Part | undefined) ?? 'time'
    const r = e.currentTarget.getBoundingClientRect()
    grab.current = { x: e.clientX, v: valueOf(p), width: r.width || 1, part: p, on: true }
    // A press on the frames moves the playhead there.
    if (!el) {
      grab.current.v = ((e.clientX - r.left) / grab.current.width) * total
      set('time', grab.current.v)
    }
    // No mouse events after this: they would move the focus off the handle.
    e.preventDefault()
    capture(e)
    clearTimeout(quiet.current)
    setActive(p)
    setDragging(true)
    e.currentTarget.querySelector<HTMLElement>(`[data-part="${p}"]`)?.focus({ preventScroll: true })
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = grab.current
    if (!g.on) return
    set(g.part, g.v + ((e.clientX - g.x) / g.width) * total)
  }
  function up() {
    grab.current.on = false
    setDragging(false)
    setActive(null)
  }
  function key(p: Part, e: KeyboardEvent<HTMLSpanElement>) {
    if (disabled || !total) return
    const [lo, hi] = limits(p)
    const v = trimKey(e.key, valueOf(p), lo, hi, total)
    if (v === null) return
    e.preventDefault()
    set(p, v)
    setActive(p)
    clearTimeout(quiet.current)
    quiet.current = window.setTimeout(() => !grab.current.on && setActive(null), 900)
  }

  const vars = { '--lg-a': frac(a), '--lg-b': frac(b), '--lg-t': frac(t), '--lg-p': active ? frac(valueOf(active)) : 0, ...style } as CSSProperties
  return (
    <div
      {...rest}
      className={cx('lg-trimmer', disabled && 'is-disabled', dragging && 'is-dragging', (active === 'start' || active === 'end') && 'is-trimming', className)}
      role="group"
      aria-label={text.label}
      style={vars}
    >
      <div ref={track} className="lg-trimmer__track" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="lg-trimmer__frames" aria-hidden="true">
          {pictures.map((src, i) => (
            <span key={i} className={cx('lg-trimmer__frame', !src && 'is-loading')} style={{ backgroundImage: src ? `url(${JSON.stringify(src)})` : undefined }} />
          ))}
        </div>
        <span className="lg-trimmer__dim lg-trimmer__dim--start" />
        <span className="lg-trimmer__dim lg-trimmer__dim--end" />
        <span className="lg-trimmer__range" />
        {(['start', 'end'] as const).map((p) => (
          <span
            key={p}
            className={cx('lg-trimmer__handle', `lg-trimmer__handle--${p}`, active === p && 'is-active')}
            data-part={p}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={text[p]}
            aria-valuemin={limits(p)[0]}
            aria-valuemax={limits(p)[1]}
            aria-valuenow={valueOf(p)}
            aria-valuetext={formatTime(valueOf(p))}
            aria-disabled={disabled || undefined}
            onKeyDown={(e) => key(p, e)}
          >
            {p === 'start' ? <IconChevronLeft /> : <IconChevronRight />}
          </span>
        ))}
        <span
          className={cx('lg-trimmer__playhead', active === 'time' && 'is-active')}
          data-part="time"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={text.playhead}
          aria-valuemin={a}
          aria-valuemax={b}
          aria-valuenow={t}
          aria-valuetext={formatTime(t)}
          aria-disabled={disabled || undefined}
          onKeyDown={(e) => key('time', e)}
        />
        <span ref={glass} className={cx('lg-trimmer__bubble lg-glass', active !== null && 'is-shown')} aria-hidden="true">
          {/* A span: text set straight on the glass element would remove the glass canvas. */}
          <span>{formatTime(active ? valueOf(active) : t)}</span>
        </span>
      </div>
    </div>
  )
}
