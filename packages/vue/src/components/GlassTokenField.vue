<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { useGlass } from '../composables/useGlass'
import { IconClear, IconSearch } from '../icons'
import GlassSegmented from './GlassSegmented.vue'

export interface SearchToken {
  label: string
  value?: string | number
  icon?: Component
}

/**
 * A search field with tokens and scopes, as SwiftUI `searchable(text:tokens:)`
 * and `searchScopes`. Tokens sit before the text. Backspace at the start of
 * the text selects the last token, and a second Backspace removes it.
 * The scopes are a segmented control next to the field.
 */
const props = withDefaults(
  defineProps<{
    placeholder?: string
    label?: string
    disabled?: boolean
    /** The scope options. Leave it out for no scope bar. */
    scopes?: (string | { label: string; value: string | number })[]
    /** `focus`: the scopes show while the field has focus. `always`: they always show. */
    scopeActivation?: 'focus' | 'always'
    /** Where the scopes go. On iOS the search field is at the bottom, so the scopes are above it. */
    scopePlacement?: 'above' | 'below'
  }>(),
  { placeholder: 'Search', disabled: false, scopeActivation: 'focus', scopePlacement: 'above' },
)
const model = defineModel<string>({ default: '' })
const tokens = defineModel<(SearchToken | string)[]>('tokens', { default: () => [] })
const scope = defineModel<string | number>('scope')
const emit = defineEmits<{ submit: [text: string, tokens: (SearchToken | string)[]] }>()

const items = computed(() => tokens.value.map((t) => (typeof t === 'string' ? { label: t } : t)))
const root = ref<HTMLElement | null>(null)
const el = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
useGlass(el, { material: 'regular' })
const focused = ref(false)
const inside = ref(false)
/** The token that Backspace removes next. */
const picked = ref<number | null>(null)
const showScopes = computed(() => !!props.scopes?.length && (props.scopeActivation === 'always' || inside.value))

function leave(e: FocusEvent) {
  if (!root.value?.contains(e.relatedTarget as Node)) {
    inside.value = false
    picked.value = null
  }
}
function remove(i: number) {
  tokens.value = tokens.value.filter((_, j) => j !== i)
  picked.value = null
}
function key(e: KeyboardEvent) {
  const t = e.currentTarget as HTMLInputElement
  if (e.key === 'Backspace' && picked.value !== null) {
    e.preventDefault()
    remove(picked.value)
  } else if (e.key === 'Backspace' && t.selectionStart === 0 && t.selectionEnd === 0 && tokens.value.length) {
    e.preventDefault()
    picked.value = tokens.value.length - 1
  } else if (e.key !== 'Shift') picked.value = null
}
function pick(i: number) {
  picked.value = i
  input.value?.focus()
}
function clear() {
  model.value = ''
  tokens.value = []
  picked.value = null
  input.value?.focus()
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="root" class="lg-tokenfield" :class="`is-scopes-${scopePlacement}`" @focusin="inside = true" @focusout="leave">
    <!-- A press on the scopes keeps the focus in the field, so they stay open. -->
    <div v-if="showScopes" class="lg-tokenfield__scopes" @mousedown.prevent>
      <GlassSegmented v-model="scope" :options="scopes!" label="Search scope" :disabled="disabled" />
    </div>
    <form ref="el" class="lg-glass lg-search lg-tokenfield__field" :class="{ 'is-focused': focused }" role="search" @submit.prevent="emit('submit', model, tokens)">
      <IconSearch class="lg-search__icon" />
      <div class="lg-tokenfield__scroll">
        <span
          v-for="(t, i) in items"
          :key="`${t.label}-${i}`"
          class="lg-token"
          :class="{ 'is-selected': picked === i }"
          @mousedown.prevent
          @click="pick(i)"
        >
          <component :is="t.icon" v-if="t.icon" class="lg-token__icon" />
          {{ t.label }}
        </span>
        <input
          ref="input"
          v-model="model"
          class="lg-search__input lg-tokenfield__input"
          type="search"
          enterkeyhint="search"
          :placeholder="items.length ? '' : placeholder"
          :aria-label="label ?? placeholder"
          :disabled="disabled"
          @focus="focused = true"
          @blur="focused = false"
          @keydown="key"
        />
      </div>
      <button v-if="(model || items.length) && !disabled" type="button" class="lg-search__clear" aria-label="Clear" @click="clear"><IconClear /></button>
    </form>
  </div>
</template>
