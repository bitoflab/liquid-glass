/** Passcode keypad: the keys, the labels and the shake after a wrong code. */
import { reduced } from './cover'

/** One key of the keypad: the digit and the letters under it. */
export interface KeypadKey {
  digit: string
  letters: string
}

/** The phone keypad, row by row, without the bottom row. */
export const KEYPAD: KeypadKey[] = [
  { digit: '1', letters: '' },
  { digit: '2', letters: 'ABC' },
  { digit: '3', letters: 'DEF' },
  { digit: '4', letters: 'GHI' },
  { digit: '5', letters: 'JKL' },
  { digit: '6', letters: 'MNO' },
  { digit: '7', letters: 'PQRS' },
  { digit: '8', letters: 'TUV' },
  { digit: '9', letters: 'WXYZ' },
]

/** The texts of the passcode view. Replace them to translate the view. */
export interface PasscodeLabels {
  title: string
  delete: string
  cancel: string
  /** The accessible text of the dots. */
  entered: (count: number, length: number) => string
}

export const PASSCODE_LABELS: PasscodeLabels = {
  title: 'Enter Passcode',
  delete: 'Delete',
  cancel: 'Cancel',
  entered: (count, length) => `${count} of ${length} digits entered`,
}

/**
 * The code after one key. A digit adds to the code until it has `length`
 * digits; Backspace removes the last digit. Other keys return null.
 */
export function passcodeKey(code: string, key: string, length: number): string | null {
  if (key === 'Backspace') return code.slice(0, -1)
  if (/^[0-9]$/.test(key)) return code.length < length ? code + key : code
  return null
}

/** Shakes the element side to side, as after a wrong passcode. Resolves when it stops. */
export function shake(el: Element | null | undefined): Promise<void> {
  if (!el || reduced()) return new Promise((r) => setTimeout(r, 300))
  const frames = [0, -22, 18, -14, 10, -6, 3, 0].map((x) => ({ transform: `translateX(${x}px)` }))
  return el.animate(frames, { duration: 520, easing: 'ease-out' }).finished.then(
    () => {},
    () => {},
  )
}
