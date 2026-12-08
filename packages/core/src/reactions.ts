/** One Tapback reaction: an emoji (`value`) and its accessible name. */
export interface ReactionItem {
  value: string
  label?: string
}

/** The Messages Tapback reactions. */
export const REACTIONS: ReactionItem[] = [
  { value: '❤️', label: 'Heart' },
  { value: '👍', label: 'Like' },
  { value: '👎', label: 'Dislike' },
  { value: '😂', label: 'Ha ha' },
  { value: '‼️', label: 'Emphasize' },
  { value: '❓', label: 'Question' },
]

export interface ReactionLabels {
  /** The accessible name of the reaction bar. */
  reactions: string
  /** The button that asks for more emoji. */
  more: string
}

export const REACTION_LABELS: ReactionLabels = { reactions: 'Reactions', more: 'More reactions' }

/** Turns plain emoji into reaction items. No items gives the Tapback reactions. */
export function reactionItems(items?: readonly (string | ReactionItem)[] | null): ReactionItem[] {
  if (!items) return REACTIONS
  return items.map((i) => (typeof i === 'string' ? { value: i } : i))
}

/**
 * Arrow Left / Right, Home and End move the focus along a reaction bar.
 * Returns true when the key moved it.
 */
export function reactionKey(bar: HTMLElement, key: string): boolean {
  const all = [...bar.querySelectorAll<HTMLElement>('.lg-reactions__item')]
  const i = all.indexOf(document.activeElement as HTMLElement)
  const rtl = getComputedStyle(bar).direction === 'rtl'
  const to =
    key === 'Home' ? 0
    : key === 'End' ? all.length - 1
    : key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? (i + 1) % all.length
    : key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? (i - 1 + all.length) % all.length
    : -1
  if (to < 0 || !all.length) return false
  all[to].focus()
  return true
}

/**
 * Makes the reaction buttons smaller when the bar is wider than its layer
 * (a narrow surface). It sets `--lg-reaction-size` on the bar, never below 28 px.
 * A size that the page sets is kept when the bar fits.
 */
export function fitReactions(bar: HTMLElement): void {
  bar.style.removeProperty('--lg-reaction-size')
  const layer = bar.closest<HTMLElement>('.lg-layer')
  const max = (layer?.clientWidth || window.innerWidth) - 16
  for (let i = 0; i < 3 && bar.offsetWidth > max; i++) {
    const item = bar.querySelector<HTMLElement>('.lg-reactions__item')
    if (!item) return
    const size = Math.max(28, Math.floor((item.offsetWidth * max) / bar.offsetWidth))
    if (size >= item.offsetWidth) return
    bar.style.setProperty('--lg-reaction-size', `${size}px`)
  }
}
