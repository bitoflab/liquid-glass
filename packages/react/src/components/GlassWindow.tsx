import { useEffect, useImperativeHandle, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import {
  WINDOW_KEYS,
  WINDOW_RAISE_EVENT,
  clampFrame,
  dragBlocked,
  frameDrag,
  raiseWindow,
  sameFrame,
  tileFrame,
  windowKey,
  type TileLayout,
  type WindowControlLabelsPatch,
  type WindowFrame,
  type WindowSize,
} from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'
import { GlassWindowControls } from './GlassWindowControls'

export interface GlassWindowHandle {
  /** Moves the window to a tile layout. */
  tile: (layout: TileLayout) => void
  /** Moves a tiled window back to its own frame. */
  restore: () => void
  /** Brings the window to the front of the other windows in its parent. */
  raise: () => void
}

export interface GlassWindowProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The title text, or content in its place. */
  title?: ReactNode
  /** The accessible name. Default: `title`, when it is a string. */
  label?: string
  /** The place and the size of the window in its parent, in px. */
  frame?: WindowFrame
  defaultFrame?: WindowFrame
  onFrameChange?: (frame: WindowFrame) => void
  /** The smallest width, in px. */
  minWidth?: number
  /** The smallest height, in px. */
  minHeight?: number
  /** The space around a tiled window, in px. */
  gap?: number
  /** False: no resize handle, and Alt+Shift+Arrow does not resize. */
  resizable?: boolean
  /** The tile layouts in the panel of the green button. Default: all. */
  tiles?: TileLayout[]
  /** Texts of the window controls. */
  labels?: WindowControlLabelsPatch
  /** Content at the trailing end of the title bar. */
  toolbar?: ReactNode
  onClose?: () => void
  onMinimize?: () => void
  /** The window moved to a tile layout, or back to its own frame (null). */
  onTile?: (layout: TileLayout | null) => void
  ref?: Ref<GlassWindowHandle>
}

const FRAME: WindowFrame = { x: 40, y: 40, width: 480, height: 320 }

/**
 * An app window of iPadOS 26 on a desktop area: a glass frame with the
 * window controls at the top-leading corner, a title bar that moves the
 * window, and a resize handle at the bottom-trailing corner. The window
 * stays inside its positioned parent. A press brings it to the front of
 * the other windows in the same parent.
 */
