<script setup lang="ts">
/**
 * The iOS number pad on glass: digits with letters, a decimal sign, the phone
 * symbols or your own extra keys, and a delete key that repeats while held.
 * It slides up at the bottom as a sheet (`v-model:show`), or sits in the page
 * (`inline`). A press does not take the focus from the text field.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  NUMBER_KEYBOARD_LABELS,
  decimalSeparator,
  deleteBackward,
  insertText,
  keyboardField,
  numberKeyMove,
  numberKeyValue,
  numberKeys,
  shuffleDigits,
  watchFieldFocus,
  type FieldTarget,
  type NumberKey,
  type NumberKeyboardLabels,
  type NumberKeyboardLayout,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconDeleteLeft } from '../icons'

// The root is a Teleport: class, style and other attributes go on the pad.
defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    /** `number`: digits with letters. `decimal`: a decimal sign. `phone`: a `+*#` key. `custom`: your extra keys and a Done key. */
    layout?: NumberKeyboardLayout
    /** The key at the bottom left. `custom` takes up to two keys. */
    extraKey?: string | string[]
    /** Shows the pad in the page, not as a sheet at the bottom. */
    inline?: boolean
    /** The text in the bar over the keys. */
    title?: string
    /** Shows the bar over the keys with a Done button. A `title` shows it too. */
    toolbar?: boolean
    /** The text of the Done button and of the Done key. Defaults to `labels.done`. */
    closeText?: string
    /** Shows the delete key. */
    showDelete?: boolean
    /** The most characters in `v-model`. */
    maxlength?: number
    /** Puts the digits in a random order each time the pad shows. */
    randomKeyOrder?: boolean
    /** The field to type into: a field, a CSS selector, or an element that holds fields. */
    target?: FieldTarget
    /** In a sheet, a press outside the pad and outside `target` hides the pad. */
    hideOnClickOutside?: boolean
    /** Done takes the focus from the field. */
    blurOnClose?: boolean
    /** The locale of the decimal sign. Defaults to the browser's. */
    locale?: string
    labels?: Partial<NumberKeyboardLabels>
    disabled?: boolean
  }>(),
  {
    layout: 'number',
    inline: false,
    toolbar: false,
    showDelete: true,
    maxlength: Infinity,
    randomKeyOrder: false,
    target: undefined,
    hideOnClickOutside: true,
    blurOnClose: true,
    disabled: false,
  },
)
/** The text typed so far. Optional: without it, use the events or `target`. */
const model = defineModel<string>()
/** The sheet shows. */
const show = defineModel<boolean>('show', { default: false })
const emit = defineEmits<{
  /** A key typed its text. */
  input: [key: string]
  delete: []
  /** Done was pressed. */
  close: []
  /** A press outside the pad hid it. */
  blur: []
  /** The sheet is in place, after its animation. */
  show: []
  /** The sheet is gone, after its animation. */
  hide: []
}>()

const text = computed<NumberKeyboardLabels>(() => ({ ...NUMBER_KEYBOARD_LABELS, ...props.labels }))
const { overlay, inSurface } = useSurface()
const root = ref<HTMLElement | null>(null)
useGlass(root, { material: 'thick' })
const visible = computed(() => props.inline || show.value)
const done = computed(() => props.closeText ?? text.value.done)
const bar = computed(() => props.toolbar || !!props.title)

const symbols = ref(false)
const order = ref<string[] | undefined>(undefined)
watch(
  [visible, () => props.randomKeyOrder],
  ([v, random]) => {
    if (v) order.value = random ? shuffleDigits() : undefined
    if (!v) symbols.value = false
  },
  { immediate: true },
)
const rows = computed(() => {
  const r = numberKeys(props.layout, { extraKey: props.extraKey, separator: decimalSeparator(props.locale), symbols: symbols.value, order: order.value })
  // Without the delete key, its place is blank.
  return props.showDelete ? r : r.map((row) => row.map((k) => (k.kind === 'delete' ? { kind: 'blank' as const, value: '' } : k)))
})
const side = computed(() => props.layout === 'custom')

