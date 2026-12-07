<script setup lang="ts">
import { useId } from 'vue'
import { IconChevronRight } from '../icons'

/**
 * The iOS DisclosureGroup, for a GlassListSection: a row that shows or hides
 * the rows inside it. `v-model` is true when it is open.
 *
 * Slots: default (the inner rows), `label`, `icon`.
 */
defineProps<{
  label?: string
  /** Colour of the icon. Any CSS colour. */
  tint?: string
  disabled?: boolean
}>()
const open = defineModel<boolean>({ default: false })
const id = useId()
</script>

<template>
  <div class="lg-disclosure" :class="{ 'is-open': open }" role="listitem">
    <div class="lg-listrow is-clickable" :class="{ 'has-icon': $slots.icon, 'is-disabled': disabled }">
      <button
        type="button"
        class="lg-listrow__main"
        :disabled="disabled"
        :aria-expanded="open"
        :aria-controls="id"
        @click="open = !open"
      >
        <span v-if="$slots.icon" class="lg-listrow__icon" :style="{ '--lg-tint': tint }" aria-hidden="true"><slot name="icon" /></span>
        <span class="lg-listrow__text">
          <span class="lg-listrow__label"><slot name="label">{{ label }}</slot></span>
        </span>
        <IconChevronRight class="lg-disclosure__chevron" />
      </button>
    </div>
    <div :id="id" class="lg-disclosure__body" :inert="!open || undefined">
      <div class="lg-disclosure__inner" role="list">
        <slot />
      </div>
    </div>
  </div>
</template>
