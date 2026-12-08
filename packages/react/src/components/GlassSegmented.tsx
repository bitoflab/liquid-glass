import { useEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { capture } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { cx } from '../util'

export type SegmentedOption = string | { label: string; value: string | number }

export interface GlassSegmentedProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  options: SegmentedOption[]
  value?: string | number
  defaultValue?: string | number
  onChange?: (value: string | number) => void
  disabled?: boolean
  label?: string
  ref?: Ref<HTMLDivElement>
}

/** The iOS segmented control. The selection is a glass lens you can drag. */
export function GlassSegmented({ options, value, defaultValue, onChange, disabled = false, label, className, ref, ...rest }: GlassSegmentedProps) {
  const items = options.map((o) => (typeof o === 'string' ? { label: o, value: o } : o))
  const [current, set] = useControllable<string | number | undefined>(value, defaultValue, onChange as (v: string | number | undefined) => void)
  const root = useRef<HTMLDivElement | null>(null)
  const rootRefs = useMergeRefs<HTMLDivElement>(root, ref)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const indicator = useGlass({ material: 'clear', magnify: 1.1, refraction: 10, bezel: 10 })

  const [box, setBox] = useState({ left: 0, width: 0 })
  const [active, setActive] = useState(false)
  const [dragLeft, setDragLeft] = useState<number | null>(null)
  const drag = useRef({ active: false, startX: 0, startLeft: 0, left: null as number | null })

  const index = Math.max(0, items.findIndex((i) => i.value === current))
  const indexRef = useRef(index)
  indexRef.current = index

  const measure = () => {
    const b = buttons.current[indexRef.current]
    if (b) setBox({ left: b.offsetLeft, width: b.offsetWidth })
  }
  useIsoLayoutEffect(measure, [index, items.length])
  useEffect(() => {
    if (!root.current) return
    const ro = new ResizeObserver(measure)
    ro.observe(root.current)
    return () => ro.disconnect()
  }, [])

  function nearest(left: number) {
    const centre = left + box.width / 2
    const mid = (b: HTMLButtonElement | null) => (b ? b.offsetLeft + b.offsetWidth / 2 : Infinity)
    let best = 0
    buttons.current.forEach((b, i) => {
      if (Math.abs(mid(b) - centre) < Math.abs(mid(buttons.current[best]) - centre)) best = i
    })
    return best
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    rest.onPointerDown?.(e)
    if (disabled || e.button !== 0) return
    capture(e)
    setActive(true)
    // Pressing another segment jumps there first.
    const r = root.current!.getBoundingClientRect()
    const x = e.clientX - r.left
    const hit = buttons.current.findIndex((b) => b && x >= b.offsetLeft && x <= b.offsetLeft + b.offsetWidth)
    let startLeft = box.left
    if (hit >= 0 && hit !== index) {
      set(items[hit].value)
      startLeft = buttons.current[hit]!.offsetLeft
    }
    drag.current = { active: true, startX: e.clientX, startLeft, left: null }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    rest.onPointerMove?.(e)
    const d = drag.current
    if (!d.active) return
    const max = root.current!.clientWidth - box.width - 2
    d.left = Math.max(2, Math.min(max, d.startLeft + e.clientX - d.startX))
    setDragLeft(d.left)
  }
  function up(e: PointerEvent<HTMLDivElement>, user?: (e: PointerEvent<HTMLDivElement>) => void) {
    user?.(e)
    const d = drag.current
    if (!d.active) return
    if (d.left !== null) set(items[nearest(d.left)].value)
    d.active = false
    setActive(false)
    setDragLeft(null)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    rest.onKeyDown?.(e)
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = Math.max(0, Math.min(items.length - 1, index + d))
    set(items[next].value)
    buttons.current[next]?.focus()
  }

  return (
    <div
      {...rest}
      ref={rootRefs}
      className={cx('lg-segmented', active && 'is-active', disabled && 'is-disabled', className)}
      role="radiogroup"
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => up(e, rest.onPointerUp)}
      onPointerCancel={(e) => up(e, rest.onPointerCancel)}
      onKeyDown={key}
    >
      <span
        ref={indicator}
        className={cx('lg-segmented__indicator lg-lens', dragLeft !== null && 'is-dragging')}
        style={{ width: `${box.width}px`, transform: `translateX(${dragLeft ?? box.left}px) scale(${active ? 1.12 : 1})` }}
      >
        <span className="lg-lens__cover" />
      </span>
      {items.map((item, i) => (
        <button
          key={item.value}
          ref={(b) => {
            buttons.current[i] = b
          }}
          type="button"
          role="radio"
          className={cx('lg-segmented__item', i === index && 'is-selected')}
          aria-checked={i === index}
          tabIndex={i === index ? 0 : -1}
          disabled={disabled}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
