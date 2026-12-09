import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { PLACE_ACTIONS, PLACE_CARD_LABELS, displayHost, placeCan, placeRating, shortCount, type Place, type PlaceActionId, type PlaceCardLabels } from '@bitoflab/liquid-glass-core'
import { useControllable } from '../hooks'
import { IconDirections, IconGlobe, IconMore, IconPhone, IconStarFill, IconXmark } from '../icons'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassMenu, type MenuItem } from './GlassMenu'
import { GlassSheet, type SheetDetent } from './GlassSheet'

export interface PlaceAction {
  id: string
  label: string
  icon?: ComponentType<{ className?: string }>
  /** Filled with the tint, as Directions. */
  prominent?: boolean
}

export interface GlassPlaceCardProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The height the card rests at. */
  detent?: SheetDetent
  defaultDetent?: SheetDetent
  onDetentChange?: (detent: SheetDetent) => void
  place: Place
  /** The action buttons: built-in ids (`directions`, `call`, `website`, `more`) or your own actions. */
  actions?: (PlaceActionId | PlaceAction)[]
  labels?: Partial<PlaceCardLabels>
  /** The heights the card can rest at. */
  detents?: SheetDetent[]
  /** A drag down from the lowest detent, the close button or Escape closes the card. */
  dismissible?: boolean
  /** Dims the page behind the card and keeps it out of use. */
  modal?: boolean
  /**
   * The items of a menu that the More button opens, such as Share or Report
   * an Issue. A choice fires `onAction` with the item `value` (else its label).
   * Without items, the More button fires `onAction('more')`.
   */
  more?: MenuItem[]
  onDirections?: () => void
  onCall?: (phone: string) => void
  onWebsite?: (url: string) => void
  /** Any action button, with its id. */
  onAction?: (id: string) => void
  /** More content under the details. */
  children?: ReactNode
}

const DETENTS: SheetDetent[] = ['small', 'medium', 'large']
const ICONS: Record<PlaceActionId, ComponentType<{ className?: string }>> = { directions: IconDirections, call: IconPhone, website: IconGlobe, more: IconMore }

/**
 * The place card of Maps: a glass sheet over the map with three detents.
 * Small shows the name, the category and the distance. Medium adds the
 * action buttons, the hours and the rating. Large adds the photos and the
 * details. The map behind stays in use (set `modal` to dim it).
 * With `more` items, the More button opens a GlassMenu of them.
 */
