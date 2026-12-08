import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { anchor, bindCombobox, resolveInput, suggestionAnchor, syncCombobox, type FieldTarget } from '@bitoflab/liquid-glass-core'
import { useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

/** One completion in a search suggestion list. */
export interface SearchSuggestion {
  label: string
  /** A key for the item. Defaults to the label. */
  value?: string
  /** A second line in smaller grey text. */
  detail?: string
  icon?: ComponentType<{ className?: string }>
}

export interface GlassSearchSuggestionsProps {
  items: SearchSuggestion[]
  /** The search field: a CSS selector, the input, or a container such as a `GlassSearchField`. */
  target?: FieldTarget
  placement?: 'inline' | 'popover'
  /** The accessible name of the list. */
  label?: string
  onSelect?: (item: SearchSuggestion) => void
  className?: string
}

/**
 * Completions for a search field, as `.searchSuggestions` in SwiftUI.
 * `inline` is a plain list, as on iPhone: show it in place of the content while the user types.
 * `popover` is a glass panel under the field, as on iPad and Mac: it shows while the field has focus.
 * With `target`, the field gets the combobox keys: Arrow Down and Arrow Up, Enter, Escape.
 * The component does not filter the items or change the query: do that in `onSelect`.
 */
export function GlassSearchSuggestions({ items, target, placement = 'inline', label = 'Suggestions', onSelect, className }: GlassSearchSuggestionsProps) {
  const id = useId()
  const optionId = (i: number) => `${id}-${i}`
  const popover = placement === 'popover'
  const [active, setActive] = useState(-1)
  /** Popover only: the field has focus, and Escape or a choice has not hidden the list since the last input. */
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [input, setInput] = useState<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const shown = items.length > 0 && (!popover || (focused && !dismissed))
  const hasIcons = items.some((it) => it.icon)

  // New items: no option is active.
  const [prevItems, setPrevItems] = useState(items)
  if (prevItems !== items) {
    setPrevItems(items)
    setActive(-1)
  }

  const latest = useRef({ items, shown, active, popover, onSelect })
  latest.current = { items, shown, active, popover, onSelect }
  function choose(i: number) {
    const { items, popover, onSelect } = latest.current
    const it = items[i]
    if (!it) return
    setActive(-1)
    if (popover) setDismissed(true)
    onSelect?.(it)
  }

  // The combobox on the target field.
  useEffect(() => {
    const el = target ? resolveInput(target) : null
    setInput(el)
    if (!el) return
    const off = bindCombobox(el, id, {
      count: () => (latest.current.shown ? latest.current.items.length : 0),
      active: () => latest.current.active,
      setActive,
      choose,
      dismiss: () => {
        const { active, popover, shown } = latest.current
        setActive(-1)
        if (popover) setDismissed(true)
        return active >= 0 || (popover && shown)
      },
    })
    const onFocus = () => {
      setFocused(true)
      setDismissed(false)
    }
    const onBlur = () => setFocused(false)
    const onInput = () => setDismissed(false)
    el.addEventListener('focus', onFocus)
    el.addEventListener('blur', onBlur)
    el.addEventListener('input', onInput)
    setFocused(document.activeElement === el)
    return () => {
      off()
      el.removeEventListener('focus', onFocus)
      el.removeEventListener('blur', onBlur)
      el.removeEventListener('input', onInput)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, id])
  useEffect(() => {
    if (input) syncCombobox(input, shown, active >= 0 ? optionId(active) : null)
  })
  // Keep the active option in view.
  useEffect(() => {
    if (active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  // Popover: a glass panel as wide as the field, under it (or over it near the bottom).
  const p = usePresence<HTMLUListElement>(popover && shown, 'lg-grow')
  const glass = useGlass({ material: 'thick' })
  const panel = useRef<HTMLUListElement | null>(null)
  const panelRefs = useMergeRefs<HTMLUListElement>(glass, p.ref, panel)
  const [place, setPlace] = useState<CSSProperties>({})
  useLayoutEffect(() => {
    if (!popover || !shown || !input) return
    let frame = 0
    const measure = () => {
      frame = 0
      const el = panel.current
      const layer = el?.parentElement
      if (!el || !layer) return
      const a = suggestionAnchor(input)
      const width = Math.max(240, a.getBoundingClientRect().width)
      const r = anchor(a, layer, { width, height: el.offsetHeight }, 'auto', 8)
      setPlace({ left: r.left, top: r.top, width, transformOrigin: `${r.originX}px ${r.originY}px` })
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    addEventListener('resize', queue)
    addEventListener('scroll', queue, true)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', queue)
      removeEventListener('scroll', queue, true)
    }
  }, [popover, shown, input, items.length])

  const options = items.map((it, i) => (
    <li
      key={it.value ?? it.label}
      id={optionId(i)}
      className={cx('lg-suggest__item', i === active && 'is-active')}
      role="option"
      aria-selected={i === active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => choose(i)}
    >
      {hasIcons && (
        <span className="lg-suggest__icon" aria-hidden="true">
          {it.icon && <it.icon />}
        </span>
      )}
      <span className="lg-suggest__text">
        <span className="lg-suggest__label">{it.label}</span>
        {it.detail && <span className="lg-suggest__detail">{it.detail}</span>}
      </span>
    </li>
  ))

  if (!popover)
    return shown ? (
      <ul id={id} className={cx('lg-suggest lg-suggest--inline', hasIcons && 'has-icons', className)} role="listbox" aria-label={label}>
        {options}
      </ul>
    ) : null
  return (
    <Layer className="lg-layer--passive">
      {p.mounted && (
        <ul
          ref={panelRefs}
          id={id}
          className={cx('lg-glass lg-suggest lg-suggest--popover', hasIcons && 'has-icons', p.className, className)}
          style={place}
          role="listbox"
          aria-label={label}
        >
          {options}
        </ul>
      )}
    </Layer>
  )
}
