import { useImperativeHandle, useRef, useState, type ComponentType, type FocusEvent, type KeyboardEvent, type Ref } from 'react'
import { useControllable, useGlass } from '../hooks'
import { IconClear, IconSearch } from '../icons'
import { cx } from '../util'
import { GlassSegmented, type SegmentedOption } from './GlassSegmented'

export interface SearchToken {
  label: string
  value?: string | number
  icon?: ComponentType<{ className?: string }>
}

export interface GlassTokenFieldHandle {
  focus: () => void
}

export interface GlassTokenFieldProps {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  tokens?: (SearchToken | string)[]
  defaultTokens?: (SearchToken | string)[]
  onTokensChange?: (tokens: (SearchToken | string)[]) => void
  /** The scope options. Leave it out for no scope bar. */
  scopes?: SegmentedOption[]
  scope?: string | number
  defaultScope?: string | number
  onScopeChange?: (scope: string | number) => void
  /** `focus`: the scopes show while the field has focus. `always`: they always show. */
  scopeActivation?: 'focus' | 'always'
  /** Where the scopes go. On iOS the search field is at the bottom, so the scopes are above it. */
  scopePlacement?: 'above' | 'below'
  /** Fires on Enter, with the text and the tokens. */
  onSubmit?: (text: string, tokens: (SearchToken | string)[]) => void
  placeholder?: string
  label?: string
  disabled?: boolean
  className?: string
  ref?: Ref<GlassTokenFieldHandle>
}

const NO_TOKENS: (SearchToken | string)[] = []

/**
 * A search field with tokens and scopes, as SwiftUI `searchable(text:tokens:)`
 * and `searchScopes`. Tokens sit before the text. Backspace at the start of
 * the text selects the last token, and a second Backspace removes it.
 */
export function GlassTokenField({
  value,
  defaultValue = '',
  onChange,
  tokens,
  defaultTokens = NO_TOKENS,
  onTokensChange,
  scopes,
  scope,
  defaultScope,
  onScopeChange,
  scopeActivation = 'focus',
  scopePlacement = 'above',
  onSubmit,
  placeholder = 'Search',
  label,
  disabled = false,
  className,
  ref,
}: GlassTokenFieldProps) {
  const [text, setText] = useControllable(value, defaultValue, onChange)
  const [list, setList] = useControllable(tokens, defaultTokens, onTokensChange)
  const [current, setScope] = useControllable<string | number | undefined>(scope, defaultScope, onScopeChange as (v: string | number | undefined) => void)
  const glass = useGlass({ material: 'regular' })
  const root = useRef<HTMLDivElement | null>(null)
  const input = useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = useState(false)
  const [inside, setInside] = useState(false)
  /** The token that Backspace removes next. */
  const [picked, setPicked] = useState<number | null>(null)
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), [])

  const items = list.map((t) => (typeof t === 'string' ? { label: t } : t))
  const showScopes = !!scopes?.length && (scopeActivation === 'always' || inside)

  const remove = (i: number) => {
    setList(list.filter((_, j) => j !== i))
    setPicked(null)
  }
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    const t = e.currentTarget
    if (e.key === 'Backspace' && picked !== null) {
      e.preventDefault()
      remove(picked)
    } else if (e.key === 'Backspace' && t.selectionStart === 0 && t.selectionEnd === 0 && list.length) {
      e.preventDefault()
      setPicked(list.length - 1)
    } else if (e.key !== 'Shift') setPicked(null)
  }
  const leave = (e: FocusEvent) => {
    if (!root.current?.contains(e.relatedTarget as Node)) {
      setInside(false)
      setPicked(null)
    }
  }

  return (
    <div ref={root} className={cx('lg-tokenfield', `is-scopes-${scopePlacement}`, className)} onFocus={() => setInside(true)} onBlur={leave}>
      {showScopes && (
        // A press on the scopes keeps the focus in the field, so they stay open.
        <div className="lg-tokenfield__scopes" onMouseDown={(e) => e.preventDefault()}>
          <GlassSegmented options={scopes!} value={current} onChange={setScope} label="Search scope" disabled={disabled} />
        </div>
      )}
      <form
        ref={glass}
        className={cx('lg-glass lg-search lg-tokenfield__field', focused && 'is-focused')}
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.(text, list)
        }}
      >
        <IconSearch className="lg-search__icon" />
        <div className="lg-tokenfield__scroll">
          {items.map(({ label: text, icon: Icon }, i) => (
            <span
              key={`${text}-${i}`}
              className={cx('lg-token', picked === i && 'is-selected')}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setPicked(i)
                input.current?.focus()
              }}
            >
              {Icon && <Icon className="lg-token__icon" />}
              {text}
            </span>
          ))}
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="lg-search__input lg-tokenfield__input"
            type="search"
            enterKeyHint="search"
            placeholder={items.length ? '' : placeholder}
            aria-label={label ?? placeholder}
            disabled={disabled}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={key}
          />
        </div>
        {(text || items.length > 0) && !disabled && (
          <button
            type="button"
            className="lg-search__clear"
            aria-label="Clear"
            onClick={() => {
              setText('')
              setList([])
              setPicked(null)
              input.current?.focus()
            }}
          >
            <IconClear />
          </button>
        )}
      </form>
    </div>
  )
}
