import { useEffect, useImperativeHandle, useRef, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { INFINITE_LIST_LABELS, attachInfinite, type InfiniteController, type InfiniteListLabels } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useControllable } from '../hooks'
import { cx } from '../util'
import { GlassProgress } from './GlassProgress'

export interface GlassInfiniteListHandle {
  /** Loads more items when the end of the list is near and no load is blocked. */
  check(): void
}

export interface GlassInfiniteListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onLoad' | 'onError'> {
  /** True while a load runs. The list sets it to true before `onLoad`. */
  loading?: boolean
  defaultLoading?: boolean
  onLoadingChange?: (loading: boolean) => void
  /** True after a load failed. A tap on the error text sets it to false and loads again. */
  error?: boolean
  defaultError?: boolean
  onErrorChange?: (error: boolean) => void
  /** Load more items. */
  onLoad?: () => void
  /** No more items can load. The footer shows `labels.finished`. */
  finished?: boolean
  /** How near the end the scroll must come before a load starts, in px. */
  offset?: number
  /** `down`: the list grows at the bottom. `up`: it grows at the top, as a chat. */
  direction?: 'down' | 'up'
  /** Checks the position at once after mount, and loads when the list does not fill its box. */
  immediateCheck?: boolean
  /** Stops all loads. */
  disabled?: boolean
  labels?: Partial<InfiniteListLabels>
  /** Content in place of the spinner and the loading text. */
  loadingContent?: ReactNode
  /** Content in place of the finished text. */
  finishedContent?: ReactNode
  /** Content in place of the error text. */
  errorContent?: ReactNode
  /** The items. */
  children?: ReactNode
  ref?: Ref<GlassInfiniteListHandle>
}

/**
 * A list that loads more items when the scroll comes near its end. The
 * footer shows a spinner while a load runs, a text when no more items can
 * load, and an error text that loads again on a tap.
 *
 * On `onLoad`, `loading` is already true. Add the items, then set it to false.
 * Set `finished` after the last items, or `error` when the load failed. The
 * list uses the scroller of the surface, or the nearest scrolling box, or the page.
 */
export function GlassInfiniteList({
  loading: loadingProp,
  defaultLoading = false,
  onLoadingChange,
  error: errorProp,
  defaultError = false,
  onErrorChange,
  onLoad,
  finished = false,
  offset = 300,
  direction = 'down',
  immediateCheck = true,
  disabled = false,
  labels,
  loadingContent,
  finishedContent,
  errorContent,
  children,
  className,
  ref,
  ...rest
}: GlassInfiniteListProps) {
  const [loading, setLoading] = useControllable(loadingProp, defaultLoading, onLoadingChange)
  const [error, setError] = useControllable(errorProp, defaultError, onErrorChange)
  const text: InfiniteListLabels = { ...INFINITE_LIST_LABELS, ...labels }
  const { scroller } = useSurface()
  const sentinel = useRef<HTMLDivElement | null>(null)
  const ctl = useRef<InfiniteController | null>(null)
  // True from the start of a load until `loading` is false again: the parent
  // sees the new `loading` value only after its next render.
  const busy = useRef(false)
  const latest = useRef({ loading, error, finished, disabled, offset, direction, scroller, onLoad, setLoading })
  latest.current = { loading, error, finished, disabled, offset, direction, scroller, onLoad, setLoading }

  const blocked = () => {
    const l = latest.current
    return busy.current || l.loading || l.finished || l.error || l.disabled
  }
  const loads = useRef(0)
  function load() {
    busy.current = true
    const id = ++loads.current
    latest.current.setLoading(true)
    latest.current.onLoad?.()
    // A load that ended at once leaves `loading` false, with no new render.
    setTimeout(() => {
      if (id !== loads.current || latest.current.loading) return
      busy.current = false
      ctl.current?.check()
    }, 100)
  }
  function retry() {
    setError(false)
    load()
  }

  useEffect(() => {
    const c = attachInfinite(sentinel.current!, {
      scroller: () => latest.current.scroller,
      offset: () => latest.current.offset,
      direction: () => latest.current.direction,
      blocked,
      onLoad: load,
      immediate: immediateCheck,
    })
    ctl.current = c
    return () => {
      c.destroy()
      ctl.current = null
    }
  }, [direction])
  useEffect(() => ctl.current?.refresh(), [offset, scroller])
  // After a load, an error or a change of state, the end can still be near.
  const mounted = useRef(false)
  useEffect(() => {
    if (!loading) busy.current = false
    if (mounted.current) ctl.current?.check()
    mounted.current = true
  }, [loading, error, finished, disabled])
  useImperativeHandle(ref, () => ({ check: () => ctl.current?.check() }), [])

  const sentinelEl = <div ref={sentinel} className="lg-infinite__sentinel" />
  const footer = (
    <div className="lg-infinite__footer" aria-live="polite">
      {loading && !finished ? (
        <div className="lg-infinite__loading">
          {loadingContent ?? (
            <>
              <GlassProgress label={text.loading} />
              <span className="lg-infinite__text" aria-hidden="true">
                {text.loading}
              </span>
            </>
          )}
        </div>
      ) : error ? (
        <button type="button" className="lg-infinite__error" onClick={retry}>
          {errorContent ?? text.error}
        </button>
      ) : finished && (text.finished || finishedContent) ? (
        <div className="lg-infinite__finished">{finishedContent ?? text.finished}</div>
      ) : null}
    </div>
  )
  return (
    <div {...rest} className={cx('lg-infinite', `lg-infinite--${direction}`, className)} aria-busy={loading}>
      {direction === 'up' ? (
        <>
          {sentinelEl}
          {footer}
          {children}
        </>
      ) : (
        <>
          {children}
          {footer}
          {sentinelEl}
        </>
      )}
    </div>
  )
}
