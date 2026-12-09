import { useEffect, useImperativeHandle, useRef, useState, type ClipboardEvent, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type Ref } from 'react'
import { CODE_FIELD_LABELS, codeCaret, codeInput, shake, type FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../form'
import { useControllable, useGlass } from '../hooks'
import { cx } from '../util'

export interface GlassCodeFieldHandle {
  focus(): void
  blur(): void
  clear(): void
  /** Shakes the boxes, as after a wrong code. */
  shake(): Promise<void>
}

export interface GlassCodeFieldProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange' | 'onFocus' | 'onBlur'> {
  /** The digits typed so far. */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** The number of digits. */
  length?: number
  /** Shows dots in place of the digits. */
  mask?: boolean
  /** An error text under the boxes, or `true` for a red state without text. The boxes shake when it is set. */
  error?: string | boolean
  /** A text under the boxes, such as "Sent to +1 415 555 0100". An error replaces it. */
  info?: string
  disabled?: boolean
  /** Focuses the field on mount. */
  autoFocus?: boolean
  /** `none` keeps the system keyboard down, for use with GlassNumberKeyboard. */
  inputMode?: 'numeric' | 'none'
  /** The accessible name. Defaults to "Verification code". */
  label?: string
  /** The key of the value in a GlassForm, and the name of the input. */
  name?: string
  /** The rules that a GlassForm checks. */
  rules?: FormRule[]
  /** All digits are in. */
  onComplete?: (code: string) => void
  onFocus?: () => void
  onBlur?: () => void
  ref?: Ref<GlassCodeFieldHandle>
}

function Box({ digit, mask, current, plain }: { digit: string; mask: boolean; current: boolean; plain: boolean }) {
  // In a GlassFormField the boxes are plain fills on the card, without glass.
  const glass = useGlass({ material: 'regular' }, !plain)
  return (
    <span ref={glass} className={cx('lg-codefield__box', !plain && 'lg-glass', !!digit && 'is-filled', current && !digit && 'is-current')} aria-hidden="true">
      {digit && mask ? <span className="lg-codefield__dot" /> : digit || (current ? <span className="lg-codefield__caret" /> : null)}
    </span>
  )
}

const NAV_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']

/**
 * A verification code or PIN field: one glass box for each digit. One real
 * text input under the boxes takes the typing, a paste of the whole code and
 * the SMS code that the phone suggests (`autocomplete="one-time-code"`).
 * The box for the next digit shows the caret. With `mask`, the boxes show dots.
 */
export function GlassCodeField({
  value,
  defaultValue = '',
  onChange,
  length = 6,
  mask = false,
  error = false,
  info,
  disabled = false,
  autoFocus = false,
  inputMode = 'numeric',
  label,
  name,
  rules,
  onComplete,
  onFocus,
  onBlur,
  className,
  ref,
  ...rest
}: GlassCodeFieldProps) {
  const [raw, setCode] = useControllable(value, defaultValue, onChange)
  const code = codeInput(raw, length)
  const root = useRef<HTMLDivElement | null>(null)
  const boxes = useRef<HTMLDivElement | null>(null)
  const input = useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = useState(false)
  const field = useFormField({
    name,
    rules,
    value: code,
    error: typeof error === 'string' ? error : '',
    help: info,
    el: () => root.current,
    focus: () => input.current?.focus({ preventScroll: true }),
  })
  const invalid = error === true || !!field.error
  const message = field.inRow ? '' : field.error || field.help
  const caret = codeCaret(code, length)
  // The newest code, for input that comes before the next render.
  const latest = useRef(code)
  latest.current = code

  // A code from outside (`value`) that is too long or has other characters.
  useEffect(() => {
    if (raw !== code) setCode(code)
  }, [raw, code])
  // The boxes shake when an error comes.
  useEffect(() => {
    if (invalid) void shake(boxes.current)
  }, [invalid])
  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true })
  }, [])

  function set(next: string) {
    if (input.current && input.current.value !== next) input.current.value = next
    if (next === latest.current) return
    latest.current = next
    setCode(next)
    if (next.length === length) onComplete?.(next)
  }
  // The caret stays at the end: a digit is typed or deleted only at the end.
  function toEnd() {
    const el = input.current
    if (!el || document.activeElement !== el) return
    const n = el.value.length
    if (el.selectionStart !== n || el.selectionEnd !== n) el.setSelectionRange(n, n)
  }
  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    blur: () => input.current?.blur(),
    clear: () => set(''),
    shake: () => shake(boxes.current),
  }))

  return (
    <div {...rest} ref={root} className={cx('lg-codefield', field.inRow && 'lg-codefield--plain', focused && 'is-focused', invalid && 'is-invalid', disabled && 'is-disabled', mask && 'is-masked', className)}>
      <div ref={boxes} className="lg-codefield__boxes" style={{ '--lg-code-length': length } as CSSProperties}>
        <input
          ref={input}
          className="lg-codefield__input"
          value={code}
          type={mask ? 'password' : 'text'}
          inputMode={inputMode}
          autoComplete="one-time-code"
          pattern="[0-9]*"
          name={name}
          aria-label={label ?? CODE_FIELD_LABELS.label}
          {...field.aria}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          onChange={(e) => {
            set(codeInput(e.target.value, length))
            toEnd()
          }}
          // A paste replaces the whole code, so `123-456` fills all six boxes.
          onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
            const next = codeInput(e.clipboardData.getData('text'), length)
            e.preventDefault()
            if (next) set(next)
          }}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => NAV_KEYS.includes(e.key) && e.preventDefault()}
          onSelect={toEnd}
          onClick={toEnd}
          onFocus={() => {
            setFocused(true)
            requestAnimationFrame(toEnd)
            onFocus?.()
          }}
          onBlur={() => {
            setFocused(false)
            field.blur()
            onBlur?.()
          }}
        />
        {Array.from({ length }, (_, i) => (
          <Box key={i} plain={field.inRow} digit={code[i] ?? ''} mask={mask} current={focused && i === caret && code.length < length} />
        ))}
      </div>
      {message && (
        <p id={field.messageId} className={cx('lg-codefield__message', !!field.error && 'is-error')} role={field.error ? 'alert' : undefined}>
          {message}
        </p>
      )}
    </div>
  )
}
