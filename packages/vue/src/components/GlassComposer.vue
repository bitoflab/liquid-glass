<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { autoGrow, isSendKey } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconArrowUp, IconPlus } from '../icons'

/**
 * A message composer, as in Messages: a glass add button and a glass capsule
 * field that grows with its text. The send button shows while there is text.
 * Enter sends, and Shift+Enter starts a new line.
 *
 * Slots: `leading` (replaces the add button), `trailing` (shows in the field while it is empty).
 */
const props = withDefaults(
  defineProps<{
    placeholder?: string
    /** The field grows up to this number of lines, then scrolls. */
    maxRows?: number
    /** Enter sends. When false, Enter starts a new line and only the button sends. */
    enterToSend?: boolean
    /** Colour of the send button. Any CSS colour. */
    tint?: string
    disabled?: boolean
    /** The accessible name of the add button. */
    addLabel?: string
    /** The accessible name of the send button. */
    sendLabel?: string
  }>(),
  { placeholder: 'Message', maxRows: 5, enterToSend: true, disabled: false, addLabel: 'Add', sendLabel: 'Send' },
)
/** The text in the field. */
const text = defineModel<string>({ default: '' })
const emit = defineEmits<{
  /** The send button or Enter. The field clears after the event. */
  send: [text: string]
  /** The add button. */
  add: []
}>()

const add = ref<HTMLElement | null>(null)
const field = ref<HTMLElement | null>(null)
const area = ref<HTMLTextAreaElement | null>(null)
useGlass(add, { material: 'regular' })
useGlass(field, { material: 'regular' })

const hasText = computed(() => text.value.trim() !== '')
const grow = () => area.value && autoGrow(area.value, props.maxRows)
watch([text, () => props.maxRows], () => nextTick(grow))
onMounted(grow)

function send() {
  if (!hasText.value || props.disabled) return
  emit('send', text.value)
  text.value = ''
  area.value?.focus({ preventScroll: true })
}
function keydown(e: KeyboardEvent) {
  if (!props.enterToSend || !isSendKey(e)) return
  e.preventDefault()
  send()
}

defineExpose({ focus: () => area.value?.focus() })
</script>

<template>
  <div class="lg-composer" :class="{ 'has-text': hasText, 'is-disabled': disabled }" :style="{ '--lg-tint': tint }">
    <slot name="leading">
      <button ref="add" type="button" class="lg-composer__add lg-glass" :aria-label="addLabel" :disabled="disabled" @click="emit('add')">
        <IconPlus />
      </button>
    </slot>
    <div ref="field" class="lg-composer__field lg-glass" @click.self="area?.focus()">
      <textarea
        ref="area"
        v-model="text"
        class="lg-composer__input"
        rows="1"
        :placeholder="placeholder"
        :aria-label="placeholder"
        :disabled="disabled"
        @keydown="keydown"
      />
      <span v-if="!hasText && $slots.trailing" class="lg-composer__trailing"><slot name="trailing" /></span>
      <button type="button" class="lg-composer__send" :aria-label="sendLabel" :disabled="disabled || !hasText" @click="send">
        <IconArrowUp />
      </button>
    </div>
  </div>
</template>
