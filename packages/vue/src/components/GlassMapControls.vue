<script setup lang="ts">
import { computed } from 'vue'
import { COMPASS_NORTH, COMPASS_TICKS, MAP_LABELS, isTurned, nextTracking, type MapControlLabels, type MapTracking } from '@bitoflab/liquid-glass-core'
import { IconLocation, IconLocationFill, IconLocationNorth, IconMinus, IconPlus } from '../icons'
import GlassButton from './GlassButton.vue'
import GlassButtonGroup from './GlassButtonGroup.vue'

/**
 * Glass map controls in a column at the trailing edge of a map, as `.mapControls` in SwiftUI:
 * the user location button, the 3D / 2D toggle, zoom buttons and the compass.
 * The component draws only the controls. Connect the models to your map library.
 * Put it in the positioned parent of the map, inside a `GlassSurface`.
 */
const props = withDefaults(
  defineProps<{
    /** Show the user location button. */
    location?: boolean
    /** Show the 3D / 2D toggle. */
    pitchToggle?: boolean
    /** Show the zoom buttons. */
    zoom?: boolean
    /** `auto`: show the compass only while the map is turned away from north. */
    compass?: 'auto' | 'always' | 'never'
    /** The corner at the trailing edge. */
    placement?: 'top' | 'bottom'
    labels?: Partial<MapControlLabels>
  }>(),
  { location: true, pitchToggle: true, zoom: false, compass: 'auto', placement: 'top', labels: () => ({}) },
)
/** The map heading in degrees, clockwise from north. A press on the compass sets it to 0. */
const heading = defineModel<number>('heading', { default: 0 })
/** A press on the location button goes to `follow`, then between `follow` and `heading`. */
const tracking = defineModel<MapTracking>('tracking', { default: 'none' })
/** True for the 3D (pitched) map. */
const pitch = defineModel<boolean>('pitch', { default: false })
const emit = defineEmits<{ zoomIn: []; zoomOut: [] }>()

const text = computed(() => ({ ...MAP_LABELS, ...props.labels }))
const showCompass = computed(() => props.compass === 'always' || (props.compass === 'auto' && isTurned(heading.value)))
const compassLabel = computed(() => text.value.compass.replace('{heading}', String(Math.round((((heading.value % 360) + 360) % 360)))))
</script>

<template>
  <div class="lg-mapctl" :class="`is-${placement}`">
    <GlassButton
      v-if="location"
      shape="circle"
      class="lg-mapctl__button lg-mapctl__location"
      :aria-label="text.location"
      :aria-pressed="tracking !== 'none'"
      @click="tracking = nextTracking(tracking)"
    >
      <IconLocationNorth v-if="tracking === 'heading'" />
      <IconLocationFill v-else-if="tracking === 'follow'" />
      <IconLocation v-else />
    </GlassButton>
    <GlassButton
      v-if="pitchToggle"
      shape="circle"
      class="lg-mapctl__button lg-mapctl__pitch"
      :aria-label="pitch ? text.show2d : text.show3d"
      @click="pitch = !pitch"
    >
      {{ pitch ? '2D' : '3D' }}
    </GlassButton>
    <GlassButtonGroup v-if="zoom" class="lg-mapctl__zoom">
      <GlassButton shape="circle" :aria-label="text.zoomIn" @click="emit('zoomIn')"><IconPlus /></GlassButton>
      <GlassButton shape="circle" :aria-label="text.zoomOut" @click="emit('zoomOut')"><IconMinus /></GlassButton>
    </GlassButtonGroup>
    <Transition name="lg-mapctl-compass">
      <GlassButton v-if="showCompass" shape="circle" class="lg-mapctl__button lg-mapctl__compass" :aria-label="compassLabel" @click="heading = 0">
        <svg class="lg-mapctl__dial" viewBox="0 0 44 44" aria-hidden="true" :style="{ transform: `rotate(${-heading}deg)` }">
          <path class="lg-mapctl__ticks" :d="COMPASS_TICKS" />
          <path class="lg-mapctl__north" :d="COMPASS_NORTH" />
        </svg>
        <span class="lg-mapctl__n" aria-hidden="true">N</span>
      </GlassButton>
    </Transition>
  </div>
</template>
