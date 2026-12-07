<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGlass } from '../composables/useGlass'

/**
 * A text field for more than one line, as SwiftUI `TextField(axis: .vertical)`
 * and `TextEditor`. It grows with the text from `rows` to `maxRows` lines.
 * Past `maxRows` it scrolls. Set both to the same number for a fixed height.
 */
const props = withDefaults(
  defineProps<{
    placeholder?: string
    /** Accessible name. Defaults to the placeholder. */
    label?: string
    name?: string
    /** The lines it shows when empty. */
    rows?: number
    /** The most lines before it scrolls. 0 = no limit. */
    maxRows?: number
    maxlength?: number
    disabled?: boolean
  }>(),
  { rows: 1, maxRows: 5, disabled: false },
)
const model = defineModel<string>({ default: '' })
/** Command-Enter or Control-Enter. */
const emit = defineEmits<{ submit: [value: string] }>()

const el = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)
useGlass(el, { material: 'regular' })
const focused = ref(false)

function fit() {
  const t = input.value
  if (!t) return
  const cs = getComputedStyle(t)
  const line = parseFloat(cs.lineHeight) || 22
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
  const min = Math.max(1, props.rows) * line + pad
  const max = props.maxRows > 0 ? Math.max(props.rows, props.maxRows) * line + pad : Infinity
  t.style.height = 'auto'
  const full = t.scrollHeight
  t.style.height = `${Math.min(max, Math.max(min, full))}px`
  t.style.overflowY = full > max ? 'auto' : 'hidden'
}
watch(model, () => nextTick(fit))
watch(() => [props.rows, props.maxRows], () => nextTick(fit))

// A new width wraps the text again.
let ro: ResizeObserver | null = null
let width = 0
onMounted(() => {
  fit()
  ro = new ResizeObserver(() => {
    const w = el.value?.clientWidth ?? 0
    if (w !== width) {
      width = w
      fit()
    }
  })
  if (el.value) ro.observe(el.value)
})
onBeforeUnmount(() => ro?.disconnect())

function key(e: KeyboardEvent) {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) {
    e.preventDefault()
    emit('submit', model.value)
  }
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="el" class="lg-glass lg-editor" :class="{ 'is-focused': focused, 'is-disabled': disabled }" @click="input?.focus()">
    <textarea
      ref="input"
      v-model="model"
      class="lg-editor__input"
      :rows="rows"
      :name="name"
      :placeholder="placeholder"
      :aria-label="label ?? placeholder"
      :maxlength="maxlength"
      :disabled="disabled"
      @focus="focused = true"
      @blur="focused = false"
      @keydown="key"
    />
  </div>
</template>
