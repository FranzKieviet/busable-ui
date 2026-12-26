"use client"

import React, { useEffect, useState } from "react"
import Image from "next/image"
import { Box, Button, ButtonBase, CircularProgress, FormControlLabel, Stack, Switch, Typography } from "@mui/material"
import ArrowBackSharpIcon from "@mui/icons-material/ArrowBackSharp"
import ArrowForwardSharpIcon from "@mui/icons-material/ArrowForwardSharp"
import VisibilityOffIcon from "@mui/icons-material/VisibilityOffOutlined"
import ExpandMoreIcon from "@mui/icons-material/ExpandMore"
import DirectionsBusOutlinedIcon from "@mui/icons-material/DirectionsBusOutlined"
import { useBusStops } from "@/context/BusStopsContext"
import type { BusStop, BusRoute } from "@/context/BusStopsContext"
import { usePlaces } from "@/context/PlacesContext"
import { RouteCircle, routeKey } from "./RouteBadge"
import { useHoverStop } from "@/lib/hoveredStop"
import { useScrollToCard, SCROLL_SPACER_HEIGHT } from "@/lib/useScrollToCard"
import HelpTip from "./HelpTip"
import { getAgencyLogo } from "@/lib/agencyLogos"
import { getAgencyName } from "@/lib/agencyNames"
import { formatDistance } from "@/lib/trip"
import { NAVY } from "@/theme"

// The API can list the same route/direction more than once; show each bus number + direction once.
// When a stop serves both directions of a route, only one is shown: outbound, unless that bus ends here.
function uniqueRoutes(stop: BusStop): BusRoute[] {
  const byLine = new Map<string, BusRoute[]>()
  for (const r of stop.routes_served ?? []) {
    byLine.set(r.route_short_name, [...(byLine.get(r.route_short_name) ?? []), r])
  }
  return [...byLine.values()].flatMap((routes) => {
    const leaving = routes.filter((r) => r.destination !== stop.name)
    const candidates = leaving.length > 0 ? leaving : routes
    const outbound = candidates.find((r) => r.direction === 0)
    if (outbound) return [outbound]
    return [...new Map(candidates.map((r) => [routeKey(r), r])).values()]
  })
}

const formatLines = (n: number) => `${n} ${n === 1 ? 'line' : 'lines'}`

function formatAway(m: number) {
  return m < 1000 ? `${Math.round(m)} m away` : `${(m / 1000).toFixed(1)} km away`
}

function AgencyLogo({ agency }: { agency?: string }) {
  const logo = getAgencyLogo(agency)
  if (!logo) return null
  return (
    <Box
      component="span"
      sx={{
        flexShrink: 0,
        // same width for every agency so the stop names line up
        minWidth: 66,
        display: 'flex',
        justifyContent: 'center',
        // light label so dark agency logos stay readable on the dark panel
        bgcolor: logo.darkLabel ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.92)',
        borderRadius: 1,
        px: '6px',
        py: '4px',
      }}
    >
      {/* decorative: the agency's name is written next to it */}
      <Image src={logo.src} alt="" style={{ width: logo.width, height: logo.height, display: 'block' }} />
    </Box>
  )
}

// One bus at a stop: number (with a direction arrow) and where it's going. Clicking it loads the places it goes to.
function RouteRow({ route, selected, onClick }: { route: BusRoute; selected: boolean; onClick: () => void }) {
  return (
    <ButtonBase
      aria-pressed={selected}
      onClick={onClick}
      sx={{
        width: '100%',
        display: 'flex',
        justifyContent: 'flex-start',
        gap: 1.25,
        py: 0.75,
        pl: 1,
        pr: 1.5,
        minHeight: 46,
        textAlign: 'left',
        borderRadius: 2,
        border: '1px solid',
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'primary.main' : 'background.paper',
        color: selected ? NAVY : 'text.primary',
        transition: 'background-color 150ms, border-color 150ms',
        '&:hover': { borderColor: 'primary.main' },
        '&.Mui-focusVisible': { outline: '2px solid #fff', outlineOffset: 2 },
      }}
    >
      <RouteCircle route={route} />
      <Typography component="span" sx={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 500, lineHeight: 1.25, overflowWrap: 'anywhere' }}>
        {route.destination ? `to ${route.destination}` : route.route_long_name || `Route ${route.route_short_name}`}
      </Typography>
      <Box
        component="span"
        sx={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', fontSize: 12, fontWeight: selected ? 700 : 500, color: selected ? NAVY : '#a9dfff' }}
      >
        {selected ? (
          // clicking again goes back to all the stops
          <>
            <ArrowBackSharpIcon aria-hidden sx={{ fontSize: 18, mr: 0.5 }} />
            Back
          </>
        ) : (
          // points toward the map, where the places show up
          <ArrowForwardSharpIcon titleAccess="See places" sx={{ fontSize: 20 }} />
        )}
      </Box>
    </ButtonBase>
  )
}

