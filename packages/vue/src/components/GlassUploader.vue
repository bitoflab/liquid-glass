<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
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
import GlassImageViewer from './GlassImageViewer.vue'
import GlassProgress from './GlassProgress.vue'
import { IconExclamation, IconFile, IconPlus, IconXmark } from '../icons'

defineOptions({ inheritAttrs: false })

/**
 * A grid of square file tiles and an add tile, as the attachments of Mail
 * and Notes. The add tile opens the file dialog. Files can also be dropped
 * on the grid. Each tile shows the picture, or a file icon and the name, the
 * upload state and a delete button. A tap on a picture opens it in
 * GlassImageViewer.
 *
 * Attributes such as `class` go to the uploader.
 */
const props = withDefaults(
  defineProps<{
    /** The file types, as the `accept` attribute of a file input. */
    accept?: string
    multiple?: boolean
    /** Opens the camera on a phone: `user` (front) or `environment` (back). */
    capture?: 'user' | 'environment'
    /** The largest number of files. The add tile hides at this number. */
    maxCount?: number
    /** The largest file size in bytes, or a function that returns true for a file that is too large. */
    maxSize?: number | ((file: File) => boolean)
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
    deletable?: boolean
    /** A tap on a picture opens it in GlassImageViewer. */
    preview?: boolean
    disabled?: boolean
    /** Shows the files only: no add tile and no delete buttons. */
    readonly?: boolean
    /** The accessible name of the uploader. */
    label?: string
    labels?: Partial<UploaderLabels>
  }>(),
  { accept: 'image/*', multiple: false, maxCount: Infinity, maxSize: Infinity, deletable: true, preview: true, disabled: false, readonly: false },
)
/** The files. */
const model = defineModel<UploaderItem[]>({ default: () => [] })
const emit = defineEmits<{
  /** Files over `maxSize`. They are not added. */
  oversize: [files: File[]]
  delete: [item: UploaderItem, index: number]
  /** A tile was pressed. */
  press: [item: UploaderItem, index: number]
  /** Retry was pressed on a failed upload. */
  retry: [item: UploaderItem, index: number]
}>()

const text = computed<UploaderLabels>(() => ({ ...UPLOADER_LABELS, ...props.labels }))
const input = ref<HTMLInputElement | null>(null)
const root = ref<HTMLElement | null>(null)

// The newest list, also before the parent renders again.
let current: UploaderItem[] = model.value
watch(model, (v) => (current = v))
function set(list: UploaderItem[]) {
  current = list
  model.value = list
}
function patch(id: UploaderItem['id'], changes: Partial<UploaderItem>) {
  if (!current.some((i) => i.id === id)) return
  set(current.map((i) => (i.id === id ? { ...i, ...changes } : i)))
}

// Object URLs for the pictures: made once per file, revoked when the file leaves the list.
const previews = previewUrls()
const tiles = computed(() =>
  model.value.map((item) => {
    const image = isImageItem(item)
    return { item, image, name: uploaderName(item, text.value.file), src: image ? (item.url ?? (item.file ? previews.get(item.file) : undefined)) : undefined }
  }),
)
watch(
  () => model.value.map((i) => i.file),
  (files) => previews.prune(files.filter((f): f is File => !!f)),
  { flush: 'post' },
)
onBeforeUnmount(() => previews.clear())

const room = computed(() => !props.readonly && model.value.length < props.maxCount)
const canDelete = computed(() => props.deletable && !props.readonly && !props.disabled)

function chooseFile() {
  if (props.disabled || !room.value) return
  input.value?.click()
}
async function add(files: File[]) {
  if (props.disabled || props.readonly || !files.length) return
  const r = await readFiles(props.multiple ? files : files.slice(0, 1), {
    accept: props.accept,
    count: current.length,
    maxCount: props.maxCount,
    maxSize: props.maxSize,
    beforeRead: props.beforeRead,
  })
  if (r.oversize.length) emit('oversize', r.oversize)
  if (!r.items.length) return
  set([...current, ...r.items])
  await nextTick()
  for (const item of r.items) {
    // The item from the list, so that changes to it reach the parent.
    props.afterRead?.(model.value.find((i) => i.id === item.id) ?? item)
    if (props.upload) void run(item.id)
  }
}
function picked() {
  const el = input.value
  if (!el?.files) return
  const files = [...el.files]
  // A new choice of the same file fires `change` again.
  el.value = ''
  void add(files)
}

