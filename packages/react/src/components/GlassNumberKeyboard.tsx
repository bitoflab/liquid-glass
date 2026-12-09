import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  NUMBER_KEYBOARD_LABELS,
  decimalSeparator,
  deleteBackward,
  insertText,
  keyboardField,
  numberKeyMove,
  numberKeyValue,
  numberKeys,
  shuffleDigits,
  watchFieldFocus,
  type FieldTarget,
  type NumberKey,
  type NumberKeyboardLabels,
  type NumberKeyboardLayout,
} from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { chain, useControllable, useGlass, useMergeRefs } from '../hooks'
import { IconDeleteLeft } from '../icons'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassNumberKeyboardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onInput' | 'onChange' | 'defaultValue' | 'title' | 'onBlur'> {
  /** `number`: digits with letters. `decimal`: a decimal sign. `phone`: a `+*#` key. `custom`: your extra keys and a Done key. */
  layout?: NumberKeyboardLayout
  /** The key at the bottom left. `custom` takes up to two keys. */
  extraKey?: string | string[]
  /** Shows the pad in the page, not as a sheet at the bottom. */
  inline?: boolean
  /** The sheet shows. */
  show?: boolean
  defaultShow?: boolean
  onShowChange?: (show: boolean) => void
  /** The text typed so far. Optional: without it, use the events or `target`. */
  value?: string
  onChange?: (value: string) => void
  /** The text in the bar over the keys. */
  title?: string
  /** Shows the bar over the keys with a Done button. A `title` shows it too. */
  toolbar?: boolean
  /** The text of the Done button and of the Done key. Defaults to `labels.done`. */
  closeText?: string
  /** Shows the delete key. */
  showDelete?: boolean
  /** The most characters in `value`. */
  maxLength?: number
  /** Puts the digits in a random order each time the pad shows. */
  randomKeyOrder?: boolean
  /** The field to type into: a field, a CSS selector, or an element that holds fields. */
  target?: FieldTarget
  /** In a sheet, a press outside the pad and outside `target` hides the pad. */
  hideOnClickOutside?: boolean
  /** Done takes the focus from the field. */
  blurOnClose?: boolean
  /** The locale of the decimal sign. Defaults to the browser's. */
  locale?: string
  labels?: Partial<NumberKeyboardLabels>
  disabled?: boolean
  /** A key typed its text. */
  onInput?: (key: string) => void
  onDelete?: () => void
  /** Done was pressed. */
  onClose?: () => void
  /** A press outside the pad hid it. */
  onBlur?: () => void
  /** The sheet is in place, after its animation. */
  onShow?: () => void
  /** The sheet is gone, after its animation. */
  onHide?: () => void
}

const DELETE: NumberKey = { kind: 'delete', value: 'delete' }

/**
 * The iOS number pad on glass: digits with letters, a decimal sign, the phone
 * symbols or your own extra keys, and a delete key that repeats while held.
 * It slides up at the bottom as a sheet (`show`), or sits in the page
 * (`inline`). A press does not take the focus from the text field.
 */
