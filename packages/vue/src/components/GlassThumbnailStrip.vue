<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { THUMBNAIL_STRIP_LABELS, dialDrag, rovingKey, thumbnailAspect, thumbnailFollow, thumbnailPitch, type ThumbnailItem, type ThumbnailStripLabels } from '@bitoflab/liquid-glass-core'

/**
 * The scrubber of the Photos viewer: a row of small thumbnails. The selected
 * thumbnail is wider, shows its aspect ratio and stays in the centre. A drag
 * or a flick moves the row, and the thumbnail under the centre becomes the
 * selection.
 */
const props = withDefaults(
  defineProps<{
    items: ThumbnailItem[]
    labels?: Partial<ThumbnailStripLabels>
  }>(),
  { labels: undefined },
)
/** The `id` of the selected item. Default: the first item. */
const model = defineModel<ThumbnailItem['id']>()

const text = computed<ThumbnailStripLabels>(() => ({ ...THUMBNAIL_STRIP_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const index = computed(() => Math.max(0, props.items.findIndex((it) => it.id === model.value)))
/** The place of the centre, in items, while a drag, a flick or the wheel moves the row. */
const pos = ref<number | null>(null)
const trackStyle = computed(() => ({ '--lg-p': pos.value ?? index.value, '--lg-aspect': thumbnailAspect(props.items[index.value]?.aspect) }))

function select(i: number) {
  const it = props.items[i]
  if (it && it.id !== model.value) model.value = it.id
}
// The track follows the layout while the wide thumbnail shrinks, so the item under the centre is the selection.
const follow = thumbnailFollow(() => track.value)
/** Moves the centre to `p` items and selects the item there. */
function moveTo(p: number) {
  const n = props.items.length
  const c = Math.min(n - 1, Math.max(0, p))
  pos.value = c
  follow.to(c)
  select(Math.round(c))
  return c === p
}

let from = 0
let pitch = 1
const drag = dialDrag({
  momentum: true,
  move(dx) {
    // The flick stops at an end of the row.
    if (!moveTo(from - dx / pitch)) drag.stop()
  },
  end() {
    follow.stop()
    pos.value = null
  },
})
function down(e: PointerEvent) {
  if (!drag.active()) {
    from = index.value
    pitch = thumbnailPitch(track.value!, index.value) || 1
  }
  drag.down(e)
}
function pick(i: number) {
  if (drag.consumed()) return
  select(i)
}
function key(e: KeyboardEvent) {
  const i = rovingKey(props.items.length, index.value, e.key, { wrap: false })
  if (i < 0) return
  e.preventDefault()
  drag.stop()
  select(i)
  nextTick(() => (track.value?.children[i] as HTMLElement | undefined)?.focus({ preventScroll: true }))
}

// A side scroll of the wheel or the trackpad moves the row too.
let quiet = 0
function wheel(e: WheelEvent) {
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || props.items.length < 2) return
  e.preventDefault()
  if (pos.value === null) pitch = thumbnailPitch(track.value!, index.value) || 1
  moveTo((pos.value ?? index.value) + e.deltaX / pitch)
  clearTimeout(quiet)
  quiet = window.setTimeout(() => {
    follow.stop()
    pos.value = null
  }, 160)
}
onMounted(() => root.value?.addEventListener('wheel', wheel, { passive: false }))
onBeforeUnmount(() => {
  root.value?.removeEventListener('wheel', wheel)
  clearTimeout(quiet)
  drag.stop()
  follow.stop()
})
</script>

<template>
  <div
    ref="root"
    class="lg-thumbstrip"
    :class="{ 'is-dragging': pos !== null }"
    role="listbox"
    aria-orientation="horizontal"
    :aria-label="text.label"
    @pointerdown="down"
    @pointermove="drag.move"
    @pointerup="drag.up"
    @pointercancel="drag.cancel"
    @keydown="key"
  >
    <div ref="track" class="lg-thumbstrip__track" :style="trackStyle">
      <button
        v-for="(it, i) in items"
        :key="it.id"
        type="button"
        role="option"
        class="lg-thumbstrip__item"
        :class="{ 'is-selected': i === index }"
        :aria-selected="i === index"
        :aria-label="it.alt || text.item(i, items.length)"
        :tabindex="i === index ? 0 : -1"
        @click="pick(i)"
      >
        <img :src="it.src" alt="" draggable="false" loading="lazy" decoding="async" />
      </button>
    </div>
  </div>
</template>
