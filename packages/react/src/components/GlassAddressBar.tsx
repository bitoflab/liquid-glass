import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type Ref } from 'react'
import { ADDRESS_LABELS, displayHost, trackScrollDown, wake, type AddressLabels } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { IconChevronLeft, IconClear, IconMore, IconPageMenu, IconReload, IconXmark } from '../icons'
import { cx } from '../util'
import { GlassButton } from './GlassButton'

export interface GlassAddressBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSubmit'> {
  /** The page address. The bar shows its host, without `www.`. */
  url: string
  /** The loading progress, 0 to 1. Null or 1 hides the line. */
  progress?: number | null
  /** False disables the Back button. */
  canGoBack?: boolean
  minimize?: 'never' | 'onScrollDown'
  /** The text in the empty address field. */
  placeholder?: string
  labels?: Partial<AddressLabels>
  /** The address field is open. */
  editing?: boolean
  defaultEditing?: boolean
  onEditingChange?: (editing: boolean) => void
  /** The bar is small, after a scroll down. */
  minimized?: boolean
  defaultMinimized?: boolean
  onMinimizedChange?: (minimized: boolean) => void
  onBack?: () => void
  onMore?: (button: HTMLElement) => void
  /** The page menu button, before the site name. */
  onPage?: (button: HTMLElement) => void
  onReload?: () => void
  onStop?: () => void
  /** Return in the address field: the text as typed. */
  onSubmit?: (text: string) => void
  ref?: Ref<HTMLDivElement>
}

/**
 * The Safari address bar of iOS 26, at the bottom of the screen: a Back
 * button, a glass pill with the site name, and a More button. A press on the
 * site name opens a field for a new address; Return fires `onSubmit`.
 * `progress` shows a loading line in the pill.
 *
 * With `minimize="onScrollDown"` the bar shrinks to a small pill with the site
 * name when the content scrolls down. A press on the small pill expands it.
 *
 * `onPage` and `onMore` get the pressed button, so a GlassMenu can open at it
 * (`anchor`).
 */
