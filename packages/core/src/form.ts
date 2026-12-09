/**
 * Form validation: the rules of a field, the check of a value, and the list
 * of the fields of a form. The Vue and React forms only draw the messages.
 */
import { reduced } from './cover'

/** The event that checks a field: a blur, a change of the value, or a submit. */
export type FormTrigger = 'blur' | 'change' | 'submit'

/** One rule of a field. A field checks its rules in order and stops at the first rule that fails. */
export interface FormRule {
  /** The value must not be empty. `''`, `null`, `undefined`, `false`, `NaN` and `[]` are empty; `0` is not. */
  required?: boolean
  /** The value, as text, must match. */
  pattern?: RegExp
  /**
   * Checks the value. Return `true` (or nothing) when it is good, `false` or a message when it is not.
   * It can return a promise. A rejected promise fails, with the message of its error.
   */
  validator?: (value: unknown, rule: FormRule) => boolean | string | void | Promise<boolean | string | void>
  /** The text that shows when the rule fails. */
  message?: string | ((value: unknown, rule: FormRule) => string)
  /** The events that check this rule. Without it, the `validate-trigger` of the form decides. A submit checks all rules. */
  trigger?: FormTrigger | FormTrigger[]
  /** Set `false` to skip the rule while the value is empty. */
  validateEmpty?: boolean
}

/** A field that failed. */
export interface FormError {
  name: string
  message: string
}

/** The state of a field: not checked yet, good, or failed. */
export type FormFieldStatus = 'unvalidated' | 'passed' | 'failed'

/** The default messages. Replace them to translate the form. */
export interface FormLabels {
  /** A `required` rule failed. */
  required: string
  /** Another rule failed and has no message. */
  invalid: string
}

export const FORM_LABELS: FormLabels = {
  required: 'This field is required.',
  invalid: 'This value is not valid.',
}

/** True for a value that a `required` rule rejects. */
export function isEmptyValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0
  if (value === 0) return false
  return !value
}

const list = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v])

/** True when `rule` runs on `trigger`. `formTriggers` is the `validate-trigger` of the form. A submit runs all rules. */
export function ruleRuns(rule: FormRule, trigger: FormTrigger, formTriggers: FormTrigger[]): boolean {
  if (trigger === 'submit') return true
  return rule.trigger !== undefined ? list(rule.trigger).includes(trigger) : formTriggers.includes(trigger)
}

/** Checks `value` against `rules` in order. Resolves with the message of the first rule that fails, or `''`. */
export async function checkRules(value: unknown, rules: FormRule[], labels: FormLabels = FORM_LABELS): Promise<string> {
  for (const rule of rules) {
    if (rule.validateEmpty === false && isEmptyValue(value)) continue
    let result: boolean | string | void = true
    if (rule.required && isEmptyValue(value)) result = false
    else if (rule.pattern) {
      rule.pattern.lastIndex = 0
      result = rule.pattern.test(String(value ?? ''))
    }
    if (result === true && rule.validator) {
      try {
        result = await rule.validator(value, rule)
      } catch (e) {
        result = e instanceof Error && e.message ? e.message : false
      }
    }
    if (result !== false && typeof result !== 'string') continue
    const own = typeof rule.message === 'function' ? rule.message(value, rule) : rule.message
    if (own) return own
    if (typeof result === 'string' && result) return result
    return rule.required && isEmptyValue(value) ? labels.required : labels.invalid
  }
  return ''
}

/** A field of a form, as the form sees it. */
export interface FormFieldEntry {
  name: string
  rules(): FormRule[] | undefined
  value(): unknown
  /** The element of the field, for the scroll and the order. */
  el(): HTMLElement | null
  focus(): void
  /** Shows the message of a failed rule, or hides it with `''`. */
  show(message: string): void
}

/** What a field gets back when it joins a form. */
export interface FormFieldHandle {
  /** Checks the field after a blur or a change of its value. A change hides the message first. */
  check(trigger: 'blur' | 'change'): Promise<void>
  /** Leaves the form. */
  remove(): void
}

