<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { INFINITE_LIST_LABELS, attachInfinite, type InfiniteController, type InfiniteListLabels } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'
import GlassProgress from './GlassProgress.vue'

/**
 * A list that loads more items when the scroll comes near its end. The
 * default slot is the items. The footer shows a spinner while a load runs,
 * a text when no more items can load, and an error text that loads again on
 * a tap.
 *
 * On `load`, `v-model:loading` is already true. Add the items, then set it to
 * false. Set `finished` after the last items, or `v-model:error` when the load
 * failed. The list uses the scroller of the surface, or the nearest scrolling
 * box, or the page.
 */
const props = withDefaults(
  defineProps<{
    /** No more items can load. The footer shows `labels.finished`. */
    finished?: boolean
    /** How near the end the scroll must come before a load starts, in px. */
    offset?: number
    /** `down`: the list grows at the bottom. `up`: it grows at the top, as a chat. */
    direction?: 'down' | 'up'
    /** Checks the position at once after mount, and loads when the list does not fill its box. */
    immediateCheck?: boolean
    /** Stops all loads. */
    disabled?: boolean
    labels?: Partial<InfiniteListLabels>
  }>(),
  { finished: false, offset: 300, direction: 'down', immediateCheck: true, disabled: false },
)
/** True while a load runs. The list sets it to true before `load`. */
const loading = defineModel<boolean>('loading', { default: false })
/** True after a load failed. A tap on the error text sets it to false and loads again. */
const error = defineModel<boolean>('error', { default: false })
const emit = defineEmits<{
  /** Load more items. */
  load: []
}>()

const text = computed<InfiniteListLabels>(() => ({ ...INFINITE_LIST_LABELS, ...props.labels }))
const { scroller } = useSurface()
const sentinel = ref<HTMLElement | null>(null)

// True from the start of a load until `loading` is false again: the parent
// sees the new `loading` value only after its next render.
let busy = false
const blocked = () => busy || loading.value || props.finished || error.value || props.disabled
function load() {
  busy = true
  loading.value = true
  emit('load')
  // A load that ended at once leaves `loading` false.
  nextTick(() => {
    if (loading.value) return
    busy = false
    check()
  })
}
function retry() {
  error.value = false
  load()
}

let ctl: InfiniteController | null = null
watch(
  sentinel,
  (el) => {
    ctl?.destroy()
    ctl = el
      ? attachInfinite(el, {
          scroller: () => scroller.value,
          offset: () => props.offset,
          direction: () => props.direction,
          blocked,
          onLoad: load,
          immediate: props.immediateCheck,
        })
      : null
  },
  { flush: 'post', immediate: true },
)
watch([() => props.offset, scroller], () => ctl?.refresh())
watch([loading, error, () => props.finished, () => props.disabled], () => {
  if (!loading.value) busy = false
  nextTick(check)
})
onBeforeUnmount(() => ctl?.destroy())

/** Loads more items when the end of the list is near and no load is blocked. */
function check() {
  ctl?.check()
}
defineExpose({ check })
</script>

<template>
  <div class="lg-infinite" :class="`lg-infinite--${direction}`" :aria-busy="loading">
    <div v-if="direction === 'up'" ref="sentinel" class="lg-infinite__sentinel" />
    <slot v-if="direction === 'down'" />
    <div class="lg-infinite__footer" aria-live="polite">
      <div v-if="loading && !finished" class="lg-infinite__loading">
        <slot name="loading">
          <GlassProgress :label="text.loading" />
          <span class="lg-infinite__text" aria-hidden="true">{{ text.loading }}</span>
        </slot>
      </div>
      <button v-else-if="error" type="button" class="lg-infinite__error" @click="retry">
        <slot name="error">{{ text.error }}</slot>
      </button>
      <div v-else-if="finished && (text.finished || $slots.finished)" class="lg-infinite__finished">
        <slot name="finished">{{ text.finished }}</slot>
      </div>
    </div>
    <slot v-if="direction === 'up'" />
    <div v-if="direction === 'down'" ref="sentinel" class="lg-infinite__sentinel" />
  </div>
</template>
