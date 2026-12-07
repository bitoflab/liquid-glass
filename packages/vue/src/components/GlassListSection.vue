<script setup lang="ts">
import { useId } from 'vue'

/** One card of rows in a GlassList, with an optional header and footer. */
defineProps<{
  header?: string
  footer?: string
}>()
const id = useId()
</script>

<template>
  <section class="lg-list-section" :aria-labelledby="header || $slots.header ? id : undefined">
    <div v-if="header || $slots.header" :id="id" class="lg-list-section__header">
      <slot name="header">{{ header }}</slot>
    </div>
    <div class="lg-list-section__card" role="list">
      <slot />
    </div>
    <div v-if="footer || $slots.footer" class="lg-list-section__footer">
      <slot name="footer">{{ footer }}</slot>
    </div>
  </section>
</template>
