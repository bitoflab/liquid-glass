import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { NOW_PLAYING_LABELS, capture, formatTime, sliderDrag, sliderKey, trackMarquee, wake, type NowPlayingLabels, type SliderDrag } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconAirplay, IconBackwardFill, IconForwardFill, IconMusic, IconPause, IconPlay, IconSpeaker, IconSpeakerLow } from '../icons'
import { cx } from '../util'

export interface GlassNowPlayingProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'onChange' | 'onVolumeChange'> {
  title?: string
  artist?: string
  /** The URL of the album artwork, or your own element. */
  artwork?: string | ReactNode
  /** The length of the track, in seconds. */
  duration?: number
  /** `expanded`: the Lock Screen card with the scrubber and the volume. `compact`: the square Control Center module. */
  size?: 'compact' | 'expanded'
  labels?: Partial<NowPlayingLabels>
  disabled?: boolean
  /** True while the track plays. Play / Pause changes it. */
  playing?: boolean
  defaultPlaying?: boolean
  onPlayingChange?: (playing: boolean) => void
  /** The position in the track, in seconds. The scrubber changes it. */
  time?: number
  defaultTime?: number
  onTimeChange?: (time: number) => void
  /** The volume, 0–1. */
  volume?: number
  defaultVolume?: number
  onVolumeChange?: (volume: number) => void
  onPrevious?: () => void
  onNext?: () => void
  onAirplay?: () => void
}

type Bar = 'time' | 'volume'
type Lines = Record<'title' | 'artist', { d: number; s: number }>

/**
 * The Now Playing card of the Lock Screen and Control Center: the artwork,
 * the title and the artist, a scrubber with the times, previous, play / pause
 * and next, a volume slider and an AirPlay button. It only draws the
 * controls: connect the values to your player.
 */
