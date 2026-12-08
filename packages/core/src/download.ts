/** The states of a download button. */
export type DownloadState = 'idle' | 'waiting' | 'loading' | 'done'

/** The texts of a download button. */
export interface DownloadLabels {
  /** The idle button. */
  get: string
  /** The button after the download. */
  open: string
  /** The accessible name of the spinner, before the download starts. */
  waiting: string
  /** The accessible name of the ring, which stops the download. */
  stop: string
}

export const DOWNLOAD_LABELS: DownloadLabels = { get: 'Get', open: 'Open', waiting: 'Waiting', stop: 'Stop download' }