/** The focused field in `target`. It stays while the focus is in the pad. */
let focused: HTMLElement | null = null
const field = () => keyboardField(props.target, focused)
let stopFocus: (() => void) | undefined
onMounted(() => {
  stopFocus = watchFieldFocus(
    () => props.target,
    () => root.value,
    (f) => (focused = f),
  )
})

function type(key: string) {
  emit('input', key)
  if (model.value !== undefined) model.value = numberKeyValue(model.value, key, props.maxlength)
  const f = field()
  if (f) insertText(f, key)
}
function erase() {
  emit('delete')
  if (model.value !== undefined) model.value = numberKeyValue(model.value, 'delete')
  const f = field()
  if (f) deleteBackward(f)
}
function close() {
  emit('close')
  if (props.blurOnClose) field()?.blur()
  if (!props.inline) show.value = false
}
function run(key: NumberKey) {
  if (props.disabled) return
  if (key.kind === 'char') type(key.value)
  else if (key.kind === 'delete') erase()
  else if (key.kind === 'layer') symbols.value = key.value === 'symbols'
}

// ————— Press: a key acts on release; delete acts at once and repeats while held. —————

const pressed = ref<string | null>(null)
let repeat = 0
const stopRepeat = () => {
  clearTimeout(repeat)
  clearInterval(repeat)
  repeat = 0
}
function down(e: PointerEvent, id: string, key: NumberKey | 'close') {
  // Keep the focus (and the caret) in the text field.
  e.preventDefault()
  if (props.disabled || e.button !== 0) return
  stopRepeat()
  pressed.value = id
  if (key !== 'close' && key.kind === 'delete') {
    erase()
    repeat = window.setTimeout(() => (repeat = window.setInterval(erase, 80)), 450)
  }
}
function up(id: string, key: NumberKey | 'close') {
  if (pressed.value !== id) return
  stopRepeat()
  pressed.value = null
  if (key === 'close') close()
  else if (key.kind !== 'delete') run(key)
}
function leave() {
  stopRepeat()
  pressed.value = null
}
// Keyboard and assistive technology send a click with detail 0. A pointer press acted already.
function click(e: MouseEvent, key: NumberKey | 'close') {
  if (e.detail !== 0 || props.disabled) return
  if (key === 'close') close()
  else run(key)
}

// ————— The arrow keys move the focus between the keys. Escape hides the sheet. —————

const tab = ref('0-0')
function keydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && !props.inline) {
    e.preventDefault()
    return close()
  }
  const id = (e.target as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key
  if (!id || !/^\d+-\d+$/.test(id)) return
  const [r, c] = id.split('-').map(Number)
  const rtl = !!root.value && getComputedStyle(root.value).direction === 'rtl'
  const next = numberKeyMove(rows.value, r, c, e.key, rtl)
  if (!next) return
  e.preventDefault()
  tab.value = next.join('-')
  nextTick(() => root.value?.querySelector<HTMLElement>(`[data-key="${tab.value}"]`)?.focus())
}
const tabStop = computed(() => {
  const [r, c] = tab.value.split('-').map(Number)
  return rows.value[r]?.[c] && rows.value[r][c].kind !== 'blank' ? tab.value : '0-0'
})

// ————— A press outside the sheet hides it. —————

function outside(e: PointerEvent) {
  if (props.inline || !show.value || !props.hideOnClickOutside) return
  const t = e.target as Node
  if (root.value?.contains(t)) return
  const target = props.target
  if (target && t instanceof Element) {
    if (typeof target === 'string' ? t.closest(target) : target.contains(t)) return
  }
  show.value = false
  emit('blur')
}
onMounted(() => document.addEventListener('pointerdown', outside, true))
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside, true)
  stopFocus?.()
  stopRepeat()
})

function name(key: NumberKey): string | undefined {
  if (key.kind === 'delete') return text.value.delete
  if (key.kind === 'layer') return key.value === 'symbols' ? text.value.symbols : text.value.digits
  if (key.value === ',' && key.letters) return text.value.pause
  if (key.value === ';' && key.letters) return text.value.wait
  return undefined
}
const letters = (key: NumberKey) => (key.value === ',' && key.letters ? text.value.pause : key.value === ';' && key.letters ? text.value.wait : key.letters)
</script>

