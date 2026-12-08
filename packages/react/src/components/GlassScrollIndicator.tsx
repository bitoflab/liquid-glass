import { useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { capture, hudTimer, scrollState, scrollToFraction, trackScroll, wake } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useGlass, useMergeRefs } from '../hooks'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassScrollIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  /** The element that scrolls. Default: the surface content, else the page. */
  target?: HTMLElement | null
  /** The text of the bubble while you drag, from the scroll position (0 to 1). */
  format?: (fraction: number) => string
  /** The accessible name of the grip. */
  label?: string
  /** The grip shows only when the content is at least this many views tall. */
  minPages?: number
  /** How long the grip stays after the scroll stops, in ms. */
  hideDelay?: number
  ref?: Ref<HTMLDivElement>
}

/**
 * The fast-scroll thumb of iOS: a glass grip at the trailing edge of long
 * content. It shows while the content scrolls and hides after `hideDelay`.
 * Drag the grip to move through the content at once; with `format`, a glass
 * bubble beside the grip names the place, such as a date or a letter.
 *
 * Put it in the `chrome` of a GlassSurface: it then follows the scroll of the
 * surface content (a GlassSurface with `scroll`). Else give it `target`.
 * It fills the height of its positioned box; `--lg-scrollind-inset` sets the
 * space at the top and the bottom (8 px).
 */
export function GlassScrollIndicator({
  target = null,
  format,
  label = 'Scroll position',
  minPages = 2,
  hideDelay = 1500,
  className,
  style,
  ref,
  ...rest
}: GlassScrollIndicatorProps) {
  const { scroller } = useSurface()
  const source: HTMLElement | Window = target ?? scroller ?? window
  const thumb = useRef<HTMLDivElement | null>(null)
  const thumbGlass = useGlass({ material: 'regular' })
  const thumbRefs = useMergeRefs<HTMLDivElement>(thumb, thumbGlass)
  const bubbleGlass = useGlass({ material: 'regular' })

  const [fraction, setFraction] = useState(0)
  const [long, setLong] = useState(false)
  const [shown, setShown] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [focused, setFocused] = useState(false)
  const delay = useRef(hideDelay)
  delay.current = hideDelay
  const timer = useMemo(
    () =>
      hudTimer(
        () => setShown(false),
        () => delay.current,
      ),
    [],
  )
  useEffect(() => timer.hold(dragging || hovering || focused), [timer, dragging, hovering, focused])
  useEffect(() => () => timer.stop(), [timer])

  const pages = useRef(minPages)
  pages.current = minPages
  useEffect(
    () =>
      trackScroll(source, (state, user) => {
        const isLong = state.scrollable && state.view <= 1 / pages.current
        setFraction(state.fraction)
        setLong(isLong)
        if (user && isLong) {
          setShown(true)
          timer.poke()
        }
        wake(100)
      }),
    [source, timer],
  )

  // ————— Drag —————
  const grab = useRef(0)
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !thumb.current) return
    e.preventDefault()
    capture(e)
    grab.current = e.clientY - thumb.current.getBoundingClientRect().top
    setDragging(true)
    // preventDefault stops the focus that a press gives: focus the grip here, so the keys work.
    thumb.current.focus({ preventScroll: true })
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const t = thumb.current
    const box = t?.parentElement
    if (!dragging || !t || !box) return
    const r = box.getBoundingClientRect()
    const room = r.height - t.offsetHeight
    if (room > 0) scrollToFraction(source, (e.clientY - grab.current - r.top) / room)
  }
  const up = () => setDragging(false)
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const page = Math.max(0.05, scrollState(source).view)
    const to =
      e.key === 'ArrowDown' ? fraction + 0.05
      : e.key === 'ArrowUp' ? fraction - 0.05
      : e.key === 'PageDown' ? fraction + page
      : e.key === 'PageUp' ? fraction - page
      : e.key === 'Home' ? 0
      : e.key === 'End' ? 1
      : null
    if (to === null) return
    e.preventDefault()
    scrollToFraction(source, to)
  }

  const bubble = usePresence<HTMLDivElement>(dragging && !!format, 'lg-fade')
  const bubbleRefs = useMergeRefs<HTMLDivElement>(bubble.ref, bubbleGlass)
  const visible = shown && long
  return (
    <div
      ref={ref}
      className={cx('lg-scrollind', visible && 'is-shown', dragging && 'is-dragging', className)}
      style={{ ...style, '--lg-f': fraction } as CSSProperties}
      {...rest}
    >
      <div
        ref={thumbRefs}
        className="lg-glass lg-scrollind__thumb"
        role="slider"
        aria-orientation="vertical"
        aria-label={label}
        aria-valuenow={Math.round(fraction * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={format ? format(fraction) : undefined}
        tabIndex={visible ? 0 : -1}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={key}
      >
        <span className="lg-scrollind__grip" aria-hidden="true" />
      </div>
      {bubble.mounted && format && (
        <div ref={bubbleRefs} className={cx('lg-glass lg-scrollind__bubble', bubble.className)} aria-hidden="true">
          {format(fraction)}
        </div>
      )}
    </div>
  )
}
