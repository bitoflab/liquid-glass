<script setup lang="ts">
/** One chip of GlassFilterBar. Not exported. */
import { ref, type Component } from 'vue'
import { useGlass } from '../composables/useGlass'

const props = defineProps<{ label: string; icon?: Component; selected: boolean; tint: string }>()
const el = ref<HTMLElement | null>(null)
useGlass(el, () => (props.selected ? { material: 'tinted', tint: props.tint } : { material: 'regular' }))
</script>

<template>
  <button
    ref="el"
    type="button"
    role="radio"
    class="lg-glass lg-filterbar__chip lg-interactive"
    :class="{ 'is-selected': selected, 'has-icon': icon }"
    :aria-checked="selected"
  >
    <component :is="icon" v-if="icon" class="lg-filterbar__icon" />
    <span class="lg-filterbar__label"><span>{{ label }}</span></span>
  </button>
</template>
