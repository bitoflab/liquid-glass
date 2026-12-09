import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import {
  HOME_SCREEN_LABELS,
  attachHomeGestures,
  createFlip,
  homeCell,
  homeFind,
  homeKeyTarget,
  homeMove,
  homeRemove,
  isHomeFolder,
  pageAt,
  scrollToPage,
  trackPages,
  type HomeApp,
  type HomeItem,
  type HomeScreenLabels,
  type HomeSpot,
} from '@bitoflab/liquid-glass-core'
import { useControllable } from '../hooks'
import { IconMinus } from '../icons'
import { cx } from '../util'
import { GlassAppIcon, GlassDock } from './GlassAppIcon'
import { GlassButton } from './GlassButton'
import { GlassFolder } from './GlassFolder'
import { GlassPageControl } from './GlassPageControl'

export interface GlassHomeScreenProps {
  /** The pages: each page is a list of apps and folders. A folder has `apps`. */
  pages?: HomeItem[][]
  defaultPages?: HomeItem[][]
  onPagesChange?: (pages: HomeItem[][]) => void
  /** The page in view, from 0. */
  page?: number
  defaultPage?: number
  onPageChange?: (page: number) => void
  /** Edit mode: the icons jiggle and can move. */
  editing?: boolean
  defaultEditing?: boolean
  onEditingChange?: (editing: boolean) => void
  /** The apps of the Dock. */
  dock?: HomeItem[]
  labels?: Partial<HomeScreenLabels>
  /** An app was pressed, on a page, in a folder or in the Dock. */
  onLaunch?: (app: HomeApp) => void
  /** The minus badge, or Delete, removed an item. `pages` no longer has it. */
  onRemove?: (item: HomeItem) => void
  /** The picture of an item without `src`. */
  renderIcon?: (item: HomeApp) => ReactNode
  className?: string
  style?: CSSProperties
}

const NONE: HomeItem[][] = []
const NO_DOCK: HomeItem[] = []

/**
 * The Home Screen: pages of GlassAppIcon and GlassFolder items in a grid of
 * 4 columns and 6 rows, GlassPageControl dots, and a GlassDock at the bottom.
 * A long press starts edit mode: the icons jiggle, a minus badge removes an
 * icon, and a drag moves an icon. With the keyboard, the context menu key
 * starts edit mode, the arrow keys move the focused icon, Delete removes it,
 * and Escape ends edit mode.
 */
