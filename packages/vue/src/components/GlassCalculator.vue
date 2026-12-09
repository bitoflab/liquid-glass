<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import {
  CALC_CLEAR,
  CALC_PAD,
  CALCULATOR_LABELS,
  attachCalcSwipe,
  attachGlass,
  calcClearKey,
  calcDisplay,
  calcKey,
  calcKeyFor,
  calcSet,
  fitCalcDisplay,
  type CalcKey,
  type CalcPadKey,
  type CalculatorLabels,
  type GlassHandle,
  wake,
} from '@bitoflab/liquid-glass-core'
import { IconDeleteLeft, IconPlusMinus } from '../icons'

/**
 * The iOS 26 Calculator: a display and round glass keys. × and ÷ bind
 * before + and −, a second = repeats the last operation, and the active
 * operator shows inverted until the next digit. A swipe to the side on the
 * display deletes the last digit. The display font shrinks to fit.
 *
 * `v-model` holds the display value as plain text, such as `'-12.5'`.
 */
const props = withDefaults(
  defineProps<{
    /** The locale of the grouping separator and the decimal sign. Defaults to the browser locale. */
    locale?: string
    /** The colour of the operator keys. Any CSS colour. */
    tint?: string
    labels?: Partial<CalculatorLabels>
    /** Focus the calculator on mount, so that the keyboard types. */
    autofocus?: boolean
  }>(),
  { tint: '#ff9f0a', autofocus: false },
)
/** The display value, as plain text: `'0'`, `'12.5'`, `'1.5e12'` or `'Error'`. */
const model = defineModel<string>({ default: '0' })

const text = computed<CalculatorLabels>(() => ({ ...CALCULATOR_LABELS, ...props.labels }))
const state = shallowRef(model.value && model.value !== '0' ? calcSet(CALC_CLEAR, model.value) : CALC_CLEAR)
watch(model, (v) => {
  if (v !== state.value.display) state.value = calcSet(state.value, v ?? '0')
})

/** Presses one key, as a click on it does. */
function press(key: CalcKey) {
  const next = calcKey(state.value, key)
  if (next === state.value) return
  state.value = next
  if (next.display !== model.value) model.value = next.display
}

const shown = computed(() => (state.value.display === 'Error' ? text.value.error : calcDisplay(state.value.display, props.locale)))
const clearKey = computed(() => calcClearKey(state.value))

function name(k: CalcPadKey): string {
  const t = text.value
  const names: Partial<Record<CalcKey, string>> = {
    clear: clearKey.value === 'AC' ? t.allClear : t.clear,
    negate: t.negate,
    '%': t.percent,
    '/': t.divide,
    '*': t.multiply,
    '-': t.subtract,
    '+': t.add,
    '=': t.equals,
    '.': t.decimal,
    Backspace: t.delete,
  }
  return names[k.key] ?? k.key
}
const isOperator = (k: CalcPadKey) => k.kind === 'operator' && k.key !== '='
const active = (k: CalcPadKey) => isOperator(k) && state.value.op === k.key

// ————— Glass keys —————
const root = ref<HTMLElement | null>(null)
const keys = ref<HTMLElement[]>([])
let handles: GlassHandle[] = []
watch(
  () => [...keys.value],
  (els) => {
    handles.forEach((h) => h.destroy())
    // The order of template refs does not follow the keys: find each key by its data attribute.
    handles = els.map((el) => {
      const k = CALC_PAD.find((p) => p.key === el.dataset.key)!
      return attachGlass(el, () =>
        k.kind === 'operator'
          ? { material: 'tinted', tint: active(k) ? '#ffffff' : props.tint }
          : { material: 'regular', tint: k.kind === 'function' ? '#8e8e93' : undefined },
      )
    })
  },
  { flush: 'post', immediate: true },
)

// The operator glass reads `active` on each frame: wake it when the active operator changes.
watch(() => state.value.op, () => wake(300))

// ————— Display: fit and swipe —————
const box = ref<HTMLElement | null>(null)
const value = ref<HTMLElement | null>(null)
const fit = () => box.value && value.value && fitCalcDisplay(box.value, value.value)
watch(shown, () => nextTick(fit))
let stopSwipe: (() => void) | undefined
let ro: ResizeObserver | undefined
onMounted(() => {
  if (box.value) {
    stopSwipe = attachCalcSwipe(box.value, () => press('Backspace'))
    ro = new ResizeObserver(fit)
    ro.observe(box.value)
  }
  fit()
  if (props.autofocus) root.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  handles.forEach((h) => h.destroy())
  stopSwipe?.()
  ro?.disconnect()
})

// ————— Keyboard and press flash —————
const pressed = ref<CalcKey | null>(null)
let flash = 0
function keydown(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  // Enter and Space on a focused key press that key: leave them to the button.
  if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).closest('button')) return
  const key = calcKeyFor(e.key)
  if (!key) return
  e.preventDefault()
  // Escape (AC) lights the AC / C key.
  const shownKey = key === 'AC' ? 'clear' : key
  pressed.value = shownKey
  clearTimeout(flash)
  flash = window.setTimeout(() => (pressed.value = null), 120)
  press(key)
}
function down(e: PointerEvent, key: CalcKey) {
  if (e.button === 0) pressed.value = key
}
const up = () => (pressed.value = null)
onBeforeUnmount(() => clearTimeout(flash))

defineExpose({ press })
</script>

<template>
  <div
    ref="root"
    class="lg-calc"
    :style="{ '--lg-calc-tint': tint }"
    role="group"
    :aria-label="text.calculator"
    tabindex="-1"
    :data-autofocus="autofocus || undefined"
    @keydown="keydown"
  >
    <div ref="box" class="lg-calc__display" :class="{ 'is-error': state.display === 'Error' }" role="status" aria-atomic="true">
      <span ref="value" class="lg-calc__value">{{ shown }}</span>
    </div>
    <div class="lg-calc__keys">
      <button
        v-for="k in CALC_PAD"
        :key="k.key"
        ref="keys"
        type="button"
        :data-key="k.key"
        class="lg-calc__key lg-glass"
        :class="[`lg-calc__key--${k.kind}`, { 'is-active': active(k), 'is-pressed': pressed === k.key }]"
        :aria-label="name(k)"
        :aria-pressed="isOperator(k) ? active(k) : undefined"
        @pointerdown="down($event, k.key)"
        @pointerup="up"
        @pointerleave="up"
        @pointercancel="up"
        @click="press(k.key)"
      >
        <span v-if="k.key === 'clear'" class="lg-calc__symbol lg-calc__symbol--text">{{ clearKey }}</span>
        <span v-else-if="k.key === 'negate'" class="lg-calc__symbol"><IconPlusMinus /></span>
        <span v-else-if="k.key === 'Backspace'" class="lg-calc__symbol"><IconDeleteLeft /></span>
        <span v-else class="lg-calc__symbol">{{ k.symbol }}</span>
      </button>
    </div>
  </div>
</template>
