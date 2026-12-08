<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, watch } from 'vue'
import {
  NOTIFICATION_LABELS,
  createFlip,
  groupNotifications,
  stackSummary,
  type GlassNotification,
  type NotificationGroup,
  type NotificationLabels,
} from '@bitoflab/liquid-glass-core'
import GlassButton from './GlassButton.vue'
import GlassMenu, { type MenuItem } from './GlassMenu.vue'
import GlassNotificationCard from './GlassNotificationCard.vue'
import { IconXmark } from '../icons'

/**
 * Glass notification cards, as in Notification Center. Notifications with the
 * same `group` stack: the newest card in front, plates under it. A press on a
 * stack expands it. A swipe to the left shows Options and Clear; a long swipe
 * clears.
 *
 * `layout="stack"` is the Lock Screen pile: all notifications in one stack,
 * with the count on the plate behind. A press spreads them out.
 *
 * The component does not remove notifications: remove them in the `clear` event.
 *
 * With `options-items`, Options opens a menu at the Options button, such as
 * Mute for 1 hour / Turn Off. The `option` event gives the chosen item.
 *
 * Slots: `icon` ({ item }) replaces the app icon.
 */
const props = withDefaults(
  defineProps<{
    /** The notifications, newest first. */
    items: GlassNotification[]
    /** `list`: groups stack one by one (Notification Center). `stack`: one pile (Lock Screen). */
    layout?: 'list' | 'stack'
    labels?: Partial<NotificationLabels>
    /** The items of the Options menu. Without them, Options only fires `options`. */
    optionsItems?: MenuItem[]
  }>(),
  { layout: 'list' },
)
/** The keys (`group`) of the expanded groups. */
const expanded = defineModel<string[]>('expanded', { default: () => [] })
/** `layout="stack"`: true while the pile is spread out. */
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** A press on a notification. */
  press: [item: GlassNotification]
  /** Clear was chosen. Remove these notifications. */
  clear: [ids: string[]]
  /** Options was chosen. `anchor` is the Options button. */
  options: [item: GlassNotification, anchor: HTMLElement]
  /** An item of the Options menu was chosen for `item`. */
  option: [choice: MenuItem, item: GlassNotification]
}>()

const text = computed<NotificationLabels>(() => ({ ...NOTIFICATION_LABELS, ...props.labels }))
const groups = computed(() => groupNotifications(props.items))
const pile = computed(() => props.layout === 'stack' && !open.value && props.items.length > 0)
const summary = computed(() => stackSummary(props.items.slice(1), text.value))

const isExpanded = (g: NotificationGroup) => expanded.value.includes(g.key)
const stacked = (g: NotificationGroup) => g.items.length > 1 && !isExpanded(g)
const visible = (g: NotificationGroup) => (stacked(g) ? g.items.slice(0, 3) : g.items)

function activate(g: NotificationGroup, item: GlassNotification) {
  if (stacked(g)) expanded.value = [...expanded.value, g.key]
  else emit('press', item)
}
function collapse(g: NotificationGroup) {
  expanded.value = expanded.value.filter((k) => k !== g.key)
}
function clear(g: NotificationGroup, item: GlassNotification) {
  // A swipe on a collapsed stack clears the whole group.
  emit('clear', stacked(g) ? g.items.map((i) => i.id) : [item.id])
}

// The × of an expanded group turns into Clear; a second press clears.
const confirming = ref<string | null>(null)
let confirmTimer = 0
function clearGroup(g: NotificationGroup) {
  clearTimeout(confirmTimer)
  if (confirming.value === g.key) {
    confirming.value = null
    emit('clear', g.items.map((i) => i.id))
    return
  }
  confirming.value = g.key
  confirmTimer = window.setTimeout(() => (confirming.value = null), 3000)
}
onBeforeUnmount(() => clearTimeout(confirmTimer))

