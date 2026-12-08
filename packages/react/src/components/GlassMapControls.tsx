import { COMPASS_NORTH, COMPASS_TICKS, MAP_LABELS, isTurned, nextTracking, type MapControlLabels, type MapTracking } from '@bitoflab/liquid-glass-core'
import { useControllable } from '../hooks'
import { IconLocation, IconLocationFill, IconLocationNorth, IconMinus, IconPlus } from '../icons'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassButtonGroup } from './GlassButtonGroup'

export interface GlassMapControlsProps {
  /** Show the user location button. */
  location?: boolean
  /** Show the 3D / 2D toggle. */
  pitchToggle?: boolean
  /** Show the zoom buttons. */
  zoom?: boolean
  /** `auto`: show the compass only while the map is turned away from north. */
  compass?: 'auto' | 'always' | 'never'
  /** The corner at the trailing edge. */
  placement?: 'top' | 'bottom'
  labels?: Partial<MapControlLabels>
  /** The map heading in degrees, clockwise from north. A press on the compass sets it to 0. */
  heading?: number
  defaultHeading?: number
  onHeadingChange?: (heading: number) => void
  /** A press on the location button goes to `follow`, then between `follow` and `heading`. */
  tracking?: MapTracking
  defaultTracking?: MapTracking
  onTrackingChange?: (tracking: MapTracking) => void
  /** True for the 3D (pitched) map. */
  pitch?: boolean
  defaultPitch?: boolean
  onPitchChange?: (pitch: boolean) => void
  onZoomIn?: () => void
  onZoomOut?: () => void
  className?: string
}

/**
 * Glass map controls in a column at the trailing edge of a map, as `.mapControls` in SwiftUI:
 * the user location button, the 3D / 2D toggle, zoom buttons and the compass.
 * The component draws only the controls. Connect the values to your map library.
 * Put it in the positioned parent of the map, inside a `GlassSurface`.
 */
export function GlassMapControls({
  location = true,
  pitchToggle = true,
  zoom = false,
  compass = 'auto',
  placement = 'top',
  labels,
  heading,
  defaultHeading = 0,
  onHeadingChange,
  tracking,
  defaultTracking = 'none',
  onTrackingChange,
  pitch,
  defaultPitch = false,
  onPitchChange,
  onZoomIn,
  onZoomOut,
  className,
}: GlassMapControlsProps) {
  const [deg, setDeg] = useControllable(heading, defaultHeading, onHeadingChange)
  const [mode, setMode] = useControllable(tracking, defaultTracking, onTrackingChange)
  const [is3d, set3d] = useControllable(pitch, defaultPitch, onPitchChange)
  const text = { ...MAP_LABELS, ...labels }
  const showCompass = compass === 'always' || (compass === 'auto' && isTurned(deg))
  const dial = usePresence<HTMLButtonElement>(showCompass, 'lg-mapctl-compass')

  return (
    <div className={cx('lg-mapctl', `is-${placement}`, className)}>
      {location && (
        <GlassButton shape="circle" className="lg-mapctl__button lg-mapctl__location" aria-label={text.location} aria-pressed={mode !== 'none'} onClick={() => setMode(nextTracking(mode))}>
          {mode === 'heading' ? <IconLocationNorth /> : mode === 'follow' ? <IconLocationFill /> : <IconLocation />}
        </GlassButton>
      )}
      {pitchToggle && (
        <GlassButton shape="circle" className="lg-mapctl__button lg-mapctl__pitch" aria-label={is3d ? text.show2d : text.show3d} onClick={() => set3d(!is3d)}>
          {is3d ? '2D' : '3D'}
        </GlassButton>
      )}
      {zoom && (
        <GlassButtonGroup className="lg-mapctl__zoom">
          <GlassButton shape="circle" aria-label={text.zoomIn} onClick={onZoomIn}>
            <IconPlus />
          </GlassButton>
          <GlassButton shape="circle" aria-label={text.zoomOut} onClick={onZoomOut}>
            <IconMinus />
          </GlassButton>
        </GlassButtonGroup>
      )}
      {dial.mounted && (
        <GlassButton
          ref={dial.ref}
          shape="circle"
          className={cx('lg-mapctl__button lg-mapctl__compass', dial.className)}
          aria-label={text.compass.replace('{heading}', String(Math.round(((deg % 360) + 360) % 360)))}
          onClick={() => setDeg(0)}
        >
          <svg className="lg-mapctl__dial" viewBox="0 0 44 44" aria-hidden="true" style={{ transform: `rotate(${-deg}deg)` }}>
            <path className="lg-mapctl__ticks" d={COMPASS_TICKS} />
            <path className="lg-mapctl__north" d={COMPASS_NORTH} />
          </svg>
          <span className="lg-mapctl__n" aria-hidden="true">
            N
          </span>
        </GlassButton>
      )}
    </div>
  )
}
