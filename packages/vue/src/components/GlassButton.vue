<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, useSlots, watch } from 'vue'
import { attachGlass, joinGroup, wake, type GlassHandle, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { GROUP_KEY, MERGE_KEY } from '../composables/context'
import { IconArrowRight } from '../icons'

const props = withDefaults(
  defineProps<{
    /** `glass`: clear glass. `prominent`: glass filled with the tint, for the main action. */
    variant?: 'glass' | 'prominent'
    size?: 'sm' | 'md' | 'lg'
    /** `circle` is for a single icon. */
    shape?: 'capsule' | 'circle'
    /** Tint for `prominent`. Any CSS colour. */
    tint?: string
    disabled?: boolean
    /** Renders a link when set. */
    href?: string
    type?: 'button' | 'submit' | 'reset'
    /** Accessible name, needed for icon-only buttons. */
    label?: string
    /** A glass droplet with an arrow after the text. Same as an arrow in the `accessory` slot. */
    arrow?: boolean
  }>(),
  { variant: 'glass', size: 'md', shape: 'capsule', tint: '#0a84ff', disabled: false, type: 'button', arrow: false },
)
const slots = useSlots()

const el = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const drop = ref<HTMLElement | null>(null)
// In a button group the group's capsule is the glass; the button itself stays flat.
const flat = inject(GROUP_KEY, false)
// In a GlassGroup the button is one member of the group's glass.
const merging = inject(MERGE_KEY, false)
const options = (): GlassOptions => (props.variant === 'prominent' ? { material: 'tinted', tint: props.tint } : { material: 'regular' })

// The accessory is a droplet beside the capsule. Both are members of one small
// glass group on the button, so a press melts the droplet into the capsule.
const accessory = computed(() => props.shape !== 'circle' && (props.arrow || !!slots.accessory))
const droplet = computed(() => accessory.value && !flat && !merging)

useGlass(computed(() => (flat || droplet.value ? null : el.value)), options)

let group: GlassHandle | null = null
let leave: (() => void)[] = []
function detach() {
  group?.destroy()
  group = null
  leave.forEach((f) => f())
  leave = []
}
watch(
  [el, body, drop, droplet],
  ([root, b, d, on]) => {
    detach()
    if (!on || !root || !b || !d) return
    group = attachGlass(root, options, { merge: () => 6 })
    leave = [joinGroup(b, options), joinGroup(d, options)]
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(detach)

const { pressed, on } = usePress()
// The droplet moves on a spring: keep the glass drawing until it settles.
watch(pressed, () => droplet.value && wake(700))
watch(() => [props.variant, props.tint], () => droplet.value && wake(300))
const tag = computed(() => (props.href ? 'a' : 'button'))
</script>

<template>
  <component
    :is="tag"
    ref="el"
    class="lg-button lg-interactive"
    :class="[
      flat ? 'lg-button--flat' : droplet ? 'lg-button--drop' : 'lg-glass',
      `lg-button--${variant}`,
      `lg-button--${size}`,
      `lg-button--${shape}`,
      { 'has-accessory': accessory, 'is-pressed': pressed && !disabled },
    ]"
    :style="variant === 'prominent' ? { '--lg-tint': tint } : undefined"
    :href="href"
    :type="href ? undefined : type"
    :disabled="href ? undefined : disabled"
    :aria-disabled="disabled || undefined"
    :aria-label="label"
    v-on="on"
  >
    <template v-if="accessory">
      <span ref="body" class="lg-button__body" :class="{ 'lg-glass': droplet }">
        <span class="lg-button__content"><slot /></span>
      </span>
      <span ref="drop" class="lg-button__accessory" :class="{ 'lg-glass': droplet }" aria-hidden="true">
        <slot name="accessory"><IconArrowRight /></slot>
      </span>
    </template>
    <span v-else class="lg-button__content"><slot /></span>
  </component>
</template>
