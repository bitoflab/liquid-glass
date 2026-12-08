/** The accessible names of the address bar buttons. */
export interface AddressLabels {
  back: string
  more: string
  /** The button before the address, for page options such as Reader. */
  page: string
  /** The address button and the address field. */
  address: string
  reload: string
  stop: string
  clear: string
}

export const ADDRESS_LABELS: AddressLabels = {
  back: 'Back',
  more: 'More',
  page: 'Page menu',
  address: 'Address',
  reload: 'Reload',
  stop: 'Stop loading',
  clear: 'Clear text',
}

/**
 * The short form of a URL that Safari shows in its address bar: the host,
 * without `www.`. A text that is not a URL comes back as it is.
 */
export function displayHost(url: string): string {
  try {
    const u = new URL(url)
    if (!u.host) return url
    return u.host.replace(/^www\./, '')
  } catch {
    return url
  }
}
