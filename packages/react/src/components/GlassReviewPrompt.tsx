import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { REVIEW_PROMPT_LABELS, REVIEW_STARS, capture, focusBack, focusOverlay, holdPageScroll, keysFor, ratingKey, scrimDim, starAt, type ReviewPromptLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { IconStar, IconStarFill } from '../icons'
import { GlassAppIcon } from './GlassAppIcon'
import { GlassButton } from './GlassButton'

export interface GlassReviewPromptProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The stars, 0 to 5. 0: no star yet. */
  rating?: number
  defaultRating?: number
  onRatingChange?: (rating: number) => void
  /** The app name in the title. */
  app?: string
  /** The app icon: the URL of a picture, or a node. */
  icon?: string | ReactNode
  /** The title. Defaults to `labels.title(app)`. */
  title?: string
  /** The text under the title. Defaults to `labels.message`. */
  message?: string
  /** The colour of the stars. Any CSS colour. */
  tint?: string
  labels?: Partial<ReviewPromptLabels>
  /** Submit was pressed. The prompt closes. */
  onSubmit?: (rating: number) => void
  /** Not Now was pressed, or Escape. The prompt closes. */
  onDismiss?: () => void
}

/**
 * The system rating alert, as `requestReview()` shows it: the app icon,
 * "Enjoying <app>?", a message, five stars and Not Now / Submit. A tap on a
 * star, or a drag across the stars, sets the rating.
 */
export function GlassReviewPrompt({
  open,
  defaultOpen = false,
  onOpenChange,
  rating,
  defaultRating = 0,
  onRatingChange,
  app = '',
  icon,
  title,
  message,
  tint = 'var(--lg-accent)',
  labels,
  onSubmit,
  onDismiss,
}: GlassReviewPromptProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [stars, setStars] = useControllable(rating, defaultRating, onRatingChange)
  const text: ReviewPromptLabels = { ...REVIEW_PROMPT_LABELS, ...labels }
  const uid = useId()
  const titleId = `${uid}-title`
  const messageId = `${uid}-message`

  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const box = usePresence<HTMLDivElement>(isOpen, 'lg-pop')
  // The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))
  const row = useRef<HTMLDivElement | null>(null)

  // The newest rating, for input that comes before the next render.
  const latest = useRef(stars)
  latest.current = stars
  function submit() {
    if (!latest.current) return
    onSubmit?.(latest.current)
    setOpen(false)
  }
  function dismiss() {
    onDismiss?.()
    setOpen(false)
  }

  // ————— Stars: a tap, a drag across, or the arrow keys —————

  const [dragging, setDragging] = useState(false)
  const starEls = () => row.current?.querySelectorAll('.lg-review__star') ?? []
  const focusTo = useRef(0)
  function rate(n: number, focus = false) {
    const v = Math.min(REVIEW_STARS, Math.max(1, n))
    latest.current = v
    setStars(v)
    if (focus) focusTo.current = v
  }
  useEffect(() => {
    if (!focusTo.current) return
    ;(starEls()[focusTo.current - 1] as HTMLElement | undefined)?.focus({ preventScroll: true })
    focusTo.current = 0
  })
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    capture(e)
    setDragging(true)
    rate(starAt(starEls(), e.clientX))
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (dragging) rate(starAt(starEls(), e.clientX))
  }
  const up = () => setDragging(false)
  function key(e: KeyboardEvent<HTMLDivElement>) {
    const rtl = !!row.current && getComputedStyle(row.current).direction === 'rtl'
    const n = ratingKey(latest.current, e.key, rtl)
    if (n === null) return
    e.preventDefault()
    rate(n, true)
  }

  // ————— Focus, Escape, page scroll —————

  const back = useRef<HTMLElement | null>(null)
  const live = useRef({ dismiss })
  live.current.dismiss = dismiss
  useEffect(() => {
    if (!isOpen) return
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || !keysFor(box.ref.current)) return
      e.preventDefault()
      live.current.dismiss()
    }
    document.addEventListener('keydown', esc)
    const release = holdPageScroll(() => [scrim.ref.current, box.ref.current])
    return () => {
      document.removeEventListener('keydown', esc)
      release()
      const b = back.current
      back.current = null
      // Give the focus back only when it is in the closing prompt, or nowhere.
      const a = document.activeElement
      if (b?.isConnected && b !== document.body && (!a || a === document.body || box.ref.current?.contains(a))) focusBack(b)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])
  // The focus goes to the stars when the prompt is on screen: the chosen star, or the first.
  const focusBox = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const a = document.activeElement as HTMLElement | null
    if (!el.contains(a)) back.current = a
    focusOverlay(el)
  }, [])
  const boxRefs = useMergeRefs<HTMLDivElement>(glass, box.ref, focusBox)

  const tab = stars || 1
  return (
    <Layer className="lg-layer--center">
      {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim lg-scrim--alert', scrim.className)} />}
      {box.mounted && (
        <div ref={boxRefs} className={cx('lg-glass lg-alert lg-review', box.className)} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId} tabIndex={-1}>
          <GlassAppIcon className="lg-review__icon" src={typeof icon === 'string' ? icon : undefined}>
            {typeof icon === 'string' ? null : icon}
          </GlassAppIcon>
          <h2 id={titleId} className="lg-alert__title lg-review__title">
            {title ?? text.title(app)}
          </h2>
          <p id={messageId} className="lg-alert__message lg-review__message">
            {message ?? text.message}
          </p>
          <div
            ref={row}
            className={cx('lg-review__stars', dragging && 'is-dragging')}
            style={{ '--lg-review-tint': tint } as CSSProperties}
            role="radiogroup"
            aria-label={text.stars}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={key}
          >
            {Array.from({ length: REVIEW_STARS }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                className={cx('lg-review__star', n <= stars && 'is-filled')}
                aria-checked={n === stars}
                aria-label={text.star(n)}
                tabIndex={n === tab ? 0 : -1}
                data-autofocus={n === tab || undefined}
                onClick={() => rate(n)}
              >
                {n <= stars ? <IconStarFill /> : <IconStar />}
              </button>
            ))}
          </div>
          <div className="lg-alert__actions">
            <GlassButton className="lg-alert__action" onClick={dismiss}>
              {text.notNow}
            </GlassButton>
            <GlassButton className="lg-alert__action lg-review__submit" disabled={!stars} onClick={submit}>
              {text.submit}
            </GlassButton>
          </div>
        </div>
      )}
    </Layer>
  )
}
