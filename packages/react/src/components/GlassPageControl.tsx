import { useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassPageControlProps {
  count: number
  /** The page index, from 0. */
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  /** Draws the glass capsule behind the dots. */
  background?: boolean
  /** Most dots that show at one time. */
  maxVisible?: number
  disabled?: boolean
  /** Accessible name, such as "Photos". */
  label?: string
  className?: string
}

/**
 * The iOS page dots, in a small glass capsule. Click a dot to go to its page;
 * click beside the current dot to step one page. Arrow keys also step. With
 * many pages only a window of dots shows, and the dots at its ends are smaller.
 */
export function GlassPageControl({ count, value, defaultValue = 0, onChange, background = true, maxVisible = 9, disabled = false, label, className }: GlassPageControlProps) {
  const [page, set] = useControllable(value, defaultValue, onChange)
  const el = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'regular' }, background)
  const refs = useMergeRefs<HTMLDivElement>(el, glass)

  const current = Math.min(Math.max(0, page), Math.max(0, count - 1))
  const n = Math.max(0, count)
  const size = Math.min(n, Math.max(3, maxVisible))
  const start = Math.min(Math.max(0, current - Math.floor(size / 2)), n - size)
  const dots = Array.from({ length: size }, (_, k) => {
    const i = start + k
    return { i, small: (k === 0 && i > 0) || (k === size - 1 && i < n - 1) }
  })

  function go(i: number) {
    if (!disabled) set(Math.min(Math.max(0, i), count - 1))
  }
  function onClick(e: MouseEvent) {
    const dot = (e.target as HTMLElement).closest<HTMLElement>('[data-page]')
    if (dot) return go(Number(dot.dataset.page))
    // Beside the dots: step towards the side that was clicked.
    const active = el.current?.querySelector<HTMLElement>('.is-current')
    if (!active) return
    const r = active.getBoundingClientRect()
    go(current + (e.clientX < r.left + r.width / 2 ? -1 : 1))
  }
  function onKey(e: KeyboardEvent) {
    const step = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 } as Record<string, number>)[e.key]
    if (step) go(current + step)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(count - 1)
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={refs}
      className={cx('lg-pagecontrol', background && 'lg-glass', disabled && 'is-disabled', className)}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label ?? 'Page'}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={current + 1}
      aria-valuetext={`Page ${current + 1} of ${count}`}
      aria-disabled={disabled || undefined}
      onClick={onClick}
      onKeyDown={onKey}
    >
      {dots.map((d) => (
        <span key={d.i} className={cx('lg-pagecontrol__dot', d.i === current && 'is-current', d.small && 'is-small')} data-page={d.i} aria-hidden="true" />
      ))}
    </div>
  )
}
