import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { PHOTO_PICKER_LABELS, formatTime, gridColumns, photoCollections, photoGridKey, searchPhotos, setPhoto, togglePhoto, type PhotoItem, type PhotoPickerLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconCheck, IconChevronLeft, IconXmark } from '../icons'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassSearchField } from './GlassSearchField'
import { GlassSegmented } from './GlassSegmented'
import { GlassSheet, type SheetDetent } from './GlassSheet'

type Id = PhotoItem['id']

export interface GlassPhotoPickerProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The ids of the selected items, in the order of selection. */
  value?: Id[]
  defaultValue?: Id[]
  onChange?: (ids: Id[]) => void
  items: PhotoItem[]
  /** The most items to select. 0: no limit. */
  limit?: number
  labels?: Partial<PhotoPickerLabels>
  /** Add was pressed (or an item, with `limit` 1). The sheet closes. */
  onAdd?: (ids: Id[]) => void
  /** The sheet closed without Add: Cancel, Escape, a drag down or a press on the dimmed page. */
  onCancel?: () => void
}

const NONE: Id[] = []
const DETENTS: SheetDetent[] = ['medium', 'large']

/**
 * The iOS 26 photo picker: a sheet with Cancel, the title and Add, a search
 * field, a grid of square thumbnails, and Photos / Collections at the bottom.
 * A press selects a thumbnail, and a numbered badge shows the order.
 * A drag across the thumbnails selects several. With `limit` 1, a press
 * picks the item and closes the sheet.
 */
