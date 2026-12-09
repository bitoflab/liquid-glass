/** Alarm alert: the labels. */

/** The texts of the alarm alert. Replace them to translate the view. */
export interface AlarmLabels {
  /** The title when the alarm has no title of its own. */
  alarm: string
  stop: string
  snooze: string
  /** The text of the slide to stop. It is also its accessible name. */
  slide: string
  /** The text before the snooze countdown. */
  snoozed: string
}

export const ALARM_LABELS: AlarmLabels = {
  alarm: 'Alarm',
  stop: 'Stop',
  snooze: 'Snooze',
  slide: 'slide to stop',
  snoozed: 'Snoozed',
}
