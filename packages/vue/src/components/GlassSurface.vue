<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { Surface, wake, type GlassTheme } from '@bitoflab/liquid-glass-core'
import { glassSettings } from '../settings'
import { SURFACE_KEY } from '../composables/context'

const props = withDefaults(
  defineProps<{
    /** `auto` follows the system setting. */
    theme?: GlassTheme | 'auto'
    /** 0 = clearest, 1 = most frosted. Defaults to the global setting. */
    frost?: number
    /** Lets the content scroll inside a fixed-size surface. */
    scroll?: boolean
    as?: string
  }>(),
  { theme: 'auto', scroll: false, as: 'div' },
)

const frame = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const overlay = ref<HTMLElement | null>(null)

const systemDark = ref(false)
let mq: MediaQueryList | null = null
const onScheme = () => (systemDark.value = !!mq?.matches)
const theme = computed<GlassTheme>(() => (props.theme === 'auto' ? (systemDark.value ? 'dark' : 'light') : props.theme))

const scroller = computed(() => (props.scroll ? content.value : null))
provide(SURFACE_KEY, { overlay, theme, scroller })

let surface: Surface | null = null
onMounted(() => {
  mq = matchMedia('(prefers-color-scheme: dark)')
  onScheme()
  mq.addEventListener('change', onScheme)
  surface = new Surface(frame.value!, content.value!, {
    theme: () => theme.value,
    frost: () => props.frost,
  })
})
watch([theme, () => props.frost, () => glassSettings.frost], () => wake(300))
watch(theme, () => surface?.invalidate(0), { flush: 'post' })
onBeforeUnmount(() => {
  mq?.removeEventListener('change', onScheme)
  surface?.destroy()
})

defineExpose({
  /** Re-reads the content now. Use after changes the observers cannot see (canvas drawing). */
  refresh: () => surface?.invalidate(0),
})
</script>

<template>
  <component :is="as" ref="frame" class="lg-surface" :class="`lg-theme-${theme}`">
    <div ref="content" class="lg-surface__content" :class="{ 'lg-surface__content--scroll': scroll }">
      <slot />
    </div>
    <div class="lg-surface__chrome"><slot name="chrome" /></div>
    <div ref="overlay" class="lg-surface__overlay" />
  </component>
</template>
