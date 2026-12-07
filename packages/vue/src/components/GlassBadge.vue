<script setup lang="ts">
import { computed, useSlots } from 'vue'

/**
 * A red count, as on an iOS app icon or tab. Alone it sits in the text flow.
 * Around other content (the default slot) it sits on the top-right corner.
 * A count of 0 or an empty value hides the badge, unless `showZero` is set.
 */
const props = withDefaults(
  defineProps<{
    value?: number | string | null
    /** Counts above this show as "max+". */
    max?: number
    /** A small dot with no text. */
    dot?: boolean
    showZero?: boolean
    /** Badge colour. Any CSS colour. */
    tint?: string
    /** Accessible text. Defaults to the value. */
    label?: string
  }>(),
  { value: null, max: 99, dot: false, showZero: false },
)

const slots = useSlots()
const text = computed(() => {
  const v = props.value
  if (typeof v === 'number') return v > props.max ? `${props.max}+` : String(v)
  return v ?? ''
})
const shown = computed(() => {
  if (props.dot) return true
  if (props.value === 0 || props.value === '0') return props.showZero
  return text.value !== ''
})
const wraps = computed(() => !!slots.default)
</script>

<template>
  <span v-if="wraps" class="lg-badge-anchor">
    <slot />
    <Transition name="lg-badge">
      <span
        v-if="shown"
        class="lg-badge lg-badge--corner"
        :class="{ 'lg-badge--dot': dot }"
        :style="{ '--lg-tint': tint }"
        :aria-label="label ?? (dot ? undefined : text)"
        :aria-hidden="dot && !label ? 'true' : undefined"
        role="status"
      >
        {{ dot ? '' : text }}
      </span>
    </Transition>
  </span>
  <Transition v-else name="lg-badge">
    <span
      v-if="shown"
      class="lg-badge"
      :class="{ 'lg-badge--dot': dot }"
      :style="{ '--lg-tint': tint }"
      :aria-label="label"
      role="status"
    >
      {{ dot ? '' : text }}
    </span>
  </Transition>
</template>
