import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from 'react'
import { fitReactions, reactionKey, type ReactionItem, type ReactionLabels } from '@bitoflab/liquid-glass-core'
import { useGlass, useMergeRefs } from '../hooks'
import { IconFaceSmile } from '../icons'
import { cx } from '../util'

export interface ReactionBarHandle {
  el: HTMLDivElement | null
  /** Focuses the chosen reaction, else the first one. */
  focus: () => void
}

interface ReactionBarProps {
  items: ReactionItem[]
  /** The value of the chosen reaction, or null. */
  selected: string | null
  labels: ReactionLabels
  /** Shows the button for more emoji. */
  more: boolean
  /** The scrim colour under the bar, for the glass. */
  dim?: () => string | null
  onSelect: (value: string) => void
  onMore: () => void
  ref?: Ref<ReactionBarHandle>
}

/** The glass bar of Tapback reactions. Used by GlassReactionPicker and GlassContextMenu. Not exported. */
export function ReactionBar({ items, selected, labels, more, dim, onSelect, onMore, ref }: ReactionBarProps) {
  const bar = useRef<HTMLDivElement | null>(null)
  const latest = useRef(dim)
  latest.current = dim
  const glass = useGlass(() => ({ material: 'regular', dim: latest.current?.() ?? null }))
  const refs = useMergeRefs<HTMLDivElement>(bar, glass)
  // Before the parent places the bar: a bar too wide for the layer gets smaller buttons.
  useLayoutEffect(() => {
    if (bar.current) fitReactions(bar.current)
  }, [])
  useImperativeHandle(
    ref,
    () => ({
      get el() {
        return bar.current
      },
      focus() {
        const b = bar.current
        ;(b?.querySelector<HTMLElement>('.lg-reactions__item.is-selected') ?? b?.querySelector<HTMLElement>('.lg-reactions__item'))?.focus({ preventScroll: true })
      },
    }),
    [],
  )

  // The chosen emoji pops.
  const [chosen, setChosen] = useState<string | null>(null)
  const popTimer = useRef(0)
  useEffect(() => () => clearTimeout(popTimer.current), [])
  const choose = (value: string) => {
    setChosen(value)
    clearTimeout(popTimer.current)
    popTimer.current = window.setTimeout(() => setChosen(null), 400)
    onSelect(value)
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (bar.current && reactionKey(bar.current, e.key)) e.preventDefault()
  }

  return (
    <div ref={refs} className="lg-glass lg-reactions" role="toolbar" aria-label={labels.reactions} onKeyDown={key}>
      {items.map((r, i) => (
        <button
          key={r.value}
          type="button"
          className={cx('lg-reactions__item', r.value === selected && 'is-selected', r.value === chosen && 'is-chosen')}
          style={{ '--i': i } as CSSProperties}
          aria-label={r.label ?? r.value}
          aria-pressed={r.value === selected}
          onClick={() => choose(r.value)}
        >
          {r.value}
        </button>
      ))}
      {more && (
        <button type="button" className="lg-reactions__item lg-reactions__more" style={{ '--i': items.length } as CSSProperties} aria-label={labels.more} onClick={onMore}>
          <IconFaceSmile />
        </button>
      )}
    </div>
  )
}