export function GlassPhotoPicker({ open, defaultOpen = false, onOpenChange, value, defaultValue = NONE, onChange, items, limit = 0, labels, onAdd, onCancel }: GlassPhotoPickerProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [selected, setSelectedValue] = useControllable(value, defaultValue, onChange)
  const text: PhotoPickerLabels = { ...PHOTO_PICKER_LABELS, ...labels }
  const [detent, setDetent] = useState<SheetDetent>('large')
  const [tab, setTab] = useState<string | number>('photos')
  const [query, setQuery] = useState('')
  const [album, setAlbum] = useState<string | null>(null)
  const grid = useRef<HTMLDivElement | null>(null)
  const footer = useGlass({ material: 'regular' })

  // The newest selection, for a drag that changes it before the next render.
  const latest = useRef(selected)
  latest.current = selected
  const select = (next: Id[]) => {
    latest.current = next
    setSelectedValue(next)
  }

  const collections = photoCollections(items)
  const shownItems = searchPhotos(album ? items.filter((i) => i.collection === album) : items, query)
  // A search looks in all the items, also from the Collections tab.
  const showGrid = tab === 'photos' || album !== null || query.trim() !== ''
  const full = limit > 0 && selected.length >= limit
  const order = (id: Id) => selected.indexOf(id) + 1
  const blocked = (id: Id) => full && limit !== 1 && !selected.includes(id)
  const name = (it: PhotoItem, i: number) => {
    const n = it.alt || text.item(i, shownItems.length)
    return it.video != null ? `${n}, ${text.video(it.video)}` : n
  }
  const tabs = [
    { label: text.photos, value: 'photos' },
    { label: text.collections, value: 'collections' },
  ]

  // Any close without Add is a cancel.
  const added = useRef(false)
  const wasOpen = useRef(isOpen)
  const cancel = useRef(onCancel)
  cancel.current = onCancel
  useEffect(() => {
    if (isOpen) {
      added.current = false
      setQuery('')
      setAlbum(null)
    } else if (wasOpen.current && !added.current) cancel.current?.()
    wasOpen.current = isOpen
  }, [isOpen])
  function add(ids = latest.current) {
    added.current = true
    onAdd?.([...ids])
    setOpen(false)
  }
  function press(it: PhotoItem) {
    if (limit === 1) {
      select([it.id])
      add([it.id])
      return
    }
    select(togglePhoto(latest.current, it.id, limit))
  }
  const changeTab = (t: string | number) => {
    setTab(t)
    setAlbum(null)
  }

  // The focus moves in the grid with the arrow keys: one item at a time has tabindex 0.
  const [focusIndex, setFocusIndex] = useState(0)
  const index = focusIndex < shownItems.length ? focusIndex : 0
  const moveTo = useRef(-1)
  useEffect(() => {
    if (moveTo.current < 0) return
    grid.current?.querySelectorAll<HTMLElement>('.lg-photopicker__item')[moveTo.current]?.focus()
    moveTo.current = -1
  })
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === ' ' || e.key === 'Enter') {
      const it = shownItems[index]
      if (!it) return
      e.preventDefault()
      press(it)
      return
    }
    const next = photoGridKey(e.key, index, shownItems.length, gridColumns(grid.current))
    if (next < 0) return
    e.preventDefault()
    moveTo.current = next
    setFocusIndex(next)
  }
  function focusin(e: FocusEvent<HTMLDivElement>) {
    const i = Number((e.target as HTMLElement).dataset?.index)
    if (Number.isInteger(i)) setFocusIndex(i)
  }

  // A drag to the side from a thumbnail selects (or clears) each thumbnail it crosses, as in Photos.
  // A drag up or down scrolls the grid.
  const swipe = useRef<{ x: number; y: number; on: boolean; active: boolean } | null>(null)
  const swiped = useRef(false)
  const itemAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.lg-photopicker__item')
    return el && grid.current?.contains(el) ? shownItems[Number(el.dataset.index)] : undefined
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    swiped.current = false
    if (e.button !== 0 || limit === 1) return
    const it = itemAt(e.clientX, e.clientY)
    if (it) swipe.current = { x: e.clientX, y: e.clientY, on: !latest.current.includes(it.id), active: false }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const s = swipe.current
    if (!s) return
    if (!s.active) {
      const dx = Math.abs(e.clientX - s.x)
      const dy = Math.abs(e.clientY - s.y)
      if (dy > 10 && dy > dx) return void (swipe.current = null)
      if (dx < 10) return
      s.active = true
      grid.current?.setPointerCapture?.(e.pointerId)
      const first = itemAt(s.x, s.y)
      if (first) select(setPhoto(latest.current, first.id, s.on, limit))
    }
    const it = itemAt(e.clientX, e.clientY)
    if (it) select(setPhoto(latest.current, it.id, s.on, limit))
  }
  function up() {
    if (swipe.current?.active) swiped.current = true
    swipe.current = null
  }
  function click(it: PhotoItem) {
    // The click after a drag does not toggle the last thumbnail again.
    if (swiped.current) return void (swiped.current = false)
    press(it)
  }

  return (
    <GlassSheet
      open={isOpen}
      onOpenChange={setOpen}
      detent={detent}
      onDetentChange={setDetent}
      detents={DETENTS}
      label={text.title}
      header={
        <div className="lg-photopicker__head">
          <GlassButton shape="circle" label={text.cancel} onClick={() => setOpen(false)}>
            <IconXmark />
          </GlassButton>
          <span className="lg-photopicker__heading">
            <span className="lg-photopicker__title">{text.title}</span>
            <span className="lg-photopicker__status" role="status">
              {selected.length ? text.selected(selected.length, limit) : ''}
            </span>
          </span>
          {limit !== 1 ? (
            <GlassButton shape="circle" variant="prominent" label={text.add} disabled={!selected.length} onClick={() => add()}>
              <IconCheck />
            </GlassButton>
          ) : (
            <span className="lg-photopicker__side" />
          )}
        </div>
      }
    >
      <div className="lg-photopicker">
        <GlassSearchField value={query} onChange={setQuery} className="lg-photopicker__search" placeholder={text.search} />
        {showGrid ? (
          <>
            {album && (
              <div className="lg-photopicker__crumb">
                <button type="button" className="lg-photopicker__back" onClick={() => setAlbum(null)}>
                  <IconChevronLeft />
                  {text.back}
                </button>
                <h3 className="lg-photopicker__album-title">{album}</h3>
              </div>
            )}
            <div
              ref={grid}
              className="lg-photopicker__grid"
              role="listbox"
              aria-multiselectable="true"
              aria-label={album ?? text.photos}
              onKeyDown={key}
              onFocus={focusin}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            >
              {shownItems.map((it, i) => (
                <div
                  key={it.id}
                  className={cx('lg-photopicker__item', order(it.id) > 0 && 'is-selected', blocked(it.id) && 'is-blocked')}
                  role="option"
                  aria-selected={order(it.id) > 0}
                  aria-disabled={blocked(it.id) || undefined}
                  aria-label={name(it, i)}
                  tabIndex={i === index ? 0 : -1}
                  data-index={i}
                  onClick={() => click(it)}
                >
                  <img className="lg-photopicker__image" src={it.src} alt="" loading="lazy" draggable={false} />
                  {it.video != null && (
                    <span className="lg-photopicker__video" aria-hidden="true">
                      {formatTime(it.video)}
                    </span>
                  )}
                  {order(it.id) > 0 && (
                    <span className="lg-photopicker__badge" aria-hidden="true">
                      {limit === 1 ? '' : order(it.id)}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {!shownItems.length && <p className="lg-photopicker__empty">{text.empty}</p>}
          </>
        ) : (
          <div className="lg-photopicker__albums" role="list" aria-label={text.collections}>
            {collections.map((c) => (
              <button key={c.name} type="button" role="listitem" className="lg-photopicker__album" onClick={() => setAlbum(c.name)}>
                <img className="lg-photopicker__cover" src={c.cover.src} alt="" loading="lazy" draggable={false} />
                <span className="lg-photopicker__album-name">{c.name}</span>
                <span className="lg-photopicker__album-count">{text.count(c.count)}</span>
              </button>
            ))}
          </div>
        )}
        <div ref={footer} className="lg-photopicker__footer lg-glass">
          <GlassSegmented value={tab} onChange={changeTab} className="lg-photopicker__tabs" options={tabs} label={text.title} />
        </div>
      </div>
    </GlassSheet>
  )
}
