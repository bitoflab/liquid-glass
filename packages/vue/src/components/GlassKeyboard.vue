<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  KEYBOARD_LABELS,
  createKeyboard,
  keyboardField,
  keyboardRows,
  tabKey,
  watchFieldFocus,
  type FieldTarget,
  type KeyboardKey,
  type KeyboardLabels,
  type KeyboardState,
  type KeyboardSwitcher,
  type ReturnKeyType,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconCapsLock, IconDeleteLeft, IconFaceSmile, IconGlobe, IconReturnKey, IconShift, IconShiftFill } from '../icons'

/**
 * The iOS on-screen keyboard on glass: letters, 123 and #+=, shift and
 * Caps Lock, delete, space and return. A press does not take the focus from
 * the text field, so the caret stays in the field.
 */
const props = withDefaults(
  defineProps<{
    /** The field to type into: a field, a CSS selector, or an element that holds fields. Without it, the keyboard only fires events. */
    target?: FieldTarget
    /** The label of the return key. */
    returnKey?: ReturnKeyType
    /** The key between the layer key and the space bar. */
    switcher?: KeyboardSwitcher
    /** Turns on shift at the start of a sentence in the field. */
    autocapitalize?: boolean
    /** Shows a pop-up with the character over the pressed key. */
    preview?: boolean
    labels?: Partial<KeyboardLabels>
    disabled?: boolean
  }>(),
  { target: undefined, returnKey: 'return', switcher: 'emoji', autocapitalize: true, preview: true, disabled: false },
)
const emit = defineEmits<{
  /** A key typed a character or a space. */
  input: [text: string]
  delete: []
  return: []
  /** The emoji or globe key was pressed. */
  switcher: []
}>()

const text = computed<KeyboardLabels>(() => ({ ...KEYBOARD_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
useGlass(root, { material: 'thick' })

/** The focused field in `target`. It stays while the focus is in the keyboard. */
let focused: HTMLElement | null = null
const field = () => keyboardField(props.target, focused)

const kb = createKeyboard({
  root: () => root.value,
  switcher: () => props.switcher,
  returnKey: () => props.returnKey,
  field,
  autoCapitalize: () => props.autocapitalize,
  preview: () => props.preview,
  disabled: () => props.disabled,
  change: (s) => (state.value = s),
  input: (t) => emit('input', t),
  delete: () => emit('delete'),
  return: () => emit('return'),
  switch: () => emit('switcher'),
})
const state = ref<KeyboardState>(kb.state)
const rows = computed(() => keyboardRows(state.value.layer, props.switcher))
const tab = computed(() => tabKey(rows.value, state.value.focus))

let stopFocus: (() => void) | undefined
onMounted(() => {
  stopFocus = watchFieldFocus(
    () => props.target,
    () => root.value,
    (f) => {
      focused = f
      kb.sync()
    },
  )
  kb.sync()
})
watch(() => props.target, () => kb.sync(), { flush: 'post' })
onBeforeUnmount(() => {
  stopFocus?.()
  kb.destroy()
})

function name(key: KeyboardKey): string | undefined {
  const t = text.value
  switch (key.kind) {
    case 'shift':
      return state.value.shift === 'lock' ? t.capsLock : t.shift
    case 'delete':
      return t.delete
    case 'space':
      return t.space
    case 'layer':
      return t[key.value as 'numbers' | 'symbols' | 'letters']
    case 'switcher':
      return key.value === 'globe' ? t.globe : t.emoji
    case 'return':
      return t[props.returnKey]
  }
  return undefined
}
</script>

<template>
  <div
    ref="root"
    class="lg-glass lg-keyboard"
    :class="{ 'is-disabled': disabled }"
    role="group"
    :aria-label="text.keyboard"
    :data-layer="state.layer"
    @pointerdown="kb.down"
    @mousedown.prevent
    @pointermove="kb.move"
    @pointerup="kb.up"
    @pointercancel="kb.cancel"
    @click="kb.click"
    @keydown="kb.keydown"
    @focusin="kb.focusin"
  >
    <div v-for="(row, r) in rows" :key="r" class="lg-keyboard__row" :class="{ 'lg-keyboard__row--bottom': r === rows.length - 1 }">
      <button
        v-for="(key, c) in row"
        :key="`${r}-${c}`"
        type="button"
        class="lg-keyboard__key"
        :class="[
          `lg-keyboard__key--${key.kind}`,
          {
            'is-pressed': state.pressed === `${r}-${c}`,
            'is-wide': key.wide,
            'is-action': key.kind === 'return' && returnKey !== 'return',
          },
        ]"
        :data-key="`${r}-${c}`"
        :tabindex="tab === `${r}-${c}` ? 0 : -1"
        :disabled="disabled"
        :aria-label="name(key)"
        :aria-pressed="key.kind === 'shift' ? state.shift !== 'off' : undefined"
      >
        <template v-if="key.kind === 'char'">{{ state.layer === 'letters' && state.shift !== 'off' ? key.value.toUpperCase() : key.value }}</template>
        <template v-else-if="key.kind === 'shift'">
          <IconCapsLock v-if="state.shift === 'lock'" />
          <IconShiftFill v-else-if="state.shift === 'once'" />
          <IconShift v-else />
        </template>
        <IconDeleteLeft v-else-if="key.kind === 'delete'" />
        <template v-else-if="key.kind === 'layer'">{{ key.text }}</template>
        <template v-else-if="key.kind === 'switcher'">
          <IconGlobe v-if="key.value === 'globe'" />
          <IconFaceSmile v-else />
        </template>
        <template v-else-if="key.kind === 'return'">
          <IconReturnKey v-if="returnKey === 'return'" />
          <template v-else>{{ text[returnKey] }}</template>
        </template>
      </button>
    </div>
    <span
      v-if="state.preview"
      class="lg-keyboard__preview"
      aria-hidden="true"
      :style="{
        '--lg-kb-x': `${state.preview.x}px`,
        '--lg-kb-y': `${state.preview.y}px`,
        '--lg-kb-w': `${state.preview.width}px`,
        '--lg-kb-h': `${state.preview.height}px`,
      }"
    >
      <span class="lg-keyboard__preview-text">{{ state.preview.text }}</span>
    </span>
  </div>
</template>
