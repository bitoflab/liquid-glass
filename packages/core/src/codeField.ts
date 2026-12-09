/** Verification code field: the digits that a text, a paste or an SMS fill gives. */

/** The texts of the code field. Replace them to translate the field. */
export interface CodeFieldLabels {
  /** The accessible name of the field. */
  label: string
}

export const CODE_FIELD_LABELS: CodeFieldLabels = {
  label: 'Verification code',
}

/**
 * The code in `text`: its digits, at most `length` of them. Full-width digits
 * (as from a Chinese or Japanese input method) change to ASCII digits.
 * Spaces, dashes and other characters go out, so a paste of `123-456` gives `123456`.
 */
export function codeInput(text: string, length: number): string {
  return text.normalize('NFKC').replace(/\D/g, '').slice(0, Math.max(0, length))
}

/** The index of the box that shows the caret: the first empty box, or the last box when the code is full. */
export function codeCaret(code: string, length: number): number {
  return Math.min(code.length, Math.max(0, length - 1))
}
