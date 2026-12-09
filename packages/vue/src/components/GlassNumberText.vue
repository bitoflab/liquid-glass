<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createNumberText, formatNumberText, numberTextDirection, type NumberTextDirection, type NumberTextFormat, type NumberTextRoller } from '@bitoflab/liquid-glass-core'

/**
 * A number or a text whose changed characters roll to the new value, one
 * after the other, as SwiftUI `.contentTransition(.numericText())`.
 */
const props = withDefaults(
  defineProps<{
    value: number | string
    /** `Intl.NumberFormat` options, or a function that gives the text. */
    format?: NumberTextFormat
    /** The locale of `Intl.NumberFormat`. */
    locale?: string | string[]
    /** The time of one character roll, in ms. */
    duration?: number
    /** The delay between two characters, in ms. */
    stagger?: number
    /** `auto`: up when the value grows, down when it gets smaller. */
    direction?: NumberTextDirection
    /** `end`: the last character moves first. `start`: the first character moves first. */
    order?: 'start' | 'end'
    /** Digits of the same width, so the text does not move sideways. */
    tabular?: boolean
    /** Screen readers read each new value. `true` is `polite`. */
    live?: boolean | 'polite' | 'assertive'
    /** On mount, roll from this value to `value`. */
    from?: number | string
  }>(),
  { duration: 500, stagger: 40, direction: 'auto', order: 'end', tabular: true, live: false },
)

const text = computed(() => formatNumberText(props.value, props.format, props.locale))
const chars = ref<HTMLElement | null>(null)
let roller: NumberTextRoller | null = null
let last: number | string = props.value
let frame = 0

function roll(to: string) {
  roller?.set(to, { direction: numberTextDirection(last, props.value, props.direction), duration: props.duration, stagger: props.stagger, order: props.order })
  last = props.value
}
/** Rolls again: from `from`, or else from zeros. */
function replay() {
  if (!roller) return
  cancelAnimationFrame(frame)
  last = props.from ?? 0
  roller.set(props.from !== undefined ? formatNumberText(props.from, props.format, props.locale) : text.value.replace(/\d/g, '0'))
  frame = requestAnimationFrame(() => roll(text.value))
}
onMounted(() => {
  roller = createNumberText(chars.value!)
  if (props.from !== undefined) replay()
  else roller.set(text.value)
})
watch(text, (t) => {
  cancelAnimationFrame(frame)
  roll(t)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  roller?.destroy()
})

defineExpose({ replay })
</script>

<template>
  <span class="lg-number-text" :class="{ 'is-tabular': tabular }" :aria-live="live ? (live === true ? 'polite' : live) : undefined" :aria-atomic="live ? 'true' : undefined">
    <span class="lg-number-text__label">{{ text }}</span>
    <span ref="chars" class="lg-number-text__chars" aria-hidden="true" />
  </span>
</template>
