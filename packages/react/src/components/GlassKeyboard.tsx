import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react'
import {
  KEYBOARD_LABELS,
  createKeyboard,
  keyboardField,
  keyboardRows,
  tabKey,
  watchFieldFocus,
  type FieldTarget,
  type KeyboardController,
  type KeyboardKey,
  type KeyboardLabels,
  type KeyboardSwitcher,
  type ReturnKeyType,
} from '@bitoflab/liquid-glass-core'
import { chain, useGlass, useMergeRefs } from '../hooks'
import { IconCapsLock, IconDeleteLeft, IconFaceSmile, IconGlobe, IconReturnKey, IconShift, IconShiftFill } from '../icons'
import { cx } from '../util'

export interface GlassKeyboardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onInput' | 'autoCapitalize'> {
  /** The field to type into: a field, a CSS selector, or an element that holds fields. Without it, the keyboard only fires events. */
  target?: FieldTarget
  /** The label of the return key. */
  returnKey?: ReturnKeyType
  /** The key between the layer key and the space bar. */
  switcher?: KeyboardSwitcher
  /** Turns on shift at the start of a sentence in the field. */
  autoCapitalize?: boolean
  /** Shows a pop-up with the character over the pressed key. */
  preview?: boolean
  labels?: Partial<KeyboardLabels>
  disabled?: boolean
  /** A key typed a character or a space. */
  onInput?: (text: string) => void
  onDelete?: () => void
  onReturn?: () => void
  /** The emoji or globe key was pressed. */
  onSwitcher?: () => void
}

/**
 * The iOS on-screen keyboard on glass: letters, 123 and #+=, shift and
 * Caps Lock, delete, space and return. A press does not take the focus from
 * the text field, so the caret stays in the field.
 */
export function GlassKeyboard({
  target,
  returnKey = 'return',
  switcher = 'emoji',
  autoCapitalize = true,
  preview = true,
  labels,
  disabled = false,
  onInput,
  onDelete,
  onReturn,
  onSwitcher,
  className,
  ...rest
}: GlassKeyboardProps) {
  const text: KeyboardLabels = { ...KEYBOARD_LABELS, ...labels }
  const root = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'thick' })
  const refs = useMergeRefs<HTMLDivElement>(root, glass)
  // The newest props, for the controller callbacks.
  const latest = useRef({ target, returnKey, switcher, autoCapitalize, preview, disabled, onInput, onDelete, onReturn, onSwitcher })
  latest.current = { target, returnKey, switcher, autoCapitalize, preview, disabled, onInput, onDelete, onReturn, onSwitcher }
  /** The focused field in `target`. It stays while the focus is in the keyboard. */
  const focused = useRef<HTMLElement | null>(null)

  const kb = useRef<KeyboardController | null>(null)
  kb.current ??= createKeyboard({
    root: () => root.current,
    switcher: () => latest.current.switcher,
    returnKey: () => latest.current.returnKey,
    field: () => keyboardField(latest.current.target, focused.current),
    autoCapitalize: () => latest.current.autoCapitalize,
    preview: () => latest.current.preview,
    disabled: () => latest.current.disabled,
    change: (s) => setState(s),
    input: (t) => latest.current.onInput?.(t),
    delete: () => latest.current.onDelete?.(),
    return: () => latest.current.onReturn?.(),
    switch: () => latest.current.onSwitcher?.(),
  })
  const k = kb.current
  const [state, setState] = useState(k.state)
  const rows = keyboardRows(state.layer, switcher)
  const tab = tabKey(rows, state.focus)

  useEffect(() => {
    const stop = watchFieldFocus(
      () => latest.current.target,
      () => root.current,
      (f) => {
        focused.current = f
        k.sync()
      },
    )
    k.sync()
    return () => {
      stop()
      k.destroy()
    }
  }, [])
  useEffect(() => k.sync(), [target])

  function name(key: KeyboardKey): string | undefined {
    switch (key.kind) {
      case 'shift':
        return state.shift === 'lock' ? text.capsLock : text.shift
      case 'delete':
        return text.delete
      case 'space':
        return text.space
      case 'layer':
        return text[key.value as 'numbers' | 'symbols' | 'letters']
      case 'switcher':
        return key.value === 'globe' ? text.globe : text.emoji
      case 'return':
        return text[returnKey]
    }
    return undefined
  }

  function content(key: KeyboardKey) {
    switch (key.kind) {
      case 'char':
        return state.layer === 'letters' && state.shift !== 'off' ? key.value.toUpperCase() : key.value
      case 'shift':
        return state.shift === 'lock' ? <IconCapsLock /> : state.shift === 'once' ? <IconShiftFill /> : <IconShift />
      case 'delete':
        return <IconDeleteLeft />
      case 'layer':
        return key.text
      case 'switcher':
        return key.value === 'globe' ? <IconGlobe /> : <IconFaceSmile />
      case 'return':
        return returnKey === 'return' ? <IconReturnKey /> : text[returnKey]
    }
    return null
  }

  const p = state.preview
  return (
    <div
      {...rest}
      ref={refs}
      className={cx('lg-glass lg-keyboard', disabled && 'is-disabled', className)}
      role="group"
      aria-label={text.keyboard}
      data-layer={state.layer}
      onPointerDown={chain(rest.onPointerDown, (e) => k.down(e.nativeEvent))}
      onMouseDown={chain(rest.onMouseDown, (e) => e.preventDefault())}
      onPointerMove={chain(rest.onPointerMove, (e) => k.move(e.nativeEvent))}
      onPointerUp={chain(rest.onPointerUp, (e) => k.up(e.nativeEvent))}
      onPointerCancel={chain(rest.onPointerCancel, (e) => k.cancel(e.nativeEvent))}
      onClick={chain(rest.onClick, (e) => k.click(e.nativeEvent))}
      onKeyDown={chain(rest.onKeyDown, (e) => k.keydown(e.nativeEvent))}
      onFocus={chain(rest.onFocus, (e) => k.focusin(e.nativeEvent))}
    >
      {rows.map((row, r) => (
        <div key={r} className={cx('lg-keyboard__row', r === rows.length - 1 && 'lg-keyboard__row--bottom')}>
          {row.map((key, c) => {
            const id = `${r}-${c}`
            return (
              <button
                key={id}
                type="button"
                className={cx(
                  'lg-keyboard__key',
                  `lg-keyboard__key--${key.kind}`,
                  state.pressed === id && 'is-pressed',
                  key.wide && 'is-wide',
                  key.kind === 'return' && returnKey !== 'return' && 'is-action',
                )}
                data-key={id}
                tabIndex={tab === id ? 0 : -1}
                disabled={disabled}
                aria-label={name(key)}
                aria-pressed={key.kind === 'shift' ? state.shift !== 'off' : undefined}
              >
                {content(key)}
              </button>
            )
          })}
        </div>
      ))}
      {p && (
        <span
          className="lg-keyboard__preview"
          aria-hidden="true"
          style={{ '--lg-kb-x': `${p.x}px`, '--lg-kb-y': `${p.y}px`, '--lg-kb-w': `${p.width}px`, '--lg-kb-h': `${p.height}px` } as CSSProperties}
        >
          <span className="lg-keyboard__preview-text">{p.text}</span>
        </span>
      )}
    </div>
  )
}
