<script setup lang="ts">
import { computed, inject, ref, useAttrs } from 'vue'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { APP_ICON_KEY } from '../composables/context'

defineOptions({ inheritAttrs: false })

/**
 * A Home Screen app icon: a rounded square picture with the name under it.
 * With `href` or a click listener, it is a link or a button, and it darkens
 * while pressed. `badge` shows a red count. `appearance="clear"` draws the
 * icon as clear glass with a light glyph, as the iOS 26 clear icon style.
 * Set `--lg-app-icon` to change the size (62 px).
 *
 * In a GlassDock the name is hidden. In a GlassFolder the icon also shows,
 * small, on the closed folder.
 *
 * Slots: default (the picture, when there is no `src`: such as an icon or a
 * letter on a white square).
 */
const props = withDefaults(
  defineProps<{
    /** The app name, under the icon. It is also the accessible name. */
    label?: string
    /** The picture of the icon. */
    src?: string
    /** A count, or a short text, in a red badge. 0 and '' show no badge. */
    badge?: number | string
    /** `clear`: glass with a light glyph. */
    appearance?: 'default' | 'clear'
    href?: string
    target?: string
  }>(),
  { appearance: 'default' },
)
const attrs = useAttrs()
const where = inject(APP_ICON_KEY, null)
const tile = ref<HTMLElement | null>(null)
const clear = computed(() => props.appearance === 'clear')
useGlass(
  computed(() => (clear.value && where !== 'mini' ? tile.value : null)),
  { material: 'clear' },
)
const clickable = computed(() => !!props.href || 'onClick' in attrs)
const { pressed, on } = usePress()
const showBadge = computed(() => props.badge !== undefined && props.badge !== 0 && props.badge !== '')
// The accessible name, with the badge: "Messages, 3".
const name = computed(() => (showBadge.value && props.label ? `${props.label}, ${props.badge}` : undefined))
</script>

<template>
  <span v-if="where === 'mini'" class="lg-folder__mini" :class="{ 'lg-appicon--clear': clear }">
    <img v-if="src" :src="src" alt="" />
    <slot v-else />
  </span>
  <component
    :is="href ? 'a' : clickable ? 'button' : 'div'"
    v-else
    v-bind="$attrs"
    class="lg-appicon"
    :class="[`lg-appicon--${appearance}`, { 'is-clickable': clickable, 'is-pressed': pressed && clickable }]"
    :href="href"
    :target="href ? target : undefined"
    :type="!href && clickable ? 'button' : undefined"
    :aria-label="where === 'dock' ? (name ?? label) : name"
    :role="!clickable && where === 'dock' ? 'img' : undefined"
    v-on="clickable ? on : {}"
  >
    <span ref="tile" class="lg-appicon__tile" :class="{ 'lg-glass': clear }" aria-hidden="true">
      <img v-if="src" :src="src" alt="" draggable="false" />
      <slot v-else />
    </span>
    <span v-if="showBadge" class="lg-appicon__badge" aria-hidden="true">{{ badge }}</span>
    <span v-if="label && where !== 'dock'" class="lg-appicon__label">{{ label }}</span>
  </component>
</template>