// When a group is gone or has one notification left, it is no longer expanded:
// new notifications of the group come in collapsed, as on iOS.
watch(groups, (gs) => {
  const live = new Set(gs.filter((g) => g.items.length > 1).map((g) => g.key))
  const keep = expanded.value.filter((k) => live.has(k))
  if (keep.length !== expanded.value.length) expanded.value = keep
  if (!props.items.length && open.value) open.value = false
})

// The Options menu.
const menu = computed(() => !!props.optionsItems?.length)
const menuOpen = ref(false)
const menuFor = ref<GlassNotification | null>(null)
const menuAnchor = ref<HTMLElement | null>(null)
function options(item: GlassNotification, anchor: HTMLElement) {
  emit('options', item, anchor)
  if (!menu.value) return
  menuFor.value = item
  menuAnchor.value = anchor
  menuOpen.value = true
}
watch(menuOpen, (v) => {
  if (!v) menuFor.value = null
})
const holding = (item: GlassNotification) => menuOpen.value && menuFor.value?.id === item.id

const root = ref<HTMLElement | null>(null)
const flip = createFlip(() => root.value)
onMounted(flip.record)
onUpdated(flip.play)
</script>

<template>
  <div ref="root" class="lg-notifs" :class="`lg-notifs--${layout}`" role="list">
    <div v-if="pile" class="lg-notifs__pile" @click="open = true">
      <GlassNotificationCard
        :item="items[0]"
        :depth="0"
        :labels="text"
        :expandable="items.length > 1"
        :label="items.length > 1 ? `${items[0].title}, ${text.count(items.length)}` : undefined"
        @clear="emit('clear', items.map((i) => i.id))"
        :menu="menu"
        :holding="holding(items[0])"
        @options="options(items[0], $event)"
      >
        <template #icon="p"><slot name="icon" v-bind="p" /></template>
      </GlassNotificationCard>
      <GlassNotificationCard v-if="items.length > 1" :item="items[1]" :depth="1" :labels="text" :summary="summary">
        <template #icon="p"><slot name="icon" v-bind="p" /></template>
      </GlassNotificationCard>
    </div>
    <template v-else>
      <div v-if="layout === 'stack' && items.length" class="lg-notifs__head" data-flip="head:pile">
        <span class="lg-notifs__name" />
        <GlassButton size="sm" @click="open = false">{{ text.showLess }}</GlassButton>
      </div>
      <div
        v-for="g in groups"
        :key="g.key"
        class="lg-notifs__group"
        :class="{ 'is-stacked': stacked(g) }"
        :style="{ '--lg-behind': stacked(g) ? Math.min(g.items.length - 1, 2) : 0 }"
        role="none"
      >
        <div v-if="isExpanded(g) && g.items.length > 1" class="lg-notifs__head" :data-flip="`head:${g.key}`">
          <span class="lg-notifs__name">{{ g.name }}</span>
          <GlassButton size="sm" @click="collapse(g)">{{ text.showLess }}</GlassButton>
          <GlassButton v-if="confirming === g.key" size="sm" @click="clearGroup(g)">{{ text.clear }}</GlassButton>
          <GlassButton v-else size="sm" shape="circle" :label="text.clearGroup" @click="clearGroup(g)"><IconXmark /></GlassButton>
        </div>
        <GlassNotificationCard
          v-for="(item, i) in visible(g)"
          :key="item.id"
          :item="item"
          :depth="stacked(g) ? i : 0"
          :labels="text"
          :expandable="stacked(g) && i === 0"
          :label="stacked(g) && i === 0 ? `${item.title}, ${text.count(g.items.length)}` : undefined"
          @activate="activate(g, item)"
          @clear="clear(g, item)"
          :menu="menu"
          :holding="holding(item)"
          @options="options(item, $event)"
        >
          <template #icon="p"><slot name="icon" v-bind="p" /></template>
        </GlassNotificationCard>
      </div>
    </template>
    <GlassMenu
      v-if="menu"
      v-model:open="menuOpen"
      :anchor="menuAnchor"
      :items="optionsItems!"
      :label="text.options"
      @select="(c) => menuFor && emit('option', c, menuFor)"
    />
  </div>
</template>
