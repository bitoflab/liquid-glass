<script setup lang="ts">
import { onBeforeUnmount, ref, watch, type Component } from 'vue'
import { trackScrollEdges } from '@bitoflab/liquid-glass-core'
import GlassButton from './GlassButton.vue'
import GlassSheet from './GlassSheet.vue'

/** One row of GlassWelcomeSheet. */
export interface WelcomeFeature {
  title: string
  /** A sentence under the title. */
  text?: string
  icon?: Component
  /** The icon colour. Default: the `tint` prop. */
  tint?: string
}

/**
 * The welcome or "What's New" sheet of iOS apps: a large title, a list of
 * features with an icon each, and a Continue button at the bottom. Continue
 * fires `continue` and closes the sheet. `secondary` adds a plain button
 * under it, such as "Not Now"; it fires `secondary`.
 *
 * Slots: `header` (above the title, such as the app icon).
 */
const props = withDefaults(
  defineProps<{
    title: string
    features: WelcomeFeature[]
    /** The text of the main button. */
    action?: string
    /** The text of a plain button under the main button. */
    secondary?: string
    /** The colour of the icons and the main button. */
    tint?: string
    /** A drag down, a press on the dimmed page or Escape closes it. */
    dismissible?: boolean
  }>(),
  { action: 'Continue', tint: '#0a84ff', dismissible: false },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ continue: []; secondary: [] }>()

function go() {
  emit('continue')
  open.value = false
}

// The footer gets a scroll edge while features are under it.
const footer = ref<HTMLElement | null>(null)
const under = ref(false)
let stop: (() => void) | null = null
watch(footer, (el) => {
  stop?.()
  stop = null
  under.value = false
  const body = el?.closest<HTMLElement>('.lg-sheet__body')
  if (el && body) stop = trackScrollEdges(el, body, (e) => (under.value = e.bottom))
})
onBeforeUnmount(() => stop?.())
</script>

<template>
  <GlassSheet v-model:open="open" :detents="['large']" :dismissible="props.dismissible" :label="title">
    <div class="lg-welcome">
      <div v-if="$slots.header" class="lg-welcome__header"><slot name="header" /></div>
      <h2 class="lg-welcome__title">{{ title }}</h2>
      <ul class="lg-welcome__features">
        <li v-for="f in features" :key="f.title" class="lg-welcome__feature">
          <span v-if="f.icon" class="lg-welcome__icon" :style="{ color: f.tint ?? tint }" aria-hidden="true"><component :is="f.icon" /></span>
          <span class="lg-welcome__text">
            <span class="lg-welcome__name">{{ f.title }}</span>
            <span v-if="f.text" class="lg-welcome__detail">{{ f.text }}</span>
          </span>
        </li>
      </ul>
      <div ref="footer" class="lg-welcome__footer lg-edge-bottom lg-edge-auto" :class="{ 'is-under': under }">
        <GlassButton class="lg-welcome__action" variant="prominent" size="lg" :tint="tint" data-autofocus @click="go">{{ action }}</GlassButton>
        <button v-if="secondary" type="button" class="lg-welcome__secondary" :style="{ color: tint }" @click="emit('secondary')">{{ secondary }}</button>
      </div>
    </div>
  </GlassSheet>
</template>
