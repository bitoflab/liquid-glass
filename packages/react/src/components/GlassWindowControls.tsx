import { useEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react'
import { WINDOW_LABELS, focusBack, tileKey, windowTiles, type TileLayout, type WindowControlLabels, type WindowControlLabelsPatch } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { IconExpand, IconMinus, IconXmark } from '../icons'
import { cx } from '../util'

export interface GlassWindowControlsProps extends HTMLAttributes<HTMLDivElement> {
  /** False: the window is in the background, and the circles are grey. */
  active?: boolean
  /** The tile layouts in the panel. Default: all. An empty list turns the panel off. */
  tiles?: TileLayout[]
  labels?: WindowControlLabelsPatch
  /** How long a hover or a press on the green button must last to open the panel, in ms. */
  delay?: number
  onClose?: () => void
  onMinimize?: () => void
  onFullscreen?: () => void
  /** A tile layout was chosen in the panel. */
  onTile?: (layout: TileLayout) => void
}

const COLORS = { close: '#ff5f57', minimize: '#febc2e', fullscreen: '#28c840' }

/**
 * The window buttons of iPadOS 26: close (red), minimize (yellow), and full
 * screen (green), as small glass circles. Their symbols show while the
 * pointer is over them. A hover or a long press on the green button opens a
 * glass panel of tile layouts; Arrow Down on it does the same.
 */
export function GlassWindowControls({ active = true, tiles, labels, delay = 500, onClose, onMinimize, onFullscreen, onTile, className, ...rest }: GlassWindowControlsProps) {
  const text: WindowControlLabels = { ...WINDOW_LABELS, ...labels, layouts: { ...WINDOW_LABELS.layouts, ...labels?.layouts } }
  const list = windowTiles(tiles)
  const rows = [...new Set(list.map((t) => t.row))].map((r) => list.filter((t) => t.row === r))

  const look = (tint: string) => () => (active ? { material: 'tinted' as const, tint, refraction: 6, bezel: 6 } : { material: 'regular' as const, refraction: 6, bezel: 6 })
  const closeGlass = useGlass(look(COLORS.close))
  const minGlass = useGlass(look(COLORS.minimize))
  const fullGlass = useGlass(look(COLORS.fullscreen))
  const fullEl = useRef<HTMLButtonElement | null>(null)
  const fullRefs = useMergeRefs<HTMLButtonElement>(fullGlass, fullEl)

  const [open, setOpen] = useState(false)
  const { overlay } = useSurface()
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const panelEl = useRef<HTMLDivElement | null>(null)
  panelEl.current = panel
  const byKey = useRef(false)
  const focusFirst = () => {
    if (byKey.current) panelEl.current?.querySelector<HTMLElement>('.lg-winctl__tile')?.focus({ preventScroll: true })
  }
  const p = usePresence<HTMLDivElement>(open, 'lg-grow', { onAfterEnter: focusFirst })
  const panelGlass = useGlass({ material: 'thick' })
  const panelRefs = useMergeRefs<HTMLDivElement>(panelGlass, p.ref, setPanel)
  const { style } = useAnchored(open, () => setOpen(false), fullEl, panel, overlay, 'bottom', 10)

  const timers = useRef({ hover: 0, leave: 0, press: 0 })
  // Set when a long press opened the panel: the click of that press must not go full screen.
  const swallow = useRef(false)
  const clearTimers = () => {
    clearTimeout(timers.current.hover)
    clearTimeout(timers.current.leave)
    clearTimeout(timers.current.press)
  }
  useEffect(() => clearTimers, [])

  function show(keys: boolean) {
    if (!list.length) return
    byKey.current = keys
    setOpen(true)
  }
  const hide = () => setOpen(false)

  function enter(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timers.current.leave)
    if (!open) timers.current.hover = window.setTimeout(() => show(false), delay)
  }
  function leave(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timers.current.hover)
    // Time to move the pointer from the button to the panel.
    if (open && !byKey.current) timers.current.leave = window.setTimeout(hide, 300)
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || e.pointerType === 'mouse') return
    swallow.current = false
    timers.current.press = window.setTimeout(() => {
      swallow.current = true
      show(false)
    }, delay)
  }
  const up = () => clearTimeout(timers.current.press)
  function fullscreen() {
    clearTimers()
    if (swallow.current) {
      swallow.current = false
      return
    }
    hide()
    onFullscreen?.()
  }
  function greenKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' || !list.length) return
    e.preventDefault()
    show(true)
    requestAnimationFrame(focusFirst)
  }
  function choose(layout: TileLayout) {
    const had = !!panelEl.current?.contains(document.activeElement)
    hide()
    onTile?.(layout)
    if (had) focusBack(fullEl.current)
  }
  function panelKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Tab') {
      hide()
      focusBack(fullEl.current)
      return
    }
    const t = tileKey(e.currentTarget, e.key)
    if (!t) return
    e.preventDefault()
    t.focus()
  }

  return (
    <>
      <div {...rest} className={cx('lg-winctl', !active && 'is-inactive', open && 'is-open', className)} role="group" aria-label={text.group}>
        <button ref={closeGlass} type="button" className="lg-glass lg-winctl__button lg-winctl__button--close" aria-label={text.close} onClick={onClose}>
          <IconXmark className="lg-winctl__symbol" />
        </button>
        <button ref={minGlass} type="button" className="lg-glass lg-winctl__button lg-winctl__button--minimize" aria-label={text.minimize} onClick={onMinimize}>
          <IconMinus className="lg-winctl__symbol" />
        </button>
        <button
          ref={fullRefs}
          type="button"
          className="lg-glass lg-winctl__button lg-winctl__button--fullscreen"
          aria-label={text.fullscreen}
          aria-haspopup={list.length ? 'menu' : undefined}
          aria-expanded={list.length ? open : undefined}
          onClick={fullscreen}
          onKeyDown={greenKey}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={up}
          onContextMenu={(e) => e.preventDefault()}
        >
          <IconExpand className="lg-winctl__symbol" />
        </button>
      </div>
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div
            ref={panelRefs}
            className={cx('lg-glass lg-winctl__panel', p.className)}
            style={style}
            role="menu"
            aria-label={text.tile}
            onKeyDown={panelKey}
            onPointerEnter={clearTimers}
            onPointerLeave={leave}
          >
            <div className="lg-winctl__title" aria-hidden="true">
              {text.tile}
            </div>
            {rows.map((row, r) => (
              <div key={r} className="lg-winctl__row">
                {row.map((t) => (
                  <button
                    key={t.layout}
                    type="button"
                    role="menuitem"
                    className={cx('lg-winctl__tile', t.wide && 'is-wide')}
                    aria-label={t.wide ? undefined : text.layouts[t.layout]}
                    title={t.wide ? undefined : text.layouts[t.layout]}
                    onClick={() => choose(t.layout)}
                  >
                    <span className="lg-winctl__screen">
                      <span className="lg-winctl__area" style={{ left: `${t.left}%`, top: `${t.top}%`, width: `${t.width}%`, height: `${t.height}%` }} />
                    </span>
                    {t.wide && <span className="lg-winctl__label">{text.layouts[t.layout]}</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </Layer>
    </>
  )
}
