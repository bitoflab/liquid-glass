import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ElementType, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type TouchEvent } from 'react'
import { REACTION_LABELS, anchor, reactionItems, scrimDim, wake, type ReactionItem, type ReactionLabels } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import type { MenuItem } from './GlassMenu'
import { ReactionBar, type ReactionBarHandle } from './ReactionBar'

export interface GlassContextMenuProps {
  items: MenuItem[]
  /** Accessible name of the menu. */
  label?: string
  disabled?: boolean
  /** How long a touch must be held, in ms. */
  longPress?: number
  as?: ElementType
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onSelect?: (item: MenuItem) => void
  /** Shows a Tapback bar over the content: true for the six Tapback reactions, or your own emoji. */
  reactions?: boolean | (string | ReactionItem)[]
  /** Shows a button for more emoji at the end of the bar. It fires `onMoreReactions`. */
  moreReactions?: boolean
  reactionLabels?: Partial<ReactionLabels>
  /** The chosen reaction, or null. */
  reaction?: string | null
  defaultReaction?: string | null
  onReactionChange?: (value: string | null) => void
  /** A reaction was chosen (its value), or taken away (null). */
  onReact?: (value: string | null) => void
  onMoreReactions?: () => void
  className?: string
  /** The content. A function gets `{ open }`. */
  children?: ReactNode | ((state: { open: boolean }) => ReactNode)
}

const LIFT = 1.04

/** Stops scrolling under the open menu. React listens to these passively. */
function blockScroll(el: HTMLDivElement | null) {
  if (!el) return
  const stop = (e: Event) => e.preventDefault()
  el.addEventListener('wheel', stop, { passive: false })
  el.addEventListener('touchmove', stop, { passive: false })
  return () => {
    el.removeEventListener('wheel', stop)
    el.removeEventListener('touchmove', stop)
  }
}

/**
 * The iOS context menu. Wrap any content in it. A long press (touch) or a
 * right-click opens a glass menu next to the content. The page dims, and the
 * content stays bright and lifts a little. A press anywhere else closes it.
 * The Menu key and Shift+F10 open it from the keyboard.
 *
 * With `reactions`, a Tapback bar shows over the content and the menu under
 * it, as Messages does for a message. A press on a reaction fires `onReact`
 * and closes the menu.
 */
