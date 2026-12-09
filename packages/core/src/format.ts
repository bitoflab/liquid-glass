/**
 * The text format panel of Notes and Mail: the formats, the commands, the
 * labels, and helpers that apply the commands to editable content.
 */
import { parseCss } from './color'

/** A character style that a toggle turns on and off. */
export type TextStyle = 'bold' | 'italic' | 'underline' | 'strikethrough'
/** A paragraph style, as in Notes. `mono` is Monostyled. */
export type ParagraphStyle = 'title' | 'heading' | 'subheading' | 'body' | 'mono'
/** A list style. */
export type ListStyle = 'bulleted' | 'dashed' | 'numbered'

/** The formats at the caret or the selection. A missing key is off (`style`: body). */
export interface TextFormat {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strikethrough?: boolean
  style?: ParagraphStyle
  list?: ListStyle | null
  /** A CSS colour, or null for the default text colour. */
  color?: string | null
}

/** A command that a press on the format bar gives. */
export type FormatCommand =
  | { name: TextStyle; value: boolean }
  | { name: 'style'; value: ParagraphStyle }
  | { name: 'list'; value: ListStyle | null }
  | { name: 'indent' }
  | { name: 'outdent' }
  | { name: 'color'; value: string }

/** A colour of the colour row: a CSS colour, or a colour and its accessible name. */
export type FormatColor = string | { value: string; label: string }

export const TEXT_STYLES: TextStyle[] = ['bold', 'italic', 'underline', 'strikethrough']
/** The letter on each text style button, drawn in its own style. */
export const TEXT_STYLE_MARKS: Record<TextStyle, string> = { bold: 'B', italic: 'I', underline: 'U', strikethrough: 'S' }
export const PARAGRAPH_STYLES: ParagraphStyle[] = ['title', 'heading', 'subheading', 'body', 'mono']
export const LIST_STYLES: ListStyle[] = ['bulleted', 'dashed', 'numbered']

/** The texts of the format bar. Replace them to translate the bar. */
export interface FormatLabels {
  /** The accessible name of the bar. */
  format: string
  /** The accessible names of the groups. */
  paragraph: string
  text: string
  list: string
  indentation: string
  color: string
  bold: string
  italic: string
  underline: string
  strikethrough: string
  title: string
  heading: string
  subheading: string
  body: string
  mono: string
  bulleted: string
  dashed: string
  numbered: string
  indent: string
  outdent: string
}

export const FORMAT_LABELS: FormatLabels = {
  format: 'Format',
  paragraph: 'Paragraph style',
  text: 'Text style',
  list: 'List',
  indentation: 'Indentation',
  color: 'Colour',
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
  strikethrough: 'Strikethrough',
  title: 'Title',
  heading: 'Heading',
  subheading: 'Subheading',
  body: 'Body',
  mono: 'Monostyled',
  bulleted: 'Bulleted list',
  dashed: 'Dashed list',
  numbered: 'Numbered list',
  indent: 'Indent',
  outdent: 'Outdent',
}

/** The format after a command. Indent and outdent do not change it. */
export function nextFormat(format: TextFormat, cmd: FormatCommand): TextFormat {
  if (cmd.name === 'indent' || cmd.name === 'outdent') return format
  if (cmd.name === 'style') return { ...format, style: cmd.value }
  if (cmd.name === 'list') return { ...format, list: cmd.value }
  if (cmd.name === 'color') return { ...format, color: cmd.value }
  return { ...format, [cmd.name]: cmd.value }
}

/** The value and the accessible name of a colour of the colour row. */
export function formatColor(c: FormatColor): { value: string; label: string } {
  return typeof c === 'string' ? { value: c, label: c } : c
}

/** True when two CSS colours are the same colour, such as `red` and `#ff0000`. */
export function sameColor(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) return true
  const x = parseCss(a)
  const y = parseCss(b)
  return !!x && !!y && x.r === y.r && x.g === y.g && x.b === y.b && Math.abs(x.a - y.a) < 0.01
}

