import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ChangeEvent, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import {
  capture,
  COLOR_GRID,
  opaque,
  parseCss,
  sameRgb,
  spectrumAt,
  spectrumPos,
  SPECTRUM_BACKGROUND,
  toHex,
  type Placement,
  type Rgba,
} from '@bitoflab/liquid-glass-core'
import { GlassButton } from './GlassButton'
import { GlassPopover } from './GlassPopover'
import { GlassSegmented } from './GlassSegmented'
import { useControllable } from '../hooks'
import { IconEyedropper, IconPlus, IconXmark } from '../icons'
import { cx } from '../util'

type Mode = 'grid' | 'spectrum' | 'sliders'

export interface GlassColorPickerProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'defaultValue' | 'onChange'> {
  /** A CSS colour. */
  value?: string
  defaultValue?: string
  /** Gets `#rrggbb`, or `#rrggbbaa` when the colour is not opaque. */
  onChange?: (value: string) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The picker's title and the well's accessible name. */
  label?: string
  /** Shows the opacity slider. Without it the colour is always opaque. */
  supportsOpacity?: boolean
  /** The colours in the swatch row. The + button adds the current colour. */
  swatches?: string[]
  onSwatchesChange?: (swatches: string[]) => void
  placement?: Placement
  disabled?: boolean
}

const DEFAULT_SWATCHES = ['#000000', '#0a60ff', '#34c759', '#ffcc00', '#ff3b30']
const MODES = [
  { label: 'Grid', value: 'grid' },
  { label: 'Spectrum', value: 'spectrum' },
  { label: 'Sliders', value: 'sliders' },
]
const COLS = COLOR_GRID[0].length
const ROWS = COLOR_GRID.length
const CHANNELS = ['r', 'g', 'b'] as const
const CHANNEL_NAMES = { r: 'Red', g: 'Green', b: 'Blue' }
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 }

type EyeDropperCtor = new () => { open(): Promise<{ sRGBHex: string }> }

/**
 * A colour well that opens the iOS colour picker: a grid, a spectrum and
 * RGB sliders, an opacity slider and a row of swatches. The eyedropper shows
 * in browsers that have the EyeDropper API. Other props go to the well button.
 */