export function GlassContextMenu({
  items,
  label,
  disabled = false,
  longPress = 500,
  as: Tag = 'div',
  open,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  reactions = false,
  moreReactions = false,
  reactionLabels,
  reaction,
  defaultReaction = null,
  onReactionChange,
  onReact,
  onMoreReactions,
  className,
  children,
}: GlassContextMenuProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const { overlay } = useSurface()
  const source = useRef<HTMLElement | null>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const [pressing, setPressing] = useState(false)
  const [hole, setHole] = useState('none')
  const rows = useRef<(HTMLButtonElement | null)[]>([])

  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const catcher = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const menu = usePresence<HTMLDivElement>(isOpen, 'lg-grow', {
    onAfterEnter: () => rows.current.find((r) => r && !r.disabled)?.focus({ preventScroll: true }),
  })
  // The backdrop raster has no scrim: pass its colour, so the menu shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))
  const menuRefs = useMergeRefs<HTMLDivElement>(glass, menu.ref, setPanel)
  const block = useCallback(blockScroll, [])
  const catcherRefs = useMergeRefs<HTMLDivElement>(catcher.ref, block)
  const close = () => setOpen(false)

  // Reactions: the bar goes over the content and the menu under it.
  const hasReactions = reactions !== false
  const reactionList = useMemo(() => reactionItems(Array.isArray(reactions) ? reactions : null), [reactions])
  const reactionText: ReactionLabels = { ...REACTION_LABELS, ...reactionLabels }
  const [chosenReaction, setChosenReaction] = useControllable<string | null>(reaction, defaultReaction, onReactionChange)
  const barPresence = usePresence<HTMLDivElement>(isOpen && hasReactions, 'lg-grow')
  const bar = useRef<ReactionBarHandle | null>(null)
  const [barStyle, setBarStyle] = useState<CSSProperties>({ visibility: 'hidden' })
  const { style } = useAnchored(isOpen, close, source, panel, overlay, hasReactions ? 'bottom' : 'auto', 14, () => [barPresence.ref.current])

  const latest = useRef({ isOpen, disabled })
  latest.current = { isOpen, disabled }

  // ————— Opening —————

  function show() {
    if (latest.current.disabled || latest.current.isOpen) return
    setOpen(true)
  }

  /** A clip path for the scrim with a hole where the lifted content is. */
  function cutHole() {
    const s = source.current
    const layer = scrim.ref.current?.parentElement
    if (!s || !layer) return
    const l = layer.getBoundingClientRect()
    // The content grows by LIFT around its centre while the menu is open. The
    // growth is still running now, so take the centre (which does not move) and
    // the size without the transform.
    const r = s.getBoundingClientRect()
    const w = s.offsetWidth * LIFT
    const h = s.offsetHeight * LIFT
    const x = r.left + r.width / 2 - l.left - w / 2
    const y = r.top + r.height / 2 - l.top - h / 2
    const shape = (s.firstElementChild as HTMLElement | null) ?? s
    const k = Math.min((parseFloat(getComputedStyle(shape).borderTopLeftRadius) || 0) * LIFT, w / 2, h / 2)
    const W = l.width
    const H = l.height
    setHole(
      `path(evenodd, 'M0 0H${W}V${H}H0Z` +
        `M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}` +
        `H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z')`,
    )
  }

  const opened = useRef(isOpen)
  useIsoLayoutEffect(() => {
    if (opened.current !== isOpen) wake(900)
    opened.current = isOpen
    if (isOpen) {
      cutHole()
      placeBar()
    }
  }, [isOpen])

  /** Puts the reaction bar over the lifted content, at its leading edge, inside the layer. */
  function placeBar() {
    const s = source.current
    const b = bar.current?.el
    const layer = barPresence.ref.current?.parentElement
    if (!s || !b || !layer) return
    const l = layer.getBoundingClientRect()
    const r = anchor(s, layer, { width: b.offsetWidth, height: b.offsetHeight }, 'top', 10 + (s.offsetHeight * (LIFT - 1)) / 2)
    const sr = s.getBoundingClientRect()
    const left = Math.min(Math.max(sr.left - l.left, 8), l.width - b.offsetWidth - 8)
    setBarStyle({ left: `${left}px`, top: `${r.top}px`, transformOrigin: `${Math.min(24, b.offsetWidth / 2)}px 100%` })
  }
  const reactTimer = useRef(0)
  useEffect(() => () => clearTimeout(reactTimer.current), [])
  function react(value: string) {
    const next = chosenReaction === value ? null : value
    setChosenReaction(next)
    onReact?.(next)
    // The chosen emoji pops, then the menu closes.
    clearTimeout(reactTimer.current)
    reactTimer.current = window.setTimeout(() => {
      setOpen(false)
      source.current?.querySelector<HTMLElement>('button,a[href],[tabindex]')?.focus()
    }, 250)
  }

  // ————— Long press —————

  const press = useRef({ timer: 0, x: 0, y: 0, fired: false, swallow: false, swallowTimer: 0 })

  function cancelPress() {
    clearTimeout(press.current.timer)
    press.current.timer = 0
    setPressing(false)
  }
  function down(e: PointerEvent) {
    if (disabled || e.pointerType === 'mouse' || !e.isPrimary) return
    const p = press.current
    p.x = e.clientX
    p.y = e.clientY
    p.fired = false
    setPressing(true)
    p.timer = window.setTimeout(() => {
      p.timer = 0
      setPressing(false)
      p.fired = true
      p.swallow = true
      clearTimeout(p.swallowTimer)
      show()
    }, longPress)
    wake(longPress + 600)
  }
  function move(e: PointerEvent) {
    const p = press.current
    if (p.timer && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancelPress()
  }
  function up() {
    cancelPress()
    const p = press.current
    if (!p.fired) return
    p.fired = false
    // Some browsers send the click a little after the finger lifts.
    clearTimeout(p.swallowTimer)
    p.swallowTimer = window.setTimeout(() => (p.swallow = false), 400)
  }
  // iOS makes a click from the touch; cancelling the touchend stops it.
  // The touchend always reaches the content, but the pointerup can go to the
  // layer that now covers it. So the touchend also ends the press.
  function touchend(e: TouchEvent) {
    if (press.current.fired || press.current.swallow) e.preventDefault()
    up()
  }
  function click(e: MouseEvent) {
    if (!press.current.swallow) return
    e.preventDefault()
    e.stopPropagation()
  }
  function contextmenu(e: MouseEvent) {
    if (disabled) return
    e.preventDefault()
    cancelPress()
    show()
  }
  useEffect(
    () => () => {
      clearTimeout(press.current.timer)
      clearTimeout(press.current.swallowTimer)
    },
    [],
  )

  // ————— Menu —————

  function choose(item: MenuItem) {
    if (item.disabled) return
    onSelect?.(item)
    setOpen(false)
    // Give focus back to the control that opened it.
    source.current?.querySelector<HTMLElement>('button,a[href],[tabindex]')?.focus()
  }
  function key(e: KeyboardEvent) {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const enabled = rows.current.filter((r): r is HTMLButtonElement => !!r && !r.disabled)
    const i = enabled.indexOf(document.activeElement as HTMLButtonElement)
    enabled[(i + d + enabled.length) % enabled.length]?.focus()
  }

  return (
    <>
      <Tag
        ref={source}
        className={cx('lg-ctx-source', pressing && 'is-pressing', isOpen && 'is-lifted', className)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onTouchEnd={touchend}
        onClickCapture={click}
        onContextMenu={contextmenu}
      >
        {typeof children === 'function' ? children({ open: isOpen }) : children}
      </Tag>
      <Layer>
        {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim lg-scrim--context', scrim.className)} style={{ clipPath: hole }} aria-hidden="true" />}
        {catcher.mounted && (
          <div
            ref={catcherRefs}
            className={cx('lg-ctx-catcher', catcher.className)}
            aria-hidden="true"
            onPointerDown={close}
            onContextMenu={(e) => {
              e.preventDefault()
              close()
            }}
          />
        )}
        {barPresence.mounted && (
          <div ref={barPresence.ref} className={cx('lg-ctx-reactions', barPresence.className)} style={barStyle}>
            <ReactionBar
              ref={bar}
              items={reactionList}
              selected={chosenReaction}
              labels={reactionText}
              more={moreReactions}
              dim={() => scrimDim(scrim.ref.current)}
              onSelect={react}
              onMore={() => {
                onMoreReactions?.()
                setOpen(false)
              }}
            />
          </div>
        )}
        {menu.mounted && (
          <div ref={menuRefs} className={cx('lg-glass lg-menu lg-menu--leading', menu.className)} style={style} role="menu" aria-label={label} onKeyDown={key}>
            {items.map((item, i) => {
              const Icon = item.icon
              return (
                <ContextRow key={item.label} divider={item.divider}>
                  <button
                    ref={(r) => {
                      rows.current[i] = r
                    }}
                    type="button"
                    role="menuitem"
                    className={cx('lg-menu__item', item.role === 'destructive' && 'is-destructive')}
                    disabled={item.disabled}
                    onClick={() => choose(item)}
                  >
                    {Icon && <Icon className="lg-menu__icon" />}
                    <span className="lg-menu__label">{item.label}</span>
                  </button>
                </ContextRow>
              )
            })}
          </div>
        )}
      </Layer>
    </>
  )
}

function ContextRow({ divider, children }: { divider?: boolean; children: ReactNode }) {
  return (
    <>
      {divider && <hr className="lg-menu__divider" />}
      {children}
    </>
  )
}
