import { useEffect, useImperativeHandle, useMemo, useReducer, useRef, useState, type DragEvent, type HTMLAttributes, type MouseEvent, type Ref } from 'react'
import {
  UPLOADER_LABELS,
  dragHasFiles,
  isImageItem,
  previewUrls,
  readFiles,
  uploaderName,
  type UploaderItem,
  type UploaderLabels,
} from '@bitoflab/liquid-glass-core'
import { GlassImageViewer } from './GlassImageViewer'
import { GlassProgress } from './GlassProgress'
import { useControllable } from '../hooks'
import { IconExclamation, IconFile, IconPlus, IconXmark } from '../icons'
import { cx } from '../util'

export interface GlassUploaderHandle {
  /** Opens the file dialog. */
  chooseFile(): void
}

export interface GlassUploaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** The files. */
  value?: UploaderItem[]
  defaultValue?: UploaderItem[]
  onChange?: (value: UploaderItem[]) => void
  /** The file types, as the `accept` attribute of a file input. */
  accept?: string
  multiple?: boolean
  /** Opens the camera on a phone: `user` (front) or `environment` (back). */
  capture?: 'user' | 'environment'
  /** The largest number of files. The add tile hides at this number. */
  maxCount?: number
  /** The largest file size in bytes, or a function that returns true for a file that is too large. */
  maxSize?: number | ((file: File) => boolean)
  /** Files over `maxSize`. They are not added. */
  onOversize?: (files: File[]) => void
  /** Checks each new file. Return false to reject it, or a file to use in its place. Can return a promise. */
  beforeRead?: (file: File) => boolean | File | void | Promise<boolean | File | void>
  /** Runs after each new file is in the list, for example to start an upload. */
  afterRead?: (item: UploaderItem) => void
  /**
   * Uploads a file. Call `progress` with a value from 0 to 1. Resolve with the
   * address of the file, or reject to mark the upload as failed. The uploader
   * sets `status`, `progress` and `message`, and Retry calls it again.
   */
  upload?: (item: UploaderItem, progress: (value: number) => void) => Promise<string | void>
  /** Return false, or a promise of false, to keep the file. */
  beforeDelete?: (item: UploaderItem, index: number) => boolean | Promise<boolean>
  onDelete?: (item: UploaderItem, index: number) => void
  /** A tile was pressed. */
  onPress?: (item: UploaderItem, index: number) => void
  /** Retry was pressed on a failed upload. */
  onRetry?: (item: UploaderItem, index: number) => void
  deletable?: boolean
  /** A tap on a picture opens it in GlassImageViewer. */
  preview?: boolean
  disabled?: boolean
  /** Shows the files only: no add tile and no delete buttons. */
  readOnly?: boolean
  /** The accessible name of the uploader. */
  label?: string
  labels?: Partial<UploaderLabels>
  ref?: Ref<GlassUploaderHandle>
}

const RING = 2 * Math.PI * 11

/**
 * A grid of square file tiles and an add tile, as the attachments of Mail
 * and Notes. The add tile opens the file dialog. Files can also be dropped
 * on the grid. Each tile shows the picture, or a file icon and the name, the
 * upload state and a delete button. A tap on a picture opens it in
 * GlassImageViewer.
 */
