import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { clearMatches, findRanges, paintMatches, revealRange, type FindOptions } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconChevronDown, IconChevronUp, IconClear, IconPencil, IconSearchMenu, IconXmark } from '../icons'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassMenu, type MenuItem } from './GlassMenu'

export interface FindReplaceEvent {
  query: string
  replacement: string
  /** The match to replace, from 0, or null for every match. */
  index: number | null
  options: FindOptions
}

export interface GlassFindBarProps {
  /** The element whose text it finds. */
  target?: HTMLElement | null
  /** The query. */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  replacement?: string
  defaultReplacement?: string
  onReplacementChange?: (value: string) => void
  /** The replace field shows. */
  replacing?: boolean
  defaultReplacing?: boolean
  onReplacingChange?: (replacing: boolean) => void
  options?: FindOptions
  defaultOptions?: FindOptions
  onOptionsChange?: (options: FindOptions) => void
  /** Adds Find and Replace to the options menu. */
  replaceable?: boolean
  /** Replace or Replace All. Change your text here, for example with `replaceInText`. */
  onReplace?: (event: FindReplaceEvent) => void
  /** The number of matches or the current match changed. `current` is from 0, or -1 with no match. */
  onMatchesChange?: (count: number, current: number) => void
  /** The placeholder and the accessible name of the find field. */
  placeholder?: string
  /** The placeholder and the accessible name of the replace field. */
  replacePlaceholder?: string
  /** The text of the Replace button. */
  replaceLabel?: string
  label?: string
  className?: string
  ref?: Ref<GlassFindBarHandle>
}

export interface GlassFindBarHandle {
  next: () => void
  previous: () => void
  focus: () => void
}

const NO_OPTIONS: FindOptions = {}

/**
 * The find navigator, as on a text view: a glass bar with a find field, the
 * match count, previous and next buttons and a Done button. With
 * `replaceable`, the options menu turns on a replace field.
 *
 * It finds the text in `target` and highlights the matches (CSS Custom
 * Highlight API). The component does not change your text: on Replace it
 * calls `onReplace`, and you change the text. Put it in the `chrome` of a
 * GlassSurface: it sits on the bottom edge.
 */
