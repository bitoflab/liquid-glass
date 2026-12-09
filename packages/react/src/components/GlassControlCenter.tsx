import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import {
  CONNECTIVITY,
  CONNECTIVITY_TOGGLES,
  CONTROL_CENTER_LABELS,
  dragPasses,
  focusBack,
  focusOverlay,
  holdGesture,
  holdPageScroll,
  keysFor,
  scrollToVerticalPage,
  toggleConnectivity,
  verticalDrag,
  verticalPageAt,
  wake,
  type Connectivity,
  type ConnectivityKey,
  type ControlCenterLabels,
} from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { useSurface } from '../context'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { IconAirplane, IconBluetooth, IconRadio, IconWifi } from '../icons'
import { GlassPageControl } from './GlassPageControl'

export interface GlassControlCenterProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'title' | 'defaultValue' | 'onChange'> {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The page that shows, from 0. */
  page?: number
  defaultPage?: number
  onPageChange?: (page: number) => void
  /** The Connectivity toggles. `null` removes the module. */
  connectivity?: Connectivity | null
  defaultConnectivity?: Connectivity | null
  onConnectivityChange?: (connectivity: Connectivity | null) => void
  /** The number of pages. */
  pages?: number
  /** The height in px of the band at the top of the parent where a drag down opens Control Center. 0 turns it off. */
  edge?: number
  labels?: Partial<ControlCenterLabels>
  /** The modules. A function gets the page index, from 0, and returns the modules of that page. */
  children?: ReactNode | ((page: number) => ReactNode)
}

const ICON = { airplane: IconAirplane, radio: IconRadio, wifi: IconWifi, bluetooth: IconBluetooth }
// A drag up does not start on a slider or a field.
const CONTROL = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="slider"],.lg-ctlslider'
const MODULE = '.lg-cc__grid > *, .lg-cc__dots, .lg-cc__expanded'

/**
 * The iOS 26 Control Center: modules on a grid of 4 columns over a dimmed,
 * blurred page, with a built-in Connectivity module. A drag down from the top
 * edge of the parent element opens it. A drag up, a press on the empty
 * backdrop or Escape closes it.
 */