export function GlassUploader({
  value,
  defaultValue = [],
  onChange,
  accept = 'image/*',
  multiple = false,
  capture,
  maxCount = Infinity,
  maxSize = Infinity,
  onOversize,
  beforeRead,
  afterRead,
  upload,
  beforeDelete,
  onDelete,
  onPress,
  onRetry,
  deletable = true,
  preview = true,
  disabled = false,
  readOnly = false,
  label,
  labels,
  className,
  ref,
  ...rest
}: GlassUploaderProps) {
  const [items, setItems] = useControllable(value, defaultValue, onChange)
  const text: UploaderLabels = { ...UPLOADER_LABELS, ...labels }
  const input = useRef<HTMLInputElement | null>(null)
  const root = useRef<HTMLDivElement | null>(null)

  // The newest list, also before the next render.
  const current = useRef(items)
  current.current = items
  const set = (list: UploaderItem[]) => {
    current.current = list
    setItems(list)
  }
  const patch = (id: UploaderItem['id'], changes: Partial<UploaderItem>) => {
    if (!current.current.some((i) => i.id === id)) return
    set(current.current.map((i) => (i.id === id ? { ...i, ...changes } : i)))
  }
  // The newest props, for uploads that end after a render.
  const latest = useRef({ upload, afterRead })
  latest.current = { upload, afterRead }

  // Object URLs for the pictures: made once per file, revoked when the file leaves the list.
  const previews = useMemo(previewUrls, [])
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  const cleared = useRef(false)
  useEffect(() => {
    // A second mount (Strict Mode) makes the URLs again.
    if (cleared.current) {
      cleared.current = false
      rerender()
    }
    return () => {
      previews.clear()
      cleared.current = true
    }
  }, [])
  useEffect(() => previews.prune(items.map((i) => i.file).filter((f): f is File => !!f)), [items])
  const tiles = items.map((item) => {
    const image = isImageItem(item)
    return { item, image, name: uploaderName(item, text.file), src: image ? (item.url ?? (item.file ? previews.get(item.file) : undefined)) : undefined }
  })

  const room = !readOnly && items.length < maxCount
  const canDelete = deletable && !readOnly && !disabled

  function chooseFile() {
    if (disabled || readOnly || current.current.length >= maxCount) return
    input.current?.click()
  }
  useImperativeHandle(ref, () => ({ chooseFile }))

  async function run(id: UploaderItem['id']) {
    const item = current.current.find((i) => i.id === id)
    const up = latest.current.upload
    if (!item || !up) return
    patch(id, { status: 'uploading', progress: undefined, message: undefined })
    try {
      const url = await up(item, (p) => patch(id, { progress: Math.min(1, Math.max(0, p)) }))
      patch(id, url ? { status: 'done', progress: undefined, url } : { status: 'done', progress: undefined })
    } catch (e) {
      patch(id, { status: 'failed', progress: undefined, message: e instanceof Error && e.message ? e.message : undefined })
    }
  }
  async function add(files: File[]) {
    if (disabled || readOnly || !files.length) return
    const r = await readFiles(multiple ? files : files.slice(0, 1), { accept, count: current.current.length, maxCount, maxSize, beforeRead })
    if (r.oversize.length) onOversize?.(r.oversize)
    if (!r.items.length) return
    set([...current.current, ...r.items])
    for (const item of r.items) {
      latest.current.afterRead?.(item)
      if (latest.current.upload) void run(item.id)
    }
  }
  function picked() {
    const el = input.current
    if (!el?.files) return
    const files = [...el.files]
    // A new choice of the same file fires `change` again.
    el.value = ''
    void add(files)
  }
  function retry(item: UploaderItem, index: number) {
    onRetry?.(item, index)
    if (upload) void run(item.id)
  }
  async function remove(item: UploaderItem, index: number) {
    if (beforeDelete && !(await beforeDelete(item, index))) return
    set(current.current.filter((i) => i.id !== item.id))
    onDelete?.(item, index)
  }

  // The viewer stays mounted after the first preview, so that it can animate out.
  const [view, setView] = useState<{ src: string; name: string; source: HTMLElement | null } | null>(null)
  const [viewing, setViewing] = useState(false)
  function press(e: MouseEvent<HTMLButtonElement>, index: number) {
    const t = tiles[index]
    onPress?.(t.item, index)
    if (!preview || !t.image || !t.src) return
    setView({ src: t.src, name: t.name, source: e.currentTarget.querySelector('img') })
    setViewing(true)
  }

  // Drag and drop of files.
  const [dropping, setDropping] = useState(false)
  function dragover(e: DragEvent<HTMLDivElement>) {
    if (disabled || !room || !dragHasFiles(e.nativeEvent)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDropping(true)
  }
  function dragleave(e: DragEvent<HTMLDivElement>) {
    if (!root.current?.contains(e.relatedTarget as Node | null)) setDropping(false)
  }
  function drop(e: DragEvent<HTMLDivElement>) {
    if (!dropping) return
    e.preventDefault()
    setDropping(false)
    void add([...e.dataTransfer.files])
  }

  return (
    <div
      {...rest}
      ref={root}
      className={cx('lg-uploader', disabled && 'is-disabled', dropping && 'is-dropping', className)}
      role="group"
      aria-label={label}
      onDragEnter={dragover}
      onDragOver={dragover}
      onDragLeave={dragleave}
      onDrop={drop}
    >
      <ul className="lg-uploader__grid">
        {tiles.map((t, i) => (
          <li key={t.item.id} className={cx('lg-uploader__item', t.image ? 'is-image' : 'is-file', t.item.status && `is-${t.item.status}`)}>
            <button type="button" className="lg-uploader__preview" aria-label={t.name} onClick={(e) => press(e, i)}>
              {t.src ? (
                <img className="lg-uploader__image" src={t.src} alt="" draggable={false} />
              ) : (
                <span className="lg-uploader__file">
                  <IconFile className="lg-uploader__file-icon" />
                  <span className="lg-uploader__name">{t.name}</span>
                </span>
              )}
            </button>
            {t.item.status === 'uploading' ? (
              <div className="lg-uploader__mask">
                {t.item.progress !== undefined ? (
                  <span className="lg-uploader__ring" role="progressbar" aria-label={text.uploading} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(t.item.progress * 100)}>
                    <svg viewBox="0 0 28 28" aria-hidden="true">
                      <circle className="lg-uploader__track" cx="14" cy="14" r="11" />
                      <circle className="lg-uploader__arc" cx="14" cy="14" r="11" strokeDasharray={RING} strokeDashoffset={RING * (1 - t.item.progress)} />
                    </svg>
                  </span>
                ) : (
                  <GlassProgress label={text.uploading} />
                )}
                {t.item.message && <span className="lg-uploader__message">{t.item.message}</span>}
              </div>
            ) : t.item.status === 'failed' ? (
              <div className="lg-uploader__mask">
                <IconExclamation className="lg-uploader__alert" />
                <span className="lg-uploader__message">{t.item.message || text.failed}</span>
                <button type="button" className="lg-uploader__retry" disabled={disabled} onClick={() => retry(t.item, i)}>
                  {text.retry}
                </button>
              </div>
            ) : null}
            {canDelete && (
              <button type="button" className="lg-uploader__delete" aria-label={text.delete(t.name)} onClick={() => void remove(t.item, i)}>
                <IconXmark />
              </button>
            )}
          </li>
        ))}
        {room && (
          <li className="lg-uploader__item lg-uploader__add">
            <button type="button" className="lg-uploader__add-button" aria-label={text.add} disabled={disabled} onClick={chooseFile}>
              <IconPlus />
            </button>
          </li>
        )}
      </ul>
      <input ref={input} className="lg-uploader__input" type="file" accept={accept} multiple={multiple} capture={capture} tabIndex={-1} aria-hidden="true" hidden onChange={picked} />
      {dropping && (
        <div className="lg-uploader__drop" aria-hidden="true">
          {text.drop}
        </div>
      )}
      {view && <GlassImageViewer open={viewing} onOpenChange={setViewing} src={view.src} title={view.name} source={view.source} />}
    </div>
  )
}
