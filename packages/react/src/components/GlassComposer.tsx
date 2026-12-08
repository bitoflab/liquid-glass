import { useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { autoGrow, isSendKey } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconArrowUp, IconPlus } from '../icons'
import { cx } from '../util'

export interface GlassComposerHandle {
  focus(): void
}

export interface GlassComposerProps {
  /** The text in the field. */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** The send button or Enter. The field clears after the call. */
  onSend?: (text: string) => void
  /** The add button. */
  onAdd?: () => void
  placeholder?: string
  /** The field grows up to this number of lines, then scrolls. */
  maxRows?: number
  /** Enter sends. When false, Enter starts a new line and only the button sends. */
  enterToSend?: boolean
  /** Colour of the send button. Any CSS colour. */
  tint?: string
  disabled?: boolean
  /** The accessible name of the add button. */
  addLabel?: string
  /** The accessible name of the send button. */
  sendLabel?: string
  /** Replaces the add button. */
  leading?: ReactNode
  /** Shows in the field while it is empty, for example a microphone button. */
  trailing?: ReactNode
  className?: string
  style?: CSSProperties
  ref?: Ref<GlassComposerHandle>
}

/**
 * A message composer, as in Messages: a glass add button and a glass capsule
 * field that grows with its text. The send button shows while there is text.
 * Enter sends, and Shift+Enter starts a new line.
 */
export function GlassComposer({
  value,
  defaultValue = '',
  onChange,
  onSend,
  onAdd,
  placeholder = 'Message',
  maxRows = 5,
  enterToSend = true,
  tint,
  disabled = false,
  addLabel = 'Add',
  sendLabel = 'Send',
  leading,
  trailing,
  className,
  style,
  ref,
}: GlassComposerProps) {
  const [text, setText] = useControllable(value, defaultValue, onChange)
  const area = useRef<HTMLTextAreaElement | null>(null)
  const addGlass = useGlass({ material: 'regular' })
  const fieldGlass = useGlass({ material: 'regular' })
  const hasText = text.trim() !== ''

  useLayoutEffect(() => {
    if (area.current) autoGrow(area.current, maxRows)
  }, [text, maxRows])
  useImperativeHandle(ref, () => ({ focus: () => area.current?.focus() }))

  function send() {
    if (!hasText || disabled) return
    onSend?.(text)
    setText('')
    area.current?.focus({ preventScroll: true })
  }
  function keydown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!enterToSend || !isSendKey(e.nativeEvent)) return
    e.preventDefault()
    send()
  }

  return (
    <div className={cx('lg-composer', hasText && 'has-text', disabled && 'is-disabled', className)} style={{ '--lg-tint': tint, ...style } as CSSProperties}>
      {leading ?? (
        <button ref={addGlass} type="button" className="lg-composer__add lg-glass" aria-label={addLabel} disabled={disabled} onClick={onAdd}>
          <IconPlus />
        </button>
      )}
      <div
        ref={fieldGlass}
        className="lg-composer__field lg-glass"
        onClick={(e) => {
          if (e.target === e.currentTarget) area.current?.focus()
        }}
      >
        <textarea
          ref={area}
          className="lg-composer__input"
          rows={1}
          value={text}
          placeholder={placeholder}
          aria-label={placeholder}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={keydown}
        />
        {!hasText && trailing != null && <span className="lg-composer__trailing">{trailing}</span>}
        <button type="button" className="lg-composer__send" aria-label={sendLabel} disabled={disabled || !hasText} onClick={send}>
          <IconArrowUp />
        </button>
      </div>
    </div>
  )
}
