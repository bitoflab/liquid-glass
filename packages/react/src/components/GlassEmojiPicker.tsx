import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type Ref } from 'react'
import {
  EMOJI_CATEGORIES,
  EMOJI_FREQUENT,
  addRecent,
  baseEmoji,
  deleteEmoji,
  emojiGridKey,
  emojiItem,
  emojiLabels,
  emojiSectionAt,
  holdGesture,
  insertText,
  keyboardField,
  scrollToEmojiSection,
  searchEmoji,
  watchFieldFocus,
  withTone,
  type EmojiCategoryId,
  type EmojiItem,
  type EmojiLabelsPatch,
  type FieldTarget,
  type HoldGesture,
} from '@bitoflab/liquid-glass-core'
import { useGlass, useMergeRefs } from '../hooks'
import { IconBasketball, IconBear, IconCar, IconClear, IconClock, IconDeleteLeft, IconFaceSmile, IconFlag, IconForkKnife, IconLightbulb, IconMusic, IconSearch } from '../icons'
import { cx } from '../util'

export interface GlassEmojiPickerHandle {
  /** Puts the focus in the search field. */
  focusSearch(): void
}

export interface GlassEmojiPickerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** The field to type into: a field, a CSS selector, or an element that holds fields. Without it, the picker only fires events. */
  target?: FieldTarget
  /** The scroll direction of the grid. `horizontal` is the iOS keyboard. */
  orientation?: 'horizontal' | 'vertical'
  /** The recent emoji, newest first. Each choice adds to it. The Frequently Used category shows it. */
  recent?: string[]
  defaultRecent?: string[]
  onRecentChange?: (recent: string[]) => void
  /** The number of emoji that `recent` keeps. */
  recentLimit?: number
  /** Shows the search field. */
  search?: boolean
  /** Shows the ABC key and the delete key at the ends of the category bar. */
  keys?: boolean
  labels?: EmojiLabelsPatch
  /** An emoji was chosen, in its skin tone. */
  onSelect?: (emoji: string) => void
  /** The delete key was pressed. */
  onDelete?: () => void
  /** The ABC key was pressed: show the letters again. */
  onSwitcher?: () => void
  ref?: Ref<GlassEmojiPickerHandle>
}

const ICONS: Record<EmojiCategoryId, ComponentType> = {
  frequent: IconClock,
  people: IconFaceSmile,
  nature: IconBear,
  food: IconForkKnife,
  activity: IconBasketball,
  travel: IconCar,
  objects: IconLightbulb,
  symbols: IconMusic,
  flags: IconFlag,
}
const CATEGORY_IDS: EmojiCategoryId[] = ['frequent', ...EMOJI_CATEGORIES.map((c) => c.id)]
const NO_RECENT: string[] = []
const SCROLL_END = typeof window !== 'undefined' && 'onscrollend' in window

interface Section {
  id: EmojiCategoryId | 'results'
  label: string
  items: EmojiItem[]
}
interface Tones {
  base: string
  key: string
  x: number
  y: number
  /** Opened from the keyboard or a right-click: the focus goes into the pop-up. */
  focus: boolean
}
const keyOf = (s: Section, item: EmojiItem) => `${s.id}:${item.value}`
const itemOf = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.<HTMLElement>('.lg-emoji__item') ?? null

/**
 * The emoji keyboard of iOS 26 on glass: a search field, a grid of emoji by
 * category, and a category bar that follows the scroll. A long press on an
 * emoji with skin tones opens a pop-up with the tones.
 */
