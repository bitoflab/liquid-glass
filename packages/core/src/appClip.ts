/** App Clip card: the labels. */

/** The texts of the App Clip card. Replace them to translate the view. */
export interface AppClipLabels {
  /** The text of the main button. */
  open: string
  /** The small label after the app name. */
  clip: string
  /** The accessible name of the Info button. */
  info: string
  /** The accessible name of the close button. */
  close: string
}

export const APP_CLIP_LABELS: AppClipLabels = {
  open: 'Open',
  clip: 'App Clip',
  info: 'App Clip Information',
  close: 'Close',
}
