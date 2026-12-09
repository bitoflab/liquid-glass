/** Text settings of a reader: the themes, the fonts, the text sizes and the page style. */

/** The settings of the reader text. */
export interface TextSettings {
  /** The text size, in percent of the normal size. */
  size: number
  /** The `value` of a theme in `TEXT_THEMES`. */
  theme: string
  /** The `value` of a font in `TEXT_FONTS`. */
  font: string
  bold: boolean
  justify: boolean
}

export const TEXT_SETTINGS: TextSettings = { size: 100, theme: 'original', font: 'original', bold: false, justify: false }

/** The colours of a theme in one appearance. */
export interface TextThemeColors {
  background: string
  color: string
}

/** A page theme, as in Books. */
export interface TextTheme {
  value: string
  label: string
  light: TextThemeColors
  dark: TextThemeColors
  /** The font weight of the theme text, such as 600 for Bold. */
  weight?: number
}

/** The six page themes of Books. */
export const TEXT_THEMES: TextTheme[] = [
  { value: 'original', label: 'Original', light: { background: '#ffffff', color: '#000000' }, dark: { background: '#000000', color: '#ffffff' } },
  { value: 'quiet', label: 'Quiet', light: { background: '#4a4a4d', color: '#d6d6d6' }, dark: { background: '#2b2b2d', color: '#b0b0b3' } },
  { value: 'paper', label: 'Paper', light: { background: '#efefea', color: '#1e1e1c' }, dark: { background: '#232323', color: '#d4d4cf' } },
  { value: 'bold', label: 'Bold', light: { background: '#ffffff', color: '#000000' }, dark: { background: '#000000', color: '#ffffff' }, weight: 600 },
  { value: 'calm', label: 'Calm', light: { background: '#f3e6cc', color: '#3a2d1d' }, dark: { background: '#3a3125', color: '#ecdcc0' } },
  { value: 'focus', label: 'Focus', light: { background: '#fffaee', color: '#1b1a17' }, dark: { background: '#1c1a14', color: '#ede6d3' } },
]

/** A font of the reader. */
export interface TextFont {
  value: string
  label: string
  /** The CSS `font-family`. */
  family: string
}

/** The reader fonts, as in Books. The first one is the font of the book. */
export const TEXT_FONTS: TextFont[] = [
  { value: 'original', label: 'Original', family: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif" },
  { value: 'charter', label: 'Charter', family: "Charter, 'Bitstream Charter', 'Iowan Old Style', Georgia, serif" },
  { value: 'georgia', label: 'Georgia', family: 'Georgia, serif' },
  { value: 'iowan', label: 'Iowan', family: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif" },
  { value: 'new-york', label: 'New York', family: "ui-serif, 'New York', Georgia, serif" },
  { value: 'palatino', label: 'Palatino', family: "Palatino, 'Palatino Linotype', 'Book Antiqua', serif" },
]

/** The text sizes, in percent, as the steps of Safari Reader. */
export const TEXT_SIZES = [50, 75, 85, 100, 115, 125, 150, 175, 200, 250, 300]

/**
 * The next text size from `size`: one step smaller (`-1`) or larger (`1`).
 * At the end of `sizes`, returns `size`. A size between two steps goes to
 * the nearer step in the direction.
 */
export function stepTextSize(size: number, direction: 1 | -1, sizes: readonly number[] = TEXT_SIZES): number {
  const sorted = [...sizes].sort((a, b) => a - b)
  if (direction > 0) return sorted.find((s) => s > size) ?? size
  return [...sorted].reverse().find((s) => s < size) ?? size
}

/** The texts of the text settings. Replace them to translate the view. */
export interface TextSettingsLabels {
  /** The accessible name of the panel. */
  title: string
  smaller: string
  larger: string
  /** The size text between the two size buttons. */
  size: (size: number) => string
  themes: string
  font: string
  bold: string
  justify: string
}

export const TEXT_SETTINGS_LABELS: TextSettingsLabels = {
  title: 'Text Settings',
  smaller: 'Smaller Text',
  larger: 'Larger Text',
  size: (size) => `${size}%`,
  themes: 'Themes',
  font: 'Font',
  bold: 'Bold Text',
  justify: 'Justify',
}

/** The CSS of a page with text settings. It fits the `style` of Vue and React. */
export type TextSettingsStyle = {
  background: string
  color: string
  fontFamily: string
  fontSize: string
  fontWeight: number
  textAlign: 'justify' | 'start'
}

/**
 * The CSS of a page with these settings: the theme colours, the font, the
 * size, the weight and the alignment. Set it on the element of the text.
 * `base` is the normal font size in px.
 */
export function textSettingsStyle(
  settings: Partial<TextSettings>,
  dark = false,
  base = 17,
  themes: readonly TextTheme[] = TEXT_THEMES,
  fonts: readonly TextFont[] = TEXT_FONTS,
): TextSettingsStyle {
  const s = { ...TEXT_SETTINGS, ...settings }
  const theme = themes.find((t) => t.value === s.theme) ?? themes[0] ?? TEXT_THEMES[0]
  const font = fonts.find((f) => f.value === s.font) ?? fonts[0] ?? TEXT_FONTS[0]
  const colors = dark ? theme.dark : theme.light
  const weight = Math.max(theme.weight ?? 400, s.bold ? 600 : 400)
  return {
    background: colors.background,
    color: colors.color,
    fontFamily: font.family,
    fontSize: `${(base * s.size) / 100}px`,
    fontWeight: weight,
    textAlign: s.justify ? 'justify' : 'start',
  }
}
