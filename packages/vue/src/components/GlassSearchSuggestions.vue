<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch, type Component } from 'vue'
import { anchor, bindCombobox, resolveInput, suggestionAnchor, syncCombobox, type FieldTarget } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'

/** One completion in a search suggestion list. */
export interface SearchSuggestion {
  label: string
  /** A key for the item. Defaults to the label. */
  value?: string
  /** A second line in smaller grey text. */
  detail?: string
  icon?: Component
}

/**
 * Completions for a search field, as `.searchSuggestions` in SwiftUI.
 * `inline` is a plain list, as on iPhone: show it in place of the content while the user types.
 * `popover` is a glass panel under the field, as on iPad and Mac: it shows while the field has focus.
 * With `target`, the field gets the combobox keys: Arrow Down and Arrow Up, Enter, Escape.
 * The component does not filter the items or change the query: do that in `select`.
 */
const props = withDefaults(
  defineProps<{
    items: SearchSuggestion[]
    /** The search field: a CSS selector, the input, or a container such as a `GlassSearchField`. */
    target?: FieldTarget
    placement?: 'inline' | 'popover'
    /** The accessible name of the list. */
    label?: string
  }>(),
  { target: undefined, placement: 'inline', label: 'Suggestions' },
)
const emit = defineEmits<{ select: [item: SearchSuggestion] }>()

const id = useId()
const optionId = (i: number) => `${id}-${i}`
const { overlay, inSurface } = useSurface()
const list = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const layer = ref<HTMLElement | null>(null)
const active = ref(-1)
/** Popover only: the field has focus, and Escape or a choice has not hidden the list since the last input. */
const focused = ref(false)
const dismissed = ref(false)
const input = ref<HTMLInputElement | HTMLTextAreaElement | null>(null)

const popover = computed(() => props.placement === 'popover')
const shown = computed(() => props.items.length > 0 && (!popover.value || (focused.value && !dismissed.value)))
const hasIcons = computed(() => props.items.some((it) => it.icon))

// New items: no option is active.
watch(() => props.items, () => (active.value = -1))

function choose(i: number) {
  const it = props.items[i]
  if (!it) return
  active.value = -1
  if (popover.value) dismissed.value = true
  emit('select', it)
}

// The combobox on the target field.
let unbind: (() => void) | undefined
const onFocus = () => {
  focused.value = true
  dismissed.value = false
}
const onBlur = () => (focused.value = false)
const onInput = () => (dismissed.value = false)
function bind() {
  unbind?.()
  const el = props.target ? resolveInput(props.target) : null
  input.value = el
  if (!el) return
  const off = bindCombobox(el, id, {
    count: () => (shown.value ? props.items.length : 0),
    active: () => active.value,
    setActive: (i) => (active.value = i),
    choose,
    dismiss: () => {
      const changed = active.value >= 0 || (popover.value && shown.value)
      active.value = -1
      if (popover.value) dismissed.value = true
      return changed
    },
  })
  el.addEventListener('focus', onFocus)
  el.addEventListener('blur', onBlur)
  el.addEventListener('input', onInput)
  focused.value = document.activeElement === el
  unbind = () => {
    off()
    el.removeEventListener('focus', onFocus)
    el.removeEventListener('blur', onBlur)
    el.removeEventListener('input', onInput)
  }
}
onMounted(bind)
watch(() => props.target, bind)
onBeforeUnmount(() => unbind?.())
watch([input, shown, active], () => {
  if (input.value) syncCombobox(input.value, shown.value, active.value >= 0 ? optionId(active.value) : null)
}, { flush: 'post' })
// Keep the active option in view.
watch(active, (i) => {
  if (i >= 0) document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })

// Popover: a glass panel as wide as the field, under it (or over it near the bottom).
useGlass(panel, { material: 'thick' })
const place = ref<Record<string, string>>({})
let frame = 0
function measure() {
  frame = 0
  const el = input.value
  if (!popover.value || !el || !panel.value || !layer.value) return
  const a = suggestionAnchor(el)
  const width = Math.max(240, a.getBoundingClientRect().width)
  const r = anchor(a, layer.value, { width, height: panel.value.offsetHeight }, 'auto', 8)
  place.value = { left: `${r.left}px`, top: `${r.top}px`, width: `${width}px`, transformOrigin: `${r.originX}px ${r.originY}px` }
}
const queue = () => {
  if (!frame) frame = requestAnimationFrame(measure)
}
watch([shown, () => props.items.length], ([v]) => {
  removeEventListener('resize', queue)
  removeEventListener('scroll', queue, true)
  if (!v || !popover.value) return
  queue()
  addEventListener('resize', queue)
  addEventListener('scroll', queue, true)
}, { flush: 'post' })
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  removeEventListener('resize', queue)
  removeEventListener('scroll', queue, true)
})
</script>

<template>
  <ul
    v-if="!popover && shown"
    :id="id"
    ref="list"
    class="lg-suggest lg-suggest--inline"
    :class="{ 'has-icons': hasIcons }"
    role="listbox"
    :aria-label="label"
  >
    <li
      v-for="(it, i) in items"
      :id="optionId(i)"
      :key="it.value ?? it.label"
      class="lg-suggest__item"
      :class="{ 'is-active': i === active }"
      role="option"
      :aria-selected="i === active"
      @mousedown.prevent
      @click="choose(i)"
    >
      <span v-if="hasIcons" class="lg-suggest__icon" aria-hidden="true"><component :is="it.icon" v-if="it.icon" /></span>
      <span class="lg-suggest__text">
        <span class="lg-suggest__label">{{ it.label }}</span>
        <span v-if="it.detail" class="lg-suggest__detail">{{ it.detail }}</span>
      </span>
    </li>
  </ul>
  <Teleport v-if="popover" :to="overlay" defer>
    <div ref="layer" class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow">
        <ul
          v-if="shown"
          :id="id"
          ref="panel"
          class="lg-glass lg-suggest lg-suggest--popover"
          :class="{ 'has-icons': hasIcons }"
          :style="place"
          role="listbox"
          :aria-label="label"
        >
          <li
            v-for="(it, i) in items"
            :id="optionId(i)"
            :key="it.value ?? it.label"
            class="lg-suggest__item"
            :class="{ 'is-active': i === active }"
            role="option"
            :aria-selected="i === active"
            @mousedown.prevent
            @click="choose(i)"
          >
            <span v-if="hasIcons" class="lg-suggest__icon" aria-hidden="true"><component :is="it.icon" v-if="it.icon" /></span>
            <span class="lg-suggest__text">
              <span class="lg-suggest__label">{{ it.label }}</span>
              <span v-if="it.detail" class="lg-suggest__detail">{{ it.detail }}</span>
            </span>
          </li>
        </ul>
      </Transition>
    </div>
  </Teleport>
</template>
