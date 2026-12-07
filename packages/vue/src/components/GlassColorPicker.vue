<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  capture,
  COLOR_GRID,
  opaque,
  parseCss,
  sameRgb,
  spectrumAt,
  spectrumPos,
  SPECTRUM_BACKGROUND,
  toHex,
  type Placement,
  type Rgba,
} from '@bitoflab/liquid-glass-core'
import GlassPopover from './GlassPopover.vue'
import GlassSegmented from './GlassSegmented.vue'
import GlassButton from './GlassButton.vue'
import { IconEyedropper, IconPlus, IconXmark } from '../icons'

/**
 * A colour well that opens the iOS colour picker: a grid, a spectrum and
 * RGB sliders, an opacity slider and a row of swatches. The value is a CSS
 * colour; the picker writes `#rrggbb`, or `#rrggbbaa` when it is not opaque.
 * The eyedropper shows in browsers that have the EyeDropper API.
 *
 * Other attributes go to the well button.
 */
defineOptions({ inheritAttrs: false })

type Mode = 'grid' | 'spectrum' | 'sliders'

const props = withDefaults(
  defineProps<{
    /** The picker's title and the well's accessible name. */
    label?: string
    /** Shows the opacity slider. Without it the colour is always opaque. */
    supportsOpacity?: boolean
    /** The colours in the swatch row. The + button adds the current colour. */
    swatches?: string[]
    placement?: Placement
    disabled?: boolean
  }>(),
  {
    label: 'Colour',
    supportsOpacity: true,
    swatches: () => ['#000000', '#0a60ff', '#34c759', '#ffcc00', '#ff3b30'],
    placement: 'auto',
    disabled: false,
  },
)
const model = defineModel<string>({ default: '#0a84ff' })
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ 'update:swatches': [swatches: string[]] }>()

const color = computed<Rgba>(() => parseCss(model.value) ?? { r: 0, g: 0, b: 0, a: 1 })
const hex = computed(() => toHex(opaque(color.value)))
function set(c: Rgba) {
  model.value = toHex(props.supportsOpacity ? c : opaque(c))
}
/** A new colour from the grid, spectrum or sliders keeps the opacity. */
function setRgb(c: Rgba) {
  set({ ...c, a: color.value.a })
}

const mode = ref<Mode>('grid')
const modes = [
  { label: 'Grid', value: 'grid' },
  { label: 'Spectrum', value: 'spectrum' },
  { label: 'Sliders', value: 'sliders' },
]

// Grid: a press or a drag picks the cell under the pointer.
const COLS = COLOR_GRID[0].length
const ROWS = COLOR_GRID.length
const cells = COLOR_GRID.map((row) => row.map((c) => parseCss(c)!))
const gridPos = computed(() => {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (sameRgb(cells[y][x], color.value)) return { x, y }
  return null
})
function pickGrid(e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const x = Math.min(COLS - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * COLS)))
  const y = Math.min(ROWS - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * ROWS)))
  setRgb(cells[y][x])
}
function gridKey(e: KeyboardEvent) {
  const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  if (!(e.key in d)) return
  e.preventDefault()
  const p = gridPos.value ?? { x: 0, y: 0 }
  const x = Math.min(COLS - 1, Math.max(0, p.x + d[e.key][0]))
  const y = Math.min(ROWS - 1, Math.max(0, p.y + d[e.key][1]))
  setRgb(cells[y][x])
}

// Spectrum: the thumb stays where it was put, also when the colour rounds.
const spot = ref(spectrumPos(color.value))
watch(color, (c) => {
  if (!sameRgb(spectrumAt(spot.value.x, spot.value.y), c)) spot.value = spectrumPos(c)
})
function pickSpectrum(e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
  const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
  spot.value = { x, y }
  setRgb(spectrumAt(x, y))
}
function spectrumKey(e: KeyboardEvent) {
  const d: Record<string, [number, number]> = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }
  if (!(e.key in d)) return
  e.preventDefault()
  const x = Math.min(1, Math.max(0, spot.value.x + d[e.key][0]))
  const y = (spot.value.y + d[e.key][1] + 1) % 1
  spot.value = { x, y }
  setRgb(spectrumAt(x, y))
}

let dragging = false
function down(e: PointerEvent, pick: (e: PointerEvent) => void) {
  if (e.button !== 0) return
  capture(e)
  dragging = true
  pick(e)
}
function move(e: PointerEvent, pick: (e: PointerEvent) => void) {
  if (dragging) pick(e)
}

// Sliders: one per channel, on a track that runs through that channel.
const channels = ['r', 'g', 'b'] as const
const channelNames = { r: 'Red', g: 'Green', b: 'Blue' }
function channelTrack(k: 'r' | 'g' | 'b') {
  const c = opaque(color.value)
  return `linear-gradient(to right, ${toHex({ ...c, [k]: 0 })}, ${toHex({ ...c, [k]: 255 })})`
}
function setChannel(k: 'r' | 'g' | 'b', e: Event) {
  setRgb({ ...color.value, [k]: +(e.target as HTMLInputElement).value })
}
function setHex(e: Event) {
  const input = e.target as HTMLInputElement
  const v = input.value.trim()
  const c = parseCss(v.startsWith('#') ? v : `#${v}`)
  if (c) setRgb(c)
  input.value = hex.value.slice(1).toUpperCase()
}

// Opacity
const percent = computed(() => Math.round(color.value.a * 100))
function setOpacity(e: Event) {
  set({ ...color.value, a: +(e.target as HTMLInputElement).value / 100 })
}

// Swatches
const saved = ref<string[]>([...props.swatches])
watch(
  () => props.swatches,
  (s) => (saved.value = [...s]),
)
const swatchRgb = computed(() => saved.value.map((s) => parseCss(s)))
function addSwatch() {
  const v = toHex(color.value)
  if (saved.value.includes(v)) return
  saved.value = [...saved.value, v]
  emit('update:swatches', saved.value)
}