/** The block tag of each paragraph style in editable content. */
const BLOCK: Record<ParagraphStyle, string> = { title: 'h1', heading: 'h2', subheading: 'h3', body: 'p', mono: 'pre' }
const EXEC: Record<TextStyle, string> = { bold: 'bold', italic: 'italic', underline: 'underline', strikethrough: 'strikeThrough' }
const DASHED = "'– '"

function listAt(editor: HTMLElement | null | undefined): HTMLOListElement | HTMLUListElement | null {
  const node = document.getSelection()?.anchorNode
  const el = node instanceof Element ? node : node?.parentElement
  const list = el?.closest<HTMLOListElement | HTMLUListElement>('ul, ol') ?? null
  return list && (!editor || editor.contains(list)) ? list : null
}

/**
 * Applies a command to the selection in editable content, with
 * `document.execCommand`. Give `editor` to put the focus back in it first.
 * A dashed list is a `<ul>` with an en dash as its marker.
 */
export function execFormat(cmd: FormatCommand, editor?: HTMLElement | null): void {
  if (editor && !editor.contains(document.activeElement)) editor.focus({ preventScroll: true })
  if (cmd.name === 'style') document.execCommand('formatBlock', false, BLOCK[cmd.value])
  else if (cmd.name === 'color') document.execCommand('foreColor', false, cmd.value)
  else if (cmd.name === 'indent' || cmd.name === 'outdent') document.execCommand(cmd.name)
  else if (cmd.name === 'list') {
    const list = listAt(editor)
    const now: ListStyle | null = !list ? null : list.tagName === 'OL' ? 'numbered' : list.style.listStyleType ? 'dashed' : 'bulleted'
    if (now === cmd.value) return
    // A press on another list type changes the list. A press on the same type removes it.
    const ordered = (s: ListStyle | null) => s === 'numbered'
    if (now && (cmd.value === null || ordered(now) !== ordered(cmd.value))) document.execCommand(ordered(now) ? 'insertOrderedList' : 'insertUnorderedList')
    if (cmd.value && (!now || ordered(now) !== ordered(cmd.value))) document.execCommand(ordered(cmd.value) ? 'insertOrderedList' : 'insertUnorderedList')
    const next = listAt(editor)
    if (next?.tagName === 'UL') next.style.listStyleType = cmd.value === 'dashed' ? DASHED : ''
  } else document.execCommand(EXEC[cmd.name], false)
}

/**
 * The formats at the caret in editable content, for the bar's model.
 * Returns null when the selection is not in `editor`.
 * Give the colours of the colour row: `color` is the one that matches, or null.
 */
export function readFormat(editor?: HTMLElement | null, colors: FormatColor[] = []): TextFormat | null {
  const sel = document.getSelection()
  if (!sel?.rangeCount || (editor && !editor.contains(sel.anchorNode))) return null
  const block = String(document.queryCommandValue('formatBlock')).toLowerCase()
  const style = (Object.keys(BLOCK) as ParagraphStyle[]).find((s) => BLOCK[s] === block && s !== 'body') ?? 'body'
  const list = listAt(editor)
  const fore = String(document.queryCommandValue('foreColor'))
  const color = colors.map((c) => formatColor(c).value).find((c) => sameColor(c, fore)) ?? null
  return {
    bold: document.queryCommandState('bold'),
    italic: document.queryCommandState('italic'),
    underline: document.queryCommandState('underline'),
    strikethrough: document.queryCommandState('strikeThrough'),
    style,
    list: !list ? null : list.tagName === 'OL' ? 'numbered' : list.style.listStyleType ? 'dashed' : 'bulleted',
    color,
  }
}

/** Scrolls a row that scrolls sideways, so that `item` is in view. The page does not scroll. */
export function revealInRow(row: HTMLElement | null | undefined, item: HTMLElement | null | undefined): void {
  if (!row || !item) return
  const r = row.getBoundingClientRect()
  const b = item.getBoundingClientRect()
  if (b.left < r.left) row.scrollLeft -= r.left - b.left + 8
  else if (b.right > r.right) row.scrollLeft += b.right - r.right + 8
}
