// Turns resource URLs into data URLs, so an SVG image (which may not load
// anything itself) can still show them. Results are cached per URL.

const cache = new Map<string, Promise<string>>()

/** Resolves to '' when the file cannot be read (other origin without CORS, 404). */
export function toDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return Promise.resolve(url)
  let hit = cache.get(url)
  if (!hit) {
    hit = fetch(url, { mode: 'cors', credentials: 'same-origin' })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result))
            reader.onerror = () => reject(reader.error)
            reader.readAsDataURL(blob)
          }),
      )
      .catch(() => '')
    cache.set(url, hit)
  }
  return hit
}
