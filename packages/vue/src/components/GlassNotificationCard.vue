<script setup lang="ts">
/** One card of a GlassNotificationStack, with its swipe buttons. Not exported. */
import { onBeforeUnmount, ref, watch } from 'vue'
import { attachSwipe, type GlassNotification, type NotificationLabels, type SwipeController } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'

const props = defineProps<{
  item: GlassNotification
  /** 0: a card in view. 1 or 2: a plate behind the front card of a stack. */
  depth: number
  labels: NotificationLabels
  /** The next group and the count, on the plate behind a Lock Screen stack. */
  summary?: { name: string; count: string } | null
  /** The accessible name of the card, when it differs from its text. */
  label?: string
  /** True for the front card of a collapsed stack: a press expands the stack. */
  expandable?: boolean
  /** The stack shows its Options menu: Options keeps the row open until `holding` turns false. */
  menu?: boolean
  /** True while the Options menu of this card is open. */
  holding?: boolean
}>()
const emit = defineEmits<{ activate: []; clear: []; options: [anchor: HTMLElement] }>()

const row = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
useGlass(card, { material: 'regular' })

let swipe: SwipeController | null = null
watch(
  [row, card, () => props.depth === 0],
  ([r, c, on]) => {
    swipe?.destroy()
    swipe = null
    if (r && c && on)
      swipe = attachSwipe(r, c, { fullSwipe: () => true, onFull: () => emit('clear'), actions: 'lg-notif__actions' })
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => swipe?.destroy())
// The row stays open while the Options menu shows, and closes with it.
// The Options button then hides, so the card takes the focus.
watch(
  () => props.holding,
  (v, was) => {
    if (!was || v) return
    swipe?.close()
    const a = document.activeElement
    if (!a || a === document.body || row.value?.contains(a)) card.value?.focus({ preventScroll: true })
  },
)
function choose(what: 'clear' | 'options', e: MouseEvent) {
  if (what === 'clear') {
    swipe?.close()
    emit('clear')
    return
  }
  if (!props.menu) swipe?.close()
  emit('options', e.currentTarget as HTMLElement)
}
</script>

<template>
  <div
    ref="row"
    class="lg-notif"
    :class="{ 'is-behind': depth > 0, 'is-summary': !!summary }"
    :style="depth ? { '--lg-depth': depth } : undefined"
    :role="depth ? undefined : 'listitem'"
    :aria-hidden="depth ? 'true' : undefined"
    :data-flip="summary ? 'summary' : item.id"
  >
    <div v-if="depth === 0" class="lg-notif__actions lg-notif__actions--trailing" role="group">
      <!-- The first button is the outermost one: a full swipe fires it. -->
      <button type="button" class="lg-notif__action" @click.stop="choose('clear', $event)">{{ labels.clear }}</button>
      <button type="button" class="lg-notif__action" @click.stop="choose('options', $event)">{{ labels.options }}</button>
    </div>
    <button
      ref="card"
      type="button"
      class="lg-notif__card lg-glass"
      :tabindex="depth ? -1 : undefined"
      :aria-label="label"
      :aria-expanded="expandable ? 'false' : undefined"
      @click="emit('activate')"
    >
      <span class="lg-notif__icon" aria-hidden="true">
        <slot name="icon" :item="item">
          <img v-if="item.icon" :src="item.icon" alt="" />
          <template v-else>{{ (item.app ?? item.title).charAt(0) }}</template>
        </slot>
      </span>
      <span class="lg-notif__title">{{ item.title }}</span>
      <span v-if="item.time" class="lg-notif__time">{{ item.time }}</span>
      <span v-if="item.body" class="lg-notif__body">{{ item.body }}</span>
      <!-- Inside the glass element, so the glass does not bend its own text. -->
      <span v-if="summary" class="lg-notif__summary">
        <b v-if="summary.name">{{ summary.name }}</b> {{ summary.count }}
      </span>
    </button>
  </div>
</template>
