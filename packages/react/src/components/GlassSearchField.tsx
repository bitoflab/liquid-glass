import { useImperativeHandle, useRef, useState, type FormHTMLAttributes, type Ref } from 'react'
import { useControllable, useGlass } from '../hooks'
import { IconClear, IconSearch } from '../icons'
import { cx } from '../util'

export interface GlassSearchFieldHandle {
  focus: () => void
}

export interface GlassSearchFieldProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'onChange' | 'onSubmit' | 'defaultValue'> {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** Fires on Enter, with the text. */
  onSubmit?: (value: string) => void
  placeholder?: string
  label?: string
  disabled?: boolean
  ref?: Ref<GlassSearchFieldHandle>
}

/** The iOS search field: a glass capsule with a clear button. */
export function GlassSearchField({ value, defaultValue = '', onChange, onSubmit, placeholder = 'Search', label, disabled = false, ref, className, ...rest }: GlassSearchFieldProps) {
  const [text, setText] = useControllable(value, defaultValue, onChange)
  const glass = useGlass({ material: 'regular' })
  const input = useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = useState(false)
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), [])

  return (
    <form
      {...rest}
      ref={glass}
      className={cx('lg-glass lg-search', focused && 'is-focused', className)}
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit?.(text)
      }}
    >
      <IconSearch className="lg-search__icon" />
      <input
        ref={input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="lg-search__input"
        type="search"
        enterKeyHint="search"
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {text && !disabled && (
        <button
          type="button"
          className="lg-search__clear"
          aria-label="Clear"
          onClick={() => {
            setText('')
            input.current?.focus()
          }}
        >
          <IconClear />
        </button>
      )}
    </form>
  )
}
