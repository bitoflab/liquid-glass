/**
 * Icon shapes on a 24 × 24 grid, shared by the Vue and React packages.
 * `stroke: false` means the paths are filled.
 */
export interface IconData {
  paths: string[]
  stroke: boolean
}

const line = (...paths: string[]): IconData => ({ paths, stroke: true })

export const ICONS = {
  search: line('M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z', 'm21 21-5.2-5.2'),
  clear: {
    paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm3.54 12.12-1.42 1.42L12 13.41l-2.12 2.13-1.42-1.42L10.59 12 8.46 9.88l1.42-1.42L12 10.59l2.12-2.13 1.42 1.42L13.41 12l2.13 2.12Z'],
    stroke: false,
  },
  chevronLeft: line('m15 18-6-6 6-6'),
  chevronRight: line('m9 18 6-6-6-6'),
  chevronDown: line('m6 9 6 6 6-6'),
  minus: line('M5 12h14'),
  plus: line('M12 5v14', 'M5 12h14'),
  check: line('m5 12.5 4.5 4.5L19 7.5'),
  chevronUpDown: line('m8 9.5 4-4 4 4', 'm8 14.5 4 4 4-4'),
  arrowRight: line('M5 12h14', 'm13 6 6 6-6 6'),
  xmark: line('M6 6l12 12', 'M18 6 6 18'),
  eyedropper: line('m14.5 5.5 4 4', 'M16.5 3.5a2.1 2.1 0 0 1 3 3l-2 2-3-3 2-2Z', 'm14.5 7.5-9 9-1.5 3.5 3.5-1.5 9-9'),
  sidebar: line('M5 4.5h14A1.5 1.5 0 0 1 20.5 6v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5Z', 'M9.5 4.5v15', 'M6 8h1', 'M6 11h1'),
} satisfies Record<string, IconData>

/** SVG attributes for an icon, in DOM spelling. */
export function iconAttrs(icon: IconData) {
  return {
    viewBox: '0 0 24 24',
    width: '1em',
    height: '1em',
    fill: icon.stroke ? 'none' : 'currentColor',
    stroke: icon.stroke ? 'currentColor' : 'none',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  } as const
}
