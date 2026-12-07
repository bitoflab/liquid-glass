import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { useControllable, useIsoLayoutEffect } from '../hooks'
import { cx } from '../util'

export type PickerOption = string | number | { label: string; value: string | number; disabled?: boolean }

export interface GlassPickerProps {
  options: PickerOption[]
  value?: string | number
  defaultValue?: string | number
  onChange?: (value: string | number) => void
  /** Rows on screen, an odd number. */
  rows?: number
  /** Row height, CSS px. */
  rowHeight?: number
  /** Draws the selection band. Turn it off when several wheels share one band. */
  band?: boolean
  label?: string
  disabled?: boolean
  className?: string
}

/**
 * A wheel, as the iOS wheel Picker. Scroll, drag or use the arrow keys.
 * The wheel itself is clear: put it in a GlassPanel for the iOS look.
 */
export function GlassPicker({ options, value, defaultValue, onChange, rows = 5, rowHeight = 34, band = true, label, disabled = false, className }: GlassPickerProps) {
  const [current, set] = useControllable<string | number | undefined>(value, defaultValue, onChange as (v: string | number | undefined) => void)
  const items = options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o, disabled: false }))
  const index = Math.max(0, items.findIndex((i) => i.value === current))
  const wheel = useRef<HTMLDivElement | null>(null)
  const id = useId()
  const height = rows * rowHeight
  const padY = ((rows - 1) / 2) * rowHeight
  const latest = useRef({ items, current, rows, rowHeight, set })
  latest.current = { items, current, rows, rowHeight, set }
  const timers = useRef({ frame: 0, settle: 0 })

  // Bends the rows round a drum: rows away from the centre tilt back and fade.
  function paint() {
    timers.current.frame = 0
    const w = wheel.current
    if (!w) return
    const { rows, rowHeight } = latest.current
    // Row i sits in the band when scrollTop is i rows.
    const radius = (rows / 2) * rowHeight
    w.querySelectorAll<HTMLElement>('.lg-picker__row').forEach((el, i) => {
      const off = (i * rowHeight - w.scrollTop) / rowHeight
      const angle = Math.max(-80, Math.min(80, off * (rowHeight / radius) * 57.3))
      el.style.transform = `rotateX(${-angle}deg)`
      el.style.opacity = String(Math.max(0.12, 1 - Math.abs(off) * 0.28))
    })
  }
  const schedule = () => {
    timers.current.frame ||= requestAnimationFrame(paint)
  }
  function scrollTo(i: number, smooth: boolean) {
    const w = wheel.current
    if (!w) return
    const top = i * latest.current.rowHeight
    if (Math.abs(w.scrollTop - top) > 0.5) w.scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' })
    schedule()
  }
  function snapToValue() {
    const w = wheel.current
    if (!w) return
    const { items, current, rowHeight, set } = latest.current
    let i = Math.round(w.scrollTop / rowHeight)
    i = Math.max(0, Math.min(items.length - 1, i))
    // Skip disabled rows: go to the nearest enabled one.
    for (let d = 0; items[i]?.disabled && d < items.length; d++) {
      const a = i + d
      const b = i - d
      if (items[a] && !items[a].disabled) i = a
      else if (items[b] && !items[b].disabled) i = b
    }
    if (items[i] && items[i].value !== current) set(items[i].value)
    scrollTo(i, true)
  }
  function onScroll() {
    schedule()
    clearTimeout(timers.current.settle)
    timers.current.settle = window.setTimeout(snapToValue, 110)
  }

  const mounted = useRef(false)
  useIsoLayoutEffect(() => {
    scrollTo(index, mounted.current)
    if (!mounted.current) paint()
    mounted.current = true
  }, [index])
  useEffect(
    () => () => {
      cancelAnimationFrame(timers.current.frame)
      clearTimeout(timers.current.settle)
    },
    [],
  )

  function key(e: KeyboardEvent) {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!d || disabled) return
    e.preventDefault()
    let i = index + d
    while (items[i]?.disabled) i += d
    if (items[i]) set(items[i].value)
  }
  function pick(i: number) {
    if (!disabled && !items[i].disabled) set(items[i].value)
  }

  return (
    <div className={cx('lg-picker', disabled && 'is-disabled', className)} style={{ height: `${height}px`, '--lg-row': `${rowHeight}px` } as CSSProperties}>
      {band && <span className="lg-picker__band" aria-hidden="true" />}
      <div
        ref={wheel}
        className="lg-picker__wheel"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={`${id}-${index}`}
        aria-disabled={disabled || undefined}
        style={{ paddingTop: `${padY}px`, paddingBottom: `${padY}px` }}
        onScroll={onScroll}
        onKeyDown={key}
      >
        {items.map((item, i) => (
          <div
            id={`${id}-${i}`}
            key={String(item.value)}
            className={cx('lg-picker__row', i === index && 'is-selected', item.disabled && 'is-disabled')}
            role="option"
            aria-selected={i === index}
            aria-disabled={item.disabled || undefined}
            onClick={() => pick(i)}
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  )
}
