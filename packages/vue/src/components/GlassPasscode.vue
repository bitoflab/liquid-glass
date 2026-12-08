<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { KEYPAD, PASSCODE_LABELS, attachGlass, passcodeKey, shake, type GlassHandle, type PasscodeLabels } from '@bitoflab/liquid-glass-core'

const props = withDefaults(
  defineProps<{
    /** The number of digits. */
    length?: number
    /** The title over the dots. Defaults to `labels.title`. */
    title?: string
    labels?: Partial<PasscodeLabels>
    /**
     * Checks a full code. On false the dots shake and the code clears.
     * Without it, check the code in the `complete` event and call `reject()`.
     */
    check?: (code: string) => boolean | Promise<boolean>
    /** Shows Cancel in the bottom-right corner while the code is empty. */
    cancellable?: boolean
    disabled?: boolean
    /** Focus the keypad on mount, so that the number keys type. */
    autofocus?: boolean
  }>(),
  { length: 6, cancellable: true, disabled: false, autofocus: false },
)
/** The digits typed so far. */
const code = defineModel<string>({ default: '' })
const emit = defineEmits<{
  /** All digits are in. */
  complete: [code: string]
  cancel: []
}>()

const text = computed<PasscodeLabels>(() => ({ ...PASSCODE_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
const dots = ref<HTMLElement | null>(null)
const keys = ref<HTMLElement[]>([])
const busy = ref(false)
const pressed = ref<string | null>(null)

let handles: GlassHandle[] = []
watch(
  () => [...keys.value],
  (els) => {
    handles.forEach((h) => h.destroy())
    handles = els.map((el) => attachGlass(el, () => ({ material: 'regular' })))
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => handles.forEach((h) => h.destroy()))
onMounted(() => props.autofocus && root.value?.focus({ preventScroll: true }))

async function input(key: string) {
  if (props.disabled || busy.value) return
  const next = passcodeKey(code.value, key, props.length)
  if (next === null || next === code.value) return
  code.value = next
  if (next.length < props.length) return
  emit('complete', next)
  if (!props.check) return
  busy.value = true
  let ok = false
  try {
    ok = await props.check(next)
  } catch {
    ok = false
  }
  busy.value = false
  if (!ok) await reject()
}

/** Shakes the dots, then clears the code. */
async function reject() {
  busy.value = true
  await shake(dots.value)
  code.value = ''
  busy.value = false
}
function clear() {
  code.value = ''
}

let flash = 0
function keydown(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (passcodeKey('', e.key, 1) === null) return
  // Space and Enter on a focused key press the key: leave them to the button.
  e.preventDefault()
  pressed.value = e.key
  clearTimeout(flash)
  flash = window.setTimeout(() => (pressed.value = null), 120)
  void input(e.key)
}
function down(e: PointerEvent, digit: string) {
  if (e.button === 0 && !props.disabled) pressed.value = digit
}
const up = () => (pressed.value = null)

defineExpose({ reject, clear })
</script>

<template>
  <div ref="root" class="lg-passcode" :class="{ 'is-disabled': disabled }" tabindex="-1" :data-autofocus="autofocus || undefined" @keydown="keydown">
    <h2 class="lg-passcode__title"><slot name="title">{{ title ?? text.title }}</slot></h2>
    <div ref="dots" class="lg-passcode__dots" role="status" :aria-label="text.entered(code.length, length)">
      <span v-for="i in length" :key="i" class="lg-passcode__dot" :class="{ 'is-filled': i <= code.length }" />
    </div>
    <div class="lg-passcode__keys">
      <template v-for="(k, i) in [...KEYPAD, null, { digit: '0', letters: '' }]" :key="i">
        <div v-if="!k" class="lg-passcode__side"><slot name="leading" /></div>
        <button
          v-else
          ref="keys"
          type="button"
          class="lg-passcode__key lg-glass"
          :class="{ 'is-pressed': pressed === k.digit }"
          :disabled="disabled"
          :aria-label="k.digit"
          @pointerdown="down($event, k.digit)"
          @pointerup="up"
          @pointerleave="up"
          @pointercancel="up"
          @click="input(k.digit)"
        >
          <span class="lg-passcode__digit">{{ k.digit }}</span>
          <!-- 0 has no letter line, so its digit is centred. -->
          <span v-if="k.digit !== '0'" class="lg-passcode__letters">{{ k.letters }}</span>
        </button>
      </template>
      <div class="lg-passcode__side">
        <!-- One button for Delete and Cancel, so the focus stays when the text changes. -->
        <button
          v-show="code.length || cancellable"
          type="button"
          class="lg-passcode__text"
          :disabled="disabled"
          @click="code.length ? input('Backspace') : emit('cancel')"
        >
          {{ code.length ? text.delete : text.cancel }}
        </button>
      </div>
    </div>
  </div>
</template>
