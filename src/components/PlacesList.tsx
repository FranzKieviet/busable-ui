"use client"

import React from "react"
import type { ReactNode } from "react"
import { Box, Button, ButtonBase, CircularProgress, Link, Stack, Typography } from "@mui/material"
import ArrowBackSharpIcon from "@mui/icons-material/ArrowBackSharp"
import VisibilityOffIcon from "@mui/icons-material/VisibilityOffOutlined"
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined"
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus"
import { usePlaces } from "@/context/PlacesContext"
import type { DownstreamStop, Place } from "@/context/PlacesContext"
import { useBusStops } from "@/context/BusStopsContext"
import { PLACE_CATEGORY_BY_ID } from "@/lib/placeCategories"
import { formatDistance, formatMinutes, groupByStop, hiddenText, NEAR_START_M, rideSegment, SEGMENT_MIN, segmentOpacity } from "@/lib/trip"
import type { StopGroup } from "@/lib/trip"
import type { WalkingRoute } from "@/lib/walkingRoute"
import { NAVY } from "@/theme"
import { routeColor } from "./RouteBadge"
import { useHoverStop } from "@/lib/hoveredStop"
import { useSetStart } from "@/lib/useSetStart"
import { useScrollToCard, SCROLL_SPACER_HEIGHT } from "@/lib/useScrollToCard"

// Width of the dotted line's column, which the stop dots are centered in
const RAIL = 24

