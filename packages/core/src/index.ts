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
export { capture, holdPageScroll, scrimDim } from './dom'
export { ICONS, iconAttrs, type IconData } from './icons'
export { morphEnter, morphLeave } from './morph'
export { floats, trackLargeTitle, type LargeTitleState } from './largeTitle'
export { trackScrollDown, trackScrollEdges, type ScrollEdges } from './scroll'
export { COLOR_GRID, opaque, parseCss, sameRgb, spectrumAt, spectrumPos, SPECTRUM_BACKGROUND, toHex, type Rgba } from './color'
export { attachSwipe, type SwipeController, type SwipeOptions, type SwipeSide } from './swipe'
export { attachPull, type PullController, type PullOptions } from './pull'
export { contentBox, trackSelection } from './selection'
