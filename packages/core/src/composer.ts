/** Message composer helpers: a text area that grows with its text, and the send key. */

/**
 * Sets the height of `area` to fit its text, up to `maxRows` lines. Past that
 * height the text area scrolls. Call it after each change of the text.
 */
export function autoGrow(area: HTMLTextAreaElement, maxRows: number): void {
  const style = getComputedStyle(area)
  const line = parseFloat(style.lineHeight) || 22
  const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
  area.style.height = 'auto'
  const max = line * Math.max(1, maxRows) + pad
  area.style.height = `${Math.min(area.scrollHeight, max)}px`
  area.style.overflowY = area.scrollHeight > max ? 'auto' : 'hidden'
}

/**
 * True when a key press sends the message: Enter without Shift, Alt, Ctrl or
 * Meta. Enter that ends an input-method composition (such as Chinese input)
 * does not send.
 */
export function isSendKey(e: KeyboardEvent): boolean {
  return e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing && e.keyCode !== 229
}