// Google Maps transit directions to the place. Coordinates are [lon, lat]; Google wants "lat,lng".
// Starts from the searched address when there is one, otherwise Google uses the user's location.
function googleTransitUrl(destination: [number, number], origin?: [number, number] | null) {
  const params = new URLSearchParams({ api: '1', destination: `${destination[1]},${destination[0]}`, travelmode: 'transit' })
  if (origin) params.set('origin', `${origin[1]},${origin[0]}`)
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

// Category icon in a circle of the category's color
function CategoryIcon({ place }: { place: Place }) {
  const { Icon, color, label } = PLACE_CATEGORY_BY_ID[place.group]
  return (
    <Box
      title={place.category ? `${label} · ${place.category.replace(/_/g, ' ')}` : label}
      sx={{ flexShrink: 0, width: 28, height: 28, borderRadius: '50%', bgcolor: color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon sx={{ fontSize: 16 }} />
    </Box>
  )
}

type PlaceRowProps = {
  place: Place
  origin?: [number, number] | null
  selected: boolean
  // the walk from the stop, known once the place is selected
  walk: WalkingRoute | null
  onClick: () => void
  // makes this place the address to start from
  onStartHere: () => void
  rowRef: (el: HTMLElement | null) => void
}

// Clicking anywhere on the row except the Google Maps link shows the place and the walk to it on the map.
// Selected, it looks like a selected bus.
function PlaceRow({ place, origin, selected, walk, onClick, onStartHere, rowRef }: PlaceRowProps) {
  return (
    <Box
      component="li"
      ref={rowRef}
      // scrollMarginTop leaves the stop's name in view when the row is scrolled to
      sx={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        p: 0.5,
        borderRadius: 2,
        scrollMarginTop: '40px',
        ...(selected
          ? { bgcolor: 'primary.main', color: NAVY }
          : { transition: 'background-color 150ms', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }),
      }}
    >
      <CategoryIcon place={place} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <ButtonBase
          disableRipple
          aria-pressed={selected}
          title={selected ? 'Show all places' : 'Show on map'}
          onClick={onClick}
          sx={{
            position: 'static',
            display: 'block',
            textAlign: 'left',
            font: 'inherit',
            fontSize: 14,
            fontWeight: 600,
            lineHeight: 1.3,
            // stretches the button over the whole row; the link can't be inside it, so it sits on top
            '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: 2 },
            '&.Mui-focusVisible::after': { outline: '2px solid #fff', outlineOffset: -2 },
          }}
        >
          {place.name}
        </ButtonBase>
        <Typography component="div" sx={{ fontSize: 12, lineHeight: 1.4, color: selected ? NAVY : 'text.secondary' }}>
          {walk ? `${walkText(walk)} · ` : place.distanceToStopM != null && `${formatDistance(place.distanceToStopM)} walk · `}
          <Link
            href={googleTransitUrl(place.coords, origin)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Directions to ${place.name} in Google Maps`}
            sx={{ position: 'relative', zIndex: 1, color: selected ? NAVY : '#a9dfff', textDecorationColor: 'inherit' }}
          >
            Google Maps
          </Link>
          {selected && (
            <Link
              component="button"
              onClick={onStartHere}
              sx={{ position: 'relative', zIndex: 1, display: 'block', font: 'inherit', color: NAVY, textDecorationColor: 'inherit' }}
            >
              Start from here
            </Link>
          )}
        </Typography>
      </Box>
      {selected && (
        // clicking again goes back to all the places
        <Box component="span" sx={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', pr: 0.5, fontSize: 12, fontWeight: 700 }}>
          <ArrowBackSharpIcon aria-hidden sx={{ fontSize: 18, mr: 0.5 }} />
          Back
        </Box>
      )}
    </Box>
  )
}

// A stop along the ride with its places. Hovering it points the stop out on the map.
function StopGroupSection({ stop, children }: { stop?: DownstreamStop; children: ReactNode }) {
  return (
    <Box component="section" {...useHoverStop(stop)} sx={{ position: 'relative', pl: `${RAIL + 10}px`, mb: 1.75 }}>
      {children}
    </Box>
  )
}

// A stop's dot on the dotted line, like its marker on the map: yellow where you get on, ringed in the route's color after that
function StopDot({ color, boarding }: { color: string; boarding?: boolean }) {
  const size = boarding ? RAIL : 14
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        left: (RAIL - size) / 2,
        top: boarding ? 2 : 3,
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...(boarding ? { bgcolor: '#f6d470', color: NAVY } : { bgcolor: '#fff', border: `3px solid ${color}`, outline: '1.5px solid #fff' }),
      }}
    >
      {boarding && <DirectionsBusIcon sx={{ fontSize: 15 }} />}
    </Box>
  )
}

// "3 stops · 2 min": how far along the ride a stop is
function rideText({ stopsFromOrigin: stops, travelTimeSec }: StopGroup) {
  return [
    stops != null && `${stops} ${stops === 1 ? 'stop' : 'stops'}`,
    travelTimeSec != null && formatMinutes(Math.max(1, Math.round(travelTimeSec / 60))),
  ].filter(Boolean).join(' · ')
}

// "4 min walk · 320 m", or "about 4 min walk" when it's only an estimate
function walkText({ timeSec, distanceM, estimated }: WalkingRoute) {
  const time = `${formatMinutes(Math.max(1, Math.round(timeSec / 60)))} walk`
  return estimated ? `about ${time}` : `${time} · ${formatDistance(distanceM)}`
}

// The ride as a dotted line: where you get on, then each stop with the places near it
export default function PlacesList({ onShowOnMap }: { onShowOnMap?: () => void }) {
  const { places, visiblePlaces, loading, loadingMore, downstream, downstreamStops, walkToStop, highlightedPlaceId, setHighlightedPlaceId, selectedPlace, togglePlace, walkToPlace, hiddenStopIds, hiddenPlaceCount, setHideNearStops } = usePlaces()
  const { searchedLocation } = useBusStops()
  const setStart = useSetStart()
  // When a place is clicked on the map: scroll to it in the panel and flash it
  const { cardRef, showSpacer } = useScrollToCard(highlightedPlaceId, clearHighlight, loading)

  function clearHighlight() {
    setHighlightedPlaceId(null)
  }

  // Nothing to show near the first stops, but there may be farther along
  if (loading || (visiblePlaces.length === 0 && loadingMore)) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={28} />
      </Box>
    )
  }

  if (places.length === 0) {
    return (
      <Stack spacing={1} sx={{ alignItems: 'center', py: 4, color: 'text.secondary', textAlign: 'center' }}>
        <StorefrontOutlinedIcon sx={{ fontSize: 36, opacity: 0.6 }} />
        <Typography variant="body2">
          {downstream ? 'No places found along this route.' : 'Pick a bus to see places along its route.'}
        </Typography>
      </Stack>
    )
  }

  // Short rides can end before getting far enough from the start
  if (places.every((p) => p.closestStopId && hiddenStopIds.has(p.closestStopId))) {
    return (
      <Stack spacing={1.5} sx={{ alignItems: 'center', py: 4, color: 'text.secondary', textAlign: 'center' }}>
        <VisibilityOffIcon sx={{ fontSize: 36, opacity: 0.6 }} />
        <Typography variant="body2">
          {`${hiddenPlaceCount} ${hiddenPlaceCount === 1 ? 'place is' : 'places are'} hidden, because this ride stays within ${formatDistance(NEAR_START_M)} of the start and you could walk instead.`}
        </Typography>
        <Button size="small" variant="outlined" onClick={() => setHideNearStops(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
          Show them anyway
        </Button>
      </Stack>
    )
  }

  if (visiblePlaces.length === 0) {
    return (
      <Typography variant="body2" sx={{ py: 4, color: 'text.secondary', textAlign: 'center' }}>
        No places match the filter.
      </Typography>
    )
  }

  const segments = new Map<number, StopGroup[]>()
  for (const group of groupByStop(visiblePlaces, downstreamStops.map((s) => s.id))) {
    const segment = rideSegment(group.travelTimeSec)
    segments.set(segment, [...(segments.get(segment) ?? []), group])
  }

  const color = downstream?.route ? routeColor(downstream.route) : '#1e3a8a'
  return (
    <>
      <Box
        sx={{
          position: 'relative',
          // the dotted line, behind the stop dots
          '&::before': {
            content: '""',
            position: 'absolute',
            left: RAIL / 2 - 2,
            top: 12,
            bottom: 0,
            width: 4,
            background: 'radial-gradient(circle, rgba(255,255,255,0.6) 1.6px, transparent 2px) center top / 4px 9px repeat-y',
          },
        }}
      >
        {downstream && (
          <Box sx={{ position: 'relative', pl: `${RAIL + 10}px`, mb: 2 }}>
            <StopDot color={color} boarding />
            <Typography sx={{ fontSize: 12, lineHeight: 1.2, color: 'text.secondary' }}>Get on</Typography>
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.3 }}>{downstream.stopName ?? 'Your stop'}</Typography>
              {walkToStop && (
                <Typography sx={{ flexShrink: 0, fontSize: 12, color: 'text.secondary' }}>{walkText(walkToStop)}</Typography>
              )}
            </Box>
          </Box>
        )}
        {hiddenStopIds.size > 0 && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: `${RAIL + 10}px`, mb: 2, pl: 1.25, pr: 0.5, py: 0.75, borderRadius: 2, border: '1px dashed rgba(255,255,255,0.4)' }}>
            <VisibilityOffIcon aria-hidden sx={{ flexShrink: 0, fontSize: 18, color: 'text.secondary' }} />
            <Typography sx={{ flex: 1, fontSize: 12, lineHeight: 1.4 }}>
              {`${hiddenText(hiddenStopIds.size, hiddenPlaceCount)}, since you could walk there.`}
            </Typography>
            <Button size="small" onClick={() => setHideNearStops(false)} sx={{ flexShrink: 0, minWidth: 0, textTransform: 'none', fontWeight: 700 }}>
              Show
            </Button>
          </Box>
        )}
        {[...segments].map(([segment, groups]) => (
          <Box
            key={segment}
            data-segment={segment}
            sx={{
              // solid while the selected place is in it, so that stands out
              opacity: groups.some((g) => g.places.some((p) => p.id === selectedPlace?.id)) ? 1 : segmentOpacity(segment),
              // Later segments arrive after the first, so they fade in rather than pop up
              ...(segment > 0 && {
                '@keyframes segment-in': { from: { opacity: 0 } },
                '@media (prefers-reduced-motion: no-preference)': { animation: 'segment-in 800ms ease-out' },
              }),
            }}
          >
            {segment > 0 && (
              <Typography sx={{ pl: `${RAIL + 10}px`, pt: 0.5, pb: 1, fontSize: 12, fontWeight: 700, color: 'text.secondary' }}>
                {`Over ${formatMinutes(segment * SEGMENT_MIN)} away`}
              </Typography>
            )}
            {groups.map((group) => (
              <StopGroupSection key={group.id} stop={downstreamStops.find((s) => s.id === group.id)}>
                {/* Stays at the top while its places scroll by; the background is the panel's color, made solid */}
                <Box
                  sx={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 1,
                    ml: `-${RAIL + 10}px`,
                    pl: `${RAIL + 10}px`,
                    pb: 0.5,
                    bgcolor: '#264679',
                  }}
                >
                  <StopDot color={color} />
                  <Typography component="h3" sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>
                    {group.name ?? 'Nearby'}
                  </Typography>
                  <Typography sx={{ flexShrink: 0, fontSize: 12, color: 'text.secondary' }}>{rideText(group)}</Typography>
                </Box>
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                  {group.places.map((p) => (
                    <PlaceRow
                      key={p.id}
                      place={p}
                      origin={searchedLocation}
                      selected={p.id === selectedPlace?.id}
                      walk={p.id === selectedPlace?.id ? walkToPlace : null}
                      onClick={() => {
                        togglePlace(p.id)
                        if (p.id !== selectedPlace?.id) onShowOnMap?.()
                      }}
                      onStartHere={() => setStart(p.coords, p.name)}
                      rowRef={cardRef(p.id)}
                    />
                  ))}
                </Box>
              </StopGroupSection>
            ))}
          </Box>
        ))}
        {loadingMore && (
          <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: `${RAIL + 10}px`, py: 1, color: 'text.secondary' }}>
            <CircularProgress size={14} color="inherit" />
            <Typography sx={{ fontSize: 12 }}>Looking farther along the route</Typography>
          </Box>
        )}
      </Box>
      {showSpacer && <Box aria-hidden sx={{ height: SCROLL_SPACER_HEIGHT }} />}
    </>
  )
}
