/** Cascader helpers: the option type, the field names, the path to a value and the level slide. */
import { reduced } from './cover'

/** The value of a cascader option. */
export type CascaderValue = string | number

/**
 * One option of a cascader. With `fieldNames`, the text, the value and the
 * children can have other keys.
 */
export interface CascaderOption {
  text?: string
  value?: CascaderValue
  children?: CascaderOption[]
  disabled?: boolean
  /** The option has no children: `load` does not run for it. */
  leaf?: boolean
  [key: string]: unknown
}

/** The keys of the text, the value and the children in an option. */
export interface CascaderFieldNames {
  text?: string
  value?: string
  children?: string
}

/** The texts of the cascader. Replace them to translate the cascader. */
export interface CascaderLabels {
  title: string
  /** The tab of a level without a choice. */
  placeholder: string
  back: string
  close: string
  /** The accessible name of the row of levels. */
  levels: string
  loading: string
}

export const CASCADER_LABELS: CascaderLabels = {
  title: 'Select',
  placeholder: 'Select',
  back: 'Back',
  close: 'Close',
  levels: 'Levels',
  loading: 'Loading',
}

/** The field names with the default keys filled in. */
export function cascaderFields(names: CascaderFieldNames = {}): Required<CascaderFieldNames> {
  return { text: names.text ?? 'text', value: names.value ?? 'value', children: names.children ?? 'children' }
}

/**
 * The options from the first level to the option with `value`, or an empty
 * list when no option has the value. `children` gives the children of an
 * option, for example also the children that `load` gave.
 */
export function cascaderPath(
  options: CascaderOption[],
  value: CascaderValue | null | undefined,
  valueKey = 'value',
  children: (option: CascaderOption) => CascaderOption[] | undefined = (o) => o.children,
): CascaderOption[] {
  if (value === undefined || value === null) return []
  for (const o of options) {
    if (o[valueKey] === value) return [o]
    const sub = children(o)
    if (!sub?.length) continue
    const path = cascaderPath(sub, value, valueKey, children)
    if (path.length) return [o, ...path]
  }
  return []
}

/**
 * Slides the list of a new level in: from the trailing edge when the level
 * is deeper (`dir` 1), from the leading edge when it goes back (`dir` -1).
 * With reduced motion, the list only fades in.
 */
export function slideLevel(el: Element | null | undefined, dir: 1 | -1): void {
  if (!el || typeof el.animate !== 'function') return
  if (reduced()) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' })
    return
  }
  const rtl = getComputedStyle(el).direction === 'rtl'
  const from = `${dir * (rtl ? -1 : 1) * 30}%`
  el.animate(
    [
      { transform: `translateX(${from})`, opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
  )
}