export function GlassAddressBar({
  url,
  progress = null,
  canGoBack = true,
  minimize = 'never',
  placeholder = 'Search or enter website name',
  labels,
  editing,
  defaultEditing = false,
  onEditingChange,
  minimized,
  defaultMinimized = false,
  onMinimizedChange,
  onBack,
  onMore,
  onPage,
  onReload,
  onStop,
  onSubmit,
  className,
  ref,
  ...rest
}: GlassAddressBarProps) {
  const text: AddressLabels = { ...ADDRESS_LABELS, ...labels }
  const host = displayHost(url)
  const loading = progress !== null && progress < 1
  const [isEditing, setEditing] = useControllable(editing, defaultEditing, onEditingChange)
  const [isMin, setMin] = useControllable(minimized, defaultMinimized, onMinimizedChange)

  const root = useRef<HTMLDivElement | null>(null)
  const pill = useRef<HTMLDivElement | null>(null)
  const field = useRef<HTMLInputElement | null>(null)
  const hostButton = useRef<HTMLButtonElement | null>(null)
  const rootRefs = useMergeRefs<HTMLDivElement>(root, ref)
  const glass = useGlass({ material: 'regular' })
  const pillRefs = useMergeRefs<HTMLDivElement>(pill, glass)

  // ————— The address field —————
  const [draft, setDraft] = useState('')
  // The field opens with the address: set it in the same render, so it is in the field to select.
  const [wasEditing, setWasEditing] = useState(false)
  if (isEditing !== wasEditing) {
    setWasEditing(isEditing)
    if (isEditing) setDraft(url)
  }
  const refocus = useRef(false)
  useIsoLayoutEffect(() => {
    if (isEditing) {
      if (isMin) setMin(false)
      field.current?.focus()
      field.current?.select()
    } else if (refocus.current) {
      refocus.current = false
      hostButton.current?.focus()
    }
    // Only when the field opens or closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing])
  const close = (back: boolean) => {
    refocus.current = back
    setEditing(false)
  }
  const submit = () => {
    const t = draft.trim()
    if (!t) return
    onSubmit?.(t)
    close(false)
  }
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    // Enter that ends an IME composition does not submit.
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      submit()
    }
  }
  const clear = () => {
    setDraft('')
    field.current?.focus()
  }
  const pressHost = () => (isMin ? setMin(false) : setEditing(true))
  const pressPill = (e: MouseEvent<HTMLDivElement>) => {
    // A press on the small pill, also beside the name, expands the bar.
    if (isMin && e.target === pill.current) setMin(false)
  }

  // ————— Minimize on scroll down —————
  const { scroller } = useSurface()
  const state = useRef({ setMin, isMin, isEditing })
  state.current = { setMin, isMin, isEditing }
  useEffect(() => {
    if (minimize !== 'onScrollDown' || !root.current) return
    return (
      trackScrollDown(
        root.current,
        scroller ?? window,
        (down) => state.current.setMin(down && !state.current.isEditing),
        () => state.current.isMin,
      ) ?? undefined
    )
  }, [minimize, scroller])

  // The pill changes size: a short spring hides the jump.
  const before = useRef<DOMRect | null>(null)
  const prev = useRef(`${isMin}|${isEditing}`)
  if (prev.current !== `${isMin}|${isEditing}`) {
    prev.current = `${isMin}|${isEditing}`
    before.current = pill.current?.getBoundingClientRect() ?? null
  }
  useIsoLayoutEffect(() => {
    const a = before.current
    before.current = null
    const el = pill.current
    if (!el || !a?.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const b = el.getBoundingClientRect()
    if (!b.width) return
    const dx = a.left + a.width / 2 - (b.left + b.width / 2)
    const dy = a.top + a.height / 2 - (b.top + b.height / 2)
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: 'none' }], {
      duration: 450,
      easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)',
    })
    wake(500)
  }, [isMin, isEditing])
  useEffect(() => wake(400), [progress])

  const sides = !isMin && !isEditing
  return (
    <div ref={rootRefs} className={cx('lg-addressbar', isMin && 'is-minimized', isEditing && 'is-editing', className)} {...rest}>
      {sides && (
        <GlassButton className="lg-addressbar__side" shape="circle" label={text.back} disabled={!canGoBack} onClick={() => onBack?.()}>
          <IconChevronLeft />
        </GlassButton>
      )}
      <div ref={pillRefs} className="lg-glass lg-addressbar__pill" onClick={pressPill}>
        {isEditing ? (
          <>
            <input
              ref={field}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="lg-addressbar__input"
              type="text"
              inputMode="url"
              enterKeyHint="go"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={placeholder}
              aria-label={text.address}
              onKeyDown={key}
              onBlur={() => close(false)}
            />
            {draft && (
              <button type="button" className="lg-addressbar__icon lg-addressbar__clear" aria-label={text.clear} onPointerDown={(e) => e.preventDefault()} onClick={clear}>
                <IconClear />
              </button>
            )}
          </>
        ) : (
          <>
            {!isMin && (
              <button type="button" className="lg-addressbar__icon" aria-label={text.page} onClick={(e) => onPage?.(e.currentTarget)}>
                <IconPageMenu />
              </button>
            )}
            <button ref={hostButton} type="button" className="lg-addressbar__host" aria-label={`${text.address}, ${host}`} onClick={pressHost}>
              {host}
            </button>
            {!isMin && (
              <button type="button" className="lg-addressbar__icon" aria-label={loading ? text.stop : text.reload} onClick={() => (loading ? onStop?.() : onReload?.())}>
                {loading ? <IconXmark /> : <IconReload />}
              </button>
            )}
          </>
        )}
        {loading && !isEditing && (
          <span className="lg-addressbar__progress" aria-hidden="true">
            <span className="lg-addressbar__fill" style={{ '--lg-p': progress ?? 0 } as CSSProperties} />
          </span>
        )}
      </div>
      {sides && (
        <GlassButton className="lg-addressbar__side" shape="circle" label={text.more} onClick={(e) => onMore?.(e.currentTarget)}>
          <IconMore />
        </GlassButton>
      )}
    </div>
  )
}
