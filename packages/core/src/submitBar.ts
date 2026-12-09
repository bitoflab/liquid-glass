/** Submit bar: the texts and the price format. */

/** The texts of the submit bar. Replace them to translate the bar. */
export interface SubmitBarLabels {
  /** The text before the price. */
  total: string
  /** The text of the select-all checkbox. */
  selectAll: string
  /** The text of the button. */
  submit: string
  /** The accessible name of the close button of the tip. */
  closeTip: string
}

export const SUBMIT_BAR_LABELS: SubmitBarLabels = {
  total: 'Total:',
  selectAll: 'Select All',
  submit: 'Check Out',
  closeTip: 'Close',
}

/** The options of `formatPrice`. */
export interface PriceFormat {
  /** An ISO 4217 code, such as `USD` or `CNY`, or a symbol, such as `¥`. Default: `USD`. */
  currency?: string
  /** The number of digits after the decimal sign. Default: the digits of the currency. */
  decimalLength?: number
  /** The locale of the number, such as `de-DE`. Default: the browser locale. */
  locale?: string
}

const isCode = (c: string) => /^[A-Za-z]{3}$/.test(c)

/**
 * The digits of the smallest unit of a currency: 2 for USD (cents), 0 for
 * JPY. A symbol, or a code that the browser does not know, gives 2.
 */
export function currencyDigits(currency = 'USD'): number {
  if (!isCode(currency)) return 2
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

/** A price in the smallest unit of the currency (cents for USD), as a number in the main unit. */
export function priceValue(price: number, currency = 'USD'): number {
  return price / 10 ** currencyDigits(currency)
}

/**
 * The text of a price in the smallest unit of the currency: 129900 in USD
 * gives "$1,299.00". An ISO code uses the currency format of the locale,
 * with the narrow symbol ("$", not "US$"). A symbol goes before the number.
 */
export function formatPrice(price: number, options: PriceFormat = {}): string {
  const { currency = 'USD', locale } = options
  const digits = Math.max(0, Math.min(20, options.decimalLength ?? currencyDigits(currency)))
  const value = priceValue(price, currency)
  const n = { minimumFractionDigits: digits, maximumFractionDigits: digits }
  if (isCode(currency)) {
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...n }).format(value)
    } catch {
      // An unknown code: show it as a symbol.
    }
  }
  return currency + new Intl.NumberFormat(locale, n).format(value)
}
