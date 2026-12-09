<script setup lang="ts">
import { computed, type Component } from 'vue'
import { iconAttrs, namedIcon } from '@bitoflab/liquid-glass-core'

/**
 * The icon of a grid item or a bar item: an icon component, the name of a
 * built-in icon (such as `heart`), or the URL of a picture.
 */
const props = defineProps<{ icon?: Component | string }>()
const data = computed(() => namedIcon(props.icon))
</script>

<template>
  <svg v-if="data" v-bind="iconAttrs(data)"><path v-for="d in data.paths" :key="d" :d="d" /></svg>
  <img v-else-if="typeof icon === 'string' && icon" :src="icon" alt="" draggable="false" />
  <component :is="icon" v-else-if="icon && typeof icon !== 'string'" />
</template>
