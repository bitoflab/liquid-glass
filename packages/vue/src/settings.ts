import { reactive, watch } from 'vue'
import { glassSettings as raw, wake } from '@bitoflab/liquid-glass-core'

/**
 * Global settings, as a Vue reactive object over the core settings.
 * `frost` follows the iOS 27 "Liquid Glass" slider: 0 = clearest,
 * 1 = most frosted. Every glass reads it on each frame.
 */
export const glassSettings = reactive(raw)
watch(() => [glassSettings.frost, glassSettings.lightAngle], () => wake(300))
