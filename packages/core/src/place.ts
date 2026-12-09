/** Place card helpers: the place type, the labels and the rating text. */

/** A place of the place card. */
export interface Place {
  name: string
  /** The kind of place, such as Café or Museum. */
  category?: string
  /** The distance as text, such as 1.2 km. */
  distance?: string
  /** True while the place is open. */
  open?: boolean
  /** The hours as text, such as Closes 22:00. */
  hours?: string
  /** From 0 to 5. */
  rating?: number
  /** The number of ratings. */
  reviews?: number
  /** Picture URLs. */
  photos?: string[]
  phone?: string
  url?: string
  address?: string
}

/** The ids of the built-in actions of the place card. */
export type PlaceActionId = 'directions' | 'call' | 'website' | 'more'

/** The built-in actions, in order. */
export const PLACE_ACTIONS: PlaceActionId[] = ['directions', 'call', 'website', 'more']

/** The texts of the place card. Replace them to translate the card. */
export interface PlaceCardLabels {
  close: string
  directions: string
  call: string
  website: string
  more: string
  hours: string
  open: string
  closed: string
  rating: string
  distance: string
  details: string
  address: string
  phone: string
  photos: string
  /** The accessible text of a rating. */
  stars: (rating: number, reviews?: number) => string
}

export const PLACE_CARD_LABELS: PlaceCardLabels = {
  close: 'Close',
  directions: 'Directions',
  call: 'Call',
  website: 'Website',
  more: 'More',
  hours: 'Hours',
  open: 'Open',
  closed: 'Closed',
  rating: 'Rating',
  distance: 'Distance',
  details: 'Details',
  address: 'Address',
  phone: 'Phone',
  photos: 'Photos',
  stars: (rating, reviews) => `${placeRating(rating)} out of 5${reviews ? `, ${reviews} ratings` : ''}`,
}

/** A rating with one decimal: 4.5. */
export function placeRating(rating: number): string {
  return (Math.round(Math.min(5, Math.max(0, rating)) * 10) / 10).toFixed(1)
}

/** A count as Maps shows it: 980, 1.2K, 3.4M. */
export function shortCount(n: number): string {
  if (n < 1000) return String(Math.round(n))
  if (n < 1e6) return `${+(n / 1000).toFixed(n < 1e4 ? 1 : 0)}K`
  return `${+(n / 1e6).toFixed(1)}M`
}

/**
 * True for a built-in action that the place can do: Call needs a `phone`
 * and Website needs a `url`.
 */
export function placeCan(id: string, place: Place): boolean {
  if (id === 'call') return !!place.phone
  if (id === 'website') return !!place.url
  return true
}
