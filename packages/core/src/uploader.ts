/** Uploader helpers: the item type, the labels, the file checks and the preview URLs. */

/** The upload state of an uploader item. */
export type UploadStatus = 'uploading' | 'failed' | 'done'

/** One file of the uploader. Give `url` for a file that is on a server already. */
export interface UploaderItem {
  id: string | number
  /** The file that the person chose. */
  file?: File
  /** The address of the picture or the file. */
  url?: string
  /** The file name. Defaults to the name of `file`, else the end of `url`. */
  name?: string
  /** True or false when the type does not come from `file` or `url`. */
  isImage?: boolean
  status?: UploadStatus
  /** The upload progress, from 0 to 1. Without it, a spinner shows. */
  progress?: number
  /** A short text on the tile, such as the cause of a failed upload. */
  message?: string
}

/** The texts of the uploader. Replace them to translate the uploader. */
export interface UploaderLabels {
  /** The accessible name of the add tile. */
  add: string
  /** The accessible name of the delete button of a file. */
  delete: (name: string) => string
  retry: string
  uploading: string
  failed: string
  /** The text over the grid while files are dragged over it. */
  drop: string
  /** The name of a file without a name. */
  file: string
}

export const UPLOADER_LABELS: UploaderLabels = {
  add: 'Add',
  delete: (name) => `Delete ${name}`,
  retry: 'Retry',
  uploading: 'Uploading',
  failed: 'Failed',
  drop: 'Drop files here',
  file: 'File',
}

const IMAGE_EXT = /\.(avif|bmp|gif|heic|heif|jpe?g|png|svg|webp)(\?|#|$)/i

/** True when the item is a picture: from `isImage`, the file type or the URL. */
export function isImageItem(item: UploaderItem): boolean {
  if (item.isImage !== undefined) return item.isImage
  if (item.file) return item.file.type.startsWith('image/')
  if (item.url) return item.url.startsWith('data:image/') || item.url.startsWith('blob:') || IMAGE_EXT.test(item.url)
  return false
}

/** The name to show for an item. */
export function uploaderName(item: UploaderItem, fallback = UPLOADER_LABELS.file): string {
  if (item.name) return item.name
  if (item.file?.name) return item.file.name
  if (item.url && !item.url.startsWith('data:') && !item.url.startsWith('blob:')) {
    const last = item.url.split(/[?#]/)[0].split('/').filter(Boolean).pop()
    if (last) return decodeURIComponent(last)
  }
  return fallback
}

/**
 * True when the file matches an `accept` list, as the file input reads it:
 * MIME types (`image/png`), groups (`image/*`) and extensions (`.pdf`).
 * An empty list takes all files.
 */
export function acceptsFile(file: File, accept = ''): boolean {
  const parts = accept
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
  if (!parts.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return parts.some((p) => (p.startsWith('.') ? name.endsWith(p) : p.endsWith('/*') ? type.startsWith(p.slice(0, -1)) : type === p))
}

/** True when the file is too large: over `maxSize` bytes, or when the `maxSize` function returns true. */
export function fileOversize(file: File, maxSize: number | ((file: File) => boolean) = Infinity): boolean {
  return typeof maxSize === 'function' ? maxSize(file) : file.size > maxSize
}

/** The file size as short text, such as "2.4 MB". */
export function formatFileSize(bytes: number, locale?: string): string {
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let n = bytes
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000
    i++
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: i && n < 10 ? 1 : 0 }).format(n)} ${units[i]}`
}

let seq = 0
/** A new item id. */
export function uploaderId(): string {
  return `lg-upload-${Date.now().toString(36)}-${(seq++).toString(36)}`
}

/** Object URLs for the pictures of an uploader. */
export interface PreviewUrls {
  /** The object URL of the file. The first call makes it. */
  get(file: File): string
  /** Revokes the URLs of the files that are not in `keep`. */
  prune(keep: Iterable<File>): void
  /** Revokes all the URLs. */
  clear(): void
}

/**
 * Makes object URLs for files and revokes them again. Call `prune` when the
 * file list changes, and `clear` when the uploader unmounts.
 */
export function previewUrls(): PreviewUrls {
  const urls = new Map<File, string>()
  return {
    get(file) {
      let url = urls.get(file)
      if (!url) {
        url = URL.createObjectURL(file)
        urls.set(file, url)
      }
      return url
    },
    prune(keep) {
      const set = new Set(keep)
      for (const [file, url] of urls) {
        if (set.has(file)) continue
        URL.revokeObjectURL(url)
        urls.delete(file)
      }
    },
    clear() {
      for (const url of urls.values()) URL.revokeObjectURL(url)
      urls.clear()
    },
  }
}

/** The options of `readFiles`. */
export interface ReadFilesOptions {
  accept?: string
  /** The number of items already in the list. */
  count: number
  maxCount?: number
  maxSize?: number | ((file: File) => boolean)
  /** Return false to reject the file, or a file to use in its place. */
  beforeRead?: (file: File) => boolean | File | void | Promise<boolean | File | void>
}

/** The result of `readFiles`. */
export interface ReadFilesResult {
  /** The files to add, as new items. */
  items: UploaderItem[]
  /** The files over `maxSize`. */
  oversize: File[]
  /** The files that `beforeRead` rejected, or that do not match `accept`. */
  rejected: File[]
  /** The files after `maxCount`. */
  overflow: File[]
}

/**
 * Checks new files in order: `accept`, `maxSize`, `maxCount` and then
 * `beforeRead`. Returns the new items and the files that did not pass.
 */
export async function readFiles(files: Iterable<File>, options: ReadFilesOptions): Promise<ReadFilesResult> {
  const out: ReadFilesResult = { items: [], oversize: [], rejected: [], overflow: [] }
  const room = Math.max(0, (options.maxCount ?? Infinity) - options.count)
  for (const file of files) {
    if (!acceptsFile(file, options.accept)) {
      out.rejected.push(file)
      continue
    }
    if (fileOversize(file, options.maxSize)) {
      out.oversize.push(file)
      continue
    }
    if (out.items.length >= room) {
      out.overflow.push(file)
      continue
    }
    let next: File | null = file
    if (options.beforeRead) {
      let r: boolean | File | void
      try {
        r = await options.beforeRead(file)
      } catch {
        r = false
      }
      next = r === false ? null : r instanceof File ? r : file
    }
    if (!next) {
      out.rejected.push(file)
      continue
    }
    out.items.push({ id: uploaderId(), file: next, name: next.name })
  }
  return out
}

/** True when a drag carries files. */
export function dragHasFiles(e: DragEvent): boolean {
  return !!e.dataTransfer && [...e.dataTransfer.types].includes('Files')
}
