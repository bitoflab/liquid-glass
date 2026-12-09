<script setup lang="ts">
import { computed, onBeforeUpdate, ref, useSlots } from 'vue'
import { TEXT_FONTS, TEXT_SETTINGS, TEXT_SETTINGS_LABELS, TEXT_SIZES, TEXT_THEMES, focusOverlay, type Placement, type TextFont, type TextSettings, type TextSettingsLabels, type TextTheme } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import TextSettingsBody from './TextSettingsBody.vue'

defineOptions({ inheritAttrs: false })

/**
 * The "Aa" text settings of Books and Safari Reader on glass: smaller and
 * larger text with the size, a row of page themes, a font list, and Bold
 * Text and Justify. `v-model` holds `{ size, theme, font, bold, justify }`.
 * Core `textSettingsStyle` gives the CSS of a page with these settings.
 *
 * Without `anchor` and the `trigger` slot it is an inline glass panel. With
 * the `trigger` slot, or with `anchor` (an element, or null until it
 * mounts), it is a glass popover that shows while `v-model:open` is true.
 *
 * Slots: `trigger` ({ open, toggle }).
 * Attributes such as `class` go to the panel.
 */
const props = withDefaults(
  defineProps<{
    /** The page themes. Default: the six themes of Books. */
    themes?: TextTheme[]
    /** The fonts. An empty list hides the font list. */
    fonts?: TextFont[]
    /** The text sizes, in percent, that the size buttons step through. */
    sizes?: number[]
    /** Shows the swatches in the colours of the dark appearance. Default: the theme of the surface. */
    dark?: boolean
    /** The colour of the font check mark. Any CSS colour. */
    tint?: string
    labels?: Partial<TextSettingsLabels>
    /** Where the popover opens. */
    placement?: Placement
    /** An element to open the popover at, in place of the `trigger` slot. */
    anchor?: HTMLElement | null
  }>(),
  { themes: () => TEXT_THEMES, fonts: () => TEXT_FONTS, sizes: () => TEXT_SIZES, dark: undefined, placement: 'auto', anchor: undefined },
)
/** The text settings. Missing keys take the values of `TEXT_SETTINGS`. */
const model = defineModel<Partial<TextSettings>>({ default: () => ({}) })
/** The popover is open. */
const open = defineModel<boolean>('open', { default: false })

const text = computed<TextSettingsLabels>(() => ({ ...TEXT_SETTINGS_LABELS, ...props.labels }))
const value = computed<TextSettings>(() => ({ ...TEXT_SETTINGS, ...model.value }))
const change = (patch: Partial<TextSettings>) => (model.value = { ...value.value, ...patch })

const slots = useSlots()
// Slots are not reactive: read them again before each render.
const hasTrigger = ref(!!slots.trigger)
onBeforeUpdate(() => (hasTrigger.value = !!slots.trigger))
const popover = computed(() => hasTrigger.value || props.anchor !== undefined)

const { overlay, inSurface, theme } = useSurface()
const dark = computed(() => props.dark ?? theme.value === 'dark')
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const target = computed(() => props.anchor ?? trigger.value)
const shown = computed(() => popover.value && open.value)
const ARROW = 11
const { style, side, pointX } = useAnchored(
  computed({ get: () => shown.value, set: (v) => (open.value = !!v) }),
  target,
  panel,
  overlay,
  () => props.placement,
  ARROW + 6,
)
useGlass(panel, () => ({ material: 'thick', blur: 10, tail: { side: side.value === 'bottom' ? 'top' : 'bottom', x: pointX.value, size: ARROW } }))
useGlass(card, { material: 'thick', blur: 10 })
const toggle = () => (open.value = !open.value)
</script>

<template>
  <template v-if="popover">
    <span v-if="!anchor || $slots.trigger" ref="trigger" class="lg-anchor" @click="toggle">
      <slot name="trigger" :open="open" :toggle="toggle" />
    </span>
    <Teleport :to="overlay" defer>
      <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
        <Transition name="lg-grow" @after-enter="panel && focusOverlay(panel)">
          <div
            v-if="shown"
            ref="panel"
            v-bind="$attrs"
            class="lg-glass lg-popover lg-textsettings has-arrow"
            :class="`is-${side}`"
            :style="{ ...style, '--lg-arrow-x': `${pointX}px` }"
            role="dialog"
            :aria-label="text.title"
            tabindex="-1"
          >
            <div class="lg-textsettings__scroll">
              <TextSettingsBody :value="value" :themes="themes" :fonts="fonts" :sizes="sizes" :text="text" :dark="dark" :tint="tint" @change="change" />
            </div>
          </div>
        </Transition>
      </div>
    </Teleport>
  </template>
  <div v-else ref="card" v-bind="$attrs" class="lg-glass lg-textsettings" role="group" :aria-label="text.title">
    <div class="lg-textsettings__scroll">
      <TextSettingsBody :value="value" :themes="themes" :fonts="fonts" :sizes="sizes" :text="text" :dark="dark" :tint="tint" @change="change" />
    </div>
  </div>
</template>
