<script setup lang="ts">
/**
 * A big button of a GlassActionBar, such as Add to Cart or Buy Now. Buttons
 * that come one after the other join as one split capsule: the first and the
 * last button have the round outer ends. It is a link with `href`, else a
 * button.
 *
 * Slots: default (in place of `text`).
 */
import { type Component } from 'vue'
import type { BarButtonType } from '@bitoflab/liquid-glass-core'
import { usePress } from '../composables/usePress'
import GlassProgress from './GlassProgress.vue'
import ItemIcon from './ItemIcon.vue'

const props = withDefaults(
  defineProps<{
    text?: string
    /** The colour type. */
    type?: BarButtonType
    /** The fill. Any CSS colour or gradient. It replaces the colour of `type`. */
    tint?: string
    /** An icon before the text: an icon component, the name of a built-in icon, or the URL of a picture. */
    icon?: Component | string
    disabled?: boolean
    /** Shows a spinner in place of the text, and ignores clicks. */
    loading?: boolean
    /** Renders a link. */
    href?: string
    target?: string
  }>(),
  { type: 'primary', disabled: false, loading: false },
)
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const { pressed, on } = usePress()

function click(e: MouseEvent) {
  if (props.disabled || props.loading) {
    e.preventDefault()
    return
  }
  emit('click', e)
}
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    class="lg-actionbar__button"
    :class="[`lg-actionbar__button--${type}`, { 'is-tinted': !!tint, 'is-pressed': pressed && !disabled && !loading, 'is-loading': loading, 'is-disabled': disabled }]"
    :style="{ '--lg-actionbar-tint': tint }"
    :href="disabled ? undefined : href"
    :target="href ? target : undefined"
    :type="href ? undefined : 'button'"
    :disabled="!href && disabled ? true : undefined"
    :aria-disabled="href && disabled ? 'true' : undefined"
    :role="href && disabled ? 'link' : undefined"
    :aria-busy="loading ? 'true' : undefined"
    v-on="on"
    @click="click"
  >
    <GlassProgress v-if="loading" class="lg-actionbar__spinner" />
    <span class="lg-actionbar__label">
      <ItemIcon v-if="icon" :icon="icon" />
      <slot>{{ text }}</slot>
    </span>
  </component>
</template>
