import { useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react'
import { capture } from '@bitoflab/liquid-glass-core'
import { useGlass, useMergeRefs } from '../hooks'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassSectionIndexProps extends Omit<HTMLAttributes<HTMLElement>, 'onSelect'> {
  items: string[]
  /** Fires when a letter is picked: scroll the list to that section. */
  onSelect?: (item: string, index: number) => void
  label?: string
  /** A glass bubble with the letter next to the finger while you drag. */
  bubble?: boolean
}

/**
 * The section index of an iOS list: letters on the trailing edge. A press or
 * a drag over the letters picks one; scroll the list to it in `onSelect`.
 * Put it in a positioned box over the list, such as the `chrome` of a
 * GlassSurface.
 */
export function GlassSectionIndex({ items, onSelect, label = 'Section index', bubble = true, className, ...rest }: GlassSectionIndexProps) {
  const root = useRef<HTMLElement | null>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [active, setActive] = useState<number | null>(null)
  const [shown, setShown] = useState<number | null>(null)
  const [bubbleY, setBubbleY] = useState(0)
  const [focusIndex, setFocusIndex] = useState(0)
  const drag = useRef({ on: false, last: null as number | null })

  const showBubble = bubble && active !== null
  const p = usePresence<HTMLSpanElement>(showBubble, 'lg-pop')
  const glass = useGlass({ material: 'regular' })
  const bubbleRefs = useMergeRefs<HTMLSpanElement>(glass, p.ref)
  // Keep the letter while the bubble fades out.
  if (active !== null && shown !== active) setShown(active)

  const pick = (i: number) => {
    if (i === drag.current.last) return
    drag.current.last = i
    setActive(i)
    setFocusIndex(i)
    onSelect?.(items[i], i)
  }
  const at = (e: PointerEvent) => {
    const r = root.current!.getBoundingClientRect()
    const y = Math.min(r.height - 1, Math.max(0, e.clientY - r.top))
    setBubbleY(y)
    pick(Math.floor((y / r.height) * items.length))
  }
  const up = () => {
    drag.current = { on: false, last: null }
    setActive(null)
  }
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const i = Math.min(items.length - 1, Math.max(0, focusIndex + d))
    setFocusIndex(i)
    buttons.current[i]?.focus()
    onSelect?.(items[i], i)
  }

  return (
    <nav
      {...rest}
      ref={root}
      className={cx('lg-index', className)}
      aria-label={label}
      onPointerDown={(e) => {
        if (e.button !== 0 || !items.length) return
        capture(e)
        drag.current.on = true
        at(e)
      }}
      onPointerMove={(e) => drag.current.on && at(e)}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      {items.map((item, i) => (
        <button
          key={item}
          ref={(el) => {
            buttons.current[i] = el
          }}
          type="button"
          className="lg-index__item"
          tabIndex={i === focusIndex ? 0 : -1}
          // A pointer picks on press (above). A click from the keyboard has no detail.
          onClick={(e) => e.detail === 0 && onSelect?.(item, i)}
        >
          {item}
        </button>
      ))}
      {p.mounted && (
        <span ref={bubbleRefs} className={cx('lg-glass lg-index__bubble', p.className)} style={{ top: `${bubbleY}px` }} aria-hidden="true">
          {shown !== null ? items[shown] : ''}
        </span>
      )}
    </nav>
  )
}
