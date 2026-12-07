# @bitoflab/liquid-glass-vue

Liquid Glass components for Vue 3.5+, modeled on iOS 27. Part of [liquid-glass](../../README.md).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassSurface, GlassButton } from '@bitoflab/liquid-glass-vue'
const on = ref(false)
</script>

<template>
  <GlassSurface class="screen">
    <MyContent />
    <template #chrome>
      <GlassButton @click="on = !on">Glass</GlassButton>
    </template>
  </GlassSurface>
</template>
```

- The styles load with the components.
- `glassSettings.frost` (0 to 1) changes the glass strength everywhere.

Unofficial. This project is not affiliated with or endorsed by Apple. MIT license.
