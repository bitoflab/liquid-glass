<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { IconChevronRight } from '../icons'

/**
 * One row of a GlassListSection: an icon, a label, a value and a chevron.
 * With `href` the row is a link; with a click listener it is a button.
 * Both show a chevron unless `chevron` is false. A control such as a
 * GlassToggle goes in the `trailing` slot of a row that is not clickable.
 *
 * Slots: default (label), `icon`, `subtitle`, `value`, `trailing`.
 */
const props = withDefaults(
  defineProps<{
    label?: string
    subtitle?: string
    value?: string | number
    /** A count shown in grey before the chevron, as the iOS list badge. */
    badge?: string | number
    href?: string
    target?: string
    /** Shows the chevron. Defaults to true for links and buttons. */
    chevron?: boolean
    /** Colour of the icon. Any CSS colour. */
    tint?: string
    disabled?: boolean
  }>(),
  { chevron: undefined, disabled: false },
)

const attrs = useAttrs()
const clickable = computed(() => !!props.href || 'onClick' in attrs)
const tag = computed(() => (props.href ? 'a' : clickable.value ? 'button' : 'div'))
const showChevron = computed(() => props.chevron ?? clickable.value)
const mainAttrs = computed(() => {
  if (tag.value === 'a') return props.disabled ? { 'aria-disabled': 'true' } : { href: props.href, target: props.target }
  if (tag.value === 'button') return { type: 'button', disabled: props.disabled }
  return {}
})
</script>

<template>
  <div
    class="lg-listrow"
    :class="{ 'has-icon': $slots.icon, 'is-clickable': clickable, 'is-disabled': disabled, 'has-trailing': $slots.trailing }"
    role="listitem"
  >
    <component :is="tag" class="lg-listrow__main" v-bind="mainAttrs">
      <span v-if="$slots.icon" class="lg-listrow__icon" :style="{ '--lg-tint': tint }" aria-hidden="true"><slot name="icon" /></span>
      <span class="lg-listrow__text">
        <span class="lg-listrow__label"><slot>{{ label }}</slot></span>
        <span v-if="subtitle || $slots.subtitle" class="lg-listrow__subtitle"><slot name="subtitle">{{ subtitle }}</slot></span>
      </span>
      <span v-if="value !== undefined || $slots.value" class="lg-listrow__value"><slot name="value">{{ value }}</slot></span>
      <span v-if="badge !== undefined && badge !== ''" class="lg-listrow__value lg-listrow__badge">{{ badge }}</span>
      <IconChevronRight v-if="showChevron" class="lg-listrow__chevron" />
    </component>
    <span v-if="$slots.trailing" class="lg-listrow__trailing"><slot name="trailing" /></span>
  </div>
</template>
