import { useCallback, useContext, useEffect, useId, useImperativeHandle, useRef, useState, type ButtonHTMLAttributes, type ComponentType, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { dropdownArea, focusBack, focusOverlay, holdPageScroll, rovingKey, scrimDim, type DropdownArea, type DropdownOption as CoreOption } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { useSurface } from '../context'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { IconCheck, IconChevronDown } from '../icons'
import { DropdownContext } from './GlassDropdownMenu'

/** One option of a dropdown item: `{ text, value, icon?, disabled? }`. `icon` is an icon component. */
export type DropdownOption = CoreOption<ComponentType<{ className?: string }>>

export interface GlassDropdownItemHandle {
  /** Opens the panel, closes it (`false`), or switches it (no argument). */
  toggle: (show?: boolean) => void
}

export interface GlassDropdownItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title' | 'value' | 'defaultValue' | 'onChange'> {
  /** The chosen option value. */
  value?: string | number
  defaultValue?: string | number
  /** An option was chosen. */
  onChange?: (value: string | number) => void
  options?: DropdownOption[]
  /** The title text. Defaults to the text of the chosen option. */
  title?: string
  disabled?: boolean
  /** The panel opened. */
  onOpen?: () => void
  /** The panel closed. */
  onClose?: () => void
  /** Content in the panel, under the options. */
  children?: ReactNode
  ref?: Ref<GlassDropdownItemHandle>
}

type Option = DropdownOption

/**
 * One title of a GlassDropdownMenu and its panel. The panel lists `options`
 * with a check mark on the chosen one, or shows your content (`children`).
 * The title shows the text of the chosen option.
 */
