import { useEffect, useId, useRef, useState, type ComponentType, type KeyboardEvent } from 'react'
import { bindCombobox, holdPageScroll, matchShortcut, scrimDim, spotlightMatch, spotlightSections, syncCombobox } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { IconClear, IconSearch } from '../icons'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

/** One result in GlassSpotlight. */
export interface SpotlightItem {
  label: string
  /** A key for the item. Defaults to the label. */
  value?: string
  /** A second line in smaller grey text. */
  detail?: string
  icon?: ComponentType<{ className?: string }>
  /** The title of the group the item shows in, such as "Apps" or "Settings". */
  section?: string
  /** More words that find the item. */
  keywords?: string[]
}

export interface GlassSpotlightProps {
  items: SpotlightItem[]
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  query?: string
  defaultQuery?: string
  onQueryChange?: (query: string) => void
  /** A result was chosen. The panel then closes. */
  onSelect?: (item: SpotlightItem) => void
  placeholder?: string
  /** The accessible name of the panel. */
  label?: string
  /** A key that opens and closes the panel, such as "mod+k". */
  shortcut?: string
  /** Decides if an item matches the query. Null shows `items` as they are. */
  filter?: ((item: SpotlightItem, query: string) => boolean) | null
  /** The text when no item matches. */
  emptyText?: string
}

/**
 * A Spotlight search panel: a glass field at the top of the screen with the
 * results under it, in sections. Arrow Down / Up move through the results,
 * Return chooses one, Escape clears the text and then closes the panel.
 * With `shortcut`, such as "mod+k" (⌘K, or Ctrl+K off Apple devices), the
 * key opens and closes the panel.
 *
 * The panel filters `items` with the query. Set `filter` to null to filter
 * them yourself, for example from a server, with `query` and `onQueryChange`.
 */
export function GlassSpotlight({
  items,
  open,
  defaultOpen = false,
  onOpenChange,
  query,
  defaultQuery = '',
  onQueryChange,
  onSelect,
  placeholder = 'Search',
  label = 'Search',
  shortcut,
  filter = spotlightMatch,
  emptyText = 'No Results',
}: GlassSpotlightProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [text, setText] = useControllable(query, defaultQuery, onQueryChange)
  const results = filter ? items.filter((it) => filter(it, text)) : items
  const sections = spotlightSections(results)
  const hasIcons = results.some((it) => it.icon)

  const id = useId()
  const optionId = (i: number) => `${id}-${i}`
  const listId = `${id}-list`
  // The first result is active, as in Spotlight: Return opens it.
  const [active, setActive] = useState(results.length ? 0 : -1)
  const resultKey = results.map((r) => r.value ?? r.label).join('\n')
  const [prevKey, setPrevKey] = useState(resultKey)
  if (prevKey !== resultKey) {
    setPrevKey(resultKey)
    setActive(results.length ? 0 : -1)
  }

  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const panel = usePresence<HTMLDivElement>(isOpen, 'lg-grow')
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))
  const panelRefs = useMergeRefs<HTMLDivElement>(panel.ref, glass)
  const [input, setInput] = useState<HTMLInputElement | null>(null)

  // The latest state, for the combobox handlers bound once per field.
  const latest = useRef({ results, active, setOpen, onSelect })
  latest.current = { results, active, setOpen, onSelect }
  const choose = (i: number) => {
    const it = latest.current.results[i]
    if (!it) return
    latest.current.onSelect?.(it)
    latest.current.setOpen(false)
  }
  useEffect(() => {
    if (!input) return
    return bindCombobox(input, listId, {
      count: () => latest.current.results.length,
      active: () => latest.current.active,
      setActive,
      choose,
      dismiss: () => false,
    })
    // `choose` reads the latest state from the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, listId])
  useEffect(() => {
    if (input) syncCombobox(input, results.length > 0, active >= 0 ? optionId(active) : null)
  })
  useEffect(() => {
    if (active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' })
    // optionId depends on id only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  // Open: focus the field and keep the page still; close: give the focus back.
  const back = useRef<HTMLElement | null>(null)
  useIsoLayoutEffect(() => {
    if (isOpen) {
      back.current = document.activeElement as HTMLElement | null
      input?.focus({ preventScroll: true })
      input?.select()
      return
    }
    const b = back.current
    back.current = null
    const a = document.activeElement
    // The panel stays during its leave transition: the focus can still be in it.
    if (b?.isConnected && (!a || a === document.body || panel.ref.current?.contains(a))) b.focus({ preventScroll: true })
    // Only when the panel opens or closes, or the field mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, input])
  useEffect(() => (isOpen ? holdPageScroll(() => [panel.ref.current]) : undefined), [isOpen, panel.ref])

  // The shortcut key.
  const toggle = useRef(() => {})
  toggle.current = () => setOpen(!isOpen)
  useEffect(() => {
    if (!shortcut) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!matchShortcut(e, shortcut)) return
      e.preventDefault()
      toggle.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shortcut])

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
    e.preventDefault()
    if (text) setText('')
    else setOpen(false)
  }

  return (
    <Layer>
      {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim lg-scrim--spotlight', scrim.className)} onClick={() => setOpen(false)} />}
      {panel.mounted && (
        <div ref={panelRefs} className={cx('lg-glass lg-spotlight', panel.className)} role="dialog" aria-modal="true" aria-label={label} onKeyDown={key}>
          <div className="lg-spotlight__field">
            <IconSearch className="lg-spotlight__icon" />
            <input
              ref={setInput}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="lg-spotlight__input"
              type="text"
              enterKeyHint="go"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={placeholder}
              aria-label={label}
            />
            {text && (
              <button type="button" className="lg-spotlight__clear" aria-label="Clear text" onMouseDown={(e) => e.preventDefault()} onClick={() => setText('')}>
                <IconClear />
              </button>
            )}
          </div>
          {results.length ? (
            <div id={listId} className={cx('lg-spotlight__results', hasIcons && 'has-icons')} role="listbox" aria-label={label}>
              {sections.map((s) => (
                <div key={s.title} className="lg-spotlight__section" role="group" aria-label={s.title || undefined}>
                  {s.title && (
                    <div className="lg-spotlight__title" aria-hidden="true">
                      {s.title}
                    </div>
                  )}
                  {s.items.map(({ item, index }) => {
                    const Icon = item.icon
                    return (
                      <div
                        key={item.value ?? item.label}
                        id={optionId(index)}
                        className={cx('lg-spotlight__item', index === active && 'is-active')}
                        role="option"
                        aria-selected={index === active}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseMove={() => setActive(index)}
                        onClick={() => choose(index)}
                      >
                        {hasIcons && (
                          <span className="lg-spotlight__item-icon" aria-hidden="true">
                            {Icon && <Icon />}
                          </span>
                        )}
                        <span className="lg-spotlight__text">
                          <span className="lg-spotlight__label">{item.label}</span>
                          {item.detail && <span className="lg-spotlight__detail">{item.detail}</span>}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          ) : (
            text && (
              <p className="lg-spotlight__empty" role="status">
                {emptyText}
              </p>
            )
          )}
        </div>
      )}
    </Layer>
  )
}
