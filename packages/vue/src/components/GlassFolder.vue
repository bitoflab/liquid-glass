<script setup lang="ts">
import { computed, defineComponent, inject, nextTick, onBeforeUnmount, provide, ref, watch, type PropType } from 'vue'
import { focusOverlay, folderMotion, keysFor, scrollFolderTo, trackFolder } from '@bitoflab/liquid-glass-core'
import { scrimDim, useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { APP_ICON_KEY, useSurface } from '../composables/context'

defineOptions({ inheritAttrs: false })

/**
 * A Home Screen folder. Closed, it is a glass icon with small copies of the
 * first nine app icons. A press opens it: the Home Screen blurs, and a glass
 * panel with the folder name grows out of the icon. The panel shows nine
 * icons a page; more icons go on pages to the side, with page dots.
 * A press outside the panel, or Escape, closes it.
 *
 * Attributes such as `class` go to the folder icon.
 *
 * Slots: default (GlassAppIcon elements).
 */
const props = defineProps<{
  /** The folder name: under the icon, and the title of the open folder. */
  label?: string
  /** A count, or a short text, in a red badge on the closed folder. */
  badge?: number | string
}>()
const open = defineModel<boolean>('open', { default: false })

// The slot shows twice: small on the closed folder, full size in the panel.
// Each copy gets its own icon mode.
const Scope = defineComponent({
  props: { mode: { type: String as PropType<'mini' | null>, default: null } },
  setup(p, { slots }) {
    provide(APP_ICON_KEY, p.mode)
    return () => slots.default?.()
  },
})

const where = inject(APP_ICON_KEY, null)
const { overlay, inSurface } = useSurface()
const btn = ref<HTMLElement | null>(null)
const tile = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const grid = ref<HTMLElement | null>(null)
useGlass(tile, { material: 'regular' })
// The page behind is blurred by the scrim: the panel blurs as much, and shows the scrim colour.
useGlass(panel, () => ({ material: 'regular', blur: 22, dim: scrimDim(scrim.value) }))
const { pressed, on } = usePress()
const showBadge = computed(() => props.badge !== undefined && props.badge !== 0 && props.badge !== '')

// The closed icon hides from the start of the open motion to the end of the close motion.
const shown = ref(open.value)
watch(open, (v) => {
  if (v) shown.value = true
})

const page = ref(0)
const pages = ref(1)
let stop: (() => void) | undefined
watch(
  grid,
  (g) => {
    stop?.()
    stop = g ? trackFolder(g, { onPage: (p) => (page.value = p), onCount: (n) => (pages.value = n) }) : undefined
  },
  { flush: 'post' },
)

function onEnter(el: Element, done: () => void) {
  folderMotion(el as HTMLElement, tile.value, true).then(done)
  focusOverlay(el as HTMLElement)
}
function onLeave(el: Element, done: () => void) {
  folderMotion(el as HTMLElement, tile.value, false).then(done)
}

const wrap = ref<HTMLElement | null>(null)
function esc(e: KeyboardEvent) {
  // A dialog or a menu over the folder keeps its own Escape.
  if (e.key === 'Escape' && keysFor(wrap.value)) open.value = false
}
watch(
  open,
  (v, was) => {
    if (v) document.addEventListener('keydown', esc)
    else {
      document.removeEventListener('keydown', esc)
      // A folder that mounts closed takes no focus.
      if (was === undefined) return
      // Give the focus back to the folder icon when it was in the folder.
      const a = document.activeElement
      if (!a || a === document.body || wrap.value?.contains(a)) nextTick(() => btn.value?.focus({ preventScroll: true }))
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  stop?.()
})
</script>

<template>
  <button
    ref="btn"
    v-bind="$attrs"
    type="button"
    class="lg-appicon lg-folder is-clickable"
    :class="{ 'is-open': shown, 'is-pressed': pressed }"
    :aria-label="showBadge && label ? `${label}, ${badge}` : where === 'dock' ? label : undefined"
    aria-haspopup="dialog"
    :aria-expanded="open"
    v-on="on"
    @click="open = true"
  >
    <span ref="tile" class="lg-appicon__tile lg-folder__tile lg-glass" aria-hidden="true">
      <span class="lg-folder__minis" inert>
        <Scope mode="mini"><slot /></Scope>
      </span>
    </span>
    <span v-if="showBadge" class="lg-appicon__badge" aria-hidden="true">{{ badge }}</span>
    <span v-if="label && where !== 'dock'" class="lg-appicon__label">{{ label }}</span>
  </button>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim lg-scrim--folder" aria-hidden="true" @click="open = false" />
      </Transition>
      <Transition :css="false" @enter="onEnter" @leave="onLeave" @after-leave="shown = false">
        <div v-if="open" ref="wrap" class="lg-folder__open" role="dialog" aria-modal="true" :aria-label="label" tabindex="-1">
          <h2 v-if="label" class="lg-folder__title" aria-hidden="true">{{ label }}</h2>
          <div ref="panel" class="lg-glass lg-folder__panel">
            <div ref="grid" class="lg-folder__grid">
              <Scope><slot /></Scope>
            </div>
            <div v-if="pages > 1" class="lg-folder__dots" aria-hidden="true">
              <button
                v-for="n in pages"
                :key="n"
                type="button"
                tabindex="-1"
                class="lg-folder__dot"
                :class="{ 'is-current': n - 1 === page }"
                @click="grid && scrollFolderTo(grid, n - 1)"
              />
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
