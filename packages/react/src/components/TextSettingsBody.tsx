import { useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { rovingKey, stepTextSize, type TextFont, type TextSettings, type TextSettingsLabels, type TextTheme } from '@bitoflab/liquid-glass-core'
import { cx } from '../util'
import { GlassRadioGroup } from './GlassRadioGroup'
import { GlassToggle } from './GlassToggle'

interface TextSettingsBodyProps {
  value: TextSettings
  themes: TextTheme[]
  fonts: TextFont[]
  sizes: number[]
  text: TextSettingsLabels
  dark: boolean
  tint?: string
  onChange: (patch: Partial<TextSettings>) => void
}

/** The content of GlassTextSettings: the same in the inline panel and in the popover. */
export function TextSettingsBody({ value, themes, fonts, sizes, text, dark, tint, onChange }: TextSettingsBodyProps) {
  const id = useId()
  const smaller = stepTextSize(value.size, -1, sizes)
  const larger = stepTextSize(value.size, 1, sizes)

  // ————— Themes: one radio group, the arrow keys move the choice —————
  const row = useRef<HTMLDivElement | null>(null)
  const themeIndex = themes.findIndex((t) => t.value === value.theme)
  const swatches = () => [...(row.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
  function themeKey(e: KeyboardEvent<HTMLDivElement>) {
    const from = swatches().indexOf(document.activeElement as HTMLElement)
    const rtl = !!row.current && getComputedStyle(row.current).direction === 'rtl'
    const i = rovingKey(themes.length, from < 0 ? themeIndex : from, e.key, { axis: 'both', rtl })
    if (i < 0) return
    e.preventDefault()
    onChange({ theme: themes[i].value })
    requestAnimationFrame(() => swatches()[i]?.focus())
  }
  function swatch(t: TextTheme) {
    const c = dark ? t.dark : t.light
    return { '--lg-swatch-bg': c.background, '--lg-swatch-fg': c.color, fontWeight: t.weight ?? 400 } as CSSProperties
  }

  return (
    <>
      <div className="lg-textsettings__size">
        <button type="button" className="lg-textsettings__step" aria-label={text.smaller} disabled={smaller === value.size} onClick={() => onChange({ size: smaller })}>
          <span className="lg-textsettings__glyph is-small" aria-hidden="true">
            A
          </span>
        </button>
        <span className="lg-textsettings__percent" aria-live="polite">
          {text.size(value.size)}
        </span>
        <button type="button" className="lg-textsettings__step" aria-label={text.larger} disabled={larger === value.size} onClick={() => onChange({ size: larger })}>
          <span className="lg-textsettings__glyph is-large" aria-hidden="true">
            A
          </span>
        </button>
      </div>
      <div id={`${id}-themes`} className="lg-textsettings__label">
        {text.themes}
      </div>
      <div ref={row} className="lg-textsettings__themes" role="radiogroup" aria-labelledby={`${id}-themes`} onKeyDown={themeKey}>
        {themes.map((t, i) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            className={cx('lg-textsettings__theme', i === themeIndex && 'is-on')}
            aria-checked={i === themeIndex}
            tabIndex={i === themeIndex || (themeIndex < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange({ theme: t.value })}
          >
            <span className="lg-textsettings__swatch" style={swatch(t)} aria-hidden="true">
              Aa
            </span>
            <span className="lg-textsettings__name">{t.label}</span>
          </button>
        ))}
      </div>
      {fonts.length > 0 && (
        <GlassRadioGroup
          className="lg-textsettings__fonts"
          label={text.font}
          options={fonts.map((f) => ({ label: f.label, value: f.value }))}
          tint={tint}
          value={value.font}
          onChange={(font) => onChange({ font: String(font) })}
        />
      )}
      <div className="lg-textsettings__toggles">
        <div className="lg-textsettings__row">
          <span aria-hidden="true">{text.bold}</span>
          <GlassToggle label={text.bold} value={value.bold} onChange={(bold) => onChange({ bold })} />
        </div>
        <div className="lg-textsettings__row">
          <span aria-hidden="true">{text.justify}</span>
          <GlassToggle label={text.justify} value={value.justify} onChange={(justify) => onChange({ justify })} />
        </div>
      </div>
    </>
  )
}
