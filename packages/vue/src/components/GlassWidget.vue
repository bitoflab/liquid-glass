<script setup lang="ts">
import { computed, inject, ref, useAttrs } from 'vue'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { WIDGET_STACK_KEY } from '../composables/context'

/**
 * A Home Screen widget: a glass card on the icon grid. Small is 1×1 widget
 * unit, medium 2×1, large 2×2 (set `--lg-widget`, `--lg-widget-gap-x` and
 * `--lg-widget-gap-y` to change the grid). With `href` or a click listener,
 * the widget is a link or a button and shrinks a little while pressed.
 * In a GlassWidgetStack it is one page and has no glass of its own.
 *
 * Slots: default (the content).
 */
const props = withDefaults(
  defineProps<{
    size?: 'small' | 'medium' | 'large'
    /** `regular` glass, or `clear` glass that shows more of the wallpaper. */
    material?: 'regular' | 'clear'
    /** The name under the widget, as on the Home Screen. */
    label?: string
    href?: string
    target?: string
  }>(),
  { size: 'small', material: 'regular' },
)
const attrs = useAttrs()
const flat = inject(WIDGET_STACK_KEY, false)
const el = ref<HTMLElement | null>(null)
useGlass(
  computed(() => (flat ? null : el.value)),
  () => ({ material: props.material }),
)
const clickable = computed(() => !!props.href || 'onClick' in attrs)
const { pressed, on } = usePress()
// A widget with a click listener is a button for the keyboard too.
function key(e: KeyboardEvent) {
  if (props.href || !clickable.value || (e.key !== 'Enter' && e.key !== ' ')) return
  e.preventDefault()
  el.value?.click()
}
</script>

<template>
  <component
    :is="href ? 'a' : 'div'"
    ref="el"
    class="lg-widget"
    :class="[
      flat ? 'lg-widget--flat' : ['lg-glass', `lg-widget--${size}`],
      { 'lg-m-clear': material === 'clear' && !flat, 'is-clickable': clickable, 'is-pressed': pressed && clickable },
    ]"
    :href="href"
    :target="href ? target : undefined"
    :role="clickable && !href ? 'button' : undefined"
    :tabindex="clickable && !href ? 0 : undefined"
    v-on="clickable ? on : {}"
    @keydown="key"
  >
    <div class="lg-widget__body"><slot /></div>
    <span v-if="label && !flat" class="lg-widget__label">{{ label }}</span>
  </component>
</template>
