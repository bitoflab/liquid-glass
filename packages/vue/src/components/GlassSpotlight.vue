<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch, type Component } from 'vue'
import { bindCombobox, holdPageScroll, matchShortcut, spotlightMatch, spotlightSections, syncCombobox } from '@bitoflab/liquid-glass-core'
import { scrimDim, useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconClear, IconSearch } from '../icons'

/** One result in GlassSpotlight. */
export interface SpotlightItem {
  label: string
  /** A key for the item. Defaults to the label. */
  value?: string
  /** A second line in smaller grey text. */
  detail?: string
  icon?: Component
  /** The title of the group the item shows in, such as "Apps" or "Settings". */
  section?: string
  /** More words that find the item. */
  keywords?: string[]
}

/**
 * A Spotlight search panel: a glass field at the top of the screen with the
 * results under it, in sections. Arrow Down / Up move through the results,
 * Return chooses one, Escape clears the text and then closes the panel.
 * With `shortcut`, such as "mod+k" (⌘K, or Ctrl+K off Apple devices), the
 * key opens and closes the panel.
 *
 * The panel filters `items` with the query. Set `filter` to null to filter
 * them yourself, for example from a server, with `v-model:query`.
 */
const props = withDefaults(
  defineProps<{
    items: SpotlightItem[]
    placeholder?: string
    /** The accessible name of the panel. */
    label?: string
    /** A key that opens and closes the panel, such as "mod+k". */
    shortcut?: string
    /** Decides if an item matches the query. Null shows `items` as they are. */
    filter?: ((item: SpotlightItem, query: string) => boolean) | null
    /** The text when no item matches. */
    emptyText?: string
  }>(),
  { placeholder: 'Search', label: 'Search', filter: () => spotlightMatch, emptyText: 'No Results' },
)
const open = defineModel<boolean>('open', { default: false })
const query = defineModel<string>('query', { default: '' })
const emit = defineEmits<{
  /** A result was chosen. The panel then closes. */
  select: [item: SpotlightItem]
}>()

const results = computed(() => (props.filter ? props.items.filter((it) => props.filter!(it, query.value)) : props.items))
const sections = computed(() => spotlightSections(results.value))
const hasIcons = computed(() => results.value.some((it) => it.icon))

const id = useId()
const optionId = (i: number) => `${id}-${i}`
const active = ref(-1)
// The first result is active, as in Spotlight: Return opens it.
watch(results, (r) => (active.value = r.length ? 0 : -1), { immediate: true })

const { overlay, inSurface } = useSurface()
const panel = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
useGlass(panel, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))

function choose(i: number) {
  const it = results.value[i]
  if (!it) return
  emit('select', it)
  open.value = false
}
function key(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.isComposing) return
  e.preventDefault()
  if (query.value) query.value = ''
  else open.value = false
}

// The combobox keys on the field, while it shows.
let unbind: (() => void) | undefined
watch(input, (el) => {
  unbind?.()
  unbind = el
    ? bindCombobox(el, `${id}-list`, {
        count: () => results.value.length,
        active: () => active.value,
        setActive: (i) => (active.value = i),
        choose,
        dismiss: () => false,
      })
    : undefined
})
watch([input, active, results], () => {
  if (input.value) syncCombobox(input.value, results.value.length > 0, active.value >= 0 ? optionId(active.value) : null)
}, { flush: 'post' })
watch(active, (i) => {
  if (i >= 0) document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })

// Open: focus the field and keep the page still; close: give the focus back.
let back: HTMLElement | null = null
let release: (() => void) | null = null
watch(
  open,
  (v) => {
    release?.()
    release = null
    if (v) {
      back = document.activeElement as HTMLElement | null
      release = holdPageScroll(() => [panel.value])
      nextTick(() => {
        input.value?.focus({ preventScroll: true })
        input.value?.select()
      })
    } else {
      if (back?.isConnected && panel.value?.contains(document.activeElement)) back.focus({ preventScroll: true })
      else if (back?.isConnected && document.activeElement === document.body) back.focus({ preventScroll: true })
      back = null
    }
  },
  { immediate: true },
)

// The shortcut key.
function shortcutKey(e: KeyboardEvent) {
  if (!props.shortcut || !matchShortcut(e, props.shortcut)) return
  e.preventDefault()
  open.value = !open.value
}
onMounted(() => document.addEventListener('keydown', shortcutKey))
onBeforeUnmount(() => {
  document.removeEventListener('keydown', shortcutKey)
  unbind?.()
  release?.()
})
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim lg-scrim--spotlight" @click="open = false" />
      </Transition>
      <Transition name="lg-grow">
        <div v-if="open" ref="panel" class="lg-glass lg-spotlight" role="dialog" aria-modal="true" :aria-label="label" @keydown="key">
          <div class="lg-spotlight__field">
            <IconSearch class="lg-spotlight__icon" />
            <input
              ref="input"
              v-model="query"
              class="lg-spotlight__input"
              type="text"
              enterkeyhint="go"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              :placeholder="placeholder"
              :aria-label="label"
            />
            <button v-if="query" type="button" class="lg-spotlight__clear" aria-label="Clear text" @mousedown.prevent @click="query = ''">
              <IconClear />
            </button>
          </div>
          <div v-if="results.length" :id="`${id}-list`" class="lg-spotlight__results" :class="{ 'has-icons': hasIcons }" role="listbox" :aria-label="label">
            <div v-for="s in sections" :key="s.title" class="lg-spotlight__section" role="group" :aria-label="s.title || undefined">
              <div v-if="s.title" class="lg-spotlight__title" aria-hidden="true">{{ s.title }}</div>
              <div
                v-for="{ item, index } in s.items"
                :id="optionId(index)"
                :key="item.value ?? item.label"
                class="lg-spotlight__item"
                :class="{ 'is-active': index === active }"
                role="option"
                :aria-selected="index === active"
                @mousedown.prevent
                @mousemove="active = index"
                @click="choose(index)"
              >
                <span v-if="hasIcons" class="lg-spotlight__item-icon" aria-hidden="true"><component :is="item.icon" v-if="item.icon" /></span>
                <span class="lg-spotlight__text">
                  <span class="lg-spotlight__label">{{ item.label }}</span>
                  <span v-if="item.detail" class="lg-spotlight__detail">{{ item.detail }}</span>
                </span>
              </div>
            </div>
          </div>
          <p v-else-if="query" class="lg-spotlight__empty" role="status">{{ emptyText }}</p>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
