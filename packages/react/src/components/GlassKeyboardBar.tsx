import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { watchFieldFocus, watchKeyboard, type FieldTarget } from '@bitoflab/liquid-glass-core'
import { useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassButtonGroup } from './GlassButtonGroup'

export interface GlassKeyboardBarProps {
  /** The fields that show the bar: a CSS selector, an element (a field or a container). Default: all text fields. */
  target?: FieldTarget
  /** The text of the trailing button. An empty string removes the button. */
  doneLabel?: string
  /** The accessible name of the bar. */
  label?: string
  /** The Done button was pressed. The field has lost focus. */
  onDone?: (field: HTMLElement) => void
  /** Content in place of the Done capsule. */
  trailing?: ReactNode
  className?: string
  /** `GlassButton`s in the leading capsule. */
  children?: ReactNode
}

/**
 * Glass capsules on top of the on-screen keyboard while a text field has focus,
 * as `ToolbarItemGroup(placement: .keyboard)` in SwiftUI.
 * The bar follows the keyboard through the visual viewport. Without a keyboard
 * (a desktop browser) it sits at the bottom of the surface.
 * A press on the bar does not take focus from the field, so the keyboard stays up.
 */
export function GlassKeyboardBar({ target, doneLabel = 'Done', label = 'Keyboard toolbar', onDone, trailing, className, children }: GlassKeyboardBarProps) {
  /** The field that has focus, or null. The bar shows while it is set. */
  const [field, setField] = useState<HTMLElement | null>(null)
  const [inset, setInset] = useState(0)
  const bar = useRef<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(!!field, 'lg-kbbar')
  const refs = useMergeRefs<HTMLDivElement>(bar, p.ref)

  const targetRef = useRef(target)
  targetRef.current = target
  useEffect(() => watchFieldFocus(() => targetRef.current, () => bar.current, setField), [])
  // Measure the keyboard only while the bar shows. The bar's parent is the overlay layer.
  useEffect(() => {
    const layer = bar.current?.parentElement
    if (!field || !layer) return
    return watchKeyboard(layer, setInset)
  }, [field])

  function done() {
    if (!field) return
    field.blur()
    onDone?.(field)
  }

  return (
    <Layer className="lg-layer--passive lg-kbbar-layer">
      {p.mounted && (
        <div
          ref={refs}
          className={cx('lg-kbbar', p.className, className)}
          role="toolbar"
          aria-label={label}
          style={{ '--lg-kb-inset': `${inset}px` } as CSSProperties}
          onMouseDown={(e) => e.preventDefault()}
        >
          {children != null && children !== false && <GlassButtonGroup className="lg-kbbar__group">{children}</GlassButtonGroup>}
          <span className="lg-kbbar__spacer" />
          {trailing ??
            (doneLabel && (
              <GlassButtonGroup className="lg-kbbar__group">
                <GlassButton className="lg-kbbar__done" onClick={done}>
                  {doneLabel}
                </GlassButton>
              </GlassButtonGroup>
            ))}
        </div>
      )}
    </Layer>
  )
}
