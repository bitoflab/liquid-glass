<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { watchFieldFocus, watchKeyboard, type FieldTarget } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'
import GlassButton from './GlassButton.vue'
import GlassButtonGroup from './GlassButtonGroup.vue'

/**
 * Glass capsules on top of the on-screen keyboard while a text field has focus,
 * as `ToolbarItemGroup(placement: .keyboard)` in SwiftUI.
 * The bar follows the keyboard through the visual viewport. Without a keyboard
 * (a desktop browser) it sits at the bottom of the surface.
 * A press on the bar does not take focus from the field, so the keyboard stays up.
 *
 * Slots: default (`GlassButton`s in the leading capsule), `trailing` (replaces the Done capsule).
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    /** The fields that show the bar: a CSS selector, an element (a field or a container). Default: all text fields. */
    target?: FieldTarget
    /** The text of the trailing button. An empty string removes the button. */
    doneLabel?: string
    /** The accessible name of the bar. */
    label?: string
  }>(),
  { target: undefined, doneLabel: 'Done', label: 'Keyboard toolbar' },
)
const emit = defineEmits<{
  /** The Done button was pressed. The field has lost focus. */
  done: [field: HTMLElement]
}>()

const { overlay, inSurface } = useSurface()
const layer = ref<HTMLElement | null>(null)
const bar = ref<HTMLElement | null>(null)
/** The field that has focus, or null. The bar shows while it is set. */
const field = ref<HTMLElement | null>(null)
const inset = ref(0)

let stopFocus: (() => void) | undefined
onMounted(() => {
  stopFocus = watchFieldFocus(
    () => props.target,
    () => bar.value,
    (f) => (field.value = f),
  )
})
// Measure the keyboard only while the bar shows.
let stopKeyboard: (() => void) | undefined
watch(
  [() => !!field.value, layer],
  ([shown, el]) => {
    stopKeyboard?.()
    stopKeyboard = shown && el ? watchKeyboard(el, (v) => (inset.value = v)) : undefined
  },
  { flush: 'post' },
)
onBeforeUnmount(() => {
  stopFocus?.()
  stopKeyboard?.()
})

function done() {
  const f = field.value
  if (!f) return
  f.blur()
  emit('done', f)
}
</script>

<template>
  <Teleport :to="overlay" defer>
    <div ref="layer" class="lg-layer lg-layer--passive lg-kbbar-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-kbbar">
        <div
          v-if="field"
          ref="bar"
          class="lg-kbbar"
          role="toolbar"
          :aria-label="label"
          v-bind="$attrs"
          :style="{ '--lg-kb-inset': `${inset}px` }"
          @mousedown.prevent
        >
          <GlassButtonGroup v-if="$slots.default" class="lg-kbbar__group">
            <slot />
          </GlassButtonGroup>
          <span class="lg-kbbar__spacer" />
          <slot name="trailing">
            <GlassButtonGroup v-if="doneLabel" class="lg-kbbar__group">
              <GlassButton class="lg-kbbar__done" @click="done">{{ doneLabel }}</GlassButton>
            </GlassButtonGroup>
          </slot>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