export function GlassNumberKeyboard({
  layout = 'number',
  extraKey,
  inline = false,
  show,
  defaultShow = false,
  onShowChange,
  value,
  onChange,
  title,
  toolbar = false,
  closeText,
  showDelete = true,
  maxLength = Infinity,
  randomKeyOrder = false,
  target,
  hideOnClickOutside = true,
  blurOnClose = true,
  locale,
  labels,
  disabled = false,
  onInput,
  onDelete,
  onClose,
  onBlur,
  onShow,
  onHide,
  className,
  ...rest
}: GlassNumberKeyboardProps) {
  const text: NumberKeyboardLabels = { ...NUMBER_KEYBOARD_LABELS, ...labels }
  const { overlay, inSurface } = useSurface()
  const [shown, setShown] = useControllable(show, defaultShow, onShowChange)
  const visible = inline || shown
  const presence = usePresence<HTMLDivElement>(visible, 'lg-numkeyboard', { onAfterEnter: () => !inline && onShow?.(), onAfterLeave: () => !inline && onHide?.() })
  const glass = useGlass({ material: 'thick' })
  const root = useRef<HTMLDivElement | null>(null)
  const rootRef = useMergeRefs<HTMLDivElement>(glass, root, presence.ref)
  const done = closeText ?? text.done
  const bar = toolbar || !!title
  const side = layout === 'custom'

  const [symbols, setSymbols] = useState(false)
  const [order, setOrder] = useState<string[] | undefined>(() => (randomKeyOrder ? shuffleDigits() : undefined))
  useEffect(() => {
    if (visible) setOrder(randomKeyOrder ? shuffleDigits() : undefined)
    else setSymbols(false)
  }, [visible, randomKeyOrder])
  const extraKeyId = Array.isArray(extraKey) ? extraKey.join('\u0000') : extraKey
  const rows = useMemo(() => {
    const r = numberKeys(layout, { extraKey, separator: decimalSeparator(locale), symbols, order })
    // Without the delete key, its place is blank.
    return showDelete ? r : r.map((row) => row.map((k): NumberKey => (k.kind === 'delete' ? { kind: 'blank', value: '' } : k)))
  }, [layout, extraKeyId, locale, symbols, order, showDelete])

  // The newest props, for the timers and the document listener.
  const latest = useRef({ value, onChange, maxLength, target, onInput, onDelete })
  latest.current = { value, onChange, maxLength, target, onInput, onDelete }
  /** The focused field in `target`. It stays while the focus is in the pad. */
  const focused = useRef<HTMLElement | null>(null)
  const field = () => keyboardField(latest.current.target, focused.current)
  useEffect(
    () =>
      watchFieldFocus(
        () => latest.current.target,
        () => root.current,
        (f) => (focused.current = f),
      ),
    [],
  )

  function type(key: string) {
    const l = latest.current
    l.onInput?.(key)
    if (l.value !== undefined) {
      const next = numberKeyValue(l.value, key, l.maxLength)
      l.value = next
      l.onChange?.(next)
    }
    const f = field()
    if (f) insertText(f, key)
  }
  function erase() {
    const l = latest.current
    l.onDelete?.()
    if (l.value !== undefined) {
      const next = numberKeyValue(l.value, 'delete')
      l.value = next
      l.onChange?.(next)
    }
    const f = field()
    if (f) deleteBackward(f)
  }
  function close() {
    onClose?.()
    if (blurOnClose) field()?.blur()
    if (!inline) setShown(false)
  }
  function run(key: NumberKey) {
    if (disabled) return
    if (key.kind === 'char') type(key.value)
    else if (key.kind === 'delete') erase()
    else if (key.kind === 'layer') setSymbols(key.value === 'symbols')
  }

  // ————— Press: a key acts on release; delete acts at once and repeats while held. —————

  const [pressed, setPressed] = useState<string | null>(null)
  const press = useRef<string | null>(null)
  const repeat = useRef(0)
  const stopRepeat = () => {
    clearTimeout(repeat.current)
    clearInterval(repeat.current)
    repeat.current = 0
  }
  useEffect(() => stopRepeat, [])
  const handlers = (id: string, key: NumberKey | 'close') => ({
    onPointerDown: (e: PointerEvent) => {
      // Keep the focus (and the caret) in the text field.
      e.preventDefault()
      if (disabled || e.button !== 0) return
      stopRepeat()
      press.current = id
      setPressed(id)
      if (key !== 'close' && key.kind === 'delete') {
        erase()
        repeat.current = window.setTimeout(() => (repeat.current = window.setInterval(erase, 80)), 450)
      }
    },
    onPointerUp: () => {
      if (press.current !== id) return
      stopRepeat()
      press.current = null
      setPressed(null)
      if (key === 'close') close()
      else if (key.kind !== 'delete') run(key)
    },
    onPointerLeave: leave,
    onPointerCancel: leave,
    // Keyboard and assistive technology send a click with detail 0. A pointer press acted already.
    onClick: (e: MouseEvent) => {
      if (e.detail !== 0 || disabled) return
      if (key === 'close') close()
      else run(key)
    },
  })
  function leave() {
    stopRepeat()
    press.current = null
    setPressed(null)
  }

  // ————— The arrow keys move the focus between the keys. Escape hides the sheet. —————

  const [tab, setTab] = useState('0-0')
  const tabStop = (() => {
    const [r, c] = tab.split('-').map(Number)
    return rows[r]?.[c] && rows[r][c].kind !== 'blank' ? tab : '0-0'
  })()
  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape' && !inline) {
      e.preventDefault()
      return close()
    }
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key
    if (!id || !/^\d+-\d+$/.test(id)) return
    const [r, c] = id.split('-').map(Number)
    const rtl = !!root.current && getComputedStyle(root.current).direction === 'rtl'
    const next = numberKeyMove(rows, r, c, e.key, rtl)
    if (!next) return
    e.preventDefault()
    const nextId = next.join('-')
    setTab(nextId)
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-key="${nextId}"]`)?.focus())
  }

  // ————— A press outside the sheet hides it. —————

  const outsideState = useRef({ inline, shown, hideOnClickOutside, setShown, onBlur })
  outsideState.current = { inline, shown, hideOnClickOutside, setShown, onBlur }
  useEffect(() => {
    function outside(e: globalThis.PointerEvent) {
      const s = outsideState.current
      if (s.inline || !s.shown || !s.hideOnClickOutside) return
      const t = e.target as Node
      if (root.current?.contains(t)) return
      const tg = latest.current.target
      if (tg && t instanceof Element) {
        if (typeof tg === 'string' ? t.closest(tg) : tg.contains(t)) return
      }
      s.setShown(false)
      s.onBlur?.()
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [])

  function name(key: NumberKey): string | undefined {
    if (key.kind === 'delete') return text.delete
    if (key.kind === 'layer') return key.value === 'symbols' ? text.symbols : text.digits
    if (key.value === ',' && key.letters) return text.pause
    if (key.value === ';' && key.letters) return text.wait
    return undefined
  }
  const letters = (key: NumberKey) => (key.value === ',' && key.letters ? text.pause : key.value === ';' && key.letters ? text.wait : key.letters)

  if (!presence.mounted) return null
  const pad = (
    <div
      {...rest}
      ref={rootRef}
      className={cx('lg-glass lg-numkeyboard', `lg-numkeyboard--${layout}`, !inline && 'is-sheet', !inline && !inSurface && 'is-fixed', disabled && 'is-disabled', !inline && presence.className, className)}
      role="group"
      aria-label={text.keyboard}
      onMouseDown={chain(rest.onMouseDown, (e) => e.preventDefault())}
      onKeyDown={chain(rest.onKeyDown, keydown)}
    >
      {bar && (
        <div className="lg-numkeyboard__bar">
          <span className="lg-numkeyboard__title">{title}</span>
          {!side && (
            <button type="button" className={cx('lg-numkeyboard__done', pressed === 'bar' && 'is-pressed')} data-key="bar" disabled={disabled} {...handlers('bar', 'close')}>
              {done}
            </button>
          )}
        </div>
      )}
      <div className="lg-numkeyboard__body">
        <div className="lg-numkeyboard__keys">
          {rows.flatMap((row, r) =>
            row.map((key, c) => {
              const id = `${r}-${c}`
              if (key.kind === 'blank') return <span key={id} className="lg-numkeyboard__blank" aria-hidden="true" />
              const small = letters(key)
              return (
                <button
                  key={id}
                  type="button"
                  className={cx('lg-numkeyboard__key', `lg-numkeyboard__key--${key.kind}`, pressed === id && 'is-pressed', key.wide && 'is-wide')}
                  data-key={id}
                  tabIndex={tabStop === id ? 0 : -1}
                  disabled={disabled}
                  aria-label={name(key)}
                  {...handlers(id, key)}
                >
                  {key.kind === 'delete' ? (
                    <IconDeleteLeft />
                  ) : key.kind === 'layer' ? (
                    key.value === 'symbols' ? '+*#' : '123'
                  ) : (
                    <>
                      <span className="lg-numkeyboard__digit">{key.value}</span>
                      {small && <span className="lg-numkeyboard__letters">{small}</span>}
                    </>
                  )}
                </button>
              )
            }),
          )}
        </div>
        {side && (
          <div className="lg-numkeyboard__side">
            {showDelete && (
              <button
                type="button"
                className={cx('lg-numkeyboard__key lg-numkeyboard__key--delete', pressed === 'side-delete' && 'is-pressed')}
                data-key="side-delete"
                disabled={disabled}
                aria-label={text.delete}
                {...handlers('side-delete', DELETE)}
              >
                <IconDeleteLeft />
              </button>
            )}
            <button
              type="button"
              className={cx('lg-numkeyboard__key lg-numkeyboard__key--close', pressed === 'side-close' && 'is-pressed')}
              data-key="side-close"
              disabled={disabled}
              {...handlers('side-close', 'close')}
            >
              {done}
            </button>
          </div>
        )}
      </div>
    </div>
  )
  if (inline) return pad
  return overlay ? createPortal(pad, overlay) : null
}
