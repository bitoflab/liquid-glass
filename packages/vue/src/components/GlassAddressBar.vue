<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ADDRESS_LABELS, displayHost, trackScrollDown, wake, type AddressLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import GlassButton from './GlassButton.vue'
import { IconChevronLeft, IconClear, IconMore, IconPageMenu, IconReload, IconXmark } from '../icons'

/**
 * The Safari address bar of iOS 26, at the bottom of the screen: a Back
 * button, a glass pill with the site name, and a More button. A press on the
 * site name opens a field for a new address; Return fires `submit`.
 * `progress` shows a loading line in the pill.
 *
 * With `minimize="onScrollDown"` the bar shrinks to a small pill with the site
 * name when the content scrolls down. A press on the small pill expands it.
 *
 * `page` and `more` give the pressed button, so a GlassMenu can open at it
 * (`anchor`).
 */
const props = withDefaults(
  defineProps<{
    /** The page address. The bar shows its host, without `www.`. */
    url: string
    /** The loading progress, 0 to 1. Null or 1 hides the line. */
    progress?: number | null
    /** False disables the Back button. */
    canGoBack?: boolean
    minimize?: 'never' | 'onScrollDown'
    /** The text in the empty address field. */
    placeholder?: string
    labels?: Partial<AddressLabels>
  }>(),
  { progress: null, canGoBack: true, minimize: 'never', placeholder: 'Search or enter website name' },
)
/** The address field is open. */
const editing = defineModel<boolean>('editing', { default: false })
/** The bar is small, after a scroll down. */
const minimized = defineModel<boolean>('minimized', { default: false })
const emit = defineEmits<{
  back: []
  more: [button: HTMLElement]
  /** The page menu button, before the site name. */
  page: [button: HTMLElement]
  reload: []
  stop: []
  /** Return in the address field: the text as typed. */
  submit: [text: string]
}>()

const text = computed<AddressLabels>(() => ({ ...ADDRESS_LABELS, ...props.labels }))
const host = computed(() => displayHost(props.url))
const loading = computed(() => props.progress !== null && props.progress < 1)

const root = ref<HTMLElement | null>(null)
const pill = ref<HTMLElement | null>(null)
const field = ref<HTMLInputElement | null>(null)
const hostButton = ref<HTMLButtonElement | null>(null)
useGlass(pill, { material: 'regular' })

// ————— The address field —————
const draft = ref('')
watch(
  editing,
  (on) => {
    if (!on) return
    draft.value = props.url
    minimized.value = false
    nextTick(() => {
      field.value?.focus()
      field.value?.select()
    })
  },
  { immediate: true },
)
function close(refocus: boolean) {
  editing.value = false
  if (refocus) nextTick(() => hostButton.value?.focus())
}
function submit() {
  const t = draft.value.trim()
  if (!t) return
  emit('submit', t)
  close(false)
}
function key(e: KeyboardEvent) {
  // Enter that ends an IME composition does not submit.
  if (e.isComposing) return
  if (e.key === 'Escape') {
    e.preventDefault()
    close(true)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    submit()
  }
}
function clear() {
  draft.value = ''
  field.value?.focus()
}
function pressHost() {
  if (minimized.value) minimized.value = false
  else editing.value = true
}
function pressPill(e: MouseEvent) {
  // A press on the small pill, also beside the name, expands the bar.
  if (minimized.value && e.target === pill.value) minimized.value = false
}

// ————— Minimize on scroll down —————
const { scroller } = useSurface()
let stopScroll: (() => void) | null = null
function track() {
  stopScroll?.()
  stopScroll = null
  if (props.minimize !== 'onScrollDown' || !root.value) return
  stopScroll = trackScrollDown(root.value, scroller.value ?? window, (down) => (minimized.value = down && !editing.value), () => minimized.value)
}
onMounted(track)
watch([() => props.minimize, scroller], () => nextTick(track))
onBeforeUnmount(() => stopScroll?.())

// The pill changes size: a short spring hides the jump.
watch([minimized, editing], () => {
  const a = pill.value?.getBoundingClientRect()
  nextTick(() => {
    const el = pill.value
    if (!el || !a?.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const b = el.getBoundingClientRect()
    if (!b.width) return
    const dx = a.left + a.width / 2 - (b.left + b.width / 2)
    const dy = a.top + a.height / 2 - (b.top + b.height / 2)
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: 'none' }], {
      duration: 450,
      easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)',
    })
    wake(500)
  })
})
watch(() => props.progress, () => wake(400))
</script>

<template>
  <div ref="root" class="lg-addressbar" :class="{ 'is-minimized': minimized, 'is-editing': editing }">
    <GlassButton
      v-if="!minimized && !editing"
      class="lg-addressbar__side"
      shape="circle"
      :label="text.back"
      :disabled="!canGoBack"
      @click="emit('back')"
    >
      <IconChevronLeft />
    </GlassButton>
    <div ref="pill" class="lg-glass lg-addressbar__pill" @click="pressPill">
      <template v-if="editing">
        <input
          ref="field"
          v-model="draft"
          class="lg-addressbar__input"
          type="text"
          inputmode="url"
          enterkeyhint="go"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :placeholder="placeholder"
          :aria-label="text.address"
          @keydown="key"
          @blur="close(false)"
        />
        <button v-if="draft" type="button" class="lg-addressbar__icon lg-addressbar__clear" :aria-label="text.clear" @pointerdown.prevent @click="clear">
          <IconClear />
        </button>
      </template>
      <template v-else>
        <button v-if="!minimized" type="button" class="lg-addressbar__icon" :aria-label="text.page" @click="emit('page', $event.currentTarget as HTMLElement)">
          <IconPageMenu />
        </button>
        <button ref="hostButton" type="button" class="lg-addressbar__host" :aria-label="`${text.address}, ${host}`" @click="pressHost">
          {{ host }}
        </button>
        <button
          v-if="!minimized"
          type="button"
          class="lg-addressbar__icon"
          :aria-label="loading ? text.stop : text.reload"
          @click="loading ? emit('stop') : emit('reload')"
        >
          <IconXmark v-if="loading" />
          <IconReload v-else />
        </button>
      </template>
      <span v-if="loading && !editing" class="lg-addressbar__progress" aria-hidden="true">
        <span class="lg-addressbar__fill" :style="{ '--lg-p': progress ?? 0 }" />
      </span>
    </div>
    <GlassButton v-if="!minimized && !editing" class="lg-addressbar__side" shape="circle" :label="text.more" @click="emit('more', $event.currentTarget as HTMLElement)">
      <IconMore />
    </GlassButton>
  </div>
</template>
