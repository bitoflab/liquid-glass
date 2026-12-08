import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { pageAt, scrollToPage, trackPages } from '@bitoflab/liquid-glass-core'
import { useControllable } from '../hooks'
import { cx } from '../util'
import { GlassPageControl } from './GlassPageControl'

export interface GlassCarouselProps {
  /** The index of the page in place, from 0. */
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  layout?: 'page' | 'free'
  /** Space before the first and after the last child, in px. The snap position is at this distance from the edge. */
  inset?: number
  /** Space between the children, in px. */
  gap?: number
  /** Page dots at the bottom: `plain`, in a `glass` capsule, or `none`. */
  pageControl?: 'plain' | 'glass' | 'none'
  /** Accessible name, such as "Featured". */
  label?: string
  className?: string
  /** The pages: each child is one page. */
  children?: ReactNode
}

/**
 * A row of pages or cards that you swipe, as a paged TabView or a scroll view
 * that snaps to each card. Each child is one page.
 *
 * - `layout="page"`: each child is as wide as the carousel, less `inset`.
 * - `layout="free"`: each child keeps its own width; the row snaps to the
 *   start of a child, and the next one peeks in.
 */
export function GlassCarousel({ value, defaultValue = 0, onChange, layout = 'page', inset = 0, gap = 0, pageControl = 'plain', label, className, children }: GlassCarouselProps) {
  const [page, setPage] = useControllable(value, defaultValue, onChange)
  const track = useRef<HTMLDivElement | null>(null)
  const [count, setCount] = useState(0)
  const latest = useRef({ page, setPage })
  latest.current = { page, setPage }

  useEffect(() => {
    const t = track.current
    if (!t) return
    const stop = trackPages(
      t,
      (i) => i !== latest.current.page && latest.current.setPage(i),
      (n) => setCount(n),
    )
    requestAnimationFrame(() => scrollToPage(t, latest.current.page, false))
    return stop
  }, [])
  // A change from outside scrolls to the page. A change from the scroll is already there.
  useEffect(() => {
    const t = track.current
    if (t && page !== pageAt(t)) scrollToPage(t, page)
  }, [page])

  // The value moves at once, so quick presses count from the page they go to.
  const go = (i: number) => setPage(Math.max(0, Math.min(count - 1, i)))
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== track.current) return
    const step = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key]
    if (step) go(page + step)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(count - 1)
    else return
    e.preventDefault()
  }
  const dots = pageControl !== 'none' && count > 1

  return (
    <div
      className={cx('lg-carousel', `lg-carousel--${layout}`, dots && 'has-dots', className)}
      style={{ '--lg-inset': `${inset}px`, '--lg-gap': `${gap}px` } as CSSProperties}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
    >
      <div ref={track} className="lg-carousel__track" tabIndex={0} onKeyDown={onKey}>
        {children}
      </div>
      {dots && <GlassPageControl className="lg-carousel__dots" count={count} value={page} onChange={go} background={pageControl === 'glass'} label={label} />}
    </div>
  )
}
