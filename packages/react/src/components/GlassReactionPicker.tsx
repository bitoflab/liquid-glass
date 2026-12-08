import { useEffect, useMemo, useRef, useState } from 'react'
import { REACTION_LABELS, focusBack, reactionItems, type Placement, type ReactionItem, type ReactionLabels } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useMergeRefs } from '../hooks'
import { Layer, renderTrigger, type TriggerSlot } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { ReactionBar, type ReactionBarHandle } from './ReactionBar'

export interface GlassReactionPickerProps {
  /** The reactions: emoji, or `{ value, label }`. Default: the six Tapback reactions. */
  items?: (string | ReactionItem)[]
  /** Shows a button for more emoji at the end. It fires `onMore`. */
  more?: boolean
  labels?: Partial<ReactionLabels>
  placement?: Placement
  /** The control that opens it. A function gets `{ open, toggle }`. */
  trigger?: TriggerSlot
  /** An element to open at, in place of `trigger`. */
  anchor?: HTMLElement | null
  /** The chosen reaction, or null. */
  value?: string | null
  defaultValue?: string | null
  onChange?: (value: string | null) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** A reaction was chosen (its value), or taken away (null). */
  onSelect?: (value: string | null) => void
  /** The more button was pressed. */
  onMore?: () => void
}

/**
 * The Tapback bar of Messages: a glass row of emoji reactions that opens over
 * its trigger. A press on a reaction chooses it; a press on the chosen one
 * takes it away. The bar then closes. Arrow Left / Right move along the bar.
 * To show the reactions with a context menu on a long press, use the
 * `reactions` prop of GlassContextMenu.
 */
export function GlassReactionPicker({
  items,
  more = true,
  labels,
  placement = 'top',
  trigger,
  anchor = null,
  value,
  defaultValue = null,
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  onMore,
}: GlassReactionPickerProps) {
  const [current, setCurrent] = useControllable<string | null>(value, defaultValue, onChange)
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const list = useMemo(() => reactionItems(items), [items])
  const text: ReactionLabels = { ...REACTION_LABELS, ...labels }
  const { overlay } = useSurface()
  const anchorEl = useRef<HTMLSpanElement | null>(null)
  const anchorProp = useRef(anchor)
  anchorProp.current = anchor
  const target = useMemo(() => ({ get current(): HTMLElement | null { return anchorProp.current ?? anchorEl.current } }), [])
  const bar = useRef<ReactionBarHandle | null>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-grow', { onAfterEnter: () => bar.current?.focus() })
  const refs = useMergeRefs<HTMLDivElement>(p.ref, setPanel)
  const { style } = useAnchored(isOpen, () => setOpen(false), target, panel, overlay, placement, 10)
  const toggle = () => setOpen(!isOpen)

  const closeTimer = useRef(0)
  useEffect(() => () => clearTimeout(closeTimer.current), [])
  function choose(v: string) {
    const next = current === v ? null : v
    setCurrent(next)
    onSelect?.(next)
    // The chosen emoji pops, then the bar closes.
    clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      setOpen(false)
      focusBack(target.current)
    }, 250)
  }

  return (
    <>
      {(!anchor || trigger) && (
        <span ref={anchorEl} className="lg-anchor" onClick={toggle}>
          {renderTrigger(trigger, isOpen, toggle)}
        </span>
      )}
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div ref={refs} className={cx('lg-reactpop', p.className)} style={style}>
            <ReactionBar
              ref={bar}
              items={list}
              selected={current}
              labels={text}
              more={more}
              onSelect={choose}
              onMore={() => {
                onMore?.()
                setOpen(false)
              }}
            />
          </div>
        )}
      </Layer>
    </>
  )
}