export function GlassEmojiPicker({
  target,
  orientation = 'horizontal',
  recent: recentProp,
  defaultRecent = NO_RECENT,
  onRecentChange,
  recentLimit = 30,
  search = true,
  keys = true,
  labels,
  onSelect,
  onDelete,
  onSwitcher,
  className,
  ref,
  ...rest
}: GlassEmojiPickerProps) {
  const text = emojiLabels(labels)
  const [innerRecent, setInnerRecent] = useState(defaultRecent)
  const recent = recentProp ?? innerRecent
  const root = useRef<HTMLDivElement | null>(null)
  const scroller = useRef<HTMLDivElement | null>(null)
  const input = useRef<HTMLInputElement | null>(null)
  const popup = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'thick' })
  const rootRef = useMergeRefs<HTMLDivElement>(root, glass)
  const popupGlass = useGlass({ material: 'regular' })
  const popupRef = useMergeRefs<HTMLDivElement>(popup, popupGlass)
  // The newest values, for listeners that live longer than one render.
  const latest = useRef({ target, recent, recentLimit, onSelect, onRecentChange, controlled: recentProp !== undefined })
  latest.current = { target, recent, recentLimit, onSelect, onRecentChange, controlled: recentProp !== undefined }

  // ————— Sections —————
  const [query, setQuery] = useState('')
  /** The skin tone that the user chose last, for each emoji. */
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const searching = query.trim() !== ''
  const results = searching ? searchEmoji(query) : []
  const sections: Section[] = searching
    ? results.length
      ? [{ id: 'results', label: text.results, items: results }]
      : []
    : [
        { id: 'frequent', label: text.categories.frequent, items: (recent.length ? recent : EMOJI_FREQUENT).map(emojiItem) },
        ...EMOJI_CATEGORIES.map((c) => ({ id: c.id, label: text.categories[c.id], items: c.items })),
      ]
  /** The emoji that a button shows: in Frequently Used as it was chosen, elsewhere in the last chosen tone. */
  const shown = (s: Section, item: EmojiItem) => (s.id === 'frequent' ? item.value : (chosen[item.value] ?? item.value))

  // One emoji in the grid takes the Tab key; the arrow keys move from it.
  const [focusKey, setFocusKey] = useState('')
  const all = sections.flatMap((s) => s.items.map((i) => keyOf(s, i)))
  const tabKey = all.includes(focusKey) ? focusKey : (all[0] ?? '')

  // ————— Category bar —————
  const [active, setActive] = useState(0)
  const jumping = useRef(false)
  const jumpTimer = useRef(0)
  const pendingJump = useRef(-1)
  const endJump = () => {
    jumping.current = false
    clearTimeout(jumpTimer.current)
  }
  function onScroll() {
    closeTones(!!popup.current?.contains(document.activeElement))
    if (jumping.current) {
      // The jump ends when the scroll stops: at `scrollend`, or after a pause in old browsers.
      clearTimeout(jumpTimer.current)
      jumpTimer.current = window.setTimeout(endJump, SCROLL_END ? 1500 : 150)
      return
    }
    if (searching || !scroller.current) return
    setActive(Math.max(0, emojiSectionAt(scroller.current, orientation)))
  }
  function scrollTo(i: number) {
    const el = scroller.current?.querySelectorAll<HTMLElement>('.lg-emoji__section')[i]
    if (!el || !scroller.current) return
    jumping.current = true
    clearTimeout(jumpTimer.current)
    // The bar keeps the tapped category while the grid scrolls to it.
    jumpTimer.current = window.setTimeout(endJump, 300)
    scrollToEmojiSection(scroller.current, el, orientation)
  }
  function jump(i: number) {
    setActive(i)
    const first = sections[i]?.items[0]
    if (searching) {
      // Scroll after the categories are back.
      pendingJump.current = i
      setQuery('')
      const s = EMOJI_CATEGORIES[i - 1]
      const item = i === 0 ? emojiItem((recent.length ? recent : EMOJI_FREQUENT)[0]) : s?.items[0]
      if (item) setFocusKey(`${CATEGORY_IDS[i]}:${item.value}`)
      return
    }
    if (first) setFocusKey(keyOf(sections[i], first))
    scrollTo(i)
  }
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ left: 0, top: 0 })
    if (!searching && pendingJump.current >= 0) {
      scrollTo(pendingJump.current)
      pendingJump.current = -1
    }
  }, [searching])
  useEffect(() => {
    const el = scroller.current
    el?.addEventListener('scrollend', endJump)
    return () => {
      el?.removeEventListener('scrollend', endJump)
      clearTimeout(jumpTimer.current)
    }
  }, [])

  // ————— Typing into the field —————
  /** The focused field in `target`. It stays while the focus is in the picker. */
  const focused = useRef<HTMLElement | null>(null)
  useEffect(
    () =>
      watchFieldFocus(
        () => latest.current.target,
        () => root.current,
        (f) => (focused.current = f),
      ),
    [],
  )
  const field = () => keyboardField(latest.current.target, focused.current)

  function choose(value: string) {
    const l = latest.current
    l.onSelect?.(value)
    const next = addRecent(l.recent, value, l.recentLimit)
    latest.current.recent = next
    if (!l.controlled) setInnerRecent(next)
    l.onRecentChange?.(next)
    const f = field()
    if (f) insertText(f, value)
  }
  function remove() {
    const f = field()
    if (f) deleteEmoji(f)
    onDelete?.()
  }

  // ————— Presses —————
  const [pressed, setPressed] = useState<string | null>(null)
  const holdItem = useRef<HTMLElement | null>(null)
  const hold = useRef<HoldGesture | null>(null)
  hold.current ??= holdGesture(() => holdItem.current && openTones(holdItem.current, true))
  useEffect(() => () => hold.current?.end(), [])
  function down(e: ReactPointerEvent<HTMLDivElement>) {
    const b = itemOf(e.target)
    if (!b || e.button !== 0) return
    setPressed(b.dataset.key ?? null)
    holdItem.current = b.classList.contains('has-tones') ? b : null
    if (holdItem.current) hold.current!.down(e.nativeEvent)
  }
  function end() {
    hold.current!.end()
    setPressed(null)
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    const b = itemOf(e.target)
    if (!b || hold.current!.consumed()) return
    setFocusKey(b.dataset.key ?? '')
    choose(b.dataset.value ?? '')
  }
  function context(e: MouseEvent<HTMLDivElement>) {
    const b = itemOf(e.target)
    if (!b?.classList.contains('has-tones')) return
    e.preventDefault()
    if (tonesRef.current?.key !== b.dataset.key) openTones(b, false)
  }
  function gridKey(e: KeyboardEvent<HTMLDivElement>) {
    const b = itemOf(e.target)
    if (!b || !scroller.current) return
    const next = emojiGridKey(scroller.current, b, e.key)
    if (!next) return
    e.preventDefault()
    setFocusKey(next.dataset.key ?? '')
    next.focus()
  }
  function searchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape' && query) {
      e.preventDefault()
      setQuery('')
    }
  }
  function clearSearch() {
    setQuery('')
    input.current?.focus()
  }
  useImperativeHandle(ref, () => ({ focusSearch: () => input.current?.focus() }))

  // ————— Skin tones —————
  const [tones, setTones] = useState<Tones | null>(null)
  const tonesRef = useRef<Tones | null>(null)
  const [hover, setHover] = useState(-1)
  const opener = useRef<HTMLElement | null>(null)
  const listeners = useRef<{ slide: (e: PointerEvent) => void; release: (e: PointerEvent) => void; outside: (e: Event) => void } | null>(null)

  const toneAt = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.lg-emoji__tone')
    return el && popup.current?.contains(el) ? Number(el.dataset.tone) : -1
  }
  listeners.current ??= {
    // After a long press, the finger slides to a tone and lets go to choose it.
    slide: (e) => {
      const t = toneAt(e)
      if (t >= 0) setHover(t)
    },
    release: (e) => {
      stopSlide()
      const t = toneAt(e)
      if (t >= 0) pickTone(t)
    },
    outside: (e) => {
      if (!popup.current?.contains(e.target as Node)) closeTones()
    },
  }
  function stopSlide() {
    window.removeEventListener('pointermove', listeners.current!.slide)
    window.removeEventListener('pointerup', listeners.current!.release)
  }
  function openTones(b: HTMLElement, sliding: boolean) {
    const r = b.getBoundingClientRect()
    const box = root.current!.getBoundingClientRect()
    const base = baseEmoji(b.dataset.value ?? '')
    opener.current = b
    setPressed(null)
    const t: Tones = { base, key: b.dataset.key ?? '', x: r.left + r.width / 2 - box.left, y: r.top - box.top, focus: !sliding }
    tonesRef.current = t
    setTones(t)
    const now = b.dataset.value ?? base
    setHover(Math.max(0, [0, 1, 2, 3, 4, 5].findIndex((i) => withTone(base, i) === now)))
    document.addEventListener('pointerdown', listeners.current!.outside, true)
    if (sliding) {
      window.addEventListener('pointermove', listeners.current!.slide)
      window.addEventListener('pointerup', listeners.current!.release)
    }
  }
  // Opened from the keyboard: the focus goes to the current tone.
  useEffect(() => {
    if (tones?.focus) popup.current?.querySelectorAll<HTMLElement>('.lg-emoji__tone')[hover]?.focus()
  }, [tones])
  function closeTones(back = false) {
    const t = tonesRef.current
    if (!t) return
    stopSlide()
    document.removeEventListener('pointerdown', listeners.current!.outside, true)
    tonesRef.current = null
    setTones(null)
    if (back && t.focus) opener.current?.focus()
  }
  useEffect(() => () => closeTones(), [])
  function pickTone(i: number) {
    const t = tonesRef.current
    if (!t) return
    const value = withTone(t.base, i)
    setChosen((c) => ({ ...c, [t.base]: value }))
    closeTones(true)
    choose(value)
  }
  function toneKey(e: KeyboardEvent<HTMLDivElement>) {
    const items = [...(popup.current?.querySelectorAll<HTMLElement>('.lg-emoji__tone') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const rtl = getComputedStyle(popup.current!).direction === 'rtl'
    let to = -1
    if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) to = Math.min(items.length - 1, i + 1)
    else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) to = Math.max(0, i - 1)
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = items.length - 1
    else if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault()
      closeTones(e.key === 'Escape')
      return
    } else return
    e.preventDefault()
    setHover(to)
    items[to]?.focus()
  }

  const keep = (e: MouseEvent) => e.preventDefault()

  return (
    <div {...rest} ref={rootRef} className={cx('lg-glass lg-emoji', `lg-emoji--${orientation}`, searching && 'is-searching', className)} role="group" aria-label={text.picker}>
      {search && (
        <div className="lg-emoji__search">
          <IconSearch className="lg-emoji__search-icon" />
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="lg-emoji__input"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder={text.search}
            aria-label={text.search}
            onKeyDown={searchKey}
          />
          {query && (
            <button type="button" className="lg-emoji__clear" aria-label={text.clear} onMouseDown={keep} onClick={clearSearch}>
              <IconClear />
            </button>
          )}
        </div>
      )}
      <div
        ref={scroller}
        className="lg-emoji__scroll"
        onScroll={onScroll}
        onMouseDown={keep}
        onPointerDown={down}
        onPointerMove={(e) => hold.current!.move(e.nativeEvent)}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={end}
        onClick={click}
        onContextMenu={context}
        onKeyDown={gridKey}
      >
        {sections.map((s) => (
          <div key={s.id} className="lg-emoji__section" role="group" aria-label={s.label}>
            <span className="lg-emoji__title" aria-hidden="true">
              {s.label}
            </span>
            <div className="lg-emoji__grid">
              {s.items.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={cx('lg-emoji__item', item.tones && 'has-tones', pressed === keyOf(s, item) && 'is-pressed')}
                  data-key={keyOf(s, item)}
                  data-value={shown(s, item)}
                  tabIndex={tabKey === keyOf(s, item) ? 0 : -1}
                  aria-label={item.label}
                >
                  {shown(s, item)}
                </button>
              ))}
            </div>
          </div>
        ))}
        {searching && !results.length && <p className="lg-emoji__empty">{text.noResults}</p>}
      </div>
      <div className="lg-emoji__bar" onMouseDown={keep}>
        {keys && (
          <button type="button" className="lg-emoji__key lg-emoji__abc" onClick={() => onSwitcher?.()}>
            {text.abc}
          </button>
        )}
        <div className="lg-emoji__categories" role="group" aria-label={text.categoryBar}>
          {CATEGORY_IDS.map((id, i) => {
            const Icon = ICONS[id]
            const on = !searching && active === i
            return (
              <button key={id} type="button" className={cx('lg-emoji__category', on && 'is-active')} aria-label={text.categories[id]} aria-current={on ? 'true' : undefined} onClick={() => jump(i)}>
                <Icon />
              </button>
            )
          })}
        </div>
        {keys && (
          <button type="button" className="lg-emoji__key lg-emoji__delete" aria-label={text.delete} onClick={remove}>
            <IconDeleteLeft />
          </button>
        )}
      </div>
      {tones && (
        <div
          ref={popupRef}
          className="lg-glass lg-emoji__tones"
          role="group"
          aria-label={text.skinTones}
          style={{ '--lg-emoji-x': `${tones.x}px`, '--lg-emoji-y': `${tones.y}px` } as CSSProperties}
          onMouseDown={keep}
          onKeyDown={toneKey}
        >
          {text.tones.map((name, i) => (
            <button key={i} type="button" className={cx('lg-emoji__tone', hover === i && 'is-hover')} data-tone={i} aria-label={name} onClick={() => pickTone(i)}>
              {withTone(tones.base, i)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