export function GlassPlaceCard({
  open,
  defaultOpen = false,
  onOpenChange,
  detent,
  defaultDetent = 'medium',
  onDetentChange,
  place,
  actions = PLACE_ACTIONS,
  labels,
  detents = DETENTS,
  dismissible = true,
  modal = false,
  more,
  onDirections,
  onCall,
  onWebsite,
  onAction,
  children,
}: GlassPlaceCardProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [size, setSize] = useControllable(detent, defaultDetent, onDetentChange)
  const text: PlaceCardLabels = { ...PLACE_CARD_LABELS, ...labels }
  const list: PlaceAction[] = actions
    .filter((a) => typeof a !== 'string' || placeCan(a, place))
    .map((a) => (typeof a === 'string' ? { id: a, label: text[a], icon: ICONS[a], prominent: a === 'directions' } : a))
  const hasHours = place.open != null || !!place.hours
  const hasFacts = hasHours || place.rating != null || !!place.distance
  const hasDetails = !!(place.hours || place.phone || place.url || place.address)
  const meta = [place.category, place.distance].filter(Boolean).join(' · ')

  // The More menu.
  const hasMore = !!more?.length
  const [moreOpen, setMoreOpen] = useState(false)
  /** The More button: the menu opens at it. */
  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null)

  // The menu closes with the card.
  useEffect(() => {
    if (!isOpen) setMoreOpen(false)
  }, [isOpen])

  function press(id: string) {
    if (id === 'more' && hasMore) setMoreOpen(!moreOpen)
    else run(id)
  }
  function run(id: string) {
    onAction?.(id)
    if (id === 'directions') onDirections?.()
    else if (id === 'call' && place.phone) onCall?.(place.phone)
    else if (id === 'website' && place.url) onWebsite?.(place.url)
  }
  /** A press on the name grows the small card to medium, as in Maps. */
  function grow() {
    if (size === 'small' && detents.includes('medium')) setSize('medium')
  }

  return (
    <>
      <GlassSheet
        open={isOpen}
        onOpenChange={setOpen}
        detent={size}
        onDetentChange={setSize}
        detents={detents}
        dismissible={dismissible}
        modal={modal}
        label={place.name}
        header={
          <div className="lg-placecard__head">
            <div className="lg-placecard__title" onClick={grow}>
              <h2 className="lg-placecard__name">{place.name}</h2>
              {meta && <p className="lg-placecard__meta">{meta}</p>}
            </div>
            <GlassButton shape="circle" size="sm" label={text.close} onClick={() => setOpen(false)}>
              <IconXmark />
            </GlassButton>
          </div>
        }
      >
        <div className="lg-placecard" inert={size === 'small'}>
          {list.length > 0 && (
            <div className="lg-placecard__actions">
              {list.map((a) => {
                const Icon = a.icon
                return (
                  <GlassButton
                    key={a.id}
                    ref={a.id === 'more' ? setMoreAnchor : undefined}
                    className="lg-placecard__action"
                    variant={a.prominent ? 'prominent' : 'glass'}
                    aria-haspopup={a.id === 'more' && hasMore ? 'menu' : undefined}
                    aria-expanded={a.id === 'more' && hasMore ? moreOpen : undefined}
                    onClick={() => press(a.id)}
                  >
                    {Icon && <Icon className="lg-placecard__action-icon" />}
                    <span className="lg-placecard__action-label">{a.label}</span>
                  </GlassButton>
                )
              })}
            </div>
          )}
          {hasFacts && (
            <dl className="lg-placecard__facts">
              {hasHours && (
                <div className="lg-placecard__fact">
                  <dt>{text.hours}</dt>
                  <dd className={cx(place.open === true && 'is-open', place.open === false && 'is-closed')}>{place.open == null ? place.hours : place.open ? text.open : text.closed}</dd>
                </div>
              )}
              {place.rating != null && (
                <div className="lg-placecard__fact">
                  <dt>{text.rating}</dt>
                  <dd>
                    <span className="lg-placecard__rating" role="img" aria-label={text.stars(place.rating, place.reviews)}>
                      <IconStarFill className="lg-placecard__star" />
                      <span>{placeRating(place.rating)}</span>
                      {!!place.reviews && <span className="lg-placecard__reviews">({shortCount(place.reviews)})</span>}
                    </span>
                  </dd>
                </div>
              )}
              {place.distance && (
                <div className="lg-placecard__fact">
                  <dt>{text.distance}</dt>
                  <dd>{place.distance}</dd>
                </div>
              )}
            </dl>
          )}
          {!!place.photos?.length && (
            <div className="lg-placecard__photos" role="list" aria-label={text.photos}>
              {place.photos.map((p, i) => (
                <img key={i} role="listitem" className="lg-placecard__photo" src={p} alt={`${place.name}, ${i + 1}`} loading="lazy" draggable={false} />
              ))}
            </div>
          )}
          {hasDetails && (
            <section className="lg-placecard__details">
              <h3 className="lg-placecard__section">{text.details}</h3>
              <dl className="lg-placecard__list">
                {place.hours && (
                  <div className="lg-placecard__row">
                    <dt>{text.hours}</dt>
                    <dd>{place.hours}</dd>
                  </div>
                )}
                {place.phone && (
                  <div className="lg-placecard__row">
                    <dt>{text.phone}</dt>
                    <dd>
                      <a className="lg-placecard__link" href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>
                        {place.phone}
                      </a>
                    </dd>
                  </div>
                )}
                {place.url && (
                  <div className="lg-placecard__row">
                    <dt>{text.website}</dt>
                    <dd>
                      <a className="lg-placecard__link" href={place.url} target="_blank" rel="noopener noreferrer">
                        {displayHost(place.url)}
                      </a>
                    </dd>
                  </div>
                )}
                {place.address && (
                  <div className="lg-placecard__row">
                    <dt>{text.address}</dt>
                    <dd>{place.address}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}
          {children}
        </div>
      </GlassSheet>
      {/* After the sheet, so the menu layer is over the sheet layer. */}
      {hasMore && <GlassMenu open={moreOpen} onOpenChange={setMoreOpen} anchor={moreAnchor} items={more!} label={text.more} onSelect={(i) => run(i.value ?? i.label)} />}
    </>
  )
}
