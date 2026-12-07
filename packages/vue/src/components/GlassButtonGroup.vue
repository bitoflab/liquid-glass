<script setup lang="ts">
import { provide, ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { GROUP_KEY } from '../composables/context'

/** One glass capsule around several buttons, as in iOS toolbars. Put `GlassButton`s inside. */
defineProps<{ label?: string }>()
const el = ref<HTMLElement | null>(null)
useGlass(el, { material: 'regular' })
provide(GROUP_KEY, true)
</script>

<template>
  <div ref="el" class="lg-glass lg-group" role="group" :aria-label="label">
    <slot />
  </div>
</template>
