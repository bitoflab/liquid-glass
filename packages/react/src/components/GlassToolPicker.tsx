import { useEffect, useRef, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'
import { COLOR_TOOLS, DRAWING_TOOLS, TOOL_PICKER_LABELS, TOOL_SHAPES, filterKey, type DrawingTool, type Placement, type ToolPickerLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass } from '../hooks'
import { IconRedo, IconUndo } from '../icons'
import { cx } from '../util'
import { GlassColorPicker } from './GlassColorPicker'
import { GlassPopover } from './GlassPopover'

export interface GlassToolPickerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange' | 'color' | 'defaultChecked'> {
  /** The selected tool. */
  value?: DrawingTool
  defaultValue?: DrawingTool
  onChange?: (tool: DrawingTool) => void
  /** The colour of the pen, the marker and the pencil. */
  color?: string
  defaultColor?: string
  onColorChange?: (color: string) => void
  /** The options popover is open. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The tools on the bar, left to right. */
  tools?: DrawingTool[]
  /** Turns Undo on. */
  canUndo?: boolean
  /** Turns Redo on. */
  canRedo?: boolean
  /** Shows the colour well. */
  colors?: boolean
  /** Where the options popover opens. */
  placement?: Placement
  labels?: Partial<ToolPickerLabels>
  /** The content of the options popover. A function gets the selected tool. */
  options?: ReactNode | ((tool: DrawingTool) => ReactNode)
  /** A press on the selected tool. */
  onOptions?: (tool: DrawingTool) => void
  onUndo?: () => void
  onRedo?: () => void
}

/**
 * The PencilKit tool palette: undo and redo, the drawing tools and a colour
 * well, on a glass bar. The selected tool rises. A press on the selected tool
 * fires `onOptions`, and opens `options` in a popover.
 */
export function GlassToolPicker({
  value,
  defaultValue = 'pen',
  onChange,
  color: colorProp,
  defaultColor = '#000000',
  onColorChange,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  tools = DRAWING_TOOLS,
  canUndo = true,
  canRedo = true,
  colors = true,
  placement = 'auto',
  labels,
  options,
  onOptions,
  onUndo,
  onRedo,
  className,
  ...rest
}: GlassToolPickerProps) {
  const [tool, setTool] = useControllable(value, defaultValue, onChange)
  const [color, setColor] = useControllable(colorProp, defaultColor, onColorChange)
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange)
  const text: ToolPickerLabels = { ...TOOL_PICKER_LABELS, ...labels }
  const glass = useGlass({ material: 'regular' })
  const toolEls = useRef<(HTMLButtonElement | null)[]>([])
  const active = tools.indexOf(tool)
  const hasOptions = options !== undefined && options !== null

  const closedAt = useRef(0)
  const wasOpen = useRef(open)
  useEffect(() => {
    if (wasOpen.current && !open) {
      closedAt.current = performance.now()
      // Escape leaves the focus nowhere: give it back to the tool.
      if (document.activeElement === document.body) toolEls.current[active]?.focus({ preventScroll: true })
    }
    wasOpen.current = open
  }, [open])
  const firstTool = useRef(true)
  useEffect(() => {
    if (firstTool.current) firstTool.current = false
    else setOpen(false)
  }, [tool])

  function press(t: DrawingTool) {
    if (t !== tool) {
      setTool(t)
      return
    }
    if (open) {
      setOpen(false)
      return
    }
    // This press closed the popover from outside: keep it closed.
    if (performance.now() - closedAt.current < 400) return
    onOptions?.(t)
    if (hasOptions) setOpen(true)
  }
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const els = toolEls.current.slice(0, tools.length).filter(Boolean) as HTMLElement[]
    const i = filterKey(els, active, e.key, getComputedStyle(e.currentTarget).direction === 'rtl')
    if (i < 0) return
    e.preventDefault()
    setTool(tools[i])
    els[i]?.focus({ preventScroll: true })
  }

  return (
    <div {...rest} ref={glass} className={cx('lg-glass lg-toolpicker', className)} role="toolbar" aria-label={text.tools}>
      <div className="lg-toolpicker__history">
        <button type="button" className="lg-toolpicker__icon" aria-label={text.undo} disabled={!canUndo} onClick={() => onUndo?.()}>
          <IconUndo />
        </button>
        <button type="button" className="lg-toolpicker__icon" aria-label={text.redo} disabled={!canRedo} onClick={() => onRedo?.()}>
          <IconRedo />
        </button>
      </div>
      <div className="lg-toolpicker__tools" role="radiogroup" aria-label={text.tools} style={{ '--lg-tool-i': active, '--lg-tool-color': color } as CSSProperties} onKeyDown={onKey}>
        {tools.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              toolEls.current[i] = el
            }}
            type="button"
            role="radio"
            className={cx('lg-toolpicker__tool', i === active && 'is-active', COLOR_TOOLS.includes(t) && 'has-color')}
            aria-checked={i === active}
            aria-label={text[t]}
            aria-haspopup={i === active && hasOptions ? 'dialog' : undefined}
            tabIndex={i === active || (active < 0 && i === 0) ? 0 : -1}
            onClick={() => press(t)}
          >
            <svg className="lg-toolpicker__art" viewBox="0 0 30 72" aria-hidden="true">
              {TOOL_SHAPES[t].map((s, k) => (
                <path key={k} className={`lg-toolpicker__${s.part}`} d={s.d} />
              ))}
            </svg>
          </button>
        ))}
        {hasOptions && (
          <GlassPopover open={open} onOpenChange={setOpen} placement={placement} label={text.options} trigger={<span className="lg-toolpicker__anchor" />}>
            {typeof options === 'function' ? options(tool) : options}
          </GlassPopover>
        )}
      </div>
      {colors && <GlassColorPicker value={color} onChange={setColor} className="lg-toolpicker__well" label={text.color} />}
    </div>
  )
}