export function GlassHomeScreen({
  pages: pagesProp,
  defaultPages = NONE,
  onPagesChange,
  page: pageProp,
  defaultPage = 0,
  onPageChange,
  editing: editingProp,
  defaultEditing = false,
  onEditingChange,
  dock = NO_DOCK,
  labels,
  onLaunch,
  onRemove,
  renderIcon,
  className,
  style,
}: GlassHomeScreenProps) {
  const [pages, setPages] = useControllable(pagesProp, defaultPages, onPagesChange)
  const [page, setPage] = useControllable(pageProp, defaultPage, onPageChange)
  const [editing, setEditing] = useControllable(editingProp, defaultEditing, onEditingChange)
  const text: HomeScreenLabels = { ...HOME_SCREEN_LABELS, ...labels }
  const root = useRef<HTMLDivElement | null>(null)
  const track = useRef<HTMLDivElement | null>(null)

  // ————— The pages on screen —————
  const [drag, setDrag] = useState<{ id: HomeItem['id']; from: HomeSpot; preview: HomeItem[][] } | null>(null)
  const view = drag?.preview ?? pages
  const base = view.length ? view : [[]]
  const shown = editing && base[base.length - 1].length ? [...base, []] : base
  const [status, setStatus] = useState('')

  // The newest values, for the gesture callbacks.
  const latest = useRef({ pages, editing, drag, setPages, setEditing, setPage })
  latest.current = { pages, editing, drag, setPages, setEditing, setPage }

  // ————— Page tracking —————
  useEffect(() => {
    const t = track.current
    if (!t) return
    const stop = trackPages(
      t,
      (i) => latest.current.setPage(i),
      () => {},
    )
    requestAnimationFrame(() => scrollToPage(t, pageRef.current, false))
    return stop
  }, [])
  const pageRef = useRef(page)
  pageRef.current = page
  useEffect(() => {
    const t = track.current
    if (t && page !== pageAt(t)) scrollToPage(t, page)
  }, [page])
  // The page in view stays in range when pages go away.
  useEffect(() => {
    if (page > shown.length - 1) setPage(Math.max(0, shown.length - 1))
  }, [shown.length])

  // ————— Folders: open one at a time, never in edit mode —————
  const [openFolder, setOpenFolder] = useState<HomeItem['id'] | null>(null)
  function setFolder(id: HomeItem['id'], open: boolean) {
    if (open && editing) return
    setOpenFolder((cur) => (open ? id : cur === id ? null : cur))
  }
  function launch(app: HomeApp) {
    if (latest.current.editing) return
    setOpenFolder(null)
    onLaunch?.(app)
  }

  // ————— Edit mode —————
  const wasEditing = useRef(editing)
  useEffect(() => {
    // Only a change of edit mode is said, not the mode at mount.
    if (wasEditing.current === editing) return
    wasEditing.current = editing
    if (editing) {
      setOpenFolder(null)
      setStatus(text.editing)
    } else setStatus('')
  }, [editing])

  // ————— Motion: the other icons glide to their new places —————
  const flip = useMemo(() => createFlip(() => track.current), [])
  const pendingFlip = useRef(false)
  const animated = (change: () => void) => {
    flip.record()
    pendingFlip.current = true
    change()
  }
  useLayoutEffect(() => {
    if (!pendingFlip.current) return
    pendingFlip.current = false
    flip.play()
  })

  // ————— Focus after a move or a removal —————
  const focusNext = useRef<HomeItem['id'] | null | undefined>(undefined)
  useEffect(() => {
    const id = focusNext.current
    if (id === undefined) return
    focusNext.current = undefined
    if (id === null) return root.current?.focus({ preventScroll: true })
    root.current?.querySelector<HTMLElement>(`.lg-home__cell[data-flip="${CSS.escape(String(id))}"] .lg-home__item > .lg-appicon`)?.focus({ preventScroll: true })
  })

  function remove(at: HomeSpot) {
    const item = pages[at.page]?.[at.index]
    if (!item) return
    const next = homeRemove(pages, at)
    setPages(next)
    onRemove?.(item)
    setStatus(text.removed(item.label))
    // The focus goes to the item that takes the place, or to the one before.
    const p = Math.min(at.page, next.length - 1)
    const list = next[p] ?? []
    focusNext.current = list[Math.min(at.index, list.length - 1)]?.id ?? null
  }

  // ————— Gestures —————
  useEffect(() => {
    if (!root.current) return
    const g = attachHomeGestures(root.current, {
      track: () => track.current,
      editing: () => latest.current.editing,
      onEdit: () => latest.current.setEditing(true),
      onDragStart: (from) => {
        const { pages } = latest.current
        const item = pages[from.page]?.[from.index]
        if (item) setDrag({ id: item.id, from, preview: pages })
      },
      onDragOver: (to) => {
        const { pages, drag } = latest.current
        if (!drag) return
        animated(() => setDrag({ ...drag, preview: homeMove(pages, drag.from, to, false) }))
      },
      onDrop: () => {
        const { pages, drag, setPages } = latest.current
        if (!drag) return
        const at = homeFind(drag.preview, drag.id)
        const moved = !!at && (at.page !== drag.from.page || at.index !== drag.from.index)
        animated(() => {
          setDrag(null)
          if (at && moved) setPages(homeMove(pages, drag.from, at))
        })
        // The moved icon keeps the focus that the press gave it.
        if (moved) focusNext.current = drag.id
      },
      onEndEdit: () => latest.current.setEditing(false),
    })
    return () => g.destroy()
  }, [])

  // ————— Keyboard —————
  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    if (!editing || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') {
      e.preventDefault()
      setEditing(false)
      return
    }
    const t = e.target as Element
    const cell = t.closest<HTMLElement>('.lg-home__cell')
    if (!cell || t.closest('.lg-home__remove')) return
    const at = { page: Number(cell.dataset.homePage), index: Number(cell.dataset.homeIndex) }
    const item = pages[at.page]?.[at.index]
    if (!item) return
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      remove(at)
      return
    }
    const to = homeKeyTarget(pages, at, e.key)
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    if (!to) return
    const next = homeMove(pages, at, to)
    animated(() => setPages(next))
    const now = homeFind(next, item.id)
    if (!now) return
    const { row, column } = homeCell(now.index)
    setStatus(text.moved(item.label, now.page + 1, row, column))
    setPage(now.page)
    focusNext.current = item.id
  }

  const icon = (item: HomeItem) =>
    isHomeFolder(item) ? (
      <GlassFolder label={item.label} badge={item.badge} open={openFolder === item.id} onOpenChange={(o) => setFolder(item.id, o)}>
        {item.apps.map((app) => (
          <GlassAppIcon key={app.id} label={app.label} src={app.src} badge={app.badge} appearance={app.appearance} onClick={() => launch(app)}>
            {renderIcon?.(app)}
          </GlassAppIcon>
        ))}
      </GlassFolder>
    ) : (
      <GlassAppIcon label={item.label} src={item.src} badge={item.badge} appearance={item.appearance} onClick={() => launch(item)}>
        {renderIcon?.(item)}
      </GlassAppIcon>
    )

  return (
    <div ref={root} className={cx('lg-home', editing && 'is-editing', drag && 'is-dragging', className)} style={style} role="region" aria-label={text.region} tabIndex={-1} onKeyDown={keydown}>
      {editing && (
        <div className="lg-home__bar">
          <GlassButton className="lg-home__done" onClick={() => setEditing(false)}>
            {text.done}
          </GlassButton>
        </div>
      )}
      <div ref={track} className="lg-home__pages">
        {shown.map((list, p) => (
          <div key={p} className="lg-home__page" role="group" aria-label={text.page(p + 1, shown.length)}>
            <div className="lg-home__grid">
              {list.map((item, i) => (
                <div key={item.id} className={cx('lg-home__cell', drag?.id === item.id && 'is-dragging')} data-home-page={p} data-home-index={i} data-flip={String(item.id)}>
                  <div className="lg-home__item">
                    {icon(item)}
                    {editing && (
                      <button type="button" className="lg-home__remove" aria-label={text.remove(item.label)} onClick={() => remove({ page: p, index: i })}>
                        <IconMinus />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {shown.length > 1 && <GlassPageControl className="lg-home__dots" value={page} onChange={setPage} count={shown.length} label={text.pages} />}
      {dock.length > 0 && (
        <GlassDock className="lg-home__dock">
          {dock.map((item) => (
            <Fragment key={item.id}>{icon(item)}</Fragment>
          ))}
        </GlassDock>
      )}
      <span className="lg-home__status" role="status">
        {status}
      </span>
    </div>
  )
}

