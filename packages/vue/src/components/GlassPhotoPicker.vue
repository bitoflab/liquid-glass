<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { PHOTO_PICKER_LABELS, formatTime, gridColumns, photoCollections, photoGridKey, searchPhotos, setPhoto, togglePhoto, type PhotoItem, type PhotoPickerLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconCheck, IconChevronLeft, IconXmark } from '../icons'
import GlassButton from './GlassButton.vue'
import GlassSearchField from './GlassSearchField.vue'
import GlassSegmented from './GlassSegmented.vue'
import GlassSheet from './GlassSheet.vue'

type Id = PhotoItem['id']

/**
 * The iOS 26 photo picker: a sheet with Cancel, the title and Add, a search
 * field, a grid of square thumbnails, and Photos / Collections at the bottom.
 * A press selects a thumbnail, and a numbered badge shows the order.
 * A drag across the thumbnails selects several. With `limit` 1, a press
 * picks the item and closes the sheet.
 */
const props = withDefaults(
  defineProps<{
    items: PhotoItem[]
    /** The most items to select. 0: no limit. */
    limit?: number
    labels?: Partial<PhotoPickerLabels>
  }>(),
  { limit: 0 },
)
const open = defineModel<boolean>('open', { default: false })
/** The ids of the selected items, in the order of selection. */
const model = defineModel<Id[]>({ default: () => [] })
const emit = defineEmits<{
  /** Add was pressed (or an item, with `limit` 1). The sheet closes. */
  add: [ids: Id[]]
  /** The sheet closed without Add: Cancel, Escape, a drag down or a press on the dimmed page. */
  cancel: []
}>()

const text = computed<PhotoPickerLabels>(() => ({ ...PHOTO_PICKER_LABELS, ...props.labels }))
const detent = ref<'medium' | 'large'>('large')
const tab = ref<string | number>('photos')
const query = ref('')
const album = ref<string | null>(null)
const grid = ref<HTMLElement | null>(null)
const footer = ref<HTMLElement | null>(null)
useGlass(footer, { material: 'regular' })

const collections = computed(() => photoCollections(props.items))
const shownItems = computed(() => searchPhotos(album.value ? props.items.filter((i) => i.collection === album.value) : props.items, query.value))
// A search looks in all the items, also from the Collections tab.
const showGrid = computed(() => tab.value === 'photos' || album.value !== null || query.value.trim() !== '')
const full = computed(() => props.limit > 0 && model.value.length >= props.limit)
const order = (id: Id) => model.value.indexOf(id) + 1
const blocked = (id: Id) => full.value && props.limit !== 1 && !model.value.includes(id)
const name = (it: PhotoItem, i: number) => {
  const n = it.alt || text.value.item(i, shownItems.value.length)
  return it.video != null ? `${n}, ${text.value.video(it.video)}` : n
}
const tabs = computed(() => [
  { label: text.value.photos, value: 'photos' },
  { label: text.value.collections, value: 'collections' },
])

let added = false
watch(open, (v, was) => {
  if (v) {
    added = false
    query.value = ''
    album.value = null
  } else if (was && !added) emit('cancel')
})
function add() {
  added = true
  emit('add', [...model.value])
  open.value = false
}
function press(it: PhotoItem) {
  if (props.limit === 1) {
    model.value = [it.id]
    add()
    return
  }
  model.value = togglePhoto(model.value, it.id, props.limit)
}
watch(tab, () => (album.value = null))

// The focus moves in the grid with the arrow keys: one item at a time has tabindex 0.
const focusIndex = ref(0)
watch(shownItems, (list) => focusIndex.value >= list.length && (focusIndex.value = 0))
function key(e: KeyboardEvent) {
  const list = shownItems.value
  if (e.key === ' ' || e.key === 'Enter') {
    const it = list[focusIndex.value]
    if (!it) return
    e.preventDefault()
    press(it)
    return
  }
  const next = photoGridKey(e.key, focusIndex.value, list.length, gridColumns(grid.value))
  if (next < 0) return
  e.preventDefault()
  focusIndex.value = next
  nextTick(() => grid.value?.querySelectorAll<HTMLElement>('.lg-photopicker__item')[next]?.focus())
}
function focusin(e: FocusEvent) {
  const i = Number((e.target as HTMLElement).dataset?.index)
  if (Number.isInteger(i)) focusIndex.value = i
}

