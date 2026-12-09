<script setup lang="ts">
/**
 * One item of a GlassGrid: an icon over a text, with an optional badge or
 * dot. It is a link with `href`, else a button.
 *
 * Slots: `icon` (in place of `icon`), `text` (in place of `text`), default
 * (in place of the icon and the text).
 */
import { computed, inject, ref, type Component } from 'vue'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { GRID_KEY } from '../composables/grid'
import GlassBadge from './GlassBadge.vue'
import ItemIcon from './ItemIcon.vue'

const props = withDefaults(
  defineProps<{
    /** An icon component, the name of a built-in icon (such as `heart`), or the URL of a picture. */
    icon?: Component | string
    text?: string
    /** The colour of the icon. Any CSS colour. */
    tint?: string
    /** A count, or a short text, in a red badge on the icon. 0 and '' show no badge. */
    badge?: number | string
    /** A red dot on the icon. */
    dot?: boolean
    /** Renders a link. */
    href?: string
    target?: string
  }>(),
  { dot: false },
)
const emit = defineEmits<{ click: [event: MouseEvent] }>()

const ctx = inject(GRID_KEY, null)
const tile = ref<HTMLElement | null>(null)
const tiles = computed(() => ctx?.variant() === 'tiles')
useGlass(computed(() => (tiles.value ? tile.value : null)), { material: 'regular' })
const { pressed, on } = usePress()

const badgeText = computed(() => {
  const b = props.badge
  if (b === undefined || b === null || b === '' || b === 0 || b === '0') return ''
  return typeof b === 'number' && b > 99 ? '99+' : String(b)
})
// The accessible name, with the badge: "Orders, 3".
const name = computed(() => (badgeText.value && props.text ? `${props.text}, ${badgeText.value}` : undefined))
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    class="lg-grid__item"
    :class="{ 'is-pressed': pressed }"
    :href="href"
    :target="href ? target : undefined"
    :type="href ? undefined : 'button'"
    :aria-label="name"
    v-on="on"
    @click="emit('click', $event)"
  >
    <span ref="tile" class="lg-grid__tile" :class="{ 'lg-glass': tiles }">
      <slot>
        <span v-if="icon || $slots.icon" class="lg-grid__icon" :style="{ color: tint }" aria-hidden="true">
          <GlassBadge :value="badge" :dot="dot">
            <slot name="icon"><ItemIcon :icon="icon" /></slot>
          </GlassBadge>
        </span>
        <span v-if="text || $slots.text" class="lg-grid__text"><slot name="text">{{ text }}</slot></span>
      </slot>
    </span>
  </component>
</template>
