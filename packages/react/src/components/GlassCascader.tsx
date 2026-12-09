import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent } from 'react'
import {
  CASCADER_LABELS,
  cascaderFields,
  cascaderPath,
  revealInRow,
  rovingKey,
  slideLevel,
  type CascaderFieldNames,
  type CascaderLabels,
  type CascaderOption,
  type CascaderValue,
} from '@bitoflab/liquid-glass-core'
import { GlassButton } from './GlassButton'
import { GlassProgress } from './GlassProgress'
import { GlassSheet } from './GlassSheet'
import { useControllable } from '../hooks'
import { IconCheck, IconChevronLeft, IconChevronRight, IconXmark } from '../icons'
import { cx } from '../util'

/** The data of `onSelect` and `onFinish`. */
export interface CascaderChange {
  value: CascaderValue
  /** The chosen options, from the first level to the new one. */
  selectedOptions: CascaderOption[]
  /** The level of the new choice, from 0. */
  tabIndex: number
}

export interface GlassCascaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'defaultValue' | 'onChange' | 'onSelect'> {
  options: CascaderOption[]
  /** The keys of the text, the value and the children in the options. */
  fieldNames?: CascaderFieldNames
  /** The value of the last level, after `onFinish`. */
  value?: CascaderValue
  defaultValue?: CascaderValue
  onChange?: (value: CascaderValue) => void
  /** With `open` or `defaultOpen`, the cascader shows in a sheet. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The title over the levels. Defaults to `labels.title`. */
  title?: string
  /**
   * Gives the children of an option that has no `children` and no `leaf`.
   * A spinner shows on the row while it loads. An empty list makes the option the last level.
   */
  load?: (option: CascaderOption) => CascaderOption[] | void | Promise<CascaderOption[] | void>
  /** Shows a close button that fires `onClose`. */
  closeable?: boolean
  /** In a sheet, the last choice closes the sheet. */
  closeOnFinish?: boolean
  /** The colour of the check mark and the current level. Any CSS colour. */
  tint?: string
  labels?: Partial<CascaderLabels>
  /** An option was chosen, on any level. */
  onSelect?: (e: CascaderChange) => void
  /** An option without children was chosen. */
  onFinish?: (e: Omit<CascaderChange, 'tabIndex'>) => void
  /** The close button was pressed. */
  onClose?: () => void
}

/**
 * A choice through levels, such as a state, then a city, then a district.
 * Each level is a list that pushes to the next level, as a navigation stack.
 * A row of the chosen path goes back to a level. The chosen option has a
 * check mark. With `open`, the cascader shows in a sheet.
 *
 * Keys: the arrow keys move in the list, Enter chooses, and Backspace or
 * Escape goes back a level.
 */
