import { useRef } from 'react'
import type { FormRule, Placement } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../form'
import { useControllable } from '../hooks'
import { IconChevronUpDown } from '../icons'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassMenu, type MenuItem } from './GlassMenu'

export type SelectOption = string | number | { label: string; value: string | number; disabled?: boolean }

export interface GlassSelectProps<T extends string | number = string | number> {
  options: SelectOption[]
  value?: T
  defaultValue?: T
  onChange?: (value: T) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Shown while nothing is chosen. */
  placeholder?: string
  size?: 'sm' | 'md' | 'lg'
  placement?: Placement
  /** Accessible name of the menu. */
  label?: string
  disabled?: boolean
  /** The key of the value in a GlassForm. */
  name?: string
  /** The rules that a GlassForm checks. */
  rules?: FormRule[]
  className?: string
}

/**
 * A button that shows the chosen value and opens a menu of the others, as the
 * iOS menu Picker. For a wheel, use GlassPicker.
 */
export function GlassSelect<T extends string | number = string | number>({
  options,
  value,
  defaultValue,
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
  placeholder = 'Select',
  size = 'md',
  placement = 'auto',
  label,
  disabled = false,
  name,
  rules,
  className,
}: GlassSelectProps<T>) {
  const [current, setCurrent] = useControllable<T | undefined>(value, defaultValue, onChange as ((v: T | undefined) => void) | undefined)
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const shown = isOpen && !disabled
  const btn = useRef<HTMLElement | null>(null)
  const field = useFormField({ name, rules, value: current, el: () => btn.current, focus: () => btn.current?.focus({ preventScroll: true }) })

  const list = options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o, disabled: false }))
  const chosen = list.find((o) => o.value === current)
  // The item value is the option index: option values may be numbers.
  const items: MenuItem[] = list.map((o, i) => ({ label: o.label, value: String(i), disabled: o.disabled, checked: o.value === current }))

  return (
    <GlassMenu
      items={items}
      open={shown}
      onOpenChange={(v) => setOpen(v && !disabled)}
      placement={placement}
      label={label}
      onSelect={(item) => {
        const o = list[Number(item.value)]
        if (o) setCurrent(o.value as T)
      }}
      trigger={
        <GlassButton
          ref={btn}
          {...field.aria}
          className={cx('lg-select', !chosen && 'is-empty', className)}
          size={size}
          disabled={disabled}
          aria-haspopup="menu"
          aria-expanded={shown}
          // The focus goes into the open menu: that is not a blur of the field.
          onBlur={() => !shown && field.blur()}
        >
          <span className="lg-select__value">{chosen?.label ?? placeholder}</span>
          <IconChevronUpDown className="lg-select__chevron" />
        </GlassButton>
      }
    />
  )
}
