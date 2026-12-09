import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { ASSISTANT_LABELS, autoGrow, isSendKey, streamText, type AssistantLabels, type StreamState } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { IconArrowUp, IconXmark } from '../icons'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassAssistantHandle {
  /** Focuses the field. */
  focus(): void
}

export interface GlassAssistantProps {
  /** The overlay shows. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The text in the field. */
  query?: string
  defaultQuery?: string
  onQueryChange?: (query: string) => void
  /** The answer text. Append text to it to stream the answer. */
  answer?: string
  /** A request runs: the glow turns faster, and the card shows `labels.thinking` until text comes. */
  busy?: boolean
  /** The placeholder of the field. Defaults to `labels.placeholder`. */
  placeholder?: string
  /** The field grows up to this number of lines, then scrolls. */
  maxRows?: number
  labels?: Partial<AssistantLabels>
  /** Enter or the send button. The field clears after the event. */
  onSubmit?: (query: string) => void
  /** The close button or Escape. `open` turns false. */
  onClose?: () => void
  className?: string
  ref?: Ref<GlassAssistantHandle>
}

/**
 * An assistant overlay over its parent: a coloured glow that runs around the
 * edges, a glass answer card, and a glass "type to ask" field at the bottom
 * that grows with its text. Text appended to `answer` fades in, so an answer
 * that streams in chunk by chunk shows as it comes.
 *
 * The overlay fills its parent. Give the parent `position: relative`, or put
 * the overlay in the `chrome` of a GlassSurface.
 */
export function GlassAssistant({
  open,
  defaultOpen = false,
  onOpenChange,
  query,
  defaultQuery = '',
  onQueryChange,
  answer = '',
  busy = false,
  placeholder,
  maxRows = 5,
  labels,
  onSubmit,
  onClose,
  className,
  ref,
}: GlassAssistantProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [text, setText] = useControllable(query, defaultQuery, onQueryChange)
  const t: AssistantLabels = { ...ASSISTANT_LABELS, ...labels }
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  const cardGlass = useGlass({ material: 'thick', blur: 10 })
  const fieldGlass = useGlass({ material: 'regular' })
  const closeGlass = useGlass({ material: 'regular' })
  const card = useRef<HTMLDivElement | null>(null)
  const shut = useRef<HTMLButtonElement | null>(null)
  const cardRefs = useMergeRefs<HTMLDivElement>(cardGlass, card)
  const closeRefs = useMergeRefs<HTMLButtonElement>(closeGlass, shut)
  const scroller = useRef<HTMLDivElement | null>(null)
  const area = useRef<HTMLTextAreaElement | null>(null)
  useImperativeHandle(ref, () => ({ focus: () => area.current?.focus() }))

  /** The question of the answer that shows. */
  const [asked, setAsked] = useState('')
  const [stream, setStream] = useState<StreamState>(() => streamText(null, answer))
  const [seen, setSeen] = useState({ answer, open: isOpen })
  const atEnd = useRef(true)
  if (seen.answer !== answer || seen.open !== isOpen) {
    setSeen({ answer, open: isOpen })
    if (isOpen && !seen.open) {
      setStream(streamText(null, answer))
      setAsked('')
    } else if (seen.answer !== answer) {
      const el = scroller.current
      // Follow the end of the answer while the reader is at the end.
      atEnd.current = !el || el.scrollTop + el.clientHeight >= el.scrollHeight - 24
      setStream(streamText(stream, answer))
    }
  }
  useIsoLayoutEffect(() => {
    const el = scroller.current
    if (el && atEnd.current) el.scrollTop = el.scrollHeight
  }, [stream])

  useIsoLayoutEffect(() => {
    if (area.current) autoGrow(area.current, maxRows)
  }, [text, maxRows, p.mounted])

  const latest = useRef({ setOpen, onClose })
  latest.current = { setOpen, onClose }
  const close = () => {
    latest.current.setOpen(false)
    latest.current.onClose?.()
  }
  useEffect(() => {
    if (!isOpen) return
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null
    area.current?.focus({ preventScroll: true })
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      close()
    }
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('keydown', esc)
      const a = document.activeElement
      if ((!a || a === document.body || area.current === a || card.current?.contains(a) || shut.current === a) && back?.isConnected) back.focus({ preventScroll: true })
    }
  }, [isOpen])

  const send = () => {
    const q = text.trim()
    if (!q || busy) return
    onSubmit?.(text)
    setAsked(q)
    setText('')
    area.current?.focus({ preventScroll: true })
  }
  const keydown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isSendKey(e.nativeEvent)) return
    e.preventDefault()
    send()
  }
  const label = placeholder ?? t.placeholder

  if (!p.mounted) return null
  return (
    <div ref={p.ref} className={cx('lg-assistant', busy && 'is-busy', p.className, className)}>
      <div className="lg-assistant__glow" aria-hidden="true">
        <span className="lg-assistant__halo" />
        <span className="lg-assistant__ring" />
      </div>
      <div className="lg-assistant__panel" role="dialog" aria-label={t.label}>
        {(asked || answer || busy) && (
          <div ref={cardRefs} className="lg-glass lg-assistant__card">
            <div ref={scroller} className="lg-assistant__scroll">
              {asked && <p className="lg-assistant__question">{asked}</p>}
              <div className="lg-assistant__answer" aria-live="polite" aria-busy={busy}>
                {busy && !answer && <span className="lg-assistant__thinking">{t.thinking}</span>}
                {stream.settled && <span className="lg-assistant__settled">{stream.settled}</span>}
                {stream.chunks.map((c) => (
                  <span key={c.id} className="lg-assistant__chunk">
                    {c.text}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
        <div className="lg-assistant__bar">
          <button ref={closeRefs} type="button" className="lg-glass lg-assistant__close" aria-label={t.close} onClick={close}>
            <IconXmark />
          </button>
          <div ref={fieldGlass} className="lg-glass lg-assistant__field" onClick={(e) => e.target === e.currentTarget && area.current?.focus()}>
            <textarea
              ref={area}
              className="lg-assistant__input"
              rows={1}
              enterKeyHint="send"
              placeholder={label}
              aria-label={label}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={keydown}
            />
            <button type="button" className="lg-assistant__send" aria-label={t.send} disabled={busy || !text.trim()} onClick={send}>
              <IconArrowUp />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