<template>
  <Teleport :to="overlay" :disabled="inline" defer>
    <Transition name="lg-numkeyboard" :css="!inline" @after-enter="emit('show')" @after-leave="emit('hide')">
      <div
        v-if="visible"
        ref="root"
        v-bind="$attrs"
        class="lg-glass lg-numkeyboard"
        :class="[`lg-numkeyboard--${layout}`, { 'is-sheet': !inline, 'is-fixed': !inline && !inSurface, 'is-disabled': disabled }]"
        role="group"
        :aria-label="text.keyboard"
        @mousedown.prevent
        @keydown="keydown"
      >
        <div v-if="bar" class="lg-numkeyboard__bar">
          <span class="lg-numkeyboard__title">{{ title }}</span>
          <button
            v-if="!side"
            type="button"
            class="lg-numkeyboard__done"
            :class="{ 'is-pressed': pressed === 'bar' }"
            data-key="bar"
            :disabled="disabled"
            @pointerdown="down($event, 'bar', 'close')"
            @pointerup="up('bar', 'close')"
            @pointerleave="leave"
            @pointercancel="leave"
            @click="click($event, 'close')"
          >
            {{ done }}
          </button>
        </div>
        <div class="lg-numkeyboard__body">
          <div class="lg-numkeyboard__keys">
            <template v-for="(row, r) in rows" :key="r">
              <template v-for="(key, c) in row" :key="`${r}-${c}`">
                <span v-if="key.kind === 'blank'" class="lg-numkeyboard__blank" aria-hidden="true" />
                <button
                  v-else
                  type="button"
                  class="lg-numkeyboard__key"
                  :class="[`lg-numkeyboard__key--${key.kind}`, { 'is-pressed': pressed === `${r}-${c}`, 'is-wide': key.wide }]"
                  :data-key="`${r}-${c}`"
                  :tabindex="tabStop === `${r}-${c}` ? 0 : -1"
                  :disabled="disabled"
                  :aria-label="name(key)"
                  @pointerdown="down($event, `${r}-${c}`, key)"
                  @pointerup="up(`${r}-${c}`, key)"
                  @pointerleave="leave"
                  @pointercancel="leave"
                  @click="click($event, key)"
                >
                  <IconDeleteLeft v-if="key.kind === 'delete'" />
                  <template v-else-if="key.kind === 'layer'">{{ key.value === 'symbols' ? '+*#' : '123' }}</template>
                  <template v-else>
                    <span class="lg-numkeyboard__digit">{{ key.value }}</span>
                    <span v-if="letters(key)" class="lg-numkeyboard__letters">{{ letters(key) }}</span>
                  </template>
                </button>
              </template>
            </template>
          </div>
          <div v-if="side" class="lg-numkeyboard__side">
            <button
              v-if="showDelete"
              type="button"
              class="lg-numkeyboard__key lg-numkeyboard__key--delete"
              :class="{ 'is-pressed': pressed === 'side-delete' }"
              data-key="side-delete"
              :disabled="disabled"
              :aria-label="text.delete"
              @pointerdown="down($event, 'side-delete', { kind: 'delete', value: 'delete' })"
              @pointerup="up('side-delete', { kind: 'delete', value: 'delete' })"
              @pointerleave="leave"
              @pointercancel="leave"
              @click="click($event, { kind: 'delete', value: 'delete' })"
            >
              <IconDeleteLeft />
            </button>
            <button
              type="button"
              class="lg-numkeyboard__key lg-numkeyboard__key--close"
              :class="{ 'is-pressed': pressed === 'side-close' }"
              data-key="side-close"
              :disabled="disabled"
              @pointerdown="down($event, 'side-close', 'close')"
              @pointerup="up('side-close', 'close')"
              @pointerleave="leave"
              @pointercancel="leave"
              @click="click($event, 'close')"
            >
              {{ done }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
