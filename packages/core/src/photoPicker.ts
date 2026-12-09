/** Photo picker helpers: the item type, the labels, the selection and the grid keys. */
import { formatTime } from './media'

/** One picture or video of the photo picker. */
export interface PhotoItem {
  id: string | number
  src: string
  alt?: string
  /** The name of the collection (album) that holds the item. */
  collection?: string
  /** When the item was taken. The search finds the month and the year. */
  date?: Date | string | number
  /** The length of a video in seconds. Without it, the item is a photo. */
  video?: number
}

/** A collection (album) of the photo picker. */
export interface PhotoCollection {
  name: string
  /** The first item of the collection. */
  cover: PhotoItem
  count: number
}

/** The texts of the photo picker. Replace them to translate the picker. */
export interface PhotoPickerLabels {
  title: string
  cancel: string
  add: string
  photos: string
  collections: string
  search: string
  /** The back button in a collection. */
  back: string
  /** The text when no item matches. */
  empty: string
  /** The selection count bar. `limit` is 0 without a limit. */
  selected: (count: number, limit: number) => string
  /** The number of items in a collection. */
  count: (count: number) => string
  /** The accessible name of an item without `alt`. */
  item: (index: number, count: number) => string
  /** The accessible text of a video length. */
  video: (seconds: number) => string
}

export const PHOTO_PICKER_LABELS: PhotoPickerLabels = {
  title: 'Photos',
  cancel: 'Cancel',
  add: 'Add',
  photos: 'Photos',
  collections: 'Collections',
  search: 'Search',
  back: 'Collections',
  empty: 'No Results',
  selected: (count, limit) => (limit ? `${count} of ${limit} Selected` : `${count} Selected`),
  count: (count) => String(count),
  item: (index, count) => `Photo ${index + 1} of ${count}`,
  video: (seconds) => `Video, ${formatTime(seconds)}`,
}

/**
 * The selection after a press on `id`. A selected item leaves the selection;
 * another item joins it at the end, while the selection has fewer than
 * `limit` items (0: no limit). With `limit` 1, the item replaces the selection.
 */
export function togglePhoto<T>(selected: T[], id: T, limit: number): T[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id)
  if (limit === 1) return [id]
  if (limit > 0 && selected.length >= limit) return selected
  return [...selected, id]
}

/** The selection with `id` in it (`on`) or out of it, as a drag across the grid sets it. */
export function setPhoto<T>(selected: T[], id: T, on: boolean, limit: number): T[] {
  const has = selected.includes(id)
  if (on === has) return selected
  return on ? togglePhoto(selected, id, limit) : selected.filter((x) => x !== id)
}

/** The collections of the items, in the order of their first item. */
export function photoCollections(items: PhotoItem[]): PhotoCollection[] {
  const out = new Map<string, PhotoCollection>()
  for (const it of items) {
    if (!it.collection) continue
    const c = out.get(it.collection)
    if (c) c.count++
    else out.set(it.collection, { name: it.collection, cover: it, count: 1 })
  }
  return [...out.values()]
}

/**
 * The items that match a search: the text is in the `alt`, the collection,
 * or the month and year of the `date`. Case and accents do not count.
 */
export function searchPhotos(items: PhotoItem[], query: string, locale?: string): PhotoItem[] {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const q = fold(query.trim())
  if (!q) return items
  return items.filter((it) => {
    let text = `${it.alt ?? ''} ${it.collection ?? ''}`
    if (it.date != null) {
      const d = new Date(it.date)
      if (!Number.isNaN(d.getTime())) text += ` ${d.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}`
    }
    return fold(text).includes(q)
  })
}

/**
 * The item that an arrow key, Home or End moves to in a grid of `count`
 * items with `columns` columns. Returns -1 for other keys.
 */
export function photoGridKey(key: string, index: number, count: number, columns: number): number {
  if (!count) return -1
  const c = Math.max(1, columns)
  const at = Math.max(0, index)
  const go = (i: number) => Math.min(count - 1, Math.max(0, i))
  if (key === 'ArrowRight') return go(at + 1)
  if (key === 'ArrowLeft') return go(at - 1)
  if (key === 'ArrowDown') return at + c < count ? at + c : at
  if (key === 'ArrowUp') return at - c >= 0 ? at - c : at
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return -1
}

/** The number of columns of a CSS grid, from its computed `grid-template-columns`. */
export function gridColumns(grid: HTMLElement | null | undefined): number {
  if (!grid) return 1
  const cols = getComputedStyle(grid).gridTemplateColumns
  return Math.max(1, cols && cols !== 'none' ? cols.split(' ').filter(Boolean).length : 1)
}
