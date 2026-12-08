import { useRef, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type Ref } from 'react'
import { wake } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { IconClear, IconSearch, IconXmark } from '../icons'
import { cx } from '../util'
import { GlassButton } from './GlassButton'

export interface GlassSearchButtonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange' | 'onSubmit'> {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** The field is open. */
  expanded?: boolean
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  /** Return in the field. */
  onSubmit?: (value: string) => void
  placeholder?: string
  /** The accessible name of the button and the field. */
  label?: string
  /** The accessible name of the Close button. */
  closeLabel?: string
  ref?: Ref<HTMLDivElement>
}

/**
 * Search that starts as a glass button, as `searchToolbarBehavior(.minimize)`
 * on iOS 26. A press grows the button into a search field, with a Close
 * button beside it. Close or Escape clears the text and makes it a button
 * again; so does a blur while the field is empty.
 *
 * In a flex row, such as a toolbar, the open field takes the free space.
 * Hide the other items of the row with `expanded` if you like.
 */
export function GlassSearchButton({
  value,
  defaultValue = '',
  onChange,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  onSubmit,
  placeholder = 'Search',
  label = 'Search',
  closeLabel = 'Close',
  className,
  ref,
  ...rest
}: GlassSearchButtonProps) {
  const [text, setText] = useControllable(value, defaultValue, onChange)
  const [isOpen, setOpen] = useControllable(expanded, defaultExpanded, onExpandedChange)
  const root = useRef<HTMLDivElement | null>(null)
  const rootRefs = useMergeRefs<HTMLDivElement>(root, ref)
  const glass = useGlass({ material: 'regular' })
  const input = useRef<HTMLInputElement | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)

  const refocus = useRef(false)
  const first = useRef(true)
  useIsoLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    wake(600)
    closing.current = false
    if (isOpen) input.current?.focus({ preventScroll: true })
    else if (refocus.current) opener.current?.focus({ preventScroll: true })
    refocus.current = false
  }, [isOpen])
  const closing = useRef(false)
  const close = (back: boolean) => {
    closing.current = true
    setText('')
    refocus.current = back
    setOpen(false)
  }
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      close(true)
    }
  }
  const blur = (e: FocusEvent<HTMLInputElement>) => {
    // The field closes already (Escape, Close): its removal blurs it.
    if (closing.current) return
    // A move to the Close button or the clear button is not a blur of the search.
    if (root.current?.contains(e.relatedTarget as Node)) return
    if (!text) close(false)
  }
  const clear = () => {
    setText('')
    input.current?.focus()
  }

  return (
    <div ref={rootRefs} className={cx('lg-searchbtn', isOpen && 'is-expanded', className)} {...rest}>
      <form
        ref={glass}
        className="lg-glass lg-searchbtn__box"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.(text)
        }}
      >
        {!isOpen ? (
          <button ref={opener} type="button" className="lg-searchbtn__open" aria-label={label} aria-expanded="false" onClick={() => setOpen(true)}>
            <IconSearch />
          </button>
        ) : (
          <>
            <IconSearch className="lg-searchbtn__icon" />
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="lg-searchbtn__input"
              type="search"
              enterKeyHint="search"
              placeholder={placeholder}
              aria-label={label}
              onKeyDown={key}
              onBlur={blur}
            />
            {text && (
              <button type="button" className="lg-searchbtn__clear" aria-label="Clear text" onMouseDown={(e) => e.preventDefault()} onClick={clear}>
                <IconClear />
              </button>
            )}
          </>
        )}
      </form>
      {isOpen && (
        <GlassButton className="lg-searchbtn__close" shape="circle" label={closeLabel} onClick={() => close(true)}>
          <IconXmark />
        </GlassButton>
      )}
    </div>
  )
}