export interface FormOptions {
  /** The events that check a field: the `validate-trigger` of the form. */
  triggers(): FormTrigger[]
  /** Stop at the first field that fails. */
  validateFirst(): boolean
  labels(): FormLabels
}

export interface FormController {
  register(field: FormFieldEntry): FormFieldHandle
  /** Checks the fields with these names (all fields without names). Resolves with the errors, in the order of the page. */
  validate(names?: string | string[]): Promise<FormError[]>
  /** Hides the messages of these fields (all fields without names). */
  reset(names?: string | string[]): void
  /** The values of the fields, by name. */
  values(): Record<string, unknown>
  status(): Record<string, FormFieldStatus>
  field(name: string): FormFieldEntry | undefined
  /** Scrolls the field into view. */
  scrollTo(name: string, block?: ScrollLogicalPosition): void
}

interface Entry {
  field: FormFieldEntry
  status: FormFieldStatus
  /** Increments on each check and reset: an older async result is dropped. */
  token: number
}

/** The list of the fields of a form, and their checks. */
export function createForm(o: FormOptions): FormController {
  const entries = new Set<Entry>()

  const ordered = () =>
    [...entries].sort((a, b) => {
      const x = a.field.el()
      const y = b.field.el()
      if (!x || !y || x === y) return 0
      return x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    })
  const pick = (names?: string | string[]) => {
    const want = names === undefined ? null : new Set(list(names))
    return ordered().filter((e) => !want || want.has(e.field.name))
  }

  async function run(e: Entry, trigger: FormTrigger): Promise<FormError | null> {
    const rules = (e.field.rules() ?? []).filter((r) => ruleRuns(r, trigger, o.triggers()))
    if (!rules.length) {
      if (trigger === 'submit') {
        e.status = 'passed'
        e.field.show('')
      }
      return null
    }
    const token = ++e.token
    const message = await checkRules(e.field.value(), rules, o.labels())
    // A newer check or a reset came while this one waited.
    if (token !== e.token || !entries.has(e)) return null
    e.status = message ? 'failed' : 'passed'
    e.field.show(message)
    return message ? { name: e.field.name, message } : null
  }
  const find = (name: string) => ordered().find((e) => e.field.name === name)?.field
  function clear(e: Entry) {
    e.token++
    e.status = 'unvalidated'
    e.field.show('')
  }

  return {
    register(field) {
      const e: Entry = { field, status: 'unvalidated', token: 0 }
      entries.add(e)
      return {
        async check(trigger) {
          if (trigger === 'change' && e.status !== 'unvalidated') clear(e)
          await run(e, trigger)
        },
        remove: () => void entries.delete(e),
      }
    },
    async validate(names) {
      const targets = pick(names)
      if (o.validateFirst()) {
        for (const e of targets) {
          const error = await run(e, 'submit')
          if (error) return [error]
        }
        return []
      }
      const errors = await Promise.all(targets.map((e) => run(e, 'submit')))
      return errors.filter((x): x is FormError => !!x)
    },
    reset(names) {
      pick(names).forEach(clear)
    },
    values() {
      const out: Record<string, unknown> = {}
      for (const e of ordered()) out[e.field.name] = e.field.value()
      return out
    },
    status() {
      const out: Record<string, FormFieldStatus> = {}
      for (const e of ordered()) out[e.field.name] = e.status
      return out
    },
    field: find,
    scrollTo(name, block = 'center') {
      const el = find(name)?.el()
      el?.scrollIntoView({ block, behavior: reduced() ? 'auto' : 'smooth' })
    },
  }
}

/** Scrolls to a field and gives it the focus, as after a failed submit. */
export function focusField(field: FormFieldEntry | undefined, block: ScrollLogicalPosition = 'center'): void {
  if (!field) return
  field.el()?.scrollIntoView({ block, behavior: reduced() ? 'auto' : 'smooth' })
  field.focus()
}
