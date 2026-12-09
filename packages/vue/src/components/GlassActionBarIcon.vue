<script setup lang="ts">
/**
 * A small action of a GlassActionBar: an icon with a text under it, such as
 * Chat or Cart, and an optional badge or dot. It is a link with `href`, else
 * a button.
 *
 * Slots: `icon` (in place of `icon`), default (in place of `text`).
 */
import { computed, type Component } from 'vue'
import { usePress } from '../composables/usePress'
import GlassBadge from './GlassBadge.vue'
import ItemIcon from './ItemIcon.vue'

const props = withDefaults(
  defineProps<{
    /** An icon component, the name of a built-in icon (such as `cart`), or the URL of a picture. */
    icon?: Component | string
    text?: string
    /** The colour of the icon. Any CSS colour. */
    tint?: string
    /** A count, or a short text, in a red badge on the icon. 0 and '' show no badge. */
    badge?: number | string
    /** A red dot on the icon. */
    dot?: boolean
    disabled?: boolean
    /** Renders a link. */
    href?: string
    target?: string
  }>(),
  { dot: false, disabled: false },
)
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const { pressed, on } = usePress()

const badgeText = computed(() => {
  const b = props.badge
  if (b === undefined || b === null || b === '' || b === 0 || b === '0') return ''
  return typeof b === 'number' && b > 99 ? '99+' : String(b)
})
// The accessible name, with the badge: "Cart, 3".
const name = computed(() => (badgeText.value && props.text ? `${props.text}, ${badgeText.value}` : undefined))

function click(e: MouseEvent) {
  if (props.disabled) {
    e.preventDefault()
    return
  }
  emit('click', e)
}
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    class="lg-actionbar__icon"
    :class="{ 'is-pressed': pressed && !disabled, 'is-disabled': disabled }"
    :href="disabled ? undefined : href"
    :target="href ? target : undefined"
    :type="href ? undefined : 'button'"
    :disabled="!href && disabled ? true : undefined"
    :aria-disabled="href && disabled ? 'true' : undefined"
    :role="href && disabled ? 'link' : undefined"
    :aria-label="name"
    v-on="on"
    @click="click"
  >
    <span class="lg-actionbar__glyph" :style="{ color: tint }" aria-hidden="true">
      <GlassBadge :value="badge" :dot="dot">
        <slot name="icon"><ItemIcon :icon="icon" /></slot>
      </GlassBadge>
    </span>
    <span class="lg-actionbar__text"><slot>{{ text }}</slot></span>
  </component>
</template>