async function run(id: UploaderItem['id']) {
  const item = current.find((i) => i.id === id)
  if (!item || !props.upload) return
  patch(id, { status: 'uploading', progress: undefined, message: undefined })
  try {
    const url = await props.upload(item, (p) => patch(id, { progress: Math.min(1, Math.max(0, p)) }))
    patch(id, url ? { status: 'done', progress: undefined, url } : { status: 'done', progress: undefined })
  } catch (e) {
    patch(id, { status: 'failed', progress: undefined, message: e instanceof Error && e.message ? e.message : undefined })
  }
}
function retry(item: UploaderItem, index: number) {
  emit('retry', item, index)
  if (props.upload) void run(item.id)
}
async function remove(item: UploaderItem, index: number) {
  if (props.beforeDelete && !(await props.beforeDelete(item, index))) return
  set(current.filter((i) => i.id !== item.id))
  emit('delete', item, index)
}

// The viewer stays mounted after the first preview, so that it can animate out.
const view = shallowRef<{ src: string; name: string; source: HTMLElement | null } | null>(null)
const viewing = ref(false)
function press(e: MouseEvent, index: number) {
  const t = tiles.value[index]
  emit('press', t.item, index)
  if (!props.preview || !t.image || !t.src) return
  view.value = { src: t.src, name: t.name, source: (e.currentTarget as HTMLElement).querySelector('img') }
  viewing.value = true
}

// Drag and drop of files.
const dropping = ref(false)
function dragover(e: DragEvent) {
  if (props.disabled || !room.value || !dragHasFiles(e)) return
  e.preventDefault()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
  dropping.value = true
}
function dragleave(e: DragEvent) {
  if (!root.value?.contains(e.relatedTarget as Node | null)) dropping.value = false
}
function drop(e: DragEvent) {
  if (!dropping.value) return
  e.preventDefault()
  dropping.value = false
  void add([...(e.dataTransfer?.files ?? [])])
}

const RING = 2 * Math.PI * 11
defineExpose({ chooseFile })
</script>

<template>
  <div
    v-bind="$attrs"
    ref="root"
    class="lg-uploader"
    :class="{ 'is-disabled': disabled, 'is-dropping': dropping }"
    role="group"
    :aria-label="label"
    @dragenter="dragover"
    @dragover="dragover"
    @dragleave="dragleave"
    @drop="drop"
  >
    <ul class="lg-uploader__grid">
      <li
        v-for="(t, i) in tiles"
        :key="t.item.id"
        class="lg-uploader__item"
        :class="[t.image ? 'is-image' : 'is-file', t.item.status && `is-${t.item.status}`]"
      >
        <button type="button" class="lg-uploader__preview" :aria-label="t.name" @click="press($event, i)">
          <img v-if="t.src" class="lg-uploader__image" :src="t.src" alt="" draggable="false" />
          <span v-else class="lg-uploader__file">
            <IconFile class="lg-uploader__file-icon" />
            <span class="lg-uploader__name">{{ t.name }}</span>
          </span>
        </button>
        <div v-if="t.item.status === 'uploading'" class="lg-uploader__mask">
          <span
            v-if="t.item.progress !== undefined"
            class="lg-uploader__ring"
            role="progressbar"
            :aria-label="text.uploading"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="Math.round(t.item.progress * 100)"
          >
            <svg viewBox="0 0 28 28" aria-hidden="true">
              <circle class="lg-uploader__track" cx="14" cy="14" r="11" />
              <circle class="lg-uploader__arc" cx="14" cy="14" r="11" :stroke-dasharray="RING" :stroke-dashoffset="RING * (1 - t.item.progress)" />
            </svg>
          </span>
          <GlassProgress v-else :label="text.uploading" />
          <span v-if="t.item.message" class="lg-uploader__message">{{ t.item.message }}</span>
        </div>
        <div v-else-if="t.item.status === 'failed'" class="lg-uploader__mask">
          <IconExclamation class="lg-uploader__alert" />
          <span class="lg-uploader__message">{{ t.item.message || text.failed }}</span>
          <button type="button" class="lg-uploader__retry" :disabled="disabled" @click="retry(t.item, i)">{{ text.retry }}</button>
        </div>
        <button v-if="canDelete" type="button" class="lg-uploader__delete" :aria-label="text.delete(t.name)" @click="remove(t.item, i)">
          <IconXmark />
        </button>
      </li>
      <li v-if="room" class="lg-uploader__item lg-uploader__add">
        <button type="button" class="lg-uploader__add-button" :aria-label="text.add" :disabled="disabled" @click="chooseFile"><IconPlus /></button>
      </li>
    </ul>
    <input
      ref="input"
      class="lg-uploader__input"
      type="file"
      :accept="accept"
      :multiple="multiple"
      :capture="capture"
      tabindex="-1"
      aria-hidden="true"
      hidden
      @change="picked"
    />
    <div v-if="dropping" class="lg-uploader__drop" aria-hidden="true">{{ text.drop }}</div>
    <GlassImageViewer v-if="view" v-model:open="viewing" :src="view.src" :title="view.name" :source="view.source" />
  </div>
</template>
