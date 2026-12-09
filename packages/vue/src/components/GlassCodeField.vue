<script setup lang="ts">
/**
 * A verification code or PIN field: one glass box for each digit. One real
 * text input under the boxes takes the typing, a paste of the whole code and
 * the SMS code that the phone suggests (`autocomplete="one-time-code"`).
 * The box for the next digit shows the caret. With `mask`, the boxes show dots.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CODE_FIELD_LABELS, attachGlass, codeCaret, codeInput, shake, type FormRule, type GlassHandle } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../composables/form'

const props = withDefaults(
  defineProps<{
    /** The number of digits. */
    length?: number
    /** Shows dots in place of the digits. */
    mask?: boolean
    /** An error text under the boxes, or `true` for a red state without text. The boxes shake when it is set. */
    error?: string | boolean
    /** A text under the boxes, such as "Sent to +1 415 555 0100". An error replaces it. */
    info?: string
    disabled?: boolean
    /** Focuses the field on mount. */
    autofocus?: boolean
    /** `none` keeps the system keyboard down, for use with GlassNumberKeyboard. */
    inputmode?: 'numeric' | 'none'
    /** The accessible name. Defaults to "Verification code". */
    label?: string
    /** The key of the value in a GlassForm, and the name of the input. */
    name?: string
    /** The rules that a GlassForm checks. */
    rules?: FormRule[]
  }>(),
  { length: 6, mask: false, error: false, disabled: false, autofocus: false, inputmode: 'numeric' },
)
/** The digits typed so far. */
const code = defineModel<string>({ default: '' })
const emit = defineEmits<{
  /** All digits are in. */
  complete: [code: string]
  focus: []
  blur: []
}>()

const root = ref<HTMLElement | null>(null)
const boxes = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const cells = ref<HTMLElement[]>([])
const focused = ref(false)
const ownError = computed(() => (typeof props.error === 'string' ? props.error : ''))
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => code.value,
  error: () => ownError.value,
  help: () => props.info,
  el: () => root.value,
  focus: () => input.value?.focus({ preventScroll: true }),
})
const invalid = computed(() => props.error === true || !!field.error.value)
const message = computed(() => (field.inRow ? '' : field.error.value || field.help.value))
const caret = computed(() => codeCaret(code.value, props.length))
const digits = computed(() => Array.from({ length: props.length }, (_, i) => code.value[i] ?? ''))

// In a GlassFormField the boxes are plain fills on the card, without glass.
let handles: GlassHandle[] = []
watch(
  () => (field.inRow ? [] : [...cells.value]),
  (els) => {
    handles.forEach((h) => h.destroy())
    handles = els.map((el) => attachGlass(el, () => ({ material: 'regular' })))
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => handles.forEach((h) => h.destroy()))
onMounted(() => props.autofocus && input.value?.focus({ preventScroll: true }))

// A code from outside (v-model) that is too long or has other characters.
watch(
  [code, () => props.length],
  ([c]) => {
    const clean = codeInput(c, props.length)
    if (clean !== c) code.value = clean
  },
  { immediate: true },
)
// The boxes shake when an error comes.
watch(invalid, (on) => on && void shake(boxes.value))

function set(next: string) {
  const before = code.value
  if (input.value && input.value.value !== next) input.value.value = next
  if (next === before) return
  code.value = next
  if (next.length === props.length) emit('complete', next)
}
function onInput(e: Event) {
  set(codeInput((e.target as HTMLInputElement).value, props.length))
  toEnd()
}
// A paste replaces the whole code, so `123-456` fills all six boxes.
function onPaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? ''
  e.preventDefault()
  const next = codeInput(text, props.length)
  if (next) set(next)
}
// The caret stays at the end: a digit is typed or deleted only at the end.
function toEnd() {
  const el = input.value
  if (!el || document.activeElement !== el) return
  const n = el.value.length
  if (el.selectionStart !== n || el.selectionEnd !== n) el.setSelectionRange(n, n)
}
function onKeydown(e: KeyboardEvent) {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) e.preventDefault()
}
function onFocus() {
  focused.value = true
  nextTick(toEnd)
  emit('focus')
}
function onBlur() {
  focused.value = false
  field.blur()
  emit('blur')
}

defineExpose({
  focus: () => input.value?.focus(),
  blur: () => input.value?.blur(),
  clear: () => set(''),
  /** Shakes the boxes, as after a wrong code. */
  shake: () => shake(boxes.value),
})
</script>

<template>
  <div ref="root" class="lg-codefield" :class="{ 'lg-codefield--plain': field.inRow, 'is-focused': focused, 'is-invalid': invalid, 'is-disabled': disabled, 'is-masked': mask }">
    <div ref="boxes" class="lg-codefield__boxes" :style="{ '--lg-code-length': length }">
      <input
        ref="input"
        class="lg-codefield__input"
        :value="code"
        :type="mask ? 'password' : 'text'"
        :inputmode="inputmode"
        autocomplete="one-time-code"
        pattern="[0-9]*"
        :name="name"
        :aria-label="label ?? CODE_FIELD_LABELS.label"
        v-bind="field.aria.value"
        :aria-invalid="invalid || undefined"
        :disabled="disabled"
        @input="onInput"
        @paste="onPaste"
        @keydown="onKeydown"
        @select="toEnd"
        @click="toEnd"
        @focus="onFocus"
        @blur="onBlur"
      />
      <span
        v-for="(d, i) in digits"
        :key="i"
        ref="cells"
        class="lg-codefield__box"
        :class="{ 'lg-glass': !field.inRow, 'is-filled': !!d, 'is-current': focused && i === caret && code.length < length }"
        aria-hidden="true"
      >
        <span v-if="d && mask" class="lg-codefield__dot" />
        <template v-else-if="d">{{ d }}</template>
        <span v-else-if="focused && i === caret" class="lg-codefield__caret" />
      </span>
    </div>
    <p v-if="message" :id="field.messageId" class="lg-codefield__message" :class="{ 'is-error': !!field.error.value }" :role="field.error.value ? 'alert' : undefined">{{ message }}</p>
  </div>
</template>