type StopSectionProps = {
  stop: BusStop
  collapsed: boolean
  onToggle: () => void
  sectionRef?: (el: HTMLElement | null) => void
}

// A stop's heading with its buses below. Clicking the heading hides or shows the buses; the bus whose
// places are showing stays visible either way.
// What loadDownstreamPlaces needs to show a bus's places from a stop
const selectionFor = (stop: BusStop, r: BusRoute, start?: [number, number] | null) => ({
  stopId: stop.id,
  routeId: r.route_id,
  routeShortName: r.route_short_name,
  route: r,
  stopName: stop.name,
  start,
  stopCoords: stop.coords,
})

function StopSection({ stop, collapsed, onToggle, sectionRef }: StopSectionProps) {
  const { downstream, loadDownstreamPlaces, clearPlaces } = usePlaces()
  const { searchedLocation } = useBusStops()
  const hoverProps = useHoverStop(stop)
  const isSelected = (r: BusRoute) => downstream?.stopId === stop.id && downstream?.routeId === r.route_id
  const allRoutes = uniqueRoutes(stop)
  const routes = allRoutes.filter((r) => !collapsed || isSelected(r))
  const details = [getAgencyName(stop.agency), stop.distanceM != null && formatAway(stop.distanceM)].filter(Boolean).join(' · ')

  return (
    // Box a shade darker than the panel, grouping the stop with its buses
    <Box
      ref={sectionRef}
      component="section"
      {...hoverProps}
      sx={{
        p: 1.25,
        borderRadius: 3,
        bgcolor: 'rgba(10,31,68,0.45)',
        border: '1px solid',
        borderColor: 'divider',
        scrollMarginTop: '16px',
        transition: 'border-color 150ms',
        '@media (hover: hover)': { '&:hover': { borderColor: 'primary.main' } },
      }}
    >
      <Box component="h3" sx={{ m: 0, font: 'inherit' }}>
        <ButtonBase
          aria-expanded={!collapsed}
          onClick={onToggle}
          sx={{
            width: '100%',
            display: 'flex',
            gap: 1.25,
            textAlign: 'left',
            borderRadius: 1,
            '&.Mui-focusVisible': { outline: '2px solid #fff', outlineOffset: 2 },
          }}
        >
          <AgencyLogo agency={stop.agency} />
          <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="span" sx={{ display: 'block', fontWeight: 700, fontSize: 16, lineHeight: 1.3 }}>
              {stop.name}
            </Typography>
            <Typography component="span" sx={{ display: 'block', fontSize: 13, color: 'text.secondary' }}>{details}</Typography>
            {stop.noPlaces && (
              <Typography component="span" sx={{ display: 'block', fontSize: 12, fontStyle: 'italic', color: 'text.secondary' }}>No places to ride to</Typography>
            )}
          </Box>
          <Typography component="span" sx={{ flexShrink: 0, fontSize: 12, fontWeight: 600, color: '#a9dfff' }}>
            {formatLines(allRoutes.length)}
          </Typography>
          <ExpandMoreIcon
            sx={{ fontSize: 20, color: 'text.secondary', transform: collapsed ? 'rotate(-90deg)' : 'none', transition: 'transform 150ms' }}
          />
        </ButtonBase>
      </Box>
      {routes.length > 0 && (
        <Stack spacing={0.75} sx={{ mt: 1 }}>
          {routes.map((r) => (
            <RouteRow
              key={routeKey(r)}
              route={r}
              selected={isSelected(r)}
              // clicking the bus that's already showing deselects it
              onClick={() => (isSelected(r) ? clearPlaces() : loadDownstreamPlaces(selectionFor(stop, r, searchedLocation)))}
            />
          ))}
        </Stack>
      )}
    </Box>
  )
}

// Looking 2.5 km away can find hundreds of stops, so the list is drawn this many at a time
const PAGE_SIZE = 30

// Calls onReach when it's about to scroll into view
function ListEnd({ onReach }: { onReach: () => void }) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onReach(), { rootMargin: '600px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [el, onReach])
  return <Box ref={setEl} aria-hidden sx={{ height: '1px' }} />
}

// Says that more stops are nearby than the list shows, and why
function QuietStopsNote({ count, onShow }: { count: number; onShow: () => void }) {
  const [stops, are, their] = count === 1 ? ['stop', 'is', 'its'] : ['stops', 'are', 'their']
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, pl: 1.25, pr: 0.5, py: 0.75, borderRadius: 2, border: '1px dashed rgba(255,255,255,0.4)' }}>
      <VisibilityOffIcon aria-hidden sx={{ flexShrink: 0, fontSize: 18, color: 'text.secondary' }} />
      <Typography sx={{ flex: 1, fontSize: 12, lineHeight: 1.4 }}>
        {`${count} more ${stops} nearby ${are} hidden, since ${their} buses don’t reach any places. On the map, ${count === 1 ? 'it’s a gray dot' : 'they’re gray dots'}.`}
      </Typography>
      <Button size="small" onClick={onShow} sx={{ flexShrink: 0, minWidth: 0, textTransform: 'none', fontWeight: 700 }}>
        Show
      </Button>
    </Box>
  )
}