export function GlassNowPlaying({
  title = '',
  artist = '',
  artwork,
  duration = 0,
  size = 'expanded',
  labels,
  disabled = false,
  playing: playingProp,
  defaultPlaying = false,
  onPlayingChange,
  time: timeProp,
  defaultTime = 0,
  onTimeChange,
  volume: volumeProp,
  defaultVolume = 0.5,
  onVolumeChange,
  onPrevious,
  onNext,
  onAirplay,
  className,
  ...rest
}: GlassNowPlayingProps) {
  const text: NowPlayingLabels = { ...NOW_PLAYING_LABELS, ...labels }
  const [playing, setPlaying] = useControllable(playingProp, defaultPlaying, onPlayingChange)
  const [time, setTime] = useControllable(timeProp, defaultTime, onTimeChange)
  const [volume, setVolume] = useControllable(volumeProp, defaultVolume, onVolumeChange)
  const glass = useGlass({ material: 'regular' })

  // ————— Long titles scroll —————
  const titleEl = useRef<HTMLSpanElement | null>(null)
  const artistEl = useRef<HTMLSpanElement | null>(null)
  const [marquee, setMarquee] = useState<Lines>({ title: { d: 0, s: 0 }, artist: { d: 0, s: 0 } })
  useEffect(() => {
    const stops: (() => void)[] = []
    for (const [key, el] of [['title', titleEl.current], ['artist', artistEl.current]] as const)
      if (el) stops.push(trackMarquee(el, (d, s) => setMarquee((m) => ({ ...m, [key]: { d, s } }))))
    return () => stops.forEach((s) => s())
  }, [])
  const lineStyle = (key: 'title' | 'artist') => ({ '--lg-marquee': `${marquee[key].d}px`, '--lg-marquee-time': `${marquee[key].s}s` }) as CSSProperties

  // ————— Scrubber and volume —————
  const [active, setActive] = useState<Bar | null>(null)
  /** The time under the pointer while the scrubber moves. */
  const [scrub, setScrub] = useState(0)
  const drag = useRef<{ bar: Bar; d: SliderDrag; scrub: number } | null>(null)
  const clampTime = (t: number) => Math.min(duration, Math.max(0, t))
  const shown = active === 'time' ? scrub : clampTime(time)
  const timeFraction = duration > 0 ? shown / duration : 0
  const volumeFraction = Math.min(1, Math.max(0, volume))

  function down(e: ReactPointerEvent<HTMLDivElement>, bar: Bar) {
    if (disabled || e.button !== 0 || (bar === 'time' && !duration)) return
    capture(e)
    const r = e.currentTarget.getBoundingClientRect()
    drag.current = { bar, d: { from: bar === 'time' ? timeFraction : volumeFraction, start: e.clientX, length: r.width }, scrub: shown }
    setScrub(shown)
    setActive(bar)
  }
  function move(e: ReactPointerEvent<HTMLDivElement>) {
    const g = drag.current
    if (!g) return
    const f = sliderDrag(g.d, e.clientX).fraction
    if (g.bar === 'time') {
      g.scrub = f * duration
      setScrub(g.scrub)
    } else setVolume(f)
    wake(300)
  }
  function up() {
    const g = drag.current
    if (!g) return
    // The scrubber seeks when it is let go, as on iOS.
    if (g.bar === 'time') setTime(g.scrub)
    drag.current = null
    setActive(null)
  }
  function key(e: KeyboardEvent<HTMLDivElement>, bar: Bar) {
    if (disabled) return
    const next = bar === 'time' ? sliderKey(e.key, clampTime(time), 0, duration, 5) : sliderKey(e.key, volumeFraction, 0, 1, 0)
    if (next === null) return
    e.preventDefault()
    if (bar === 'time') setTime(next)
    else setVolume(next)
  }

  const line = (key: 'title' | 'artist', value: string) => (
    <span ref={key === 'title' ? titleEl : artistEl} className={cx('lg-nowplaying__line', `lg-nowplaying__${key}`, marquee[key].d > 0 && 'is-marquee')} style={lineStyle(key)}>
      <span className="lg-nowplaying__run">{value}</span>
      <span className="lg-nowplaying__run lg-nowplaying__copy" aria-hidden="true">
        {value}
      </span>
    </span>
  )
  const track = (bar: Bar) => (
    <div
      className={cx('lg-nowplaying__track', active === bar && 'is-active')}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={bar === 'time' ? text.position : text.volume}
      aria-valuemin={0}
      aria-valuemax={bar === 'time' ? Math.round(duration) : 100}
      aria-valuenow={bar === 'time' ? Math.round(shown) : Math.round(volumeFraction * 100)}
      aria-valuetext={bar === 'time' ? text.time(formatTime(shown), formatTime(duration)) : `${Math.round(volumeFraction * 100)}%`}
      aria-disabled={disabled || undefined}
      style={{ '--lg-f': bar === 'time' ? timeFraction : volumeFraction } as CSSProperties}
      onPointerDown={(e) => down(e, bar)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={(e) => key(e, bar)}
    >
      <span className="lg-nowplaying__fill" />
    </div>
  )

  return (
    <section
      {...rest}
      ref={glass}
      className={cx('lg-nowplaying lg-glass', `lg-nowplaying--${size}`, playing && 'is-playing', disabled && 'is-disabled', active === 'time' && 'is-scrubbing', className)}
      aria-label={text.player}
    >
      <div className="lg-nowplaying__head">
        <span className="lg-nowplaying__art" aria-hidden="true">
          {typeof artwork === 'string' ? <img src={artwork} alt="" /> : (artwork ?? <IconMusic />)}
        </span>
        <div className="lg-nowplaying__text">
          {line('title', title)}
          {line('artist', artist)}
        </div>
        <button type="button" className="lg-nowplaying__button lg-nowplaying__airplay" aria-label={text.airplay} disabled={disabled} onClick={() => onAirplay?.()}>
          <IconAirplay />
        </button>
      </div>
      {size === 'expanded' && (
        <div className="lg-nowplaying__scrubber">
          {track('time')}
          <div className="lg-nowplaying__times" aria-hidden="true">
            <span className="lg-nowplaying__time">{formatTime(shown)}</span>
            <span className="lg-nowplaying__time">-{formatTime(duration - shown)}</span>
          </div>
        </div>
      )}
      <div className="lg-nowplaying__controls">
        <button type="button" className="lg-nowplaying__button" aria-label={text.previous} disabled={disabled} onClick={() => onPrevious?.()}>
          <IconBackwardFill />
        </button>
        <button type="button" className="lg-nowplaying__button lg-nowplaying__play" aria-label={playing ? text.pause : text.play} disabled={disabled} onClick={() => setPlaying(!playing)}>
          {playing ? <IconPause /> : <IconPlay />}
        </button>
        <button type="button" className="lg-nowplaying__button" aria-label={text.next} disabled={disabled} onClick={() => onNext?.()}>
          <IconForwardFill />
        </button>
      </div>
      {size === 'expanded' && (
        <div className="lg-nowplaying__volume">
          <IconSpeakerLow className="lg-nowplaying__speaker" />
          {track('volume')}
          <IconSpeaker className="lg-nowplaying__speaker" />
        </div>
      )}
    </section>
  )
}
