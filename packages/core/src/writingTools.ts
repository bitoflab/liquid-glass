/** Writing Tools: the actions, the texts, and the versions of a result. */

/** One action of the Writing Tools panel. `describe` sends the text of the "Describe your change" field. */
export type WritingToolsAction = 'describe' | 'proofread' | 'rewrite' | 'friendly' | 'professional' | 'concise' | 'summary' | 'keyPoints' | 'list' | 'table'

/** The two wide buttons at the top. */
export const WRITING_TOOLS_MAIN = ['proofread', 'rewrite'] as const
/** The row of tones. */
export const WRITING_TOOLS_TONES = ['friendly', 'professional', 'concise'] as const
/** The list of formats. */
export const WRITING_TOOLS_FORMATS = ['summary', 'keyPoints', 'list', 'table'] as const

/** The texts of the Writing Tools panel. Replace them to translate the panel. */
export interface WritingToolsLabels {
  /** The accessible name of the panel. */
  title: string
  /** The placeholder of the field. */
  describe: string
  /** The accessible name of the send button of the field. */
  send: string
  proofread: string
  rewrite: string
  friendly: string
  professional: string
  concise: string
  summary: string
  keyPoints: string
  list: string
  table: string
  /** The status text while the text changes. */
  working: string
  /** The status text when a result is ready. */
  ready: string
  /** The status text when `run` fails. */
  failed: string
  undo: string
  redo: string
  /** The accessible name of the button that runs the last action again. */
  again: string
  done: string
  revert: string
  /** The status text after Undo or Redo. Version 1 is the original text. */
  version: (index: number, count: number) => string
}

export const WRITING_TOOLS_LABELS: WritingToolsLabels = {
  title: 'Writing Tools',
  describe: 'Describe your change',
  send: 'Send',
  proofread: 'Proofread',
  rewrite: 'Rewrite',
  friendly: 'Friendly',
  professional: 'Professional',
  concise: 'Concise',
  summary: 'Summary',
  keyPoints: 'Key Points',
  list: 'List',
  table: 'Table',
  working: 'Working…',
  ready: 'Result ready',
  failed: 'The text could not change. Try again.',
  undo: 'Undo',
  redo: 'Redo',
  again: 'Try again',
  done: 'Done',
  revert: 'Revert',
  version: (index, count) => (index === 1 ? 'Original text' : `Version ${index} of ${count}`),
}

/** The versions of a text: the original text first, then each result. `index` is the version that shows. */
export interface WritingVersions {
  items: string[]
  index: number
}

/**
 * Adds a result after the version that shows. The versions after it go away,
 * as in an undo stack. The new result shows.
 */
export function addVersion(v: WritingVersions, text: string): WritingVersions {
  const items = [...v.items.slice(0, v.index + 1), text]
  return { items, index: items.length - 1 }
}

/** Moves `by` versions back (-1, Undo) or forward (1, Redo), inside the list. */
export function stepVersion(v: WritingVersions, by: number): WritingVersions {
  return { items: v.items, index: Math.max(0, Math.min(v.items.length - 1, v.index + by)) }
}