export function GlassColorPicker({
  value,
  defaultValue = '#0a84ff',
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
  label = 'Colour',
  supportsOpacity = true,
  swatches = DEFAULT_SWATCHES,
  onSwatchesChange,
  placement = 'auto',
  disabled = false,
  className,
  style,
  ...rest
}: GlassColorPickerProps) {
  const [css, setCss] = useControllable(value, defaultValue, onChange)
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [mode, setMode] = useState<Mode>('grid')

  const color = useMemo(() => parseCss(css) ?? BLACK, [css])
  const hex = toHex(opaque(color))
  const set = (c: Rgba) => setCss(toHex(supportsOpacity ? c : opaque(c)))
  /** A new colour from the grid, spectrum or sliders keeps the opacity. */
  const setRgb = (c: Rgba) => set({ ...c, a: color.a })

  // Grid
  const cells = useMemo(() => COLOR_GRID.map((row) => row.map((c) => parseCss(c) ?? BLACK)), [])
  let gridPos: { x: number; y: number } | null = null
  for (let y = 0; y < ROWS && !gridPos; y++) for (let x = 0; x < COLS; x++) if (sameRgb(cells[y][x], color)) gridPos = { x, y }
  function pickGrid(e: PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.min(COLS - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * COLS)))
    const y = Math.min(ROWS - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * ROWS)))
    setRgb(cells[y][x])
  }
  function gridKey(e: KeyboardEvent) {
    const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    if (!(e.key in d)) return
    e.preventDefault()
    const p = gridPos ?? { x: 0, y: 0 }
    setRgb(cells[Math.min(ROWS - 1, Math.max(0, p.y + d[e.key][1]))][Math.min(COLS - 1, Math.max(0, p.x + d[e.key][0]))])
  }

  // Spectrum: the thumb stays where it was put, also when the colour rounds.
  const [spot, setSpot] = useState(() => spectrumPos(color))
  useEffect(() => {
    setSpot((s) => (sameRgb(spectrumAt(s.x, s.y), color) ? s : spectrumPos(color)))
  }, [color])
  function pickSpectrum(e: PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    setSpot({ x, y })
    setRgb(spectrumAt(x, y))
  }
  function spectrumKey(e: KeyboardEvent) {
    const d: Record<string, [number, number]> = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }
    if (!(e.key in d)) return
    e.preventDefault()
    const x = Math.min(1, Math.max(0, spot.x + d[e.key][0]))
    const y = (spot.y + d[e.key][1] + 1) % 1
    setSpot({ x, y })
    setRgb(spectrumAt(x, y))
  }

  const dragging = useRef(false)
  const drag = (pick: (e: PointerEvent<HTMLElement>) => void) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      capture(e)
      dragging.current = true
      pick(e)
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (dragging.current) pick(e)
    },
    onPointerUp: () => (dragging.current = false),
    onPointerCancel: () => (dragging.current = false),
  })

  // Sliders
  const channelTrack = (k: 'r' | 'g' | 'b') => {
    const c = opaque(color)
    return `linear-gradient(to right, ${toHex({ ...c, [k]: 0 })}, ${toHex({ ...c, [k]: 255 })})`
  }
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  function commitHex() {
    if (hexDraft === null) return
    const v = hexDraft.trim()
    const c = parseCss(v.startsWith('#') ? v : `#${v}`)
    if (c) setRgb(c)
    setHexDraft(null)
  }

  // Opacity
  const percent = Math.round(color.a * 100)

  // Swatches
  const [saved, setSaved] = useState(swatches)
  const swatchKey = swatches.join()
  useEffect(() => setSaved(swatches), [swatchKey])
  function addSwatch() {
    const v = toHex(color)
    if (saved.includes(v)) return
    const next = [...saved, v]
    setSaved(next)
    onSwatchesChange?.(next)
  }

  // Eyedropper, where the browser has one.
  const [dropper, setDropper] = useState<EyeDropperCtor | null>(null)
  useEffect(() => setDropper(() => (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper ?? null), [])
  async function sample() {
    if (!dropper) return
    try {
      const { sRGBHex } = await new dropper().open()
      const c = parseCss(sRGBHex)
      if (c) setRgb(c)
    } catch {
      /* cancelled */
    }
  }

  const well = (
    <button
      {...rest}
      type="button"
      className={cx('lg-colorwell', className)}
      style={{ ...style, '--lg-color': css } as CSSProperties}
      disabled={disabled}
      aria-label={`${label}: ${toHex(color)}`}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
    >
      <span className="lg-colorwell__swatch" />
    </button>
  )

  return (
    <GlassPopover trigger={well} open={isOpen} onOpenChange={setOpen} placement={placement} label={label}>
      <div className="lg-colorpicker" style={{ '--lg-color': toHex(color), '--lg-color-opaque': hex } as CSSProperties}>
        <div className="lg-colorpicker__header">
          <GlassButton shape="circle" size="sm" label="Close" onClick={() => setOpen(false)}>
            <IconXmark />
          </GlassButton>
          <span className="lg-colorpicker__title">{label}</span>
          {dropper ? (
            <GlassButton shape="circle" size="sm" label="Pick a colour from the screen" onClick={sample}>
              <IconEyedropper />
            </GlassButton>
          ) : (
            <span className="lg-colorpicker__spacer" />
          )}
        </div>

        <GlassSegmented value={mode} onChange={(v) => setMode(v as Mode)} options={MODES} label="Picker mode" className="lg-colorpicker__modes" />

        {mode === 'grid' && (
          <div className="lg-colorpicker__grid" role="group" tabIndex={0} aria-label={`Colour grid, ${hex}`} {...drag(pickGrid)} onKeyDown={gridKey}>
            {COLOR_GRID.map((row, y) => row.map((c, x) => <span key={`${y}-${x}`} className="lg-colorpicker__cell" style={{ background: c }} />))}
            {gridPos && (
              <span
                className="lg-colorpicker__cell-ring"
                style={{ left: `${(gridPos.x / COLS) * 100}%`, top: `${(gridPos.y / ROWS) * 100}%`, width: `${100 / COLS}%`, height: `${100 / ROWS}%` }}
              />
            )}
          </div>
        )}

        {mode === 'spectrum' && (
          <div
            className="lg-colorpicker__spectrum"
            style={{ background: SPECTRUM_BACKGROUND }}
            role="group"
            tabIndex={0}
            aria-label={`Colour spectrum, ${hex}`}
            {...drag(pickSpectrum)}
            onKeyDown={spectrumKey}
          >
            <span className="lg-colorpicker__thumb" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }} />
          </div>
        )}

        {mode === 'sliders' && (
          <div className="lg-colorpicker__sliders">
            {CHANNELS.map((k) => (
              <label key={k} className="lg-colorpicker__field">
                <span className="lg-colorpicker__caption">{CHANNEL_NAMES[k]}</span>
                <span className="lg-colorpicker__row">
                  <input
                    type="range"
                    className="lg-colorpicker__range"
                    min={0}
                    max={255}
                    step={1}
                    value={Math.round(color[k])}
                    style={{ '--lg-track': channelTrack(k) } as CSSProperties}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setRgb({ ...color, [k]: +e.target.value })}
                  />
                  <span className="lg-colorpicker__number">{Math.round(color[k])}</span>
                </span>
              </label>
            ))}
            <label className="lg-colorpicker__hex">
              <span>Hex Colour #</span>
              <input
                className="lg-colorpicker__number lg-colorpicker__hex-input"
                value={hexDraft ?? hex.slice(1).toUpperCase()}
                maxLength={7}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => setHexDraft(e.target.value)}
                onBlur={commitHex}
                onKeyDown={(e) => e.key === 'Enter' && commitHex()}
              />
            </label>
          </div>
        )}

        {supportsOpacity && (
          <label className="lg-colorpicker__field">
            <span className="lg-colorpicker__caption">Opacity</span>
            <span className="lg-colorpicker__row">
              <input
                type="range"
                className="lg-colorpicker__range lg-colorpicker__range--alpha"
                min={0}
                max={100}
                step={1}
                value={percent}
                aria-valuetext={`${percent}%`}
                onChange={(e) => set({ ...color, a: +e.target.value / 100 })}
              />
              <span className="lg-colorpicker__number">{percent}%</span>
            </span>
          </label>
        )}

        <div className="lg-colorpicker__swatches">
          <span className="lg-colorpicker__current" aria-hidden="true" />
          <div className="lg-colorpicker__saved" role="group" aria-label="Swatches">
            {saved.map((s) => {
              const c = parseCss(s)
              return (
                <button
                  key={s}
                  type="button"
                  className={cx('lg-colorpicker__swatch', !!c && sameRgb(c, color) && c.a === color.a && 'is-selected')}
                  style={{ '--lg-swatch': s } as CSSProperties}
                  aria-label={s}
                  onClick={() => c && set(supportsOpacity ? c : opaque(c))}
                />
              )
            })}
            <button type="button" className="lg-colorpicker__add" aria-label="Add the colour to the swatches" onClick={addSwatch}>
              <IconPlus />
            </button>
          </div>
        </div>
      </div>
    </GlassPopover>
  )
}
