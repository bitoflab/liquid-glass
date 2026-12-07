import { useEffect, useImperativeHandle, useRef, useState, type HTMLAttributes, type Ref } from 'react'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassTextEditorHandle {
  focus: () => void
}

export interface GlassTextEditorProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'onSubmit' | 'defaultValue'> {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** Fires on Command-Enter or Control-Enter, with the text. */
  onSubmit?: (value: string) => void
  placeholder?: string
  /** Accessible name. Defaults to the placeholder. */
  label?: string
  name?: string
  /** The lines it shows when empty. */
  rows?: number
  /** The most lines before it scrolls. 0 = no limit. */
  maxRows?: number
  maxLength?: number
  disabled?: boolean
  ref?: Ref<GlassTextEditorHandle>
}

/**
 * A text field for more than one line, as SwiftUI `TextField(axis: .vertical)`
 * and `TextEditor`. It grows with the text from `rows` to `maxRows` lines.
 * Past `maxRows` it scrolls. Set both to the same number for a fixed height.
 */
export function GlassTextEditor({
  value,
  defaultValue = '',
  onChange,
  onSubmit,
  placeholder,
  label,
  name,
  rows = 1,
  maxRows = 5,
  maxLength,
  disabled = false,
  ref,
  className,
  onClick,
  ...rest
}: GlassTextEditorProps) {
  const [text, setText] = useControllable(value, defaultValue, onChange)
  const glass = useGlass({ material: 'regular' })
  const box = useRef<HTMLDivElement | null>(null)
  const refs = useMergeRefs<HTMLDivElement>(glass, box)
  const input = useRef<HTMLTextAreaElement | null>(null)
  const [focused, setFocused] = useState(false)
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), [])

  const fit = () => {
    const t = input.current
    if (!t) return
    const cs = getComputedStyle(t)
    const line = parseFloat(cs.lineHeight) || 22
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
    const min = Math.max(1, rows) * line + pad
    const max = maxRows > 0 ? Math.max(rows, maxRows) * line + pad : Infinity
    t.style.height = 'auto'
    const full = t.scrollHeight
    t.style.height = `${Math.min(max, Math.max(min, full))}px`
    t.style.overflowY = full > max ? 'auto' : 'hidden'
  }
  const fitRef = useRef(fit)
  fitRef.current = fit
  useIsoLayoutEffect(fit, [text, rows, maxRows])

  // A new width wraps the text again.
  useEffect(() => {
    const el = box.current
    if (!el) return
    let width = 0
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth
        fitRef.current()
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      {...rest}
      ref={refs}
      className={cx('lg-glass lg-editor', focused && 'is-focused', disabled && 'is-disabled', className)}
      onClick={(e) => {
        input.current?.focus()
        onClick?.(e)
      }}
    >
      <textarea
        ref={input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="lg-editor__input"
        rows={rows}
        name={name}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        maxLength={maxLength}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
            e.preventDefault()
            onSubmit?.(text)
          }
        }}
      />
    </div>
  )
}
