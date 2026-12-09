/** Review prompt: the labels and the star rating. */

/** The texts of the review prompt. Replace them to translate the view. */
export interface ReviewPromptLabels {
  /** The title, from the app name. */
  title: (app: string) => string
  message: string
  notNow: string
  submit: string
  /** The accessible name of the row of stars. */
  stars: string
  /** The accessible name of one star. */
  star: (n: number) => string
}

export const REVIEW_PROMPT_LABELS: ReviewPromptLabels = {
  title: (app) => (app ? `Enjoying ${app}?` : 'Enjoying this app?'),
  message: 'Tap a star to rate it on the App Store.',
  notNow: 'Not Now',
  submit: 'Submit',
  stars: 'Rating',
  star: (n) => `${n} ${n === 1 ? 'Star' : 'Stars'}`,
}

/** The number of stars in a rating. */
export const REVIEW_STARS = 5

// The keys and the pointer of the stars are shared with GlassRating.
export { ratingKey, starAt } from './rating'
