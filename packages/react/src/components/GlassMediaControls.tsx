import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import { Surface, capture, formatTime, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../hooks'
import { IconCollapse, IconExpand, IconPause, IconPlay, IconSkipBack, IconSkipForward, IconSpeaker, IconSpeakerOff, IconXmark } from '../icons'
import { cx } from '../util'

export interface GlassMediaControlsProps {
  src?: string
  poster?: string
  title?: ReactNode
  /** Seconds that the skip buttons and the arrow keys move. */
  skip?: number
  /** Time in ms before the controls hide while the video plays. 0 keeps them. */
  autoHide?: number
  /** Shows a close button at the top left. It calls `onClose`. */
  closable?: boolean
  onClose?: () => void
  onPlay?: () => void
  onPause?: () => void
  onEnded?: () => void
  /** The position changed: while it plays (about 4 times a second), and after a seek. */
  onTimeUpdate?: (time: number, duration: number) => void
  autoPlay?: boolean
  loop?: boolean
  muted?: boolean
  /** The `crossOrigin` of the video. A cross-origin `src` needs it (and CORS) for the WebGL glass. */
  crossOrigin?: '' | 'anonymous' | 'use-credentials'
  label?: string
  className?: string
  /** Your own `<video>`, in place of `src`. */
  children?: ReactNode
  ref?: Ref<GlassMediaControlsHandle>
}

export interface GlassMediaControlsHandle {
  play: () => Promise<void>
  pause: () => void
  video: () => HTMLVideoElement | null
}

const LOOK: GlassOptions = { material: 'regular' }
const EVENTS = ['durationchange', 'loadedmetadata', 'volumechange']
const TIME_EVENTS = ['timeupdate', 'seeked']
const PLAY_EVENTS = ['play', 'pause', 'ended']

/**
 * The video player controls, as AVKit draws them on iOS 26 and 27: glass
 * buttons over the video. Play and pause with skip buttons in the centre, a
 * scrubber with the times at the bottom, mute and full screen at the top.
 * While the video plays, the controls hide after `autoHide` ms. A tap on the
 * video shows or hides them.
 *
 * The player is its own glass surface: the glass bends the video frames
 * while the controls show. The video must be same-origin, or served with
 * CORS and `crossOrigin`. Otherwise the controls keep the CSS glass look.
 */
export function GlassMediaControls({
  src,
  poster,
  title,
  skip = 10,
  autoHide = 3000,
  closable = false,
  onClose,
  onPlay,
  onPause,
  onEnded,
  onTimeUpdate,
  autoPlay = false,
  loop = false,
  muted = false,
  crossOrigin,
  label,
  className,
  children,
  ref,
}: GlassMediaControlsProps) {
  const root = useRef<HTMLDivElement | null>(null)
  const stage = useRef<HTMLDivElement | null>(null)
  const glass = useGlass(LOOK)
  const track = useRef<HTMLDivElement | null>(null)
  const video = useRef<HTMLVideoElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isMuted, setMuted] = useState(muted)
  const [shown, setShown] = useState(true)
  const [scrubTime, setScrubTime] = useState<number | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const timer = useRef(0)
  const state = useRef({ playing, scrubbing: false, autoHide })
  state.current = { playing, scrubbing: scrubTime !== null, autoHide }

  const visible = shown || !playing
  const time = scrubTime ?? current
  const fraction = duration ? Math.min(1, time / duration) : 0

  const poke = () => {
    setShown(true)
    clearTimeout(timer.current)
    const s = state.current
    if (s.playing && !s.scrubbing && s.autoHide > 0) timer.current = window.setTimeout(() => setShown(false), s.autoHide)
  }
  const latest = useRef({ poke, onPlay, onPause, onEnded, onTimeUpdate })
  latest.current = { poke, onPlay, onPause, onEnded, onTimeUpdate }

  useEffect(() => {
    const surface = new Surface(root.current!, stage.current!, { theme: () => 'dark', frost: () => undefined })
    return () => surface.destroy()
  }, [])

  // Follows the video in the stage. `children` can replace it at any time.
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null)
  useEffect(() => {
    const el = stage.current!
    const find = () => setVideoEl(el.querySelector('video'))
    find()
    const mo = new MutationObserver(find)
    mo.observe(el, { childList: true, subtree: true })
    const onFs = () => setFullscreen(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      clearTimeout(timer.current)
      mo.disconnect()
      document.removeEventListener('fullscreenchange', onFs)
    }
  }, [])

  useEffect(() => {
    const v = videoEl
    video.current = v
    if (!v) return
    v.controls = false
    v.playsInline = true
    const sync = () => {
      const p = !v.paused && !v.ended
      state.current.playing = p
      setPlaying(p)
      setCurrent(v.currentTime)
      setDuration(Number.isFinite(v.duration) ? v.duration : 0)
      setMuted(v.muted)
    }
    const onTime = () => {
      sync()
      latest.current.onTimeUpdate?.(v.currentTime, Number.isFinite(v.duration) ? v.duration : 0)
    }
    const onPlayState = (e: Event) => {
      sync()
      const l = latest.current
      l.poke()
      if (e.type === 'play') l.onPlay?.()
      else if (e.type === 'pause') l.onPause?.()
      else l.onEnded?.()
    }
    for (const e of EVENTS) v.addEventListener(e, sync)
    for (const e of TIME_EVENTS) v.addEventListener(e, onTime)
    for (const e of PLAY_EVENTS) v.addEventListener(e, onPlayState)
    sync()
    return () => {
      for (const e of EVENTS) v.removeEventListener(e, sync)
      for (const e of TIME_EVENTS) v.removeEventListener(e, onTime)
      for (const e of PLAY_EVENTS) v.removeEventListener(e, onPlayState)
    }
  }, [videoEl])

  // The glass follows the frames only while the controls show.
  useEffect(() => {
    videoEl?.toggleAttribute('data-glass-live', visible)
  }, [visible, videoEl])

  const toggle = () => {
    const v = video.current
    if (!v) return
    if (v.paused || v.ended) void v.play().catch(() => {})
    else v.pause()
    poke()
  }
  const seekTo = (t: number) => {
    const v = video.current
    if (!v || !duration) return
    v.currentTime = Math.max(0, Math.min(duration, t))
    setCurrent(v.currentTime)
  }
  const seekBy = (d: number) => {
    seekTo((video.current?.currentTime ?? 0) + d)
    poke()
  }
  const toggleMute = () => {
    if (video.current) video.current.muted = !video.current.muted
    poke()
  }
  const toggleFullscreen = () => {
    const el = root.current
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (el?.requestFullscreen) void el.requestFullscreen().catch(() => {})
    // iPhone Safari has full screen for a video element only.
    else v?.webkitEnterFullscreen?.()
    poke()
  }

  useImperativeHandle(ref, () => ({ play: () => video.current?.play() ?? Promise.resolve(), pause: () => video.current?.pause(), video: () => video.current }), [])

  const onStage = () => {
    if (shown && playing) {
      clearTimeout(timer.current)
      setShown(false)
    } else poke()
  }
  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement
    if (t !== root.current && t.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return
    if (t === track.current && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return
    const k = e.key.toLowerCase()
    if (k === ' ' || k === 'k') toggle()
    else if (k === 'arrowleft') seekBy(-skip)
    else if (k === 'arrowright') seekBy(skip)
    else if (k === 'm') toggleMute()
    else if (k === 'f') toggleFullscreen()
    else return
    e.preventDefault()
  }

  // Scrubber
  const at = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect()
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * duration
  }
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !duration) return
    capture(e)
    state.current.scrubbing = true
    setScrubTime(at(e))
    poke()
  }
  const move = (e: PointerEvent) => {
    if (scrubTime === null) return
    const t = at(e)
    setScrubTime(t)
    seekTo(t)
  }
  const up = () => {
    if (scrubTime === null) return
    seekTo(scrubTime)
    state.current.scrubbing = false
    setScrubTime(null)
    poke()
  }
  const onTrackKey = (e: KeyboardEvent) => {
    const step = ({ ArrowLeft: -5, ArrowRight: 5, PageDown: -skip, PageUp: skip } as Record<string, number>)[e.key]
    if (step) seekBy(step)
    else if (e.key === 'Home') seekTo(0)
    else if (e.key === 'End') seekTo(duration)
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={root}
      className={cx('lg-media', visible && 'is-shown', playing && 'is-playing', scrubTime !== null && 'is-scrubbing', className)}
      tabIndex={0}
      role="region"
      aria-label={label ?? (typeof title === 'string' ? title : 'Video player')}
      onKeyDown={onKey}
      onPointerMove={(e) => e.pointerType === 'mouse' && poke()}
    >
      <div ref={stage} className="lg-media__stage" onClick={onStage}>
        {children ?? <video className="lg-media__video" src={src} poster={poster} autoPlay={autoPlay} loop={loop} muted={muted} crossOrigin={crossOrigin} playsInline preload="metadata" />}
      </div>
      <div className="lg-media__controls">
        <div className="lg-media__top">
          {closable && (
            <button ref={glass} type="button" className="lg-glass lg-media__button" aria-label="Close" onClick={onClose}>
              <IconXmark />
            </button>
          )}
          <span className="lg-media__title">{title}</span>
          <div ref={glass} className="lg-glass lg-media__group">
            <button type="button" className="lg-media__button lg-media__button--flat" aria-label={isMuted ? 'Unmute' : 'Mute'} onClick={toggleMute}>
              {isMuted ? <IconSpeakerOff /> : <IconSpeaker />}
            </button>
            <button type="button" className="lg-media__button lg-media__button--flat" aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={toggleFullscreen}>
              {fullscreen ? <IconCollapse /> : <IconExpand />}
            </button>
          </div>
        </div>
        <div className="lg-media__center">
          <button ref={glass} type="button" className="lg-glass lg-media__button lg-media__skip" aria-label={`Back ${skip} seconds`} onClick={() => seekBy(-skip)}>
            <IconSkipBack />
            <span className="lg-media__skip-n" aria-hidden="true">
              {skip}
            </span>
          </button>
          <button ref={glass} type="button" className="lg-glass lg-media__button lg-media__play" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
            {playing ? <IconPause /> : <IconPlay />}
          </button>
          <button ref={glass} type="button" className="lg-glass lg-media__button lg-media__skip" aria-label={`Forward ${skip} seconds`} onClick={() => seekBy(skip)}>
            <IconSkipForward />
            <span className="lg-media__skip-n" aria-hidden="true">
              {skip}
            </span>
          </button>
        </div>
        <div ref={glass} className="lg-glass lg-media__bar">
          <span className="lg-media__time">{formatTime(time)}</span>
          <div
            ref={track}
            className="lg-media__track"
            role="slider"
            tabIndex={0}
            aria-label="Position"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(time)}
            aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
            style={{ '--lg-f': fraction } as CSSProperties}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={onTrackKey}
          >
            <span className="lg-media__fill" />
          </div>
          <span className="lg-media__time">-{formatTime(duration - time)}</span>
        </div>
      </div>
    </div>
  )
}