// Eyedropper, where the browser has one.
type EyeDropperCtor = new () => { open(): Promise<{ sRGBHex: string }> }
const dropper = ref<EyeDropperCtor | null>(null)
onMounted(() => (dropper.value = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper ?? null))
async function sample() {
  if (!dropper.value) return
  try {
    const { sRGBHex } = await new dropper.value().open()
    const c = parseCss(sRGBHex)
    if (c) setRgb(c)
  } catch {
    /* cancelled */
  }
}
</script>

<template>
  <GlassPopover v-model:open="open" :placement="placement" :label="label">
    <template #trigger>
      <button
        v-bind="$attrs"
        type="button"
        class="lg-colorwell"
        :style="{ '--lg-color': model }"
        :disabled="disabled"
        :aria-label="`${label}: ${toHex(color)}`"
        aria-haspopup="dialog"
        :aria-expanded="open"
      >
        <span class="lg-colorwell__swatch" />
      </button>
    </template>
    <div class="lg-colorpicker" :style="{ '--lg-color': toHex(color), '--lg-color-opaque': hex }">
      <div class="lg-colorpicker__header">
        <GlassButton shape="circle" size="sm" label="Close" @click="open = false"><IconXmark /></GlassButton>
        <span class="lg-colorpicker__title">{{ label }}</span>
        <GlassButton v-if="dropper" shape="circle" size="sm" label="Pick a colour from the screen" @click="sample"><IconEyedropper /></GlassButton>
        <span v-else class="lg-colorpicker__spacer" />
      </div>

      <GlassSegmented v-model="mode" :options="modes" label="Picker mode" class="lg-colorpicker__modes" />

      <div
        v-if="mode === 'grid'"
        class="lg-colorpicker__grid"
        role="group"
        tabindex="0"
        :aria-label="`Colour grid, ${hex}`"
        @pointerdown="down($event, pickGrid)"
        @pointermove="move($event, pickGrid)"
        @pointerup="dragging = false"
        @pointercancel="dragging = false"
        @keydown="gridKey"
      >
        <template v-for="(row, y) in COLOR_GRID" :key="y">
          <span v-for="(c, x) in row" :key="x" class="lg-colorpicker__cell" :style="{ background: c }" />
        </template>
        <span
          v-if="gridPos"
          class="lg-colorpicker__cell-ring"
          :style="{ left: `${(gridPos.x / COLS) * 100}%`, top: `${(gridPos.y / ROWS) * 100}%`, width: `${100 / COLS}%`, height: `${100 / ROWS}%` }"
        />
      </div>

      <div
        v-else-if="mode === 'spectrum'"
        class="lg-colorpicker__spectrum"
        :style="{ background: SPECTRUM_BACKGROUND }"
        role="group"
        tabindex="0"
        :aria-label="`Colour spectrum, ${hex}`"
        @pointerdown="down($event, pickSpectrum)"
        @pointermove="move($event, pickSpectrum)"
        @pointerup="dragging = false"
        @pointercancel="dragging = false"
        @keydown="spectrumKey"
      >
        <span class="lg-colorpicker__thumb" :style="{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }" />
      </div>

      <div v-else class="lg-colorpicker__sliders">
        <label v-for="k in channels" :key="k" class="lg-colorpicker__field">
          <span class="lg-colorpicker__caption">{{ channelNames[k] }}</span>
          <span class="lg-colorpicker__row">
            <input
              type="range"
              class="lg-colorpicker__range"
              min="0"
              max="255"
              step="1"
              :value="Math.round(color[k])"
              :style="{ '--lg-track': channelTrack(k) }"
              @input="setChannel(k, $event)"
            />
            <span class="lg-colorpicker__number">{{ Math.round(color[k]) }}</span>
          </span>
        </label>
        <label class="lg-colorpicker__hex">
          <span>Hex Colour #</span>
          <input
            class="lg-colorpicker__number lg-colorpicker__hex-input"
            :value="hex.slice(1).toUpperCase()"
            maxlength="7"
            spellcheck="false"
            autocomplete="off"
            @change="setHex"
            @keydown.enter="setHex"
          />
        </label>
      </div>

      <label v-if="supportsOpacity" class="lg-colorpicker__field">
        <span class="lg-colorpicker__caption">Opacity</span>
        <span class="lg-colorpicker__row">
          <input
            type="range"
            class="lg-colorpicker__range lg-colorpicker__range--alpha"
            min="0"
            max="100"
            step="1"
            :value="percent"
            :aria-valuetext="`${percent}%`"
            @input="setOpacity"
          />
          <span class="lg-colorpicker__number">{{ percent }}%</span>
        </span>
      </label>

      <div class="lg-colorpicker__swatches">
        <span class="lg-colorpicker__current" aria-hidden="true" />
        <div class="lg-colorpicker__saved" role="group" aria-label="Swatches">
          <button
            v-for="(s, i) in saved"
            :key="s"
            type="button"
            class="lg-colorpicker__swatch"
            :class="{ 'is-selected': swatchRgb[i] && sameRgb(swatchRgb[i]!, color) && swatchRgb[i]!.a === color.a }"
            :style="{ '--lg-swatch': s }"
            :aria-label="s"
            @click="swatchRgb[i] && set(supportsOpacity ? swatchRgb[i]! : opaque(swatchRgb[i]!))"
          />
          <button type="button" class="lg-colorpicker__add" aria-label="Add the colour to the swatches" @click="addSwatch"><IconPlus /></button>
        </div>
      </div>
    </div>
  </GlassPopover>
</template>
