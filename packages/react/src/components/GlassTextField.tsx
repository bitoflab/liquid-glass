import { useImperativeHandle, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../form'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { IconClear } from '../icons'
import { cx } from '../util'

export interface GlassTextFieldHandle {
  focus: () => void
}

export interface GlassTextFieldProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'onSubmit' | 'defaultValue'> {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** Fires on Enter, with the text. */
  onSubmit?: (value: string) => void
  placeholder?: string
  type?: 'text' | 'email' | 'password' | 'url' | 'tel' | 'number'
  /** Accessible name. Defaults to the placeholder. */
  label?: string
  name?: string
  autoComplete?: string
  /** Show a clear button while the field has text. */
  clearable?: boolean
  disabled?: boolean
  /** An icon before the text. */
  icon?: ReactNode
  /** An error text under the field. The field gets a red ring and `aria-invalid`. */
  error?: string
  /** A help text under the field. An error replaces it. */
  help?: string
  /** The rules that a GlassForm checks. Give the field a `name` too. */
  rules?: FormRule[]
  ref?: Ref<GlassTextFieldHandle>
}

/** The iOS text field: a glass capsule with a clear button. */
export function GlassTextField({
  value,
  defaultValue = '',
  onChange,
  onSubmit,
  placeholder,
  type = 'text',
  label,
  name,
  autoComplete,
  clearable = true,
  disabled = false,
  icon,
  error,
  help,
  rules,
  ref,
  className,
  ...rest
}: GlassTextFieldProps) {
  const [text, setText] = useControllable(value, defaultValue, onChange)
  const root = useRef<HTMLDivElement | null>(null)
  const input = useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = useState(false)
  const field = useFormField({
    name,
    rules,
    value: text,
    error,
    help,
    el: () => root.current,
    focus: () => input.current?.focus({ preventScroll: true }),
  })
  // In a GlassFormField the field is plain text in the row, without its own glass.
  const glass = useGlass({ material: 'regular' }, !field.inRow)
  const rootRef = useMergeRefs<HTMLDivElement>(glass, root)
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), [])
  const message = field.inRow ? '' : field.error || field.help

  return (
    <>
      <div
        {...rest}
        ref={rootRef}
        className={cx(
          'lg-field',
          !field.inRow && 'lg-glass',
          field.inRow && 'lg-field--plain',
          focused && 'is-focused',
          disabled && 'is-disabled',
          !!field.error && 'is-invalid',
          icon != null && 'has-icon',
          className,
        )}
      >
        {icon != null && <span className="lg-field__icon">{icon}</span>}
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="lg-field__input"
          type={type}
          name={name}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-label={label ?? placeholder}
          {...field.aria}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            field.blur()
          }}
          // Enter submits. Skip Enter that ends an IME composition.
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) onSubmit?.(text)
          }}
        />
        {clearable && text && !disabled && (
          <button
            type="button"
            className="lg-field__clear"
            aria-label="Clear"
            tabIndex={-1}
            onClick={() => {
              setText('')
              input.current?.focus()
            }}
          >
            <IconClear />
          </button>
        )}
      </div>
      {message && (
        <p id={field.messageId} className={cx('lg-field__message', !!field.error && 'is-error')} role={field.error ? 'alert' : undefined}>
          {message}
        </p>
      )}
    </>
  )
}
