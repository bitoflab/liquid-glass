<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, useAttrs, useId, useSlots, watch, type Component } from 'vue'
import { dropdownArea, focusBack, focusOverlay, holdPageScroll, rovingKey, scrimDim, type DropdownArea, type DropdownOption as CoreOption } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { DROPDOWN_KEY } from '../composables/dropdown'
import { IconCheck, IconChevronDown } from '../icons'

/** One option of a dropdown item: `{ text, value, icon?, disabled? }`. `icon` is an icon component. */
export type DropdownOption = CoreOption<Component>

defineOptions({ inheritAttrs: false })

/**
 * One title of a GlassDropdownMenu and its panel. The panel lists `options`
 * with a check mark on the chosen one, or shows your content (the default
 * slot). The title shows the text of the chosen option.
 *
 * Slots: default (content in the panel, under the options).
 */
const props = withDefaults(
  defineProps<{
    options?: DropdownOption[]
    /** The title text. Defaults to the text of the chosen option. */
    title?: string
    disabled?: boolean
  }>(),
  { options: () => [], disabled: false },
)
const model = defineModel<string | number>()
const emit = defineEmits<{
  /** An option was chosen. */
  change: [value: string | number]
  /** The panel opened. */
  open: []
  /** The panel closed. */
  close: []
}>()

const ctx = inject(DROPDOWN_KEY)
if (!ctx) throw new Error('GlassDropdownItem must be inside a GlassDropdownMenu')
const slots = useSlots()
const uid = useId()
const attrs = useAttrs()
/** Your `id` goes on the title. */
const titleId = computed(() => (attrs.id as string | undefined) ?? `${uid}-title`)
const panelId = `${uid}-panel`
const custom = computed(() => !!slots.default)
const open = computed(() => ctx.active.value === uid)
const chosen = computed(() => props.options.find((o) => o.value === model.value))
const label = computed(() => props.title ?? chosen.value?.text ?? props.options[0]?.text ?? '')
/** The option that takes the focus: the chosen one, or the first that is on. */
const focusIndex = computed(() => {
  const i = props.options.findIndex((o) => o.value === model.value && !o.disabled)
  return i >= 0 ? i : props.options.findIndex((o) => !o.disabled)
})

const { overlay, inSurface } = useSurface()
const titleEl = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
useGlass(panel, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))

/** Opens the panel, closes it (`show` false), or switches it. */
function toggle(show = !open.value) {
  if (show && props.disabled) return
  ctx!.toggle(uid, show)
}
function close() {
  ctx!.toggle(uid, false)
}
function choose(o: DropdownOption) {
  if (o.disabled) return
  if (o.value !== model.value) {
    model.value = o.value
    emit('change', o.value)
  }
  close()
}

// ————— Where the panel goes —————

const area = ref<DropdownArea | null>(null)
function place() {
  const bar = ctx!.bar.value
  if (!bar) return
  area.value = dropdownArea(bar, inSurface && typeof overlay.value !== 'string' ? overlay.value : null, ctx!.direction())
}
const areaStyle = computed(() => ({
  '--lg-dropdown-tint': ctx.tint(),
  ...(area.value ? { top: `${area.value.top}px`, bottom: `${area.value.bottom}px` } : { visibility: 'hidden' as const }),
}))
const panelStyle = computed(() => (area.value ? { left: `${area.value.left}px`, width: `${area.value.width}px` } : {}))
/** A scroll in the panel does not move it. */
function scrolled(e: Event) {
  if (!panel.value?.contains(e.target as Node)) place()
}

// ————— Keys —————

