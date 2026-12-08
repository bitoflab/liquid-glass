import { useEffect, useRef, type ComponentType, type HTMLAttributes, type KeyboardEvent, type Ref } from 'react'
import { filterKey, wake } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface FilterItem {
  value: string | number
  label: string
  /** With an icon, a chip shows its label only while it is chosen. */
  icon?: ComponentType<{ className?: string }>
  /** The colour of the chosen chip. Default: the `tint` prop. */
  tint?: string
}

export interface GlassFilterBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  items: FilterItem[]
  value?: string | number
  defaultValue?: string | number
  onChange?: (value: string | number) => void
  /** The accessible name of the row. */
  label?: string
  /** The colour of the chosen chip. */
  tint?: string
  ref?: Ref<HTMLDivElement>
}

function FilterChip({ item, selected, tint, tabIndex, onClick }: { item: FilterItem; selected: boolean; tint: string; tabIndex: number; onClick: () => void }) {
  const glass = useGlass(() => (selected ? { material: 'tinted', tint } : { material: 'regular' }))
  const Icon = item.icon
  return (
    <button
      ref={glass}
      type="button"
      role="radio"
      className={cx('lg-glass lg-filterbar__chip lg-interactive', selected && 'is-selected', Icon && 'has-icon')}
      aria-checked={selected}
      tabIndex={tabIndex}
      onClick={onClick}
    >
      {Icon && <Icon className="lg-filterbar__icon" />}
      <span className="lg-filterbar__label">
        <span>{item.label}</span>
      </span>
    </button>
  )
}

/**
 * A row of glass chips that filter a list, as the categories of Mail on
 * iOS: the chosen chip is tinted and shows its label; the other chips show
 * only their icon. Chips without an icon always show the label. The row
 * scrolls when it is wider than its box.
 *
 * Arrow Left / Right, Home and End choose a chip.
 */
export function GlassFilterBar({ items, value, defaultValue, onChange, label, tint = '#0a84ff', className, ref, onKeyDown, ...rest }: GlassFilterBarProps) {
  const [current, set] = useControllable<string | number | undefined>(value, defaultValue, onChange as (v: string | number | undefined) => void)
  const root = useRef<HTMLDivElement | null>(null)
  const refs = useMergeRefs<HTMLDivElement>(root, ref)
  const chips = () => [...(root.current?.querySelectorAll<HTMLElement>('.lg-filterbar__chip') ?? [])]

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    // The chips change width: keep the glass drawing, and show the chosen chip.
    wake(600)
    root.current?.querySelector<HTMLElement>('.lg-filterbar__chip.is-selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [current])

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e)
    const i = filterKey(chips(), items.findIndex((x) => x.value === current), e.key, getComputedStyle(e.currentTarget).direction === 'rtl')
    if (i < 0) return
    e.preventDefault()
    set(items[i].value)
    requestAnimationFrame(() => chips()[i]?.focus())
  }
  const none = !items.some((x) => x.value === current)

  return (
    <div ref={refs} className={cx('lg-filterbar', className)} role="radiogroup" aria-label={label} onKeyDown={key} {...rest}>
      {items.map((item, i) => (
        <FilterChip
          key={item.value}
          item={item}
          selected={item.value === current}
          tint={item.tint ?? tint}
          tabIndex={item.value === current || (i === 0 && none) ? 0 : -1}
          onClick={() => set(item.value)}
        />
      ))}
    </div>
  )
}
