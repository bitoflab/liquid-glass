/** PencilKit tool picker: the tools, their drawings and the labels. */

/** A tool of the tool picker. */
export type DrawingTool = 'pen' | 'marker' | 'pencil' | 'eraser' | 'lasso' | 'ruler'

/** The tools of the PencilKit palette, left to right. */
export const DRAWING_TOOLS: DrawingTool[] = ['pen', 'marker', 'pencil', 'eraser', 'lasso', 'ruler']

/**
 * One shape of a tool drawing. `part` sets the paint: `body` is the white
 * barrel, `wood` the bare wood of the pencil, `tip` a grey tip, `color` the
 * current colour, `line` and `dash` are strokes.
 */
export interface ToolShape {
  d: string
  part: 'body' | 'wood' | 'tip' | 'color' | 'line' | 'dash'
}

/** The drawing of each tool on a 30 × 72 grid. The barrel runs off the bottom edge. */
export const TOOL_SHAPES: Record<DrawingTool, ToolShape[]> = {
  pen: [
    { d: 'M5 34 12.5 12h5L25 34v38H5Z', part: 'body' },
    { d: 'm12.5 12 2.5-8 2.5 8Z', part: 'color' },
    { d: 'M5 44h20v5H5Z', part: 'color' },
  ],
  marker: [
    { d: 'm5 34 4-16h12l4 16v38H5Z', part: 'body' },
    { d: 'm10 18 1-10 9 3v7Z', part: 'color' },
    { d: 'M5 44h20v5H5Z', part: 'color' },
  ],
  pencil: [
    { d: 'M5 34h20v38H5Z', part: 'body' },
    { d: 'M5 34 15 6l10 28Z', part: 'wood' },
    { d: 'M12.1 14 15 6l2.9 8Z', part: 'color' },
    { d: 'M5 44h20v5H5Z', part: 'color' },
  ],
  eraser: [
    { d: 'M5 72V20a10 10 0 0 1 20 0v52Z', part: 'body' },
    { d: 'M5 30V20a10 10 0 0 1 20 0v10Z', part: 'tip' },
  ],
  lasso: [
    { d: 'M5 34 12.5 14h5L25 34v38H5Z', part: 'body' },
    { d: 'm13 14 2-5 2 5Z', part: 'tip' },
    { d: 'M15 9c-5 0-7.5-2-7.5-4s3-3.5 7.5-3.5 7.5 1.5 7.5 3.5S20 9 15 9', part: 'dash' },
  ],
  ruler: [
    { d: 'M4 72V22L26 8v64Z', part: 'body' },
    { d: 'M4 30h6M4 37h4M4 44h6M4 51h4M4 58h6M4 65h4', part: 'line' },
  ],
}

/** The tools that draw in the current colour. Their drawings show it. */
export const COLOR_TOOLS: DrawingTool[] = ['pen', 'marker', 'pencil']

/** The texts of the tool picker. Replace them to translate it. */
export interface ToolPickerLabels {
  tools: string
  undo: string
  redo: string
  color: string
  options: string
  pen: string
  marker: string
  pencil: string
  eraser: string
  lasso: string
  ruler: string
}

export const TOOL_PICKER_LABELS: ToolPickerLabels = {
  tools: 'Drawing Tools',
  undo: 'Undo',
  redo: 'Redo',
  color: 'Colour',
  options: 'Tool Options',
  pen: 'Pen',
  marker: 'Marker',
  pencil: 'Pencil',
  eraser: 'Eraser',
  lasso: 'Lasso',
  ruler: 'Ruler',
}

