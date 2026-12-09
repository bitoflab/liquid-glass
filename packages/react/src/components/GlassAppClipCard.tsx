import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { APP_CLIP_LABELS, dragToDismiss, focusBack, focusOverlay, holdPageScroll, keysFor, scrimDim, type AppClipLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { IconInfo, IconXmark } from '../icons'
import { GlassButton } from './GlassButton'

export interface GlassAppClipCardProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  title: string
  subtitle?: string
  /** The header picture: the URL of a picture, or a node. */
  image?: string | ReactNode
  /** The name of the app that the clip belongs to. */
  app?: string
  /** The text of the main button, such as "View" or "Play". Defaults to `labels.open`. */
  action?: string
  /** The colour of the main button. Any CSS colour. */
  tint?: string
  labels?: Partial<AppClipLabels>
  /** The main button was pressed. The card closes. */
  onOpenClip?: () => void
  /** The Info button was pressed. */
  onInfo?: () => void
}

/**
 * The App Clip card: a glass card from the bottom edge with a header picture,
 * the title and the subtitle of the clip, a big Open button, and the app name
 * with an "App Clip" label and an Info button.
 */
export function GlassAppClipCard({ open, defaultOpen = false, onOpenChange, title, subtitle, image, app, action, tint = '#0a84ff', labels, onOpenClip, onInfo }: GlassAppClipCardProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const text: AppClipLabels = { ...APP_CLIP_LABELS, ...labels }
  const titleId = `${useId()}-title`
  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const card = usePresence<HTMLElement>(isOpen, 'lg-sheet')
  // The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))

  function openClip() {
    onOpenClip?.()
    setOpen(false)
  }

  // ————— Drag down to close —————

  const [dy, setDy] = useState(0)
  const live = useRef({ setOpen })
  live.current.setOpen = setOpen
  const drag = useCallback(
    (el: HTMLElement | null) =>
      el
        ? dragToDismiss(el, null, {
            enabled: () => true,
            move: setDy,
            end: (d) => {
              setDy(0)
              if (d > 100) live.current.setOpen(false)
            },
          })
        : undefined,
    [],
  )

  // ————— Focus, Escape, page scroll —————

  const back = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!isOpen) return
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !keysFor(card.ref.current)) return
      e.preventDefault()
      live.current.setOpen(false)
    }
    document.addEventListener('keydown', esc)
    const release = holdPageScroll(() => [scrim.ref.current, card.ref.current])
    return () => {
      document.removeEventListener('keydown', esc)
      release()
      const b = back.current
      back.current = null
      // Give the focus back only when it is in the closing card, or nowhere.
      const a = document.activeElement
      if (b?.isConnected && b !== document.body && (!a || a === document.body || card.ref.current?.contains(a))) focusBack(b)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])
  // The main button takes the focus when the card is on screen.
  const focusCard = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const a = document.activeElement as HTMLElement | null
    if (!el.contains(a)) back.current = a
    focusOverlay(el)
  }, [])
  const cardRefs = useMergeRefs<HTMLElement>(glass, card.ref, drag, focusCard)

  const style: CSSProperties | undefined = dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined
  return (
    <Layer>
      {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim', scrim.className)} onClick={() => setOpen(false)} />}
      {card.mounted && (
        <section ref={cardRefs} className={cx('lg-glass lg-sheet lg-appclip', card.className)} style={style} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
          <div className="lg-appclip__media">{typeof image === 'string' ? <img src={image} alt="" draggable={false} /> : image}</div>
          <button type="button" className="lg-appclip__close" aria-label={text.close} onClick={() => setOpen(false)}>
            <IconXmark />
          </button>
          <div className="lg-appclip__body">
            <h2 id={titleId} className="lg-appclip__title">
              {title}
            </h2>
            {subtitle && <p className="lg-appclip__subtitle">{subtitle}</p>}
            <GlassButton className="lg-appclip__action" variant="prominent" size="lg" tint={tint} data-autofocus onClick={openClip}>
              {action ?? text.open}
            </GlassButton>
          </div>
          <div className="lg-appclip__footer">
            <span className="lg-appclip__app">
              {app && <span className="lg-appclip__name">{app}</span>}
              <span className="lg-appclip__label">{text.clip}</span>
            </span>
            <button type="button" className="lg-appclip__info" aria-label={text.info} onClick={() => onInfo?.()}>
              <IconInfo />
            </button>
          </div>
        </section>
      )}
    </Layer>
  )
}
