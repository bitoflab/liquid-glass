/** Power-off screen: the labels. */

/** The texts of the power-off screen. Replace them to translate the view. */
export interface PowerOffLabels {
  /** The accessible name of the screen. */
  title: string
  /** The text of the top slider. It is also its accessible name. */
  powerOff: string
  medicalId: string
  sos: string
  cancel: string
}

export const POWER_OFF_LABELS: PowerOffLabels = {
  title: 'Power Off',
  powerOff: 'slide to power off',
  medicalId: 'Medical ID',
  sos: 'Emergency SOS',
  cancel: 'Cancel',
}
