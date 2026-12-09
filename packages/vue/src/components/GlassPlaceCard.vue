<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { PLACE_ACTIONS, PLACE_CARD_LABELS, displayHost, placeCan, placeRating, shortCount, type Place, type PlaceActionId, type PlaceCardLabels } from '@bitoflab/liquid-glass-core'
import { IconDirections, IconGlobe, IconMore, IconPhone, IconStarFill, IconXmark } from '../icons'
import GlassButton from './GlassButton.vue'
import GlassMenu, { type MenuItem } from './GlassMenu.vue'
import GlassSheet from './GlassSheet.vue'

export interface PlaceAction {
  id: string
  label: string
  icon?: Component
  /** Filled with the tint, as Directions. */
  prominent?: boolean
}
type Detent = 'small' | 'medium' | 'large'

defineOptions({ inheritAttrs: false })

/**
 * The place card of Maps: a glass sheet over the map with three detents.
 * Small shows the name, the category and the distance. Medium adds the
 * action buttons, the hours and the rating. Large adds the photos and the
 * details. The map behind stays in use (set `modal` to dim it).
 * With `more` items, the More button opens a GlassMenu of them.
 */
const props = withDefaults(
  defineProps<{
    place: Place
    /** The action buttons: built-in ids (`directions`, `call`, `website`, `more`) or your own actions. */
    actions?: (PlaceActionId | PlaceAction)[]
    labels?: Partial<PlaceCardLabels>
    /** The heights the card can rest at. */
    detents?: Detent[]
    /** A drag down from the lowest detent, the close button or Escape closes the card. */
    dismissible?: boolean
    /** Dims the page behind the card and keeps it out of use. */
    modal?: boolean
    /**
     * The items of a menu that the More button opens, such as Share or Report
     * an Issue. A choice fires `action` with the item `value` (else its label).
     * Without items, the More button fires `action('more')`.
     */
    more?: MenuItem[]
  }>(),
  { actions: () => PLACE_ACTIONS, detents: () => ['small', 'medium', 'large'], dismissible: true, modal: false },
)
const open = defineModel<boolean>('open', { default: false })
/** The height the card rests at. */
const detent = defineModel<Detent>('detent', { default: 'medium' })
const emit = defineEmits<{
  directions: []
  call: [phone: string]
  website: [url: string]
  /** Any action button, with its id. */
  action: [id: string]
}>()

const text = computed<PlaceCardLabels>(() => ({ ...PLACE_CARD_LABELS, ...props.labels }))
const ICONS: Record<PlaceActionId, Component> = { directions: IconDirections, call: IconPhone, website: IconGlobe, more: IconMore }
const list = computed<PlaceAction[]>(() =>
  props.actions
    .filter((a) => typeof a !== 'string' || placeCan(a, props.place))
    .map((a) => (typeof a === 'string' ? { id: a, label: text.value[a], icon: ICONS[a], prominent: a === 'directions' } : a)),
)
const hasHours = computed(() => props.place.open != null || !!props.place.hours)
const hasFacts = computed(() => hasHours.value || props.place.rating != null || !!props.place.distance)
const hasDetails = computed(() => !!(props.place.hours || props.place.phone || props.place.url || props.place.address))
const meta = computed(() => [props.place.category, props.place.distance].filter(Boolean).join(' · '))

// The More menu.
const hasMore = computed(() => !!props.more?.length)
const moreOpen = ref(false)
/** The More button: the menu opens at it. */
const moreAnchor = ref<HTMLElement | null>(null)
function moreRef(c: unknown) {
  moreAnchor.value = (c as { $el?: HTMLElement } | null)?.$el ?? null
}

// The menu closes with the card.
watch(open, (v) => {
  if (!v) moreOpen.value = false
})

function press(id: string) {
  if (id === 'more' && hasMore.value) moreOpen.value = !moreOpen.value
  else run(id)
}
function run(id: string) {
  emit('action', id)
  if (id === 'directions') emit('directions')
  else if (id === 'call' && props.place.phone) emit('call', props.place.phone)
  else if (id === 'website' && props.place.url) emit('website', props.place.url)
}
/** A press on the name grows the small card to medium, as in Maps. */
function grow() {
  if (detent.value === 'small' && props.detents.includes('medium')) detent.value = 'medium'
}
</script>

