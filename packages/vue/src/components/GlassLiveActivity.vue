<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useAttrs, watch } from 'vue'
import { formatCountdown } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'

/**
 * A Lock Screen Live Activity: a glass card with an icon, a title, a large
 * value at the trailing edge and an optional progress bar, such as a delivery
 * or a timer. With `end`, the value is a countdown to that time; it fires
 * `end` when it reaches zero. With `href` or a click listener, the card is a
 * link or a button.
 *
 * Slots: `icon` (in place of `icon`), `value` (in place of the value),
 * default (more content under the top row).
 */
const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    /** A picture for the icon. */
    icon?: string
    /** The large text at the trailing edge, such as "12 min". */
    value?: string
    /** A time to count down to (a Date or epoch ms). The value shows the time left. */
    end?: Date | number
    /** 0–1: shows a progress bar. */
    progress?: number
    /** The colour of the value and the bar. Any CSS colour. */
    tint?: string
    material?: 'regular' | 'clear'
    href?: string
    target?: string
  }>(),
  { material: 'regular' },
)
const emit = defineEmits<{ end: [] }>()
const attrs = useAttrs()
const el = ref<HTMLElement | null>(null)
useGlass(el, () => ({ material: props.material }))
const clickable = computed(() => !!props.href || 'onClick' in attrs)
const { pressed, on } = usePress()

// ————— Countdown —————
const now = ref(Date.now())
let tick = 0
const endAt = computed(() => (props.end === undefined ? null : +props.end))
watch(
  endAt,
  (t) => {
    clearInterval(tick)
    now.value = Date.now()
    if (t === null || t <= now.value) return
    tick = window.setInterval(() => {
      now.value = Date.now()
      if (now.value >= t) {
        clearInterval(tick)
        emit('end')
      }
    }, 250)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearInterval(tick))
const shown = computed(() => (endAt.value === null ? props.value : formatCountdown(endAt.value - now.value)))
const fraction = computed(() => (props.progress === undefined ? null : Math.min(1, Math.max(0, props.progress))))
</script>

<template>
  <component
    :is="href ? 'a' : clickable ? 'button' : 'div'"
    ref="el"
    class="lg-glass lg-activity"
    :class="{ 'lg-m-clear': material === 'clear', 'is-clickable': clickable, 'is-pressed': pressed && clickable }"
    :style="tint ? { '--lg-activity-tint': tint } : undefined"
    :href="href"
    :target="href ? target : undefined"
    :type="!href && clickable ? 'button' : undefined"
    v-on="clickable ? on : {}"
  >
    <span v-if="icon || $slots.icon" class="lg-activity__icon" aria-hidden="true">
      <slot name="icon"><img :src="icon" alt="" /></slot>
    </span>
    <span class="lg-activity__text">
      <span class="lg-activity__title">{{ title }}</span>
      <span v-if="subtitle" class="lg-activity__subtitle">{{ subtitle }}</span>
    </span>
    <span v-if="shown !== undefined || $slots.value" class="lg-activity__value" :role="endAt !== null ? 'timer' : undefined">
      <slot name="value">{{ shown }}</slot>
    </span>
    <span v-if="fraction !== null" class="lg-activity__bar" role="progressbar" :aria-valuenow="Math.round(fraction * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="title">
      <span class="lg-activity__fill" :style="{ '--lg-p': fraction }" />
    </span>
    <span v-if="$slots.default" class="lg-activity__body"><slot /></span>
  </component>
</template>