export function GlassDropdownItem({ value, defaultValue, onChange, options = [], title, disabled = false, onOpen, onClose, children, className, ref, ...rest }: GlassDropdownItemProps) {
  const ctx = useContext(DropdownContext)
  if (!ctx) throw new Error('GlassDropdownItem must be inside a GlassDropdownMenu')
  const [current, setCurrent] = useControllable<string | number | undefined>(value, defaultValue, onChange as (v: string | number | undefined) => void)
  const uid = useId()
  /** Your `id` goes on the title. */
  const titleId = rest.id ?? `${uid}-title`
  const panelId = `${uid}-panel`
  const custom = children != null && children !== false
  const open = ctx.active === uid
  const chosen = options.find((o) => o.value === current)
  const label = title ?? chosen?.text ?? options[0]?.text ?? ''
  const firstOn = options.findIndex((o) => o.value === current && !o.disabled)
  const focusIndex = firstOn >= 0 ? firstOn : options.findIndex((o) => !o.disabled)

  const { overlay, inSurface } = useSurface()
  const titleEl = useRef<HTMLButtonElement | null>(null)
  const scrim = usePresence<HTMLDivElement>(open && ctx.scrim, ctx.switching ? 'lg-instant' : 'lg-fade')
  const panel = usePresence<HTMLDivElement>(open, ctx.switching ? 'lg-instant' : 'lg-dropdown')
  // The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))

  const { toggle: toggleIn } = ctx
  const close = () => toggleIn(uid, false)
  const [area, setArea] = useState<DropdownArea | null>(null)
  const live = useRef({ place: () => {}, close, outside: ctx.closeOnClickOutside })
  live.current.close = close
  live.current.outside = ctx.closeOnClickOutside
  live.current.place = () => {
    const bar = ctx.bar.current
    if (bar) setArea(dropdownArea(bar, inSurface ? overlay : null, ctx.direction))
  }
  const toggle = useCallback(
    (show?: boolean) => {
      const next = show ?? !open
      if (next && disabled) return
      // Place the panel before it renders, so it can take the focus at once.
      if (next) live.current.place()
      toggleIn(uid, next)
    },
    [open, disabled, toggleIn, uid],
  )
  useImperativeHandle(ref, () => ({ toggle }), [toggle])
  function choose(o: Option) {
    if (o.disabled) return
    if (o.value !== current) setCurrent(o.value)
    close()
  }

  // ————— Where the panel goes —————

  const areaStyle: CSSProperties = { ['--lg-dropdown-tint' as string]: ctx.tint, ...(area ? { top: area.top, bottom: area.bottom } : { visibility: 'hidden' }) }
  const panelStyle: CSSProperties = area ? { left: area.left, width: area.width } : {}

  // ————— Keys —————

  function optionKey(e: KeyboardEvent<HTMLDivElement>) {
    const rows = [...(panel.ref.current?.querySelectorAll<HTMLElement>('.lg-dropdown__option') ?? [])]
    const i = rovingKey(rows.length, rows.indexOf(document.activeElement as HTMLElement), e.key, { axis: 'y', skip: (n) => !!options[n]?.disabled })
    if (i < 0) return
    e.preventDefault()
    rows[i].focus({ preventScroll: false })
  }
  /** Tab out of the panel closes it, and the focus goes back to the title. */
  function panelKey(e: KeyboardEvent<HTMLDivElement>) {
    const p = panel.ref.current
    if (e.key !== 'Tab' || !p) return
    const all = [...p.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled') && el.tabIndex >= 0)
    const a = document.activeElement
    const leaves = !custom || !all.length || (e.shiftKey ? a === all[0] || a === p : a === all[all.length - 1])
    if (!leaves) return
    e.preventDefault()
    close()
  }

  // ————— Open and close —————

  const events = useRef({ onOpen, onClose })
  events.current = { onOpen, onClose }
  useIsoLayoutEffect(() => {
    if (!open) return
    live.current.place()
    const place = () => live.current.place()
    const scrolled = (e: Event) => {
      if (!panel.ref.current?.contains(e.target as Node)) place()
    }
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const a = document.activeElement
      if (a && a !== document.body && !panel.ref.current?.contains(a) && !titleEl.current?.contains(a)) return
      e.preventDefault()
      live.current.close()
      focusBack(titleEl.current)
    }
    const outside = (e: PointerEvent) => {
      if (!live.current.outside) return
      const n = e.target as Node
      if (panel.ref.current?.contains(n) || scrim.ref.current?.contains(n) || ctx.bar.current?.contains(n)) return
      live.current.close()
    }
    document.addEventListener('keydown', esc)
    document.addEventListener('pointerdown', outside, true)
    addEventListener('resize', place)
    addEventListener('scroll', scrolled, true)
    const release = holdPageScroll(() => [scrim.ref.current, panel.ref.current])
    events.current.onOpen?.()
    return () => {
      release()
      document.removeEventListener('keydown', esc)
      document.removeEventListener('pointerdown', outside, true)
      removeEventListener('resize', place)
      removeEventListener('scroll', scrolled, true)
      events.current.onClose?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  // A passive effect: React puts back the focus it saw before a commit, so give it back after the commit.
  useEffect(() => {
    if (!open) return
    return () => {
      // Give the focus back only when it is in the closing panel, or nowhere.
      const a = document.activeElement
      if (!a || a === document.body || panel.ref.current?.contains(a)) focusBack(titleEl.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  // Close the panel when the item goes away.
  useEffect(() => () => live.current.close(), [])
  // The focus goes into the panel when it shows: the chosen option, or your `autoFocus` control.
  const focusPanel = useCallback((el: HTMLDivElement | null) => {
    if (el) focusOverlay(el)
  }, [])
  const panelRefs = useMergeRefs<HTMLDivElement>(glass, panel.ref, focusPanel)

  return (
    <>
      <button
        {...rest}
        id={titleId}
        ref={titleEl}
        type="button"
        className={cx('lg-dropdown__title', open && 'is-open', className)}
        disabled={disabled}
        aria-haspopup={custom ? 'dialog' : 'listbox'}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={(e) => {
          rest.onClick?.(e)
          toggle()
        }}
      >
        <span className="lg-dropdown__label">{label}</span>
        <IconChevronDown className="lg-dropdown__arrow" />
      </button>
      <Layer className="lg-dropdown-layer">
        <div className={cx('lg-dropdown__area', `is-${ctx.direction}`)} style={areaStyle}>
          {/* The scrim closes on click, not on press: then the focus can go back to the title. */}
          {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim lg-dropdown__scrim', scrim.className)} onClick={() => ctx.closeOnClickOutside && close()} />}
          {panel.mounted && (
            <div
              id={panelId}
              ref={panelRefs}
              className={cx('lg-glass lg-dropdown__panel', panel.className)}
              style={panelStyle}
              role={custom ? 'dialog' : undefined}
              aria-labelledby={custom ? titleId : undefined}
              tabIndex={-1}
              onKeyDown={panelKey}
            >
              {options.length > 0 && (
                <div className="lg-dropdown__options" role="listbox" aria-labelledby={titleId} onKeyDown={optionKey}>
                  {options.map((o, i) => {
                    const on = o.value === current
                    const Icon = o.icon
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="option"
                        className={cx('lg-dropdown__option', on && 'is-selected')}
                        aria-selected={on}
                        tabIndex={i === focusIndex ? 0 : -1}
                        disabled={o.disabled}
                        data-autofocus={i === focusIndex || undefined}
                        onClick={() => choose(o)}
                      >
                        {Icon && <Icon className="lg-dropdown__icon" />}
                        <span className="lg-dropdown__text">{o.text}</span>
                        {on && <IconCheck className="lg-dropdown__check" />}
                      </button>
                    )
                  })}
                </div>
              )}
              {custom && <div className="lg-dropdown__content">{children}</div>}
            </div>
          )}
        </div>
      </Layer>
    </>
  )
}
