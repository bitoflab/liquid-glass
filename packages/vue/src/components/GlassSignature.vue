<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SIGNATURE_LABELS, createSignaturePad, type SignatureLabels, type SignaturePad } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassButton from './GlassButton.vue'
import { IconUndo } from '../icons'

/**
 * A signature pad: a glass frame with a canvas that draws smooth strokes from
 * a mouse, a finger or a pen, and a toolbar with Clear, Undo and Done.
 */
const props = withDefaults(
  defineProps<{
    /** The ink colour. Empty: black in the light theme, white in the dark theme. */
    penColor?: string
    /** The mean line width in CSS px. Speed or pen pressure changes it. */
    lineWidth?: number
    /** A colour under the ink, also in the image. Empty: transparent. */
    backgroundColor?: string
    /** The image type of `submit`, `toDataURL` and `toBlob`. */
    type?: string
    /** The quality of a JPEG or WebP image, 0 to 1. */
    quality?: number
    /** Cut the image to the drawn area. */
    trim?: boolean
    disabled?: boolean
    labels?: Partial<SignatureLabels>
  }>(),
  { penColor: '', lineWidth: 3, backgroundColor: '', type: 'image/png', trim: false, disabled: false },
)
const emit = defineEmits<{
  /** A stroke started. */
  start: []
  /** A stroke ended. */
  end: []
  /** Done was pressed. `image` is a data URL, and `canvas` holds the same image. */
  submit: [result: { image: string; canvas: HTMLCanvasElement }]
  /** Clear was pressed, or `clear()` was called. */
  clear: []
}>()
defineSlots<{ tools?: () => unknown }>()

const text = computed<SignatureLabels>(() => ({ ...SIGNATURE_LABELS, ...props.labels }))
const pad = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const count = ref(0)
useGlass(pad, { material: 'regular' })

let sig: SignaturePad | null = null
const options = () => ({ penColor: props.penColor, lineWidth: props.lineWidth, backgroundColor: props.backgroundColor, disabled: props.disabled })
onMounted(() => {
  sig = createSignaturePad(canvas.value!, {
    ...options(),
    onStart: () => emit('start'),
    onEnd: () => emit('end'),
    onChange: (n) => (count.value = n),
  })
})
watch(options, (o) => sig?.setOptions(o))
onBeforeUnmount(() => sig?.destroy())

const exportOptions = () => ({ trim: props.trim, padding: 4 })
function clear() {
  sig?.clear()
  emit('clear')
}
function undo() {
  sig?.undo()
}
function submit() {
  if (!sig || props.disabled) return
  const out = sig.toCanvas(exportOptions())
  emit('submit', { image: sig.isEmpty() ? '' : out.toDataURL(props.type, props.quality), canvas: out })
}
function keydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && count.value && !props.disabled) {
    e.preventDefault()
    undo()
  }
}

defineExpose({
  clear,
  undo,
  isEmpty: () => sig?.isEmpty() ?? true,
  toDataURL: (type = props.type, quality = props.quality) => sig?.toDataURL(type, quality, exportOptions()) ?? '',
  toBlob: (type = props.type, quality = props.quality) => sig?.toBlob(type, quality, exportOptions()) ?? Promise.resolve(null),
  resize: () => sig?.resize(),
})
</script>

<template>
  <div class="lg-signature" :class="{ 'is-empty': !count, 'is-disabled': disabled }" @keydown="keydown">
    <div v-if="$slots.tools" class="lg-signature__tools"><slot name="tools" /></div>
    <div ref="pad" class="lg-signature__pad lg-glass">
      <!-- The line and the placeholder are over the canvas, so a background colour does not hide them. -->
      <canvas ref="canvas" class="lg-signature__canvas" role="img" :aria-label="`${text.label}: ${text.status(count)}`" />
      <span class="lg-signature__line" aria-hidden="true" />
      <span class="lg-signature__placeholder" aria-hidden="true">{{ text.placeholder }}</span>
    </div>
    <div class="lg-signature__bar">
      <GlassButton :disabled="disabled || !count" @click="clear">{{ text.clear }}</GlassButton>
      <GlassButton shape="circle" :label="text.undo" :disabled="disabled || !count" @click="undo"><IconUndo /></GlassButton>
      <GlassButton class="lg-signature__confirm" variant="prominent" :disabled="disabled || !count" @click="submit">{{ text.confirm }}</GlassButton>
    </div>
  </div>
</template>
