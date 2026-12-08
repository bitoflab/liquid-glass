<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { wake } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassButton from './GlassButton.vue'
import { IconClear, IconSearch, IconXmark } from '../icons'

/**
 * Search that starts as a glass button, as `searchToolbarBehavior(.minimize)`
 * on iOS 26. A press grows the button into a search field, with a Close
 * button beside it. Close or Escape clears the text and makes it a button
 * again; so does a blur while the field is empty.
 *
 * In a flex row, such as a toolbar, the open field takes the free space.
 * Hide the other items of the row with `v-model:expanded` if you like.
 */
withDefaults(
  defineProps<{
    placeholder?: string
    /** The accessible name of the button and the field. */
    label?: string
    /** The accessible name of the Close button. */
    closeLabel?: string
  }>(),
  { placeholder: 'Search', label: 'Search', closeLabel: 'Close' },
)
const model = defineModel<string>({ default: '' })
/** The field is open. */
const expanded = defineModel<boolean>('expanded', { default: false })
const emit = defineEmits<{
  /** Return in the field. */
  submit: [value: string]
}>()

const box = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const opener = ref<HTMLButtonElement | null>(null)
useGlass(box, { material: 'regular' })

let refocus = false
watch(expanded, (on) => {
  wake(600)
  nextTick(() => {
    if (on) input.value?.focus({ preventScroll: true })
    else if (refocus) opener.value?.focus({ preventScroll: true })
    refocus = false
  })
})
function close(back: boolean) {
  model.value = ''
  refocus = back
  expanded.value = false
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape' && !e.isComposing) {
    e.preventDefault()
    close(true)
  }
}
function blur(e: FocusEvent) {
  // The field closes already (Escape, Close): its removal blurs it.
  if (!expanded.value) return
  // A move to the Close button or the clear button is not a blur of the search.
  if (box.value?.parentElement?.contains(e.relatedTarget as Node)) return
  if (!model.value) close(false)
}
function clear() {
  model.value = ''
  input.value?.focus()
}
</script>

<template>
  <div class="lg-searchbtn" :class="{ 'is-expanded': expanded }">
    <form ref="box" class="lg-glass lg-searchbtn__box" role="search" @submit.prevent="emit('submit', model)">
      <button v-if="!expanded" ref="opener" type="button" class="lg-searchbtn__open" :aria-label="label" aria-expanded="false" @click="expanded = true">
        <IconSearch />
      </button>
      <template v-else>
        <IconSearch class="lg-searchbtn__icon" />
        <input
          ref="input"
          v-model="model"
          class="lg-searchbtn__input"
          type="search"
          enterkeyhint="search"
          :placeholder="placeholder"
          :aria-label="label"
          @keydown="key"
          @blur="blur"
        />
        <button v-if="model" type="button" class="lg-searchbtn__clear" aria-label="Clear text" @mousedown.prevent @click="clear"><IconClear /></button>
      </template>
    </form>
    <GlassButton v-if="expanded" class="lg-searchbtn__close" shape="circle" :label="closeLabel" @click="close(true)">
      <IconXmark />
    </GlassButton>
  </div>
</template>