export default function BusStopsList() {
  const { stops: allStops, hideQuietStops, setHideQuietStops, loading, searchedLocation, radiusM, highlightedStopId, setHighlightedStopId } = useBusStops()
  const { loadDownstreamPlaces } = usePlaces()
  const quietCount = allStops.filter((s) => s.noPlaces).length
  const stops = hideQuietStops ? allStops.filter((s) => !s.noPlaces) : allStops
  // When a stop is clicked on the map: scroll its section to the top of the panel, flash it and select its first bus
  const { cardRef, showSpacer } = useScrollToCard(highlightedStopId, clearHighlight, loading)

  // How many stops are drawn so far, back to one page for each new list
  const [drawn, setDrawn] = useState({ of: allStops, count: PAGE_SIZE })
  const count = drawn.of === allStops ? drawn.count : PAGE_SIZE
  // A stop picked on the map has to be drawn to scroll to it
  const pickedIndex = stops.findIndex((s) => s.id === highlightedStopId)
  if (pickedIndex >= count) setDrawn({ of: allStops, count: pickedIndex + PAGE_SIZE })

  // The switch collapses every stop; headings clicked since then are the exceptions
  const [allCollapsed, setAllCollapsed] = useState(false)
  const [exceptions, setExceptions] = useState<Set<string>>(new Set())
  const isCollapsed = (id: string) => allCollapsed !== exceptions.has(id)
  const firstCollapsed = stops.length > 0 && isCollapsed(stops[0].id)

  function toggleStop(id: string) {
    setExceptions((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function clearHighlight() {
    // open the stop picked on the map so its buses can be seen
    if (highlightedStopId && isCollapsed(highlightedStopId)) toggleStop(highlightedStopId)
    const stop = stops.find((s) => s.id === highlightedStopId)
    const firstRoute = stop && uniqueRoutes(stop)[0]
    if (firstRoute) loadDownstreamPlaces(selectionFor(stop, firstRoute, searchedLocation))
    setHighlightedStopId(null)
  }

  // The route help tip points at the first bus once stops have loaded
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null)
  const [firstRowEl, setFirstRowEl] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setFirstRowEl(listEl?.querySelector<HTMLElement>('button[aria-pressed]') ?? null)
  }, [listEl, allStops, hideQuietStops, firstCollapsed])

  return (
    <Box sx={{ mt: 1 }}>
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : allStops.length === 0 ? (
        <Stack spacing={1} sx={{ alignItems: 'center', textAlign: 'center', py: 4, color: 'text.secondary' }}>
          <DirectionsBusOutlinedIcon sx={{ fontSize: 36, opacity: 0.6 }} />
          <Typography variant="body2">{searchedLocation ? `No stops within ${formatDistance(radiusM)}. Try looking farther away.` : 'Search a California address to see nearby bus stops.'}</Typography>
        </Stack>
      ) : (
        <>
          {quietCount > 0 && (
            <FormControlLabel
              sx={{ ml: '-4px', mb: 0.5 }}
              label={<Typography variant="body2">Hide stops with no places to ride to</Typography>}
              control={<Switch size="small" checked={hideQuietStops} onChange={(e) => setHideQuietStops(e.target.checked)} />}
            />
          )}
          <FormControlLabel
            sx={{ ml: '-4px', mb: 1.5 }}
            label={<Typography variant="body2">Collapse stops</Typography>}
            control={
              <Switch
                size="small"
                checked={allCollapsed}
                onChange={(e) => {
                  setAllCollapsed(e.target.checked)
                  setExceptions(new Set())
                }}
              />
            }
          />
          {hideQuietStops && quietCount > 0 && <QuietStopsNote count={quietCount} onShow={() => setHideQuietStops(false)} />}
          <Box ref={setListEl} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {stops.slice(0, count).map((s) => (
              <StopSection
                key={s.id}
                stop={s}
                collapsed={isCollapsed(s.id)}
                onToggle={() => toggleStop(s.id)}
                sectionRef={cardRef(s.id)}
              />
            ))}
            {count < stops.length && (
              // a new one for each page, since one still in view wouldn't report it again
              <ListEnd key={count} onReach={() => setDrawn({ of: allStops, count: count + PAGE_SIZE })} />
            )}
            {showSpacer && <Box aria-hidden sx={{ height: SCROLL_SPACER_HEIGHT, flexShrink: 0 }} />}
          </Box>
        </>
      )}
      <HelpTip id="routes" anchorEl={firstRowEl} placement="right" show={!loading && stops.length > 0 && !firstCollapsed}>
        Click on a bus to see places accessible from this stop by that line.
      </HelpTip>
    </Box>
  )
}