export function GlassCascader({
  options,
  fieldNames,
  value,
  defaultValue,
  onChange,
  open,
  defaultOpen,
  onOpenChange,
  title,
  load,
  closeable = true,
  closeOnFinish = true,
  tint,
  labels,
  onSelect,
  onFinish,
  onClose,
  className,
  style,
  ...rest
}: GlassCascaderProps) {
  const id = useId()
  const text: CascaderLabels = { ...CASCADER_LABELS, ...labels }
  const keys = cascaderFields(fieldNames)
  const [model, setModel] = useControllable<CascaderValue | undefined>(value, defaultValue, onChange as (v: CascaderValue | undefined) => void)
  const inSheet = open !== undefined || defaultOpen !== undefined
  const [isOpen, setOpen] = useControllable(open, defaultOpen ?? false, onOpenChange)

  // The children that `load` gave, by option. `version` renders again after a load.
  const loaded = useRef(new Map<CascaderOption, CascaderOption[]>())
  const [, setVersion] = useState(0)
  const [loading, setLoading] = useState<CascaderOption | null>(null)
  const kids = (o: CascaderOption) => (o[keys.children] as CascaderOption[] | undefined) ?? loaded.current.get(o)
  const lazy = (o: CascaderOption) => !!load && !o.leaf && kids(o) === undefined
  const deeper = (o: CascaderOption) => !!kids(o)?.length || lazy(o)
  const label = (o: CascaderOption) => String(o[keys.text] ?? '')
  const valueOf = (o: CascaderOption) => o[keys.value] as CascaderValue

  /** The chosen options, one per level, and the level in view. */
  const initial = () => {
    const p = cascaderPath(options, model, keys.value, kids)
    return { path: p, level: Math.max(0, p.length - 1) }
  }
  const [view, setView] = useState(initial)
  const latest = useRef(view)
  latest.current = view
  const { path, level } = view
  const update = (next: { path: CascaderOption[]; level: number }) => {
    latest.current = next
    setView(next)
  }
  const sync = () => update(initial())

  // Shows the path to the value, at its last level.
  const synced = useRef({ model, options })
  useEffect(() => {
    const s = synced.current
    synced.current = { model, options }
    if (s.options !== options) return sync()
    const last = latest.current.path[latest.current.path.length - 1]
    if (s.model !== model && (!last || valueOf(last) !== model)) sync()
  }, [model, options])
  // A sheet that opens again shows the value, not an unfinished choice.
  const wasOpen = useRef(isOpen)
  useEffect(() => {
    if (isOpen && !wasOpen.current) sync()
    wasOpen.current = isOpen
  }, [isOpen])

  const tabs = path.map((o) => ({ text: label(o), placeholder: false }))
  const last = path[path.length - 1]
  if (!last || deeper(last)) tabs.push({ text: text.placeholder, placeholder: true })
  const list = level === 0 ? options : (kids(path[level - 1]) ?? [])
  const chosen = path[level]
  // One option takes the Tab key: the chosen one, else the first one that is on.
  const ci = list.findIndex((o) => o === chosen)
  const tabStop = ci >= 0 && !list[ci].disabled ? ci : list.findIndex((o) => !o.disabled)

  const panel = useRef<HTMLDivElement | null>(null)
  const tabRow = useRef<HTMLDivElement | null>(null)
  const optionEls = () => [...(panel.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]

  // After a level change: slide the list in, show the current tab, and move the focus.
  const moved = useRef<{ dir: 1 | -1; focus: boolean; tab?: boolean } | null>(null)
  useEffect(() => {
    const m = moved.current
    if (!m) return
    moved.current = null
    slideLevel(panel.current?.firstElementChild, m.dir)
    if (m.tab) tabRow.current?.querySelectorAll<HTMLElement>('[role="tab"]')[level]?.focus()
    else if (m.focus) optionEls()[Math.max(0, tabStop)]?.focus({ preventScroll: true })
  }, [level])

  // The current level stays in view in the row of levels.
  useEffect(() => revealInRow(tabRow.current, tabRow.current?.querySelector<HTMLElement>('[aria-selected="true"]')), [level, path])

  function go(n: number, p = latest.current.path) {
    const cur = latest.current.level
    const count = p.length + (!p.length || deeper(p[p.length - 1]) ? 1 : 0)
    if (n === cur || n < 0 || n >= count) return
    moved.current = { dir: n > cur ? 1 : -1, focus: !!panel.current?.contains(document.activeElement) }
    update({ path: p, level: n })
  }

  async function choose(o: CascaderOption) {
    if (o.disabled || loading) return
    const at = latest.current.level
    const next = [...latest.current.path.slice(0, at), o]
    update({ path: next, level: at })
    onSelect?.({ value: valueOf(o), selectedOptions: next, tabIndex: at })
    if (lazy(o)) {
      setLoading(o)
      let sub: CascaderOption[] | void
      try {
        sub = await load!(o)
      } catch {
        // A failed load leaves the option as it was: a press tries again.
        setLoading(null)
        return
      }
      setLoading(null)
      loaded.current.set(o, sub ?? [])
      setVersion((v) => v + 1)
      // The person chose something else while it loaded.
      const p = latest.current.path
      if (p[p.length - 1] !== o) return
    }
    if (kids(o)?.length) return go(at + 1, next)
    setModel(valueOf(o))
    onFinish?.({ value: valueOf(o), selectedOptions: next })
    if (inSheet && closeOnFinish) setOpen(false)
  }

  function close() {
    onClose?.()
    if (inSheet) setOpen(false)
  }

  function listKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Backspace' || e.key === 'Escape') {
      if (latest.current.level === 0) return
      e.preventDefault()
      // Escape goes back a level before it closes the sheet.
      e.stopPropagation()
      go(latest.current.level - 1)
      return
    }
    const from = optionEls().indexOf(document.activeElement as HTMLElement)
    const i = rovingKey(list.length, from, e.key, { axis: 'y', wrap: false, skip: (n) => !!list[n]?.disabled })
    if (i < 0) return
    e.preventDefault()
    optionEls()[i]?.focus()
  }
  function tabKey(e: KeyboardEvent<HTMLDivElement>) {
    const rtl = !!tabRow.current && getComputedStyle(tabRow.current).direction === 'rtl'
    const i = rovingKey(tabs.length, level, e.key, { axis: 'x', wrap: false, rtl })
    if (i < 0) return
    e.preventDefault()
    go(i)
    if (moved.current) moved.current.tab = true
  }

  const body = (
    <div {...rest} className={cx('lg-cascader', inSheet && 'lg-cascader--sheet', className)} style={tint ? ({ '--lg-tint': tint, ...style } as CSSProperties) : style}>
      <div className="lg-cascader__bar">
        <span className="lg-cascader__side">
          {level > 0 && (
            <GlassButton shape="circle" size="sm" label={text.back} onClick={() => go(level - 1)}>
              <IconChevronLeft />
            </GlassButton>
          )}
        </span>
        <h2 className="lg-cascader__title">{title ?? text.title}</h2>
        <span className="lg-cascader__side">
          {closeable && (
            <GlassButton shape="circle" size="sm" label={text.close} onClick={close}>
              <IconXmark />
            </GlassButton>
          )}
        </span>
      </div>
      <div ref={tabRow} className="lg-cascader__tabs" role="tablist" aria-label={text.levels} onKeyDown={tabKey}>
        {tabs.map((t, i) => [
          i > 0 && <IconChevronRight key={`s${i}`} className="lg-cascader__sep" />,
          <button
            key={i}
            id={`${id}-tab-${i}`}
            type="button"
            role="tab"
            className={cx('lg-cascader__tab', t.placeholder && 'is-placeholder', i === level && 'is-current')}
            aria-selected={i === level}
            aria-controls={`${id}-panel`}
            tabIndex={i === level ? 0 : -1}
            onClick={() => go(i)}
          >
            {t.text}
          </button>,
        ])}
      </div>
      <div id={`${id}-panel`} ref={panel} className="lg-cascader__panel" role="tabpanel" aria-labelledby={`${id}-tab-${level}`}>
        <div className="lg-list-section__card lg-cascader__list" role="listbox" aria-label={tabs[level]?.text} onKeyDown={listKey}>
          {list.map((o, i) => (
            <div
              key={String(valueOf(o))}
              className={cx('lg-listrow is-clickable', o.disabled && 'is-disabled', o === chosen && 'is-checked', deeper(o) && 'has-trailing')}
              role="presentation"
            >
              <button
                type="button"
                role="option"
                className="lg-listrow__main lg-cascader__option"
                aria-selected={o === chosen}
                aria-busy={o === loading || undefined}
                disabled={o.disabled}
                tabIndex={i === tabStop ? 0 : -1}
                data-autofocus={(inSheet && i === tabStop) || undefined}
                onClick={() => void choose(o)}
              >
                <span className="lg-listrow__text">
                  <span className="lg-listrow__label">{label(o)}</span>
                </span>
                {o === loading ? <GlassProgress label={text.loading} /> : o === chosen && <IconCheck className="lg-cascader__check" />}
                {deeper(o) && <IconChevronRight className="lg-listrow__chevron" />}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
  if (!inSheet) return body
  return (
    <GlassSheet open={isOpen} onOpenChange={setOpen} label={title ?? text.title}>
      {body}
    </GlassSheet>
  )
}
