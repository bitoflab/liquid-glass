import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react'
import { THUMBNAIL_STRIP_LABELS, dialDrag, rovingKey, thumbnailAspect, thumbnailFollow, thumbnailPitch, type ThumbnailItem, type ThumbnailStripLabels } from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useIsoLayoutEffect } from '../hooks'
import { cx } from '../util'

type Id = ThumbnailItem['id']

export interface GlassThumbnailStripProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'defaultValue' | 'onChange'> {
  items: ThumbnailItem[]
  /** The `id` of the selected item. Default: the first item. */
  value?: Id
  defaultValue?: Id
  onChange?: (id: Id) => void
  labels?: Partial<ThumbnailStripLabels>
}

/**
 * The scrubber of the Photos viewer: a row of small thumbnails. The selected
 * thumbnail is wider, shows its aspect ratio and stays in the centre. A drag
 * or a flick moves the row, and the thumbnail under the centre becomes the
 * selection.
 */
export function GlassThumbnailStrip({ items, value, defaultValue, onChange, labels, className, ...rest }: GlassThumbnailStripProps) {
  const [selected, setSelected] = useControllable<Id | undefined>(value, defaultValue, onChange as ((id: Id | undefined) => void) | undefined)
  const text: ThumbnailStripLabels = { ...THUMBNAIL_STRIP_LABELS, ...labels }
  const root = useRef<HTMLDivElement | null>(null)
  const track = useRef<HTMLDivElement | null>(null)
  const index = Math.max(0, items.findIndex((it) => it.id === selected))
  /** The place of the centre, in items, while a drag, a flick or the wheel moves the row. */
  const [pos, setPos] = useState<number | null>(null)
  const [focusTo, setFocusTo] = useState(-1)

  // The newest values, for the drag and the wheel that the component adds once.
  const latest = useRef({ items, index, selected, setSelected, pos })
  latest.current = { items, index, selected, setSelected, pos }
  function select(i: number) {
    const l = latest.current
    const it = l.items[i]
    if (!it || it.id === l.selected) return
    l.selected = it.id
    l.index = i
    l.setSelected(it.id)
  }
  // The track follows the layout while the wide thumbnail shrinks, so the item under the centre is the selection.
  const [follow] = useState(() => thumbnailFollow(() => track.current))
  // In the commit that shows the new selection, so the two change in the same frame.
  useIsoLayoutEffect(() => {
    if (pos !== null) follow.to(pos)
  }, [pos, follow])
  /** Moves the centre to `p` items and selects the item there. */
  function moveTo(p: number) {
    const n = latest.current.items.length
    const c = Math.min(n - 1, Math.max(0, p))
    latest.current.pos = c
    setPos(c)
    select(Math.round(c))
    return c === p
  }

  const from = useRef(0)
  const pitch = useRef(1)
  const [drag] = useState(() =>
    dialDrag({
      momentum: true,
      move(dx) {
        // The flick stops at an end of the row.
        if (!moveTo(from.current - dx / pitch.current)) drag.stop()
      },
      end() {
        follow.stop()
        latest.current.pos = null
        setPos(null)
      },
    }),
  )
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!drag.active()) {
      from.current = index
      pitch.current = thumbnailPitch(track.current!, index) || 1
    }
    drag.down(e.nativeEvent, e.currentTarget)
  }
  function pick(i: number) {
    if (drag.consumed()) return
    select(i)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    const i = rovingKey(items.length, index, e.key, { wrap: false })
    if (i < 0) return
    e.preventDefault()
    drag.stop()
    select(i)
    setFocusTo(i)
  }
  useEffect(() => {
    if (focusTo < 0) return
    ;(track.current?.children[focusTo] as HTMLElement | undefined)?.focus({ preventScroll: true })
    setFocusTo(-1)
  }, [focusTo])

  // A side scroll of the wheel or the trackpad moves the row too.
  useEffect(() => {
    const el = root.current!
    let quiet = 0
    const wheel = (e: WheelEvent) => {
      const l = latest.current
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || l.items.length < 2) return
      e.preventDefault()
      if (l.pos === null) pitch.current = thumbnailPitch(track.current!, l.index) || 1
      moveTo((l.pos ?? l.index) + e.deltaX / pitch.current)
      clearTimeout(quiet)
      quiet = window.setTimeout(() => {
        follow.stop()
        latest.current.pos = null
        setPos(null)
      }, 160)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', wheel)
      clearTimeout(quiet)
      drag.stop()
      follow.stop()
    }
  }, [drag, follow])

  const trackStyle = { '--lg-p': pos ?? index, '--lg-aspect': thumbnailAspect(items[index]?.aspect) } as CSSProperties
  return (
    <div
      {...rest}
      ref={root}
      className={cx('lg-thumbstrip', pos !== null && 'is-dragging', className)}
      role="listbox"
      aria-orientation="horizontal"
      aria-label={text.label}
      onPointerDown={chain(rest.onPointerDown, down)}
      onPointerMove={chain(rest.onPointerMove, (e) => drag.move(e.nativeEvent, e.currentTarget))}
      onPointerUp={chain(rest.onPointerUp, (e) => drag.up(e.nativeEvent))}
      onPointerCancel={chain(rest.onPointerCancel, () => drag.cancel())}
      onKeyDown={chain(rest.onKeyDown, key)}
    >
      <div ref={track} className="lg-thumbstrip__track" style={trackStyle}>
        {items.map((it, i) => (
          <button
            key={it.id}
            type="button"
            role="option"
            className={cx('lg-thumbstrip__item', i === index && 'is-selected')}
            aria-selected={i === index}
            aria-label={it.alt || text.item(i, items.length)}
            tabIndex={i === index ? 0 : -1}
            onClick={() => pick(i)}
          >
            <img src={it.src} alt="" draggable={false} loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
    </div>
  )
}