// A drag to the side from a thumbnail selects (or clears) each thumbnail it crosses, as in Photos.
// A drag up or down scrolls the grid.
let swipe: { x: number; y: number; on: boolean; active: boolean } | null = null
let swiped = false
const itemAt = (x: number, y: number) => {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.lg-photopicker__item')
  return el && grid.value?.contains(el) ? shownItems.value[Number(el.dataset.index)] : undefined
}
function down(e: PointerEvent) {
  swiped = false
  if (e.button !== 0 || props.limit === 1) return
  const it = itemAt(e.clientX, e.clientY)
  if (it) swipe = { x: e.clientX, y: e.clientY, on: !model.value.includes(it.id), active: false }
}
function move(e: PointerEvent) {
  const s = swipe
  if (!s) return
  if (!s.active) {
    const dx = Math.abs(e.clientX - s.x)
    const dy = Math.abs(e.clientY - s.y)
    if (dy > 10 && dy > dx) return void (swipe = null)
    if (dx < 10) return
    s.active = true
    grid.value?.setPointerCapture?.(e.pointerId)
    const first = itemAt(s.x, s.y)
    if (first) model.value = setPhoto(model.value, first.id, s.on, props.limit)
  }
  const it = itemAt(e.clientX, e.clientY)
  if (it) model.value = setPhoto(model.value, it.id, s.on, props.limit)
}
function up() {
  if (swipe?.active) swiped = true
  swipe = null
}
function click(it: PhotoItem) {
  // The click after a drag does not toggle the last thumbnail again.
  if (swiped) return void (swiped = false)
  press(it)
}
</script>

<template>
  <GlassSheet v-model:open="open" v-model:detent="detent" :detents="['medium', 'large']" :label="text.title">
    <template #header>
      <div class="lg-photopicker__head">
        <GlassButton shape="circle" :label="text.cancel" @click="open = false"><IconXmark /></GlassButton>
        <span class="lg-photopicker__heading">
          <span class="lg-photopicker__title">{{ text.title }}</span>
          <span class="lg-photopicker__status" role="status">{{ model.length ? text.selected(model.length, limit) : '' }}</span>
        </span>
        <GlassButton v-if="limit !== 1" shape="circle" variant="prominent" :label="text.add" :disabled="!model.length" @click="add"><IconCheck /></GlassButton>
        <span v-else class="lg-photopicker__side" />
      </div>
    </template>
    <div class="lg-photopicker">
      <GlassSearchField v-model="query" class="lg-photopicker__search" :placeholder="text.search" />
      <template v-if="showGrid">
        <div v-if="album" class="lg-photopicker__crumb">
          <button type="button" class="lg-photopicker__back" @click="album = null"><IconChevronLeft />{{ text.back }}</button>
          <h3 class="lg-photopicker__album-title">{{ album }}</h3>
        </div>
        <div
          ref="grid"
          class="lg-photopicker__grid"
          role="listbox"
          aria-multiselectable="true"
          :aria-label="album ?? text.photos"
          @keydown="key"
          @focusin="focusin"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="up"
          @pointercancel="up"
        >
          <div
            v-for="(it, i) in shownItems"
            :key="it.id"
            class="lg-photopicker__item"
            :class="{ 'is-selected': order(it.id) > 0, 'is-blocked': blocked(it.id) }"
            role="option"
            :aria-selected="order(it.id) > 0"
            :aria-disabled="blocked(it.id) || undefined"
            :aria-label="name(it, i)"
            :tabindex="i === focusIndex ? 0 : -1"
            :data-index="i"
            @click="click(it)"
          >
            <img class="lg-photopicker__image" :src="it.src" alt="" loading="lazy" draggable="false" />
            <span v-if="it.video != null" class="lg-photopicker__video" aria-hidden="true">{{ formatTime(it.video) }}</span>
            <span v-if="order(it.id) > 0" class="lg-photopicker__badge" aria-hidden="true">{{ limit === 1 ? '' : order(it.id) }}</span>
          </div>
        </div>
        <p v-if="!shownItems.length" class="lg-photopicker__empty">{{ text.empty }}</p>
      </template>
      <div v-else class="lg-photopicker__albums" role="list" :aria-label="text.collections">
        <button v-for="c in collections" :key="c.name" type="button" role="listitem" class="lg-photopicker__album" @click="album = c.name">
          <img class="lg-photopicker__cover" :src="c.cover.src" alt="" loading="lazy" draggable="false" />
          <span class="lg-photopicker__album-name">{{ c.name }}</span>
          <span class="lg-photopicker__album-count">{{ text.count(c.count) }}</span>
        </button>
      </div>
      <div ref="footer" class="lg-photopicker__footer lg-glass">
        <GlassSegmented v-model="tab" class="lg-photopicker__tabs" :options="tabs" :label="text.title" />
      </div>
    </div>
  </GlassSheet>
</template>
