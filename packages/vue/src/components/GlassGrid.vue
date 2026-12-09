<script setup lang="ts">
/**
 * A grid of entry tiles, such as service entries or a shortcut menu. Each
 * GlassGridItem is a button or a link with an icon and a text. The arrow
 * keys move the focus in the grid, and Home and End go to the first and the
 * last item.
 */
import { computed, provide, ref } from 'vue'
import { cssLength, gridColumns, gridKey } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { GRID_KEY } from '../composables/grid'

const props = withDefaults(
  defineProps<{
    /** The number of columns. */
    columnNum?: number
    /** The space between the items: a number in px, or a CSS length. */
    gutter?: number | string
    /** Each item is a square. */
    square?: boolean
    /** Hairlines between the items. */
    border?: boolean
    /** The icon and the text are in the centre of the item. */
    center?: boolean
    /** `vertical`: the text under the icon. `horizontal`: the text after the icon. */
    direction?: 'vertical' | 'horizontal'
    /** The text comes before the icon. */
    reverse?: boolean
    /** An item darkens while pressed. */
    clickable?: boolean
    /** The size of the icons: a number in px, or a CSS length. */
    iconSize?: number | string
    /** `plain`: no background. `tiles`: each item is a glass tile. `panel`: the grid is one glass panel. */
    variant?: 'plain' | 'tiles' | 'panel'
  }>(),
  { columnNum: 4, square: false, border: false, center: true, direction: 'vertical', reverse: false, clickable: false, variant: 'plain' },
)

const root = ref<HTMLElement | null>(null)
useGlass(computed(() => (props.variant === 'panel' ? root.value : null)), { material: 'regular' })
provide(GRID_KEY, { variant: () => props.variant })

const style = computed(() => ({
  '--lg-grid-columns': Math.max(1, Math.round(props.columnNum)),
  '--lg-grid-gap': props.gutter === undefined ? undefined : cssLength(props.gutter),
  '--lg-grid-icon': props.iconSize === undefined ? undefined : cssLength(props.iconSize),
}))

function keydown(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey || !root.value) return
  const items = [...root.value.querySelectorAll<HTMLElement>(':scope > .lg-grid__item')]
  const at = items.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  const rtl = getComputedStyle(root.value).direction === 'rtl'
  const next = gridKey(e.key, at, items.length, gridColumns(root.value), rtl)
  if (next < 0) return
  e.preventDefault()
  items[next].focus()
}
</script>

<template>
  <div
    ref="root"
    class="lg-grid"
    :class="[
      `lg-grid--${variant}`,
      `lg-grid--${direction}`,
      {
        'lg-glass': variant === 'panel',
        'is-square': square,
        'has-border': border,
        'has-gutter': gutter !== undefined && gutter !== 0 && gutter !== '0',
        'is-center': center,
        'is-reverse': reverse,
        'is-clickable': clickable,
      },
    ]"
    :style="style"
    @keydown="keydown"
  >
    <slot />
  </div>
</template>
