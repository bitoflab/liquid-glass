import { useMemo, type HTMLAttributes } from 'react'
import { TRANSLATE_LABELS, languageName, translateLanguages, type TranslateLabels, type TranslateLanguage } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconArrowLeftRight, IconChevronDown, IconCopy, IconSpeaker } from '../icons'
import { cx } from '../util'
import { GlassMenu, type MenuItem } from './GlassMenu'

export interface GlassTranslateCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onCopy'> {
  /** The code of the source language. */
  from?: string
  defaultFrom?: string
  onFromChange?: (code: string) => void
  /** The code of the target language. */
  to?: string
  defaultTo?: string
  onToChange?: (code: string) => void
  /** The source text. */
  text?: string
  /** The translated text. */
  translation?: string
  /** A translation runs: the translation section shows a shimmer. */
  busy?: boolean
  /** The languages of the menus. Default: `TRANSLATE_CODES`, with names in `locale`. */
  languages?: TranslateLanguage[]
  /** The locale of the default language names. Default: the browser language. */
  locale?: string
  /** Shows the "Replace with Translation" button. */
  replaceable?: boolean
  labels?: Partial<TranslateLabels>
  /** The swap button. `from` and `to` change places before the event. */
  onSwap?: () => void
  /** A play button: the language code and the text to speak. */
  onSpeak?: (lang: string, text: string) => void
  onCopy?: (text: string) => void
  onReplace?: (text: string) => void
}

/**
 * The Translate card: a source language button and a target language button
 * with a swap button between them, the source text and the translation in
 * two sections, play and copy buttons, and "Replace with Translation".
 * Each language button opens a GlassMenu of `languages`.
 *
 * The card does not translate, speak or copy. Do these in the events.
 */
export function GlassTranslateCard({
  from: fromProp,
  defaultFrom = 'en-US',
  onFromChange,
  to: toProp,
  defaultTo = 'es',
  onToChange,
  text = '',
  translation = '',
  busy = false,
  languages,
  locale,
  replaceable = true,
  labels,
  onSwap,
  onSpeak,
  onCopy,
  onReplace,
  className,
  ...rest
}: GlassTranslateCardProps) {
  const [from, setFrom] = useControllable(fromProp, defaultFrom, onFromChange)
  const [to, setTo] = useControllable(toProp, defaultTo, onToChange)
  const t: TranslateLabels = { ...TRANSLATE_LABELS, ...labels }
  const glass = useGlass({ material: 'thick', blur: 10 })
  const list = useMemo(() => languages ?? translateLanguages(undefined, locale), [languages, locale])
  const name = (code: string) => list.find((l) => l.code === code)?.name ?? languageName(code, locale)
  const items = (chosen: string): MenuItem[] => list.map((l) => ({ label: l.name, value: l.code, checked: l.code === chosen }))
  const ready = !busy && translation.trim() !== ''

  const swap = () => {
    const a = from
    setFrom(to)
    setTo(a)
    onSwap?.()
  }
  const langButton = (code: string, label: string) => (
    <button type="button" className="lg-translate__lang" aria-haspopup="menu" aria-label={`${label}: ${name(code)}`}>
      <span className="lg-translate__lang-name">{name(code)}</span>
      <IconChevronDown className="lg-translate__chevron" />
    </button>
  )

  return (
    <div {...rest} ref={glass} className={cx('lg-glass lg-translate', busy && 'is-busy', className)} role="group" aria-label={t.label}>
      <div className="lg-translate__langs">
        <GlassMenu items={items(from)} label={t.from} onSelect={(i) => i.value && setFrom(i.value)} trigger={langButton(from, t.from)} />
        <button type="button" className="lg-translate__swap" aria-label={t.swap} title={t.swap} onClick={swap}>
          <IconArrowLeftRight />
        </button>
        <GlassMenu items={items(to)} label={t.to} onSelect={(i) => i.value && setTo(i.value)} trigger={langButton(to, t.to)} />
      </div>
      <section className="lg-translate__section" aria-label={name(from)}>
        <div className="lg-translate__head">
          <span className="lg-translate__name">{name(from)}</span>
          <button type="button" className="lg-translate__icon" aria-label={t.speak(name(from))} title={t.speak(name(from))} disabled={!text.trim()} onClick={() => onSpeak?.(from, text)}>
            <IconSpeaker />
          </button>
        </div>
        <p className="lg-translate__text" lang={from}>
          {text}
        </p>
      </section>
      <section className="lg-translate__section is-target" aria-label={name(to)}>
        <div className="lg-translate__head">
          <span className="lg-translate__name">{name(to)}</span>
          <button type="button" className="lg-translate__icon" aria-label={t.speak(name(to))} title={t.speak(name(to))} disabled={!ready} onClick={() => onSpeak?.(to, translation)}>
            <IconSpeaker />
          </button>
          <button type="button" className="lg-translate__icon" aria-label={t.copy} title={t.copy} disabled={!ready} onClick={() => onCopy?.(translation)}>
            <IconCopy />
          </button>
        </div>
        <div className="lg-translate__result" aria-live="polite" aria-busy={busy}>
          {busy ? (
            <span className="lg-translate__shimmer">
              <span className="lg-translate__status">{t.translating}</span>
              <span className="lg-translate__line" aria-hidden="true" />
              <span className="lg-translate__line" aria-hidden="true" />
            </span>
          ) : (
            <p className="lg-translate__text" lang={to}>
              {translation}
            </p>
          )}
        </div>
      </section>
      {replaceable && (
        <button type="button" className="lg-translate__replace" disabled={!ready} onClick={() => onReplace?.(translation)}>
          {t.replace}
        </button>
      )}
    </div>
  )
}
