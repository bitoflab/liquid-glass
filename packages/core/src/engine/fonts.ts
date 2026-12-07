// Web fonts for the DOM raster.
//
// An SVG image is a separate document: it cannot see the page's fonts. So we
// collect the @font-face rules of the families the page has loaded, inline
// their files as data URLs, and put the rules into the raster.

import { toDataUrl } from './inline'

const FACE_RE = /@font-face\s*\{[^}]*\}/g

interface Face {
  css: string
  base: string
}

const unquote = (v: string) => v.trim().replace(/^['"]|['"]$/g, '')

function loadedFamilies(): Set<string> {
  const out = new Set<string>()
  document.fonts?.forEach((f) => {
    if (f.status === 'loaded') out.add(unquote(f.family).toLowerCase())
  })
  return out
}

async function facesOf(sheet: CSSStyleSheet): Promise<Face[]> {
  const base = sheet.href ?? location.href
  let rules: CSSRuleList
  try {
    rules = sheet.cssRules
  } catch {
    // A sheet from another origin without CORS: read its text instead.
    if (!sheet.href) return []
    const text = await fetch(sheet.href)
      .then((r) => (r.ok ? r.text() : ''))
      .catch(() => '')
    return (text.match(FACE_RE) ?? []).map((css) => ({ css, base }))
  }
  const out: Face[] = []
  const walk = async (list: CSSRuleList) => {
    for (const r of Array.from(list)) {
      if (r instanceof CSSFontFaceRule) out.push({ css: r.cssText, base })
      else if (r instanceof CSSImportRule && r.styleSheet) out.push(...(await facesOf(r.styleSheet)))
      else if ('cssRules' in r) await walk((r as CSSGroupingRule).cssRules)
    }
  }
  await walk(rules)
  return out
}

/** Keeps one file per face (the first, which is the preferred format) and inlines it. */
async function inlineFace(face: Face): Promise<string> {
  const src = face.css.match(/src\s*:\s*([^;}]+)/i)?.[1]
  if (!src) return ''
  const first = src.split(/,(?![^(]*\))/).find((part) => /url\(/i.test(part))
  const m = first?.match(/url\((['"]?)(.*?)\1\)\s*(format\([^)]*\))?/i)
  if (!m) return ''
  const data = await toDataUrl(new URL(m[2], face.base).href)
  if (!data) return ''
  return face.css.replace(/src\s*:\s*[^;}]+/i, `src:url("${data}") ${m[3] ?? ''}`)
}

let cached: { key: string; css: Promise<string> } | null = null

/** CSS with an @font-face rule for every loaded web font, files inlined. '' when there are none. */
export function fontFaceCss(): Promise<string> {
  const families = loadedFamilies()
  const key = [...families].sort().join('|') + '#' + document.styleSheets.length
  if (cached?.key === key) return cached.css
  const css = (async () => {
    if (!families.size) return ''
    const faces = (await Promise.all(Array.from(document.styleSheets, (s) => facesOf(s)))).flat()
    const used = faces.filter((f) => {
      const family = f.css.match(/font-family\s*:\s*([^;}]+)/i)?.[1]
      return family && families.has(unquote(family).toLowerCase())
    })
    return (await Promise.all(used.map(inlineFace))).filter(Boolean).join('\n')
  })()
  cached = { key, css }
  return css
}
