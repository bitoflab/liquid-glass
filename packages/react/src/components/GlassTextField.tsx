import { useImperativeHandle, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { useControllable, useGlass } from '../hooks'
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
  ref,
  className,
  ...rest
}: GlassTextFieldProps) {
  const [text, setText] = useControllable(value, defaultValue, onChange)
  const glass = useGlass({ material: 'regular' })
  const input = useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = useState(false)
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), [])

  return (
    <div {...rest} ref={glass} className={cx('lg-glass lg-field', focused && 'is-focused', disabled && 'is-disabled', icon != null && 'has-icon', className)}>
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
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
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
  )
}
