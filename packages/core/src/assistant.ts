/** Assistant overlay: the texts, and the chunks of an answer that streams in. */

/** The texts of the assistant overlay. Replace them to translate it. */
export interface AssistantLabels {
  /** The accessible name of the panel. */
  label: string
  /** The placeholder of the field. */
  placeholder: string
  send: string
  close: string
  /** The text while `busy` is true and no answer has come. */
  thinking: string
}

export const ASSISTANT_LABELS: AssistantLabels = {
  label: 'Assistant',
  placeholder: 'Type to Ask',
  send: 'Send',
  close: 'Close',
  thinking: 'Thinking…',
}

/** One piece of an answer that came in, for its fade-in. */
export interface StreamChunk {
  id: number
  text: string
}

/**
 * The text of an answer, cut into pieces: `settled` text that does not
 * animate, then the newest `chunks`, which fade in. `text` is all of it.
 */
export interface StreamState {
  settled: string
  chunks: StreamChunk[]
  text: string
  next: number
}

/**
 * The stream state after the answer changed to `text`. Text appended to the
 * old answer becomes a new chunk. Other text starts again from one chunk.
 * With no old state (on mount), all text is settled. Past `keep` chunks, the
 * oldest chunks join the settled text.
 */
export function streamText(state: StreamState | null, text: string, keep = 24): StreamState {
  if (!state) return { settled: text, chunks: [], text, next: 0 }
  if (text === state.text) return state
  const appended = text.startsWith(state.text)
  const added = appended ? text.slice(state.text.length) : text
  let settled = appended ? state.settled : ''
  const chunks = appended ? [...state.chunks] : []
  if (added) chunks.push({ id: state.next, text: added })
  while (chunks.length > keep) settled += chunks.shift()!.text
  return { settled, chunks, text, next: state.next + 1 }
}