function optionKey(e: KeyboardEvent) {
  const rows = [...(panel.value?.querySelectorAll<HTMLElement>('.lg-dropdown__option') ?? [])]
  const i = rovingKey(rows.length, rows.indexOf(document.activeElement as HTMLElement), e.key, { axis: 'y', skip: (n) => !!props.options[n]?.disabled })
  if (i < 0) return
  e.preventDefault()
  rows[i].focus({ preventScroll: false })
}
/** Tab out of the panel closes it, and the focus goes back to the title. */
function panelKey(e: KeyboardEvent) {
  if (e.key !== 'Tab' || !panel.value) return
  const all = [...panel.value.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled') && el.tabIndex >= 0)
  const a = document.activeElement
  const leaves = !custom.value || !all.length || (e.shiftKey ? a === all[0] || a === panel.value : a === all[all.length - 1])
  if (!leaves) return
  e.preventDefault()
  close()
}
function esc(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  const a = document.activeElement
  if (a && a !== document.body && !panel.value?.contains(a) && !titleEl.value?.contains(a)) return
  e.preventDefault()
  close()
  focusBack(titleEl.value)
}
function outside(e: PointerEvent) {
  if (!ctx!.closeOnClickOutside()) return
  const n = e.target as Node
  if (panel.value?.contains(n) || scrim.value?.contains(n) || ctx!.bar.value?.contains(n)) return
  close()
}
/** The scrim closes on click, not on press: then the focus can go back to the title. */
function scrimClick() {
  if (ctx!.closeOnClickOutside()) close()
}

// ————— Open and close —————

let release: (() => void) | null = null
function off() {
  release?.()
  release = null
  document.removeEventListener('keydown', esc)
  document.removeEventListener('pointerdown', outside, true)
  removeEventListener('resize', place)
  removeEventListener('scroll', scrolled, true)
}
watch(open, (v, was) => {
  if (v) {
    place()
    document.addEventListener('keydown', esc)
    document.addEventListener('pointerdown', outside, true)
    addEventListener('resize', place)
    addEventListener('scroll', scrolled, true)
    release = holdPageScroll(() => [scrim.value, panel.value])
    emit('open')
    return
  }
  if (!was) return
  off()
  emit('close')
  // Give the focus back only when it is in the closing panel, or nowhere.
  const a = document.activeElement
  if (!a || a === document.body || panel.value?.contains(a)) focusBack(titleEl.value)
})
// The focus goes into the panel when it shows: the chosen option, or your `autofocus` control.
watch(panel, (el) => el && open.value && focusOverlay(el), { flush: 'post' })
onBeforeUnmount(() => {
  off()
  if (open.value) close()
})

defineExpose({ toggle })
</script>

<template>
  <button
    v-bind="$attrs"
    :id="titleId"
    ref="titleEl"
    type="button"
    class="lg-dropdown__title"
    :class="{ 'is-open': open }"
    :disabled="disabled"
    :aria-haspopup="custom ? 'dialog' : 'listbox'"
    :aria-expanded="open"
    :aria-controls="open ? panelId : undefined"
    @click="toggle()"
  >
    <span class="lg-dropdown__label">{{ label }}</span>
    <IconChevronDown class="lg-dropdown__arrow" />
  </button>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-dropdown-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <div class="lg-dropdown__area" :class="`is-${ctx.direction()}`" :style="areaStyle">
        <Transition :name="ctx.switching.value ? 'lg-instant' : 'lg-fade'">
          <div v-if="open && ctx.scrim()" ref="scrim" class="lg-scrim lg-dropdown__scrim" @click="scrimClick" />
        </Transition>
        <Transition :name="ctx.switching.value ? 'lg-instant' : 'lg-dropdown'">
          <div
            v-if="open"
            :id="panelId"
            ref="panel"
            class="lg-glass lg-dropdown__panel"
            :style="panelStyle"
            :role="custom ? 'dialog' : undefined"
            :aria-labelledby="custom ? titleId : undefined"
            tabindex="-1"
            @keydown="panelKey"
          >
            <div v-if="options.length" class="lg-dropdown__options" role="listbox" :aria-labelledby="titleId" @keydown="optionKey">
              <button
                v-for="(o, i) in options"
                :key="o.value"
                type="button"
                role="option"
                class="lg-dropdown__option"
                :class="{ 'is-selected': o.value === model }"
                :aria-selected="o.value === model"
                :tabindex="i === focusIndex ? 0 : -1"
                :disabled="o.disabled"
                :data-autofocus="i === focusIndex || undefined"
                @click="choose(o)"
              >
                <component :is="o.icon" v-if="o.icon" class="lg-dropdown__icon" />
                <span class="lg-dropdown__text">{{ o.text }}</span>
                <IconCheck v-if="o.value === model" class="lg-dropdown__check" />
              </button>
            </div>
            <div v-if="custom" class="lg-dropdown__content"><slot /></div>
          </div>
        </Transition>
      </div>
    </div>
  </Teleport>
</template>