<template>
  <GlassSheet v-bind="$attrs" v-model:open="open" v-model:detent="detent" :detents="detents" :dismissible="dismissible" :modal="modal" :label="place.name">
    <template #header>
      <div class="lg-placecard__head">
        <div class="lg-placecard__title" @click="grow">
          <h2 class="lg-placecard__name">{{ place.name }}</h2>
          <p v-if="meta" class="lg-placecard__meta">{{ meta }}</p>
        </div>
        <GlassButton shape="circle" size="sm" :label="text.close" @click="open = false"><IconXmark /></GlassButton>
      </div>
    </template>
    <div class="lg-placecard" :inert="detent === 'small' || undefined">
      <div v-if="list.length" class="lg-placecard__actions">
        <GlassButton
          v-for="a in list"
          :key="a.id"
          :ref="a.id === 'more' ? moreRef : undefined"
          class="lg-placecard__action"
          :variant="a.prominent ? 'prominent' : 'glass'"
          :aria-haspopup="a.id === 'more' && hasMore ? 'menu' : undefined"
          :aria-expanded="a.id === 'more' && hasMore ? moreOpen : undefined"
          @click="press(a.id)"
        >
          <component :is="a.icon" v-if="a.icon" class="lg-placecard__action-icon" />
          <span class="lg-placecard__action-label">{{ a.label }}</span>
        </GlassButton>
      </div>
      <dl v-if="hasFacts" class="lg-placecard__facts">
        <div v-if="hasHours" class="lg-placecard__fact">
          <dt>{{ text.hours }}</dt>
          <dd :class="{ 'is-open': place.open === true, 'is-closed': place.open === false }">{{ place.open == null ? place.hours : place.open ? text.open : text.closed }}</dd>
        </div>
        <div v-if="place.rating != null" class="lg-placecard__fact">
          <dt>{{ text.rating }}</dt>
          <dd>
            <span class="lg-placecard__rating" role="img" :aria-label="text.stars(place.rating, place.reviews)">
              <IconStarFill class="lg-placecard__star" />
              <span>{{ placeRating(place.rating) }}</span>
              <span v-if="place.reviews" class="lg-placecard__reviews">({{ shortCount(place.reviews) }})</span>
            </span>
          </dd>
        </div>
        <div v-if="place.distance" class="lg-placecard__fact">
          <dt>{{ text.distance }}</dt>
          <dd>{{ place.distance }}</dd>
        </div>
      </dl>
      <div v-if="place.photos?.length" class="lg-placecard__photos" role="list" :aria-label="text.photos">
        <img v-for="(p, i) in place.photos" :key="i" role="listitem" class="lg-placecard__photo" :src="p" :alt="`${place.name}, ${i + 1}`" loading="lazy" draggable="false" />
      </div>
      <section v-if="hasDetails" class="lg-placecard__details">
        <h3 class="lg-placecard__section">{{ text.details }}</h3>
        <dl class="lg-placecard__list">
          <div v-if="place.hours" class="lg-placecard__row">
            <dt>{{ text.hours }}</dt>
            <dd>{{ place.hours }}</dd>
          </div>
          <div v-if="place.phone" class="lg-placecard__row">
            <dt>{{ text.phone }}</dt>
            <dd><a class="lg-placecard__link" :href="`tel:${place.phone.replace(/[^\d+]/g, '')}`">{{ place.phone }}</a></dd>
          </div>
          <div v-if="place.url" class="lg-placecard__row">
            <dt>{{ text.website }}</dt>
            <dd><a class="lg-placecard__link" :href="place.url" target="_blank" rel="noopener noreferrer">{{ displayHost(place.url) }}</a></dd>
          </div>
          <div v-if="place.address" class="lg-placecard__row">
            <dt>{{ text.address }}</dt>
            <dd>{{ place.address }}</dd>
          </div>
        </dl>
      </section>
      <slot />
    </div>
  </GlassSheet>
  <!-- After the sheet, so the menu layer is over the sheet layer. -->
  <GlassMenu v-if="hasMore" v-model:open="moreOpen" :anchor="moreAnchor" :items="more!" :label="text.more" @select="(i) => run(i.value ?? i.label)" />
</template>
