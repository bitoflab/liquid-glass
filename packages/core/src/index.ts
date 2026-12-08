// Framework-free core of Liquid Glass: the WebGL2 engine, the materials,
// anchoring, small DOM helpers and icon data. The styles are in `./style.css`.
// The Vue and React packages build on it.

export {
  attachGlass,
  glassSupported,
  joinGroup,
  wake,
  setGlassSettings,
  onGlassSettings,
  Surface,
  MAX_MEMBERS,
  refreshLive,
  type GlassHandle,
  type GroupOptions,
  type SurfaceOptions,
} from './engine/engine'
export {
  glassSettings,
  parseColor,
  resolveLook,
  type GlassLook,
  type GlassMaterial,
  type GlassOptions,
  type GlassSettings,
  type GlassTail,
  type GlassTheme,
} from './engine/materials'
export { anchor, type AnchorResult, type Placement } from './anchor'
export { capture, focusBack, focusOverlay, holdPageScroll, keysFor, menuKeyNav, scrimDim } from './dom'
export { ICONS, iconAttrs, type IconData } from './icons'
export { morphEnter, morphLeave } from './morph'
export { floats, trackLargeTitle, type LargeTitleState } from './largeTitle'
export { trackScrollDown, trackScrollEdges, type ScrollEdges } from './scroll'
export { COLOR_GRID, opaque, parseCss, sameRgb, spectrumAt, spectrumPos, SPECTRUM_BACKGROUND, toHex, type Rgba } from './color'
export { attachSwipe, type SwipeController, type SwipeOptions, type SwipeSide } from './swipe'
export { attachPull, type PullController, type PullOptions } from './pull'
export { contentBox, trackSelection } from './selection'
export { dayOnly, monthCells, monthNames, sameDay, unitLabel, weekdayNames, weekStart, type CalendarDay } from './calendar'
export { clearMatches, findInText, findRanges, paintMatches, replaceInText, revealRange, type FindOptions, type TextMatch } from './find'
export { pageAt, scrollToPage, trackPages } from './carousel'
export { formatTime } from './media'
export { coverMotion, dragToDismiss, type DragToDismiss } from './cover'
export { isTextEntry, watchFieldFocus, watchKeyboard, type FieldTarget } from './keyboard'
export { COMPASS_NORTH, COMPASS_TICKS, MAP_LABELS, isTurned, nextTracking, type MapControlLabels, type MapTracking } from './map'
export { bindCombobox, resolveInput, suggestionAnchor, syncCombobox, type ComboboxHandlers } from './suggest'
export { viewerGestures, viewerMotion, viewTransformCss, type ViewTransform, type ViewerGestureOptions, type ViewerGestures } from './viewer'
export { holdGesture, sliderDrag, snapValue, stretchOrigin, type HoldGesture, type SliderDrag } from './control'
export { KEYPAD, PASSCODE_LABELS, passcodeKey, shake, type KeypadKey, type PasscodeLabels } from './passcode'
export { attachReorder, type ReorderController, type ReorderOptions } from './reorder'
export { autoGrow, isSendKey } from './composer'
export { NOTIFICATION_LABELS, createFlip, groupNotifications, stackSummary, type Flip, type GlassNotification, type NotificationGroup, type NotificationLabels } from './notifications'
export { scrollStackTo, stackPage, trackStack } from './widget'
export { FOLDER_PAGE, folderMotion, hudTimer, scrollFolderTo, trackFolder } from './home'
export { REACTIONS, REACTION_LABELS, fitReactions, reactionItems, reactionKey, type ReactionItem, type ReactionLabels } from './reactions'
export { loupeGesture, loupePlace, type LoupeGesture, type LoupePlace } from './loupe'
export { formatCountdown } from './activity'
export { filterKey } from './filter'
export { sliderKey } from './range'
export { DOWNLOAD_LABELS, type DownloadLabels, type DownloadState } from './download'
export { matchShortcut, spotlightMatch, spotlightSections, type SpotlightMatchable, type SpotlightSection } from './spotlight'
export { ADDRESS_LABELS, displayHost, type AddressLabels } from './address'
export { scrollState, scrollToFraction, trackScroll, type ScrollState } from './scrollIndicator'