export function GlassWindow({
  title,
  label,
  frame,
  defaultFrame = FRAME,
  onFrameChange,
  minWidth = 240,
  minHeight = 160,
  gap = 8,
  resizable = true,
  tiles,
  labels,
  toolbar,
  onClose,
  onMinimize,
  onTile,
  ref,
  className,
  style,
  children,
  onPointerDownCapture,
  onFocus,
  onKeyDown,
  ...rest
}: GlassWindowProps) {
  const [current, setFrame] = useControllable(frame, defaultFrame, onFrameChange)
  const glass = useGlass({ material: 'thick' })
  const root = useRef<HTMLElement | null>(null)
  const refs = useMergeRefs<HTMLElement>(glass, root)

  const [z, setZ] = useState(0)
  const [front, setFront] = useState(true)
  const [moving, setMoving] = useState(false)
  const [dragging, setDragging] = useState<'move' | 'resize' | null>(null)
  const [layout, setLayout] = useState<TileLayout | null>(null)

  // The latest values, for handlers that outlive a render.
  const live = useRef({ frame: current, layout, z, front, minWidth, minHeight, gap, setFrame, onTile })
  live.current = { frame: current, layout, z, front, minWidth, minHeight, gap, setFrame, onTile }
  const restoreFrame = useRef<WindowFrame | null>(null)
  const motion = useRef(0)

  const api = useMemo(() => {
    const min = (): WindowSize => ({ width: live.current.minWidth, height: live.current.minHeight })
    const bounds = (): WindowSize => {
      const p = root.current?.parentElement
      return p ? { width: p.clientWidth, height: p.clientHeight } : { width: Infinity, height: Infinity }
    }
    const rtl = () => !!root.current && getComputedStyle(root.current).direction === 'rtl'
    const set = (next: WindowFrame) => {
      if (sameFrame(next, live.current.frame)) return
      live.current.frame = next
      live.current.setFrame(next)
    }
    const setTile = (l: TileLayout | null) => {
      live.current.layout = l
      setLayout(l)
    }
    const glide = (next: WindowFrame) => {
      setMoving(true)
      clearTimeout(motion.current)
      motion.current = window.setTimeout(() => setMoving(false), 600)
      set(next)
    }
    const tile = (l: TileLayout) => {
      if (!live.current.layout) restoreFrame.current = { ...live.current.frame }
      setTile(l)
      glide(tileFrame(l, bounds(), live.current.gap))
      live.current.onTile?.(l)
    }
    const restore = () => {
      if (!live.current.layout) return
      setTile(null)
      if (restoreFrame.current) glide(clampFrame(restoreFrame.current, bounds(), min()))
      restoreFrame.current = null
      live.current.onTile?.(null)
    }
    const raise = () => {
      if (!root.current) return
      const next = raiseWindow(root.current, live.current.z)
      live.current.z = next
      setZ(next)
    }
    const fit = () => {
      const b = bounds()
      if (!Number.isFinite(b.width)) return
      const l = live.current.layout
      set(l ? tileFrame(l, b, live.current.gap) : clampFrame(live.current.frame, b, min()))
    }
    const drag = frameDrag({
      frame: () => live.current.frame,
      bounds,
      min,
      rtl,
      onFrame: set,
      onStart: (mode) => {
        setDragging(mode)
        setTile(null)
        restoreFrame.current = null
      },
      onEnd: () => setDragging(null),
    })
    return { min, bounds, rtl, set, setTile, tile, restore, raise, fit, drag }
  }, [])

  useImperativeHandle(ref, () => ({ tile: api.tile, restore: api.restore, raise: api.raise }), [api])

  useEffect(() => {
    const el = root.current
    const parent = el?.parentElement
    if (!el || !parent) return
    const onRaise = (e: Event) => {
      const on = (e as CustomEvent).detail === el
      live.current.front = on
      setFront(on)
    }
    parent.addEventListener(WINDOW_RAISE_EVENT, onRaise)
    api.raise()
    api.fit()
    // A smaller parent: a tiled window takes its tile again, and other windows move inside.
    const ro = new ResizeObserver(api.fit)
    ro.observe(parent)
    return () => {
      parent.removeEventListener(WINDOW_RAISE_EVENT, onRaise)
      ro.disconnect()
      clearTimeout(motion.current)
    }
  }, [api])

  const press = () => {
    if (!live.current.front || !live.current.z) api.raise()
  }
  function key(e: KeyboardEvent<HTMLElement>) {
    if (e.shiftKey && !resizable) return
    const next = windowKey(e, live.current.frame, api.bounds(), api.min(), api.rtl())
    if (!next) return
    e.preventDefault()
    api.setTile(null)
    api.set(next)
  }
  const barDown = (e: PointerEvent) => {
    if (!dragBlocked(e.target)) api.drag.down(e, 'move')
  }
  const move = (e: PointerEvent) => api.drag.move(e)
  const fullscreen = () => (live.current.layout ? api.restore() : api.tile('fill'))
  const keys = resizable ? WINDOW_KEYS : WINDOW_KEYS.split(' ').filter((k) => !k.includes('Shift')).join(' ')

  return (
    <section
      {...rest}
      ref={refs}
      className={cx('lg-glass lg-window', !front && 'is-inactive', moving && 'is-moving', dragging === 'move' && 'is-dragging', dragging === 'resize' && 'is-resizing', layout && 'is-tiled', className)}
      style={{ ...style, left: `${current.x}px`, top: `${current.y}px`, width: `${current.width}px`, height: `${current.height}px`, zIndex: z || undefined }}
      aria-label={label ?? (typeof title === 'string' ? title : undefined)}
      aria-keyshortcuts={keys}
      tabIndex={-1}
      onPointerDownCapture={chain(press, onPointerDownCapture)}
      onFocus={chain(press, onFocus)}
      onKeyDown={chain(key, onKeyDown)}
    >
      <header className="lg-window__bar" onPointerDown={barDown} onPointerMove={move} onPointerUp={api.drag.up} onPointerCancel={api.drag.up}>
        <GlassWindowControls className="lg-window__controls" active={front} tiles={tiles} labels={labels} onClose={onClose} onMinimize={onMinimize} onFullscreen={fullscreen} onTile={api.tile} />
        {title != null && title !== '' && (
          <div className="lg-window__title">{typeof title === 'string' ? <span className="lg-window__title-text">{title}</span> : title}</div>
        )}
        {toolbar != null && <div className="lg-window__toolbar">{toolbar}</div>}
      </header>
      <div className="lg-window__body">{children}</div>
      {resizable && (
        <div
          className="lg-window__resize"
          aria-hidden="true"
          onPointerDown={(e) => api.drag.down(e, 'resize')}
          onPointerMove={move}
          onPointerUp={api.drag.up}
          onPointerCancel={api.drag.up}
        />
      )}
    </section>
  )
}
