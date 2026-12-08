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
  chevronUp: line('m6 15 6-6 6 6'),
  minus: line('M5 12h14'),
  plus: line('M12 5v14', 'M5 12h14'),
  check: line('m5 12.5 4.5 4.5L19 7.5'),
  chevronUpDown: line('m8 9.5 4-4 4 4', 'm8 14.5 4 4 4-4'),
  arrowRight: line('M5 12h14', 'm13 6 6 6-6 6'),
  xmark: line('M6 6l12 12', 'M18 6 6 18'),
  eyedropper: line('m14.5 5.5 4 4', 'M16.5 3.5a2.1 2.1 0 0 1 3 3l-2 2-3-3 2-2Z', 'm14.5 7.5-9 9-1.5 3.5 3.5-1.5 9-9'),
  sidebar: line('M5 4.5h14A1.5 1.5 0 0 1 20.5 6v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5Z', 'M9.5 4.5v15', 'M6 8h1', 'M6 11h1'),
  pencil: line('M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z', 'm13.5 6.5 4 4'),
  searchMenu: line('M9.5 16a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z', 'm19 19-4.8-4.8', 'm17.5 9 2 2 2-2'),
  play: { paths: ['M7.5 4.6v14.8a1 1 0 0 0 1.53.85l11.8-7.4a1 1 0 0 0 0-1.7L9.03 3.75A1 1 0 0 0 7.5 4.6Z'], stroke: false },
  pause: { paths: ['M7 4h2.5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z', 'M14.5 4H17a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-2.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z'], stroke: false },
  skipBack: line('M4 12a8 8 0 1 0 2.6-5.9', 'M4 4v4.5h4.5'),
  skipForward: line('M20 12a8 8 0 1 1-2.6-5.9', 'M20 4v4.5h-4.5'),
  speaker: line('M4 9.5h3l5-4v13l-5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z', 'M15.5 9.5a3.5 3.5 0 0 1 0 5', 'M18 7a7 7 0 0 1 0 10'),
  speakerOff: line('M4 9.5h3l5-4v13l-5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z', 'm16 10 4 4', 'm20 10-4 4'),
  expand: line('M14 4h6v6', 'M10 20H4v-6', 'm20 4-6 6', 'm4 20 6-6'),
  collapse: line('M4 14h6v6', 'M20 10h-6V4', 'm10 14-6 6', 'm14 10 6-6'),
  location: line('M20 4 3.9 10.5a.6.6 0 0 0 .07 1.14l6.63 1.76 1.76 6.63a.6.6 0 0 0 1.14.07Z'),
  locationFill: { paths: ['M20.6 3.4a.8.8 0 0 0-.9-.15L3.6 9.8a1.4 1.4 0 0 0 .17 2.65l6.1 1.62 1.62 6.1a1.4 1.4 0 0 0 2.65.17l6.55-16.1a.8.8 0 0 0-.1-.84Z'], stroke: false },
  locationNorth: { paths: ['M12.9 2.6a1 1 0 0 0-1.8 0L4.6 19.4a1 1 0 0 0 1.42 1.24L12 17.2l5.98 3.44a1 1 0 0 0 1.42-1.24Z'], stroke: false },
  share: line('M12 15V3.5M8 7.5l4-4 4 4', 'M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1'),
  trash: line('M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13'),
  heart: { paths: ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z'], stroke: false },
  mail: line('M3.5 6h17v12h-17z', 'm4 7 8 6 8-6'),
  copy: line('M8 8h11v12H8z', 'M16 8V4H5v12h3'),
  bell: line('M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15z', 'M10 20.5a2 2 0 0 0 4 0'),
  file: line('M6 3h8l4 4v14H6z', 'M14 3v4h4'),
  photo: line('M4 5h16v14H4z', 'm4 16 5-5 4 4 2.5-2.5L20 17', 'M15.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z'),
  books: line('M5 4h3v16H5zM10 4h3v16h-3z', 'm15.5 5 3-.8 3.2 15-3 .8z'),
  more: line('M5.5 12h.01M12 12h.01M18.5 12h.01'),
  wifi: line('M2.5 9a14 14 0 0 1 19 0', 'M5.5 12.5a9.5 9.5 0 0 1 13 0', 'M8.6 16a5 5 0 0 1 6.8 0', 'M12 19.5h.01'),
  moon: line('M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z'),
  camera: line('M4 8.5h3.2L9 6h6l1.8 2.5H20V19H4z', 'M12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z'),
  sun: line('M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'),
  grid: line('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  gear: line('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1'),
  bluetooth: line('m7 7 10 10-5 4V3l5 4L7 17'),
  radio: line('M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z', 'M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7', 'M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8'),
  home: line('M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z'),
  back: line('m15 18-6-6 6-6'),
  list: line('M9 6.5h11M9 12h11M9 17.5h11', 'M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01'),
  arrowUp: line('M12 19.5V5', 'm5.5 11 6.5-6.5 6.5 6.5'),
  reorder: line('M3.5 7.5h17M3.5 12h17M3.5 16.5h17'),
  reload: line('M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4v4.5H15'),
  pageMenu: line('M6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5Z', 'M8 9h8M8 12h8M8 15h5'),
  faceSmile: line('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M8.5 14.5a4.5 4.5 0 0 0 7 0', 'M9 9.5h.01M15 9.5h.01'),
  flag: { paths: ['M4.5 3h1.7v18H4.5z', 'M6.2 4H18l-2.6 4.5L18 13H6.2z'], stroke: false },
  reply: line('M10 5 4 11l6 6', 'M4 11h9a7 7 0 0 1 7 7v1'),
  forward: line('m14 5 6 6-6 6', 'M20 11h-9a7 7 0 0 0-7 7v1'),
  archive: line('M3.5 4.5h17v4h-17z', 'M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5', 'M10 12.5h4'),
  mapPin: line('M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z', 'M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z'),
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
