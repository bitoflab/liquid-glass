/** Notification stack helpers: grouping, labels and the motion between layouts. */
import { wake } from './engine/engine'
import { reduced } from './cover'

/** One notification. */
export interface GlassNotification {
  id: string
  title: string
  body?: string
  /** Short time text, such as "now" or "9:41". */
  time?: string
  /** Notifications with the same group stack together (a thread). Default: the notification is alone. */
  group?: string
  /** The group name in the header of an expanded group, such as the app name. Default: the title. */
  app?: string
  /** The URL of an app icon. */
  icon?: string
}

/** The notifications of one group, newest first. */
export interface NotificationGroup {
  key: string
  name: string
  items: GlassNotification[]
}

/** Groups notifications by `group`, in the order of their first notification. */
export function groupNotifications(items: GlassNotification[]): NotificationGroup[] {
  const groups = new Map<string, NotificationGroup>()
  for (const item of items) {
    const key = item.group ?? `id:${item.id}`
    let g = groups.get(key)
    if (!g) groups.set(key, (g = { key, name: item.app ?? item.title, items: [] }))
    g.items.push(item)
  }
  return [...groups.values()]
}

/** The texts of the notification stack. Replace them to translate it. */
export interface NotificationLabels {
  showLess: string
  clear: string
  options: string
  /** The accessible name of the button that clears a group. */
  clearGroup: string
  /** The count in a collapsed stack, such as "3 notifications". */
  count: (n: number) => string
}

export const NOTIFICATION_LABELS: NotificationLabels = {
  showLess: 'Show less',
  clear: 'Clear',
  options: 'Options',
  clearGroup: 'Clear notifications',
  count: (n) => `${n} notification${n === 1 ? '' : 's'}`,
}

/** The text of the plate behind a collapsed stack: the next group name and the count. */
export function stackSummary(rest: GlassNotification[], labels: NotificationLabels): { name: string; count: string } {
  const groups = groupNotifications(rest)
  return { name: groups.length === 1 ? groups[0].name : '', count: labels.count(rest.length) }
}

/** Moves elements from their old place to their new place after a render. */
export interface Flip {
  /** Animates the elements that moved since the last call, then records the new places. */
  play(): void
  /** Records the places without motion. */
  record(): void
}

/**
 * FLIP motion for the elements with a `data-flip` key in `root`. Places are
 * relative to `root`, so a page scroll does not count as a move. An element
 * with a new key fades in.
 */
export function createFlip(root: () => HTMLElement | null | undefined): Flip {
  let last = new Map<string, DOMRect>()
  const measure = () => {
    const r = root()
    const out = new Map<string, DOMRect>()
    if (!r) return out
    const o = r.getBoundingClientRect()
    for (const el of r.querySelectorAll<HTMLElement>('[data-flip]')) {
      const b = el.getBoundingClientRect()
      out.set(el.dataset.flip!, new DOMRect(b.left - o.left, b.top - o.top, b.width, b.height))
    }
    return out
  }
  return {
    record() {
      last = measure()
    },
    play() {
      const r = root()
      if (!r) return
      const before = last
      const now = measure()
      last = now
      if (reduced() || !before.size) return
      let moved = false
      for (const el of r.querySelectorAll<HTMLElement>('[data-flip]')) {
        const key = el.dataset.flip!
        const a = before.get(key)
        const b = now.get(key)
        if (!b) continue
        if (!a) {
          moved = true
          el.animate([{ opacity: 0, transform: 'translateY(-10px) scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' })
          continue
        }
        const dx = a.left - b.left
        const dy = a.top - b.top
        const sx = b.width ? a.width / b.width : 1
        const sy = b.height ? a.height / b.height : 1
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) continue
        moved = true
        el.animate(
          [
            { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
            { transformOrigin: '0 0', transform: 'none' },
          ],
          { duration: 460, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' },
        )
      }
      // The glass follows the cards while they move.
      if (moved) wake(560)
    },
  }
}
