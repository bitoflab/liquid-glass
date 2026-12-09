/** In-call screen: the labels, the dial pad keys and the key filter. */
import { KEYPAD, type KeypadKey } from './passcode'

/** The texts of the call controls. Replace them to translate the view. */
export interface CallLabels {
  speaker: string
  facetime: string
  mute: string
  add: string
  end: string
  keypad: string
  /** The button that closes the dial pad. */
  hide: string
  accept: string
  decline: string
  /** The text in the track of the slide to answer. */
  slide: string
  /** The accessible name of the controls. */
  controls: string
}

export const CALL_LABELS: CallLabels = {
  speaker: 'Speaker',
  facetime: 'FaceTime',
  mute: 'Mute',
  add: 'Add Call',
  end: 'End',
  keypad: 'Keypad',
  hide: 'Hide',
  accept: 'Accept',
  decline: 'Decline',
  slide: 'slide to answer',
  controls: 'Call controls',
}

/** The dial pad of a call: the passcode keypad, then `*`, `0 +` and `#`. */
export const DIALPAD: KeypadKey[] = [...KEYPAD, { digit: '*', letters: '' }, { digit: '0', letters: '+' }, { digit: '#', letters: '' }]

/** The dial pad key for a keyboard key: a digit, `*`, `#` or `+`. Other keys return null. */
export function dialKey(key: string): string | null {
  return /^[0-9*#+]$/.test(key) ? key : null
}