export function GlassFindBar({
    target = null,
    value,
    defaultValue = '',
    onChange,
    open,
    defaultOpen = false,
    onOpenChange,
    replacement,
    defaultReplacement = '',
    onReplacementChange,
    replacing,
    defaultReplacing = false,
    onReplacingChange,
    options,
    defaultOptions = NO_OPTIONS,
    onOptionsChange,
    replaceable = false,
    onReplace,
    onMatchesChange,
    placeholder = 'Find',
    replacePlaceholder = 'Replace',
    replaceLabel = 'Replace',
    label,
    className,
    ref,
}: GlassFindBarProps) {
  const [query, setQuery] = useControllable(value, defaultValue, onChange)
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [repl, setRepl] = useControllable(replacement, defaultReplacement, onReplacementChange)
  const [isReplacing, setReplacing] = useControllable(replacing, defaultReplacing, onReplacingChange)
  const [opts, setOpts] = useControllable(options, defaultOptions, onOptionsChange)
  const showReplace = isReplacing && replaceable

  const p = usePresence<HTMLDivElement>(isOpen, 'lg-findbar')
  const closeGlass = useGlass({ material: 'regular' })
  const panelGlass = useGlass({ material: 'regular' })
  const input = useRef<HTMLInputElement | null>(null)

  const ranges = useRef<Range[]>([])
  const [count, setCount] = useState(0)
  const [current, setCurrent] = useState(-1)
  const cur = useRef(-1)
  /** This bar's highlights: other find bars keep theirs. */
  const owner = useRef({}).current
  /** The last single replace, until the text changes: the match number and the count before it. */
  const replaced = useRef<{ index: number; count: number } | null>(null)
  const onMatches = useRef(onMatchesChange)
  onMatches.current = onMatchesChange
  const reported = useRef(false)
  useEffect(() => {
    // As in Vue: only changes, not the empty start.
    if (!reported.current && count === 0 && current === -1) return
    reported.current = true
    onMatches.current?.(count, current)
  }, [count, current])

  const paint = () => {
    if (ranges.current.length) paintMatches(ranges.current, cur.current, owner)
    else clearMatches(owner)
  }
  const setCur = (i: number) => {
    cur.current = i
    setCurrent(i)
  }
  /** Finds again. `keep` keeps the current match number, as after a replace. */
  const search = (keep: boolean) => {
    const r = isOpen && target ? findRanges(target, query, opts) : []
    ranges.current = r
    const n = r.length
    let i = keep && cur.current >= 0 ? cur.current : 0
    // After a replace, go to the match after the new text. The new text can hold
    // the query too ("lemon" to "lemons"): it adds n - count + 1 matches there.
    const done = replaced.current
    if (keep && done) i = done.index + Math.max(0, n - done.count + 1)
    replaced.current = null
    setCount(n)
    setCur(!n ? -1 : i % n)
    paint()
  }
  const go = (step: number) => {
    const n = ranges.current.length
    if (!n) return
    setCur((cur.current + step + n) % n)
    paint()
    revealRange(ranges.current[cur.current])
  }
  const latest = useRef(search)
  latest.current = search

  const optsKey = `${!!opts.caseSensitive}|${!!opts.wholeWords}`
  useEffect(() => {
    latest.current(false)
    const r = ranges.current[cur.current]
    if (r) revealRange(r)
  }, [query, optsKey, target, isOpen])

  // Find again when the text changes, such as after a replace.
  useEffect(() => {
    if (!isOpen || !target) return
    let frame = 0
    const mo = new MutationObserver(() => {
      frame ||= requestAnimationFrame(() => {
        frame = 0
        latest.current(true)
      })
    })
    mo.observe(target, { subtree: true, childList: true, characterData: true })
    return () => {
      mo.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [isOpen, target])

  useEffect(() => {
    if (isOpen) requestAnimationFrame(() => input.current?.focus({ preventScroll: true }))
  }, [isOpen])
  useEffect(() => () => clearMatches(owner), [owner])

  useImperativeHandle(ref, () => ({ next: () => go(1), previous: () => go(-1), focus: () => input.current?.focus() }))

  const replace = (index: number | null) => {
    if (!count) return
    replaced.current = index === null ? null : { index, count }
    onReplace?.({ query, replacement: repl, index, options: { ...opts } })
  }

  const menuItems: MenuItem[] = [
    ...(replaceable
      ? [
          { label: 'Find', value: 'find', checked: !showReplace },
          { label: 'Find and Replace', value: 'replace', checked: showReplace },
        ]
      : []),
    { label: 'Match Case', value: 'case', checked: !!opts.caseSensitive, divider: replaceable },
    { label: 'Whole Words', value: 'words', checked: !!opts.wholeWords },
    ...(showReplace ? [{ label: 'Replace All', value: 'all', divider: true, disabled: !count }] : []),
  ]
  const onMenu = (item: MenuItem) => {
    if (item.value === 'find') setReplacing(false)
    else if (item.value === 'replace') setReplacing(true)
    else if (item.value === 'case') setOpts({ ...opts, caseSensitive: !opts.caseSensitive })
    else if (item.value === 'words') setOpts({ ...opts, wholeWords: !opts.wholeWords })
    else if (item.value === 'all') replace(null)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      go(e.shiftKey ? -1 : 1)
    } else if (e.key === 'Escape') setOpen(false)
  }
  const clear = () => {
    setQuery('')
    input.current?.focus()
  }
  if (!p.mounted) return null
  return (
    <div ref={p.ref} className={cx('lg-findbar', p.className, className)} role="search" aria-label={label ?? placeholder}>
      <button ref={closeGlass} type="button" className="lg-glass lg-findbar__close" aria-label="Done" onClick={() => setOpen(false)}>
        <IconXmark />
      </button>
      <div ref={panelGlass} className="lg-glass lg-findbar__panel">
        <div className="lg-findbar__row">
          <div className="lg-findbar__field">
            <GlassMenu
              items={menuItems}
              placement="top"
              label="Find options"
              onSelect={onMenu}
              trigger={
                <button type="button" className="lg-findbar__options" aria-label="Find options">
                  <IconSearchMenu />
                </button>
              }
            />
            <input
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="lg-findbar__input"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              placeholder={placeholder}
              aria-label={placeholder}
              onKeyDown={onKey}
            />
            {query && (
              <span className="lg-findbar__count" aria-live="polite" aria-label={count ? `${current + 1} of ${count}` : 'No matches'}>
                {count ? `${current + 1}/${count}` : '0/0'}
              </span>
            )}
            {query && (
              <button type="button" className="lg-findbar__clear" aria-label="Clear" onClick={clear}>
                <IconClear />
              </button>
            )}
          </div>
          <div className="lg-findbar__steps">
            <button type="button" aria-label="Previous match" disabled={!count} onClick={() => go(-1)}>
              <IconChevronUp />
            </button>
            <button type="button" aria-label="Next match" disabled={!count} onClick={() => go(1)}>
              <IconChevronDown />
            </button>
          </div>
        </div>
        {showReplace && (
          <div className="lg-findbar__row">
            <label className="lg-findbar__field">
              <IconPencil className="lg-findbar__icon" />
              <input
                value={repl}
                onChange={(e) => setRepl(e.target.value)}
                className="lg-findbar__input"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={replacePlaceholder}
                aria-label={replacePlaceholder}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  replace(current)
                }}
              />
            </label>
            <button type="button" className="lg-findbar__replace" disabled={!count} onClick={() => replace(current)}>
              {replaceLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
