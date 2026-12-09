<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { COLOR_TOOLS, DRAWING_TOOLS, TOOL_PICKER_LABELS, TOOL_SHAPES, filterKey, type DrawingTool, type Placement, type ToolPickerLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassColorPicker from './GlassColorPicker.vue'
import GlassPopover from './GlassPopover.vue'
import { IconRedo, IconUndo } from '../icons'

/**
 * The PencilKit tool palette: undo and redo, the drawing tools and a colour
 * well, on a glass bar. The selected tool rises. A press on the selected tool
 * fires `options`, and opens the `options` slot in a popover.
 */
const props = withDefaults(
  defineProps<{
    /** The tools on the bar, left to right. */
    tools?: DrawingTool[]
    /** Turns Undo on. */
    canUndo?: boolean
    /** Turns Redo on. */
    canRedo?: boolean
    /** Shows the colour well. */
    colors?: boolean
    /** Where the options popover opens. */
    placement?: Placement
    labels?: Partial<ToolPickerLabels>
  }>(),
  { tools: () => DRAWING_TOOLS, canUndo: true, canRedo: true, colors: true, placement: 'auto' },
)
/** The selected tool. */
const model = defineModel<DrawingTool>({ default: 'pen' })
/** The colour of the pen, the marker and the pencil. */
const color = defineModel<string>('color', { default: '#000000' })
/** The options popover is open. */
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** A press on the selected tool. */
  options: [tool: DrawingTool]
  undo: []
  redo: []
}>()
defineSlots<{ options?: (p: { tool: DrawingTool }) => unknown }>()

const text = computed<ToolPickerLabels>(() => ({ ...TOOL_PICKER_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
const toolEls = ref<HTMLElement[]>([])
useGlass(root, { material: 'regular' })
const active = computed(() => props.tools.indexOf(model.value))

let closedAt = 0
watch(open, (v) => {
  if (v) return
  closedAt = performance.now()
  // Escape leaves the focus nowhere: give it back to the tool.
  nextTick(() => {
    if (document.activeElement === document.body) toolEls.value[active.value]?.focus({ preventScroll: true })
  })
})
watch(model, () => (open.value = false))

function press(t: DrawingTool, hasOptions: boolean) {
  if (t !== model.value) {
    model.value = t
    return
  }
  if (open.value) {
    open.value = false
    return
  }
  // This press closed the popover from outside: keep it closed.
  if (performance.now() - closedAt < 400) return
  emit('options', t)
  if (hasOptions) open.value = true
}
function onKey(e: KeyboardEvent) {
  const els = toolEls.value
  const i = filterKey(els, active.value, e.key, getComputedStyle(e.currentTarget as Element).direction === 'rtl')
  if (i < 0) return
  e.preventDefault()
  model.value = props.tools[i]
  els[i]?.focus({ preventScroll: true })
}
</script>

<template>
  <div ref="root" class="lg-glass lg-toolpicker" role="toolbar" :aria-label="text.tools">
    <div class="lg-toolpicker__history">
      <button type="button" class="lg-toolpicker__icon" :aria-label="text.undo" :disabled="!canUndo" @click="emit('undo')"><IconUndo /></button>
      <button type="button" class="lg-toolpicker__icon" :aria-label="text.redo" :disabled="!canRedo" @click="emit('redo')"><IconRedo /></button>
    </div>
    <div class="lg-toolpicker__tools" role="radiogroup" :aria-label="text.tools" :style="{ '--lg-tool-i': active, '--lg-tool-color': color }" @keydown="onKey">
      <button
        v-for="(t, i) in tools"
        :key="t"
        ref="toolEls"
        type="button"
        role="radio"
        class="lg-toolpicker__tool"
        :class="{ 'is-active': i === active, 'has-color': COLOR_TOOLS.includes(t) }"
        :aria-checked="i === active"
        :aria-label="text[t]"
        :aria-haspopup="i === active && $slots.options ? 'dialog' : undefined"
        :tabindex="i === active || (active < 0 && i === 0) ? 0 : -1"
        @click="press(t, !!$slots.options)"
      >
        <svg class="lg-toolpicker__art" viewBox="0 0 30 72" aria-hidden="true">
          <path v-for="(s, k) in TOOL_SHAPES[t]" :key="k" :class="`lg-toolpicker__${s.part}`" :d="s.d" />
        </svg>
      </button>
      <GlassPopover v-if="$slots.options" v-model:open="open" :placement="placement" :label="text.options">
        <template #trigger><span class="lg-toolpicker__anchor" /></template>
        <slot name="options" :tool="model" />
      </GlassPopover>
    </div>
    <GlassColorPicker v-if="colors" v-model="color" class="lg-toolpicker__well" :label="text.color" />
  </div>
</template>
