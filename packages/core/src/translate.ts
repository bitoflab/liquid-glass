/** Translate card: the languages, their names, and the texts. */

/** A language of the Translate card: a BCP 47 code and the name to show. */
export interface TranslateLanguage {
  code: string
  name: string
}

/**
 * The 21 languages of the iOS Translate app. A long GlassMenu scrolls, so
 * the whole list fits on a phone screen.
 */
export const TRANSLATE_CODES = ['ar', 'zh-Hans', 'zh-Hant', 'nl', 'en-GB', 'en-US', 'fr', 'de', 'hi', 'id', 'it', 'ja', 'ko', 'pl', 'pt-BR', 'ru', 'es', 'th', 'tr', 'uk', 'vi']

/** The name of a language in `locale` (default: the browser language), such as "German" for `de`. Without `Intl.DisplayNames`, the code. */
export function languageName(code: string, locale?: string): string {
  try {
    return new Intl.DisplayNames(locale ? [locale] : undefined, { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

/** The languages of `codes`, with their names in `locale`, in the order of the names. */
export function translateLanguages(codes: string[] = TRANSLATE_CODES, locale?: string): TranslateLanguage[] {
  return codes.map((code) => ({ code, name: languageName(code, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale))
}

/** The texts of the Translate card. Replace them to translate the card. */
export interface TranslateLabels {
  /** The accessible name of the card. */
  label: string
  /** The accessible name of the source language button and menu. */
  from: string
  /** The accessible name of the target language button and menu. */
  to: string
  swap: string
  /** The accessible name of a play button, such as "Play German". */
  speak: (language: string) => string
  copy: string
  replace: string
  /** The status text while the translation changes. */
  translating: string
}

export const TRANSLATE_LABELS: TranslateLabels = {
  label: 'Translate',
  from: 'Translate from',
  to: 'Translate to',
  swap: 'Swap languages',
  speak: (language) => `Play ${language}`,
  copy: 'Copy translation',
  replace: 'Replace with Translation',
  translating: 'Translating…',
}
