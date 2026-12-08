import type { CSSProperties } from 'react'
import { ICONS, iconAttrs, type IconData } from '@bitoflab/liquid-glass-core'

/** DOM attribute names to React prop names (stroke-width → strokeWidth). */
function reactAttrs(data: IconData) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(iconAttrs(data))) out[k.startsWith('aria-') ? k : k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())] = v
  return out
}

function icon(data: IconData) {
  const attrs = reactAttrs(data)
  return function Icon({ className, style }: { className?: string; style?: CSSProperties }) {
    return (
      <svg {...attrs} className={className} style={style}>
        {data.paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    )
  }
}

export const IconSearch = icon(ICONS.search)
export const IconClear = icon(ICONS.clear)
export const IconChevronLeft = icon(ICONS.chevronLeft)
export const IconChevronRight = icon(ICONS.chevronRight)
export const IconChevronDown = icon(ICONS.chevronDown)
export const IconMinus = icon(ICONS.minus)
export const IconPlus = icon(ICONS.plus)
export const IconCheck = icon(ICONS.check)
export const IconChevronUpDown = icon(ICONS.chevronUpDown)
export const IconArrowRight = icon(ICONS.arrowRight)
export const IconXmark = icon(ICONS.xmark)
export const IconEyedropper = icon(ICONS.eyedropper)
export const IconSidebar = icon(ICONS.sidebar)
export const IconChevronUp = icon(ICONS.chevronUp)
export const IconPencil = icon(ICONS.pencil)
export const IconSearchMenu = icon(ICONS.searchMenu)
export const IconPlay = icon(ICONS.play)
export const IconPause = icon(ICONS.pause)
export const IconSkipBack = icon(ICONS.skipBack)
export const IconSkipForward = icon(ICONS.skipForward)
export const IconSpeaker = icon(ICONS.speaker)
export const IconSpeakerOff = icon(ICONS.speakerOff)
export const IconExpand = icon(ICONS.expand)
export const IconCollapse = icon(ICONS.collapse)
export const IconLocation = icon(ICONS.location)
export const IconLocationFill = icon(ICONS.locationFill)
export const IconLocationNorth = icon(ICONS.locationNorth)
export const IconShare = icon(ICONS.share)
export const IconTrash = icon(ICONS.trash)
export const IconHeart = icon(ICONS.heart)
export const IconMail = icon(ICONS.mail)
export const IconCopy = icon(ICONS.copy)
export const IconBell = icon(ICONS.bell)
export const IconFile = icon(ICONS.file)
export const IconPhoto = icon(ICONS.photo)
export const IconBooks = icon(ICONS.books)
export const IconMore = icon(ICONS.more)
export const IconWifi = icon(ICONS.wifi)
export const IconMoon = icon(ICONS.moon)
export const IconCamera = icon(ICONS.camera)
export const IconSun = icon(ICONS.sun)
export const IconGrid = icon(ICONS.grid)
export const IconGear = icon(ICONS.gear)
export const IconBluetooth = icon(ICONS.bluetooth)
export const IconRadio = icon(ICONS.radio)
export const IconHome = icon(ICONS.home)
export const IconBack = icon(ICONS.back)
export const IconList = icon(ICONS.list)
export const IconReorder = icon(ICONS.reorder)
export const IconArrowUp = icon(ICONS.arrowUp)
export const IconFaceSmile = icon(ICONS.faceSmile)
export const IconReload = icon(ICONS.reload)
export const IconPageMenu = icon(ICONS.pageMenu)
export const IconFlag = icon(ICONS.flag)
export const IconReply = icon(ICONS.reply)
export const IconForward = icon(ICONS.forward)
export const IconArchive = icon(ICONS.archive)
export const IconMapPin = icon(ICONS.mapPin)
