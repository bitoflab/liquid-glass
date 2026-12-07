import { Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { anchor, contentBox, trackSelection } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { IconChevronLeft, IconChevronRight } from '../icons'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface EditMenuItem {
  label: string
  value?: string
  disabled?: boolean
}

export interface GlassEditMenuProps {
  items: (EditMenuItem | string)[]
  /** Fires with the item and the selected text at the time. */
  onSelect?: (item: EditMenuItem, text: string) => void
  perPage?: number
  /**
   * What opens the menu:
   * - `selection`: a text selection in the content (not inside a text field).
   * - `contextmenu`: a right click or a long press on the content.
   * - `manual`: only `open`.
   */
  trigger?: 'selection' | 'contextmenu' | 'manual'
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  label?: string
  className?: string
  /** The content. */
  children?: ReactNode
}

const HIDDEN: CSSProperties = { left: '0px', top: '0px', visibility: 'hidden' }

/**
 * The edit menu (Cut, Copy, Paste…): a row of actions in a glass capsule over
 * selected text, as UIKit `UIEditMenuInteraction`. More actions than
 * `perPage` go on more pages, with arrow buttons at the ends.
 */
export function GlassEditMenu({
  items,
  onSelect,
  perPage = 4,
  trigger = 'selection',
  open,
  defaultOpen = false,
  onOpenChange,
  label = 'Edit menu',
  className,
  children,
}: GlassEditMenuProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const { overlay } = useSurface()
  const content = useRef<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-grow')
  const glass = useGlass({ material: 'thick' })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref)
  const [page, setPage] = useState(0)
  const [style, setStyle] = useState<CSSProperties>(HIDDEN)
  /** The box the menu points at, in viewport coordinates. Null: the content. */
  const box = useRef<DOMRectReadOnly | null>(null)

  const list = items.map((i) => (typeof i === 'string' ? { label: i } : i))
  const n = Math.max(1, perPage)
  const pages: EditMenuItem[][] = []
  for (let i = 0; i < list.length; i += n) pages.push(list.slice(i, i + n))
  if (!pages.length) pages.push([])
  const shown = pages[Math.min(page, pages.length - 1)]

  const latest = useRef({ setOpen, overlay })
  latest.current = { setOpen, overlay }

  const place = () => {
    const panel = p.ref.current
    if (!panel || !content.current) return
    const t = box.current ?? contentBox(content.current)
    const c = latest.current.overlay ?? document.body
    const top = c === document.body ? 0 : c.getBoundingClientRect().top
    // Above the selection when there is room, as on iOS.
    const side = t.top - top >= panel.offsetHeight + 20 ? 'top' : 'bottom'
    const r = anchor(t, c, { width: panel.offsetWidth, height: panel.offsetHeight }, side, 10)
    setStyle({ left: `${r.left}px`, top: `${r.top}px`, transformOrigin: `${r.originX}px ${r.originY}px` })
  }
  useIsoLayoutEffect(() => {
    if (isOpen) place()
  }, [isOpen, page, p.mounted])

  const isOpenRef = useRef(isOpen)
  isOpenRef.current = isOpen
  const show = (at: DOMRectReadOnly | null) => {
    box.current = at
    setPage(0)
    if (isOpenRef.current) place()
    else {
      setStyle(HIDDEN)
      latest.current.setOpen(true)
    }
  }
  const showRef = useRef(show)
  showRef.current = show

  useEffect(() => {
    if (trigger !== 'selection' || !content.current) return
    return trackSelection(content.current, (b) => (b ? showRef.current(b) : latest.current.setOpen(false)))
  }, [trigger])

  useEffect(() => {
    if (!isOpen) {
      box.current = null
      return
    }
    const close = () => latest.current.setOpen(false)
    const outside = (e: PointerEvent) => {
      if (!p.ref.current?.contains(e.target as Node)) close()
    }
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', esc)
    addEventListener('resize', close)
    addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', esc)
      removeEventListener('resize', close)
      removeEventListener('scroll', close, true)
    }
  }, [isOpen])

  const choose = (item: EditMenuItem) => {
    if (item.disabled) return
    onSelect?.(item, document.getSelection()?.toString() ?? '')
    setOpen(false)
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])')]
    const i = all.indexOf(document.activeElement as HTMLElement)
    all[(i + d + all.length) % all.length]?.focus()
  }

  return (
    <>
      <div
        ref={content}
        className="lg-editmenu-source"
        onContextMenu={(e) => {
          if (trigger !== 'contextmenu') return
          e.preventDefault()
          show(new DOMRect(e.clientX, e.clientY, 0, 0))
        }}
      >
        {children}
      </div>
      <Layer className="lg-layer--passive">
        {p.mounted && (
          // onMouseDown: a press on the menu keeps the text selected.
          <div
            ref={refs}
            className={cx('lg-glass lg-editmenu', p.className, className)}
            style={style}
            role="menu"
            aria-label={label}
            onMouseDown={(e) => e.preventDefault()}
            onKeyDown={key}
          >
            {page > 0 && (
              <button type="button" className="lg-editmenu__page" aria-label="Previous actions" onClick={() => setPage(page - 1)}>
                <IconChevronLeft />
              </button>
            )}
            {shown.map((item, i) => (
              <Fragment key={item.label}>
                {i > 0 && <span className="lg-editmenu__divider" aria-hidden="true" />}
                <button type="button" role="menuitem" className="lg-editmenu__item" disabled={item.disabled} onClick={() => choose(item)}>
                  {item.label}
                </button>
              </Fragment>
            ))}
            {page < pages.length - 1 && (
              <button type="button" className="lg-editmenu__page" aria-label="More actions" onClick={() => setPage(page + 1)}>
                <IconChevronRight />
              </button>
            )}
          </div>
        )}
      </Layer>
    </>
  )
}