export function GlassControlCenter({
  open,
  defaultOpen = false,
  onOpenChange,
  page,
  defaultPage = 0,
  onPageChange,
  connectivity,
  defaultConnectivity = CONNECTIVITY,
  onConnectivityChange,
  pages = 1,
  edge = 32,
  labels,
  className,
  style,
  children,
  ...rest
}: GlassControlCenterProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [current, setPage] = useControllable(page, defaultPage, onPageChange)
  const [net, setNet] = useControllable<Connectivity | null>(connectivity, defaultConnectivity, onConnectivityChange)
  const text: ControlCenterLabels = { ...CONTROL_CENTER_LABELS, ...labels }
  const count = Math.max(1, Math.floor(pages))
  const { theme } = useSurface()

  const [dragging, setDragging] = useState(false)
  /** 0 (closed) to 1 (open) during a drag, and during the close that follows it. */
  const [progress, setProgress] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const shown = isOpen || dragging
  const presence = usePresence<HTMLElement>(shown, 'lg-cc', { onAfterLeave: () => setProgress(null) })
  const anchor = useRef<HTMLSpanElement | null>(null)
  const pagesEl = useRef<HTMLDivElement | null>(null)
  const platter = useRef<HTMLDivElement | null>(null)
  const panel = useRef<HTMLDivElement | null>(null)

  // The newest state, for the listeners.
  const live = useRef({ isOpen, expanded, edge, theme, setOpen, expand: () => {} })
  live.current = { ...live.current, isOpen, expanded, edge, theme, setOpen }

  // The backdrop is glass that blurs and dims the page. The modules are glass inside it, so they see the dimmed page too.
  const backdropGlass = useGlass(() => ({ material: 'regular', blur: 18, refraction: 0, bezel: 0, dim: live.current.theme === 'dark' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.26)' }))
  const platterGlass = useGlass({ material: 'regular' })
  const panelGlass = useGlass({ material: 'regular' })
  const platterRefs = useMergeRefs<HTMLDivElement>(platterGlass, platter)
  const panelRefs = useMergeRefs<HTMLDivElement>(panelGlass, panel)

  // ————— Open and close drags —————

  const length = () => (presence.ref.current?.clientHeight || anchor.current?.parentElement?.clientHeight || 600) * 0.45
  const settle = (stayOpen: boolean) => {
    setDragging(false)
    // Else the progress stays for the close transition. `onAfterLeave` clears it.
    if (stayOpen) setProgress(null)
    live.current.setOpen(stayOpen)
    wake(800)
  }
  useEffect(
    () =>
      verticalDrag(document, {
        direction: 'down',
        can: (_t, x, y) => {
          const p = anchor.current?.parentElement
          if (live.current.isOpen || live.current.edge <= 0 || !p) return false
          const r = p.getBoundingClientRect()
          return x >= r.left && x <= r.right && y >= r.top && y <= r.top + live.current.edge
        },
        move: (d) => {
          setDragging(true)
          setProgress(Math.min(1, d / length()))
          wake(300)
        },
        end: (d, v) => settle(dragPasses(d, v, length())),
      }),
    // The listeners read the newest state from `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  // A drag up closes, only on the last page: a drag up on another page scrolls to the next page.
  const closeDrag = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const atEnd = () => {
      const s = pagesEl.current
      return !s || s.scrollTop + s.clientHeight >= s.scrollHeight - 2
    }
    return verticalDrag(el, {
      direction: 'up',
      can: (t) => live.current.isOpen && !live.current.expanded && atEnd() && !(t instanceof Element && t.closest(CONTROL)),
      move: (d) => {
        setDragging(true)
        setProgress(Math.max(0, 1 - d / length()))
        wake(300)
      },
      end: (d, v) => settle(!dragPasses(d, v, length())),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ————— A press on the empty backdrop —————

  const downOut = useRef(false)
  function backdropClick(e: MouseEvent<HTMLDivElement>) {
    // Only a press that starts and ends outside the modules: not the end of a long press.
    if (!downOut.current || (e.target as Element).closest(MODULE)) return
    if (expanded) collapse()
    else setOpen(false)
  }

  // ————— Pages —————

  const heading = useRef(-1)
  function onScroll() {
    const el = pagesEl.current
    if (!el) return
    wake(300)
    const i = verticalPageAt(el)
    // A smooth scroll to a page passes the pages between: report only its end.
    if (heading.current >= 0) {
      if (i !== heading.current) return
      heading.current = -1
    }
    if (i !== current) setPage(i)
  }
  useEffect(() => {
    const el = pagesEl.current
    if (!el || verticalPageAt(el) === current) return
    heading.current = current
    scrollToVerticalPage(el, current)
  }, [current])
  const startPage = useRef(current)
  startPage.current = Math.min(current, count - 1)
  const pagesRef = useCallback((el: HTMLDivElement | null) => {
    pagesEl.current = el
    if (el) el.scrollTop = startPage.current * el.clientHeight
  }, [])

  // ————— Connectivity —————

  const refocus = useRef<'panel' | 'platter' | null>(null)
  const hold = useMemo(() => holdGesture(() => live.current.expand()), [])
  useEffect(() => hold.end, [hold])
  const flip = (key: ConnectivityKey) => net && setNet(toggleConnectivity(net, key))
  function press(e: MouseEvent<HTMLButtonElement>, key: ConnectivityKey) {
    // The click after a long press belongs to the expand.
    if (hold.consumed()) {
      e.stopPropagation()
      return
    }
    flip(key)
  }
  function expand() {
    if (live.current.expanded || !net) return
    refocus.current = 'panel'
    setExpanded(true)
    wake(700)
  }
  live.current.expand = expand
  function collapse() {
    refocus.current = panel.current?.contains(document.activeElement) ? 'platter' : null
    setExpanded(false)
    wake(700)
  }
  useEffect(() => {
    const to = refocus.current
    refocus.current = null
    const box = to === 'panel' ? panel.current : to === 'platter' ? platter.current : null
    box?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }, [expanded])
  const panelP = usePresence<HTMLDivElement>(expanded && !!net, 'lg-cc-expand')
  const panelAll = useMergeRefs<HTMLDivElement>(panelRefs, panelP.ref)

  // ————— Focus, Escape, page scroll —————

  const back = useRef<HTMLElement | null>(null)
  // Control Center that mounts open: focus it once it is in the overlay layer.
  const focusRoot = useCallback((el: HTMLElement | null) => {
    if (!el || !live.current.isOpen) return
    const a = document.activeElement as HTMLElement | null
    if (!el.contains(a)) back.current = a
    focusOverlay(el)
  }, [])
  useIsoLayoutEffect(() => {
    wake(700)
    if (!isOpen) return
    const el = presence.ref.current
    if (el) {
      const a = document.activeElement as HTMLElement | null
      if (!el.contains(a)) back.current = a
      focusOverlay(el)
    }
    const esc = (e: KeyboardEvent) => {
      // A menu or a dialog over Control Center keeps its own Escape.
      if (e.key !== 'Escape' || !keysFor(presence.ref.current)) return
      e.preventDefault()
      if (live.current.expanded) collapse()
      else live.current.setOpen(false)
    }
    document.addEventListener('keydown', esc)
    const release = holdPageScroll(() => [presence.ref.current])
    return () => {
      document.removeEventListener('keydown', esc)
      release()
      setExpanded(false)
      const b = back.current
      back.current = null
      // Give the focus back only when it is in the closing Control Center, or nowhere.
      // After the commit: React puts back the focus that it had before the commit.
      const a = document.activeElement
      if (b?.isConnected && b !== document.body && (!a || a === document.body || presence.ref.current?.contains(a))) queueMicrotask(() => focusBack(b))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])
  const rootRefs = useMergeRefs<HTMLElement>(presence.ref, closeDrag, focusRoot)

  const rootStyle = (progress === null ? style : { ...style, '--lg-cc-p': progress }) as CSSProperties | undefined
  const toggle = (key: ConnectivityKey, tint: string) => ({
    className: cx('lg-cc__toggle', net?.[key] && 'is-on'),
    style: { '--lg-tint': tint } as CSSProperties,
    'aria-pressed': !!net?.[key],
    'aria-label': text[key],
  })

  return (
    <>
      <span ref={anchor} className="lg-cc__anchor" hidden />
      <Layer>
        {presence.mounted && (
          <section
            {...rest}
            ref={rootRefs}
            className={cx('lg-cc', dragging && 'is-dragging', expanded && 'is-expanded', presence.className, className)}
            style={rootStyle}
            role="dialog"
            aria-modal="true"
            aria-label={text.label}
            tabIndex={-1}
          >
            <div
              ref={backdropGlass}
              className="lg-cc__backdrop lg-glass"
              onPointerDown={(e: PointerEvent) => (downOut.current = !(e.target as Element).closest(MODULE))}
              onClick={backdropClick}
            >
              <div className="lg-cc__body">
                <div ref={pagesRef} className="lg-cc__pages" onScroll={onScroll} onWheel={() => (heading.current = -1)} onTouchStart={() => (heading.current = -1)}>
                  {Array.from({ length: count }, (_, i) => (
                    <div key={i} className="lg-cc__page">
                      <div className="lg-cc__grid">
                        {i === 0 && net && (
                          <div
                            ref={platterRefs}
                            className="lg-cc__connectivity lg-glass"
                            data-size="2x2"
                            role="group"
                            aria-label={text.connectivity}
                            onPointerDown={(e) => hold.down(e.nativeEvent)}
                            onPointerMove={(e) => hold.move(e.nativeEvent)}
                            onPointerUp={hold.end}
                            onPointerCancel={hold.end}
                            onPointerLeave={hold.end}
                            onContextMenu={(e) => {
                              e.preventDefault()
                              expand()
                            }}
                          >
                            {CONNECTIVITY_TOGGLES.map((t) => {
                              const Icon = ICON[t.icon]
                              return (
                                <button key={t.key} type="button" {...toggle(t.key, t.tint)} onClick={(e) => press(e, t.key)}>
                                  <Icon />
                                </button>
                              )
                            })}
                          </div>
                        )}
                        {typeof children === 'function' ? children(i) : children}
                      </div>
                    </div>
                  ))}
                </div>
                {count > 1 && <GlassPageControl className="lg-cc__dots" value={current} onChange={setPage} count={count} background={false} label={text.pages} />}
                {panelP.mounted && net && (
                  <div ref={panelAll} className={cx('lg-cc__expanded lg-glass', panelP.className)} role="group" aria-label={text.connectivity}>
                    {CONNECTIVITY_TOGGLES.map((t) => {
                      const Icon = ICON[t.icon]
                      return (
                        <div key={t.key} className="lg-cc__cell">
                          <button type="button" {...toggle(t.key, t.tint)} onClick={() => flip(t.key)}>
                            <Icon />
                          </button>
                          <span className="lg-cc__name" aria-hidden="true">
                            {text[t.key]}
                          </span>
                          <span className="lg-cc__state" aria-hidden="true">
                            {net[t.key] ? text.on : text.off}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </Layer>
    </>
  )
}
