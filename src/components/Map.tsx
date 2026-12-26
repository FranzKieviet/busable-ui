"use client"

import { useRef, useEffect, useState } from "react"
import { useBusStops } from "@/context/BusStopsContext"
import { usePlaces } from "@/context/PlacesContext"
import type { Place } from "@/context/PlacesContext"
import { Box, Button } from "@mui/material"
import VisibilityOffIcon from "@mui/icons-material/VisibilityOffOutlined"
import * as maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { getLogger } from '@/lib/logger'
import { onHoveredStop } from '@/lib/hoveredStop'
import { addHiddenStop, addHoveredStop, addRouteStop, addSelectedPlaceMarker, addStartMarker, ARRIVE_MS, drawPath, fadeIn, labelArranger, STOP_BLUE } from '@/lib/mapMarkers'
import { BLANK_STYLE, MAP_STYLE_URL, MAP_WORKER_URL, simplifyStyle } from '@/lib/mapStyle'
import { drawArea, fitSearchArea, showNearbyStops } from '@/lib/nearbyStopsMap'
import { showPlaces } from '@/lib/placesMap'
import { shortStopNames, smoothLine } from '@/lib/routeMap'
import { pickStartOnClick } from '@/lib/startPicker'
import { hiddenText, NEAR_START_M, rideSegment, segmentOpacity } from '@/lib/trip'
import { useSetStart } from '@/lib/useSetStart'
import { NAVY } from '@/theme'
import { routeColor } from './RouteBadge'

type Props = {
  center?: [number, number]
  zoom?: number
  // px on the left covered by the side panel; the map centers things in the rest
  leftInset?: number
}

// "Oori Rice Triangles, 2177 Shattuck Avenue, Berkeley" -> "Oori Rice Triangles"
const startName = (label?: string) => label?.split(',')[0] || 'Your address'

const DOWNSTREAM_PREFIX = 'down:'
// The closest that selecting a place zooms in
const PLACE_ZOOM = 17.5

// UC Berkeley Campanile. A constant, since a new array on each render would recreate the map.
const DEFAULT_CENTER: [number, number] = [-122.2578, 37.8721]

export default function Map({ center = DEFAULT_CENTER, zoom = 15, leftInset = 0 }: Props) {
  const mapEl = useRef<HTMLDivElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const mapRef = useRef<any>(null)
  const markersRef = useRef<Record<string, any>>({})
  // what's already drawn of the picked route, so parts that load later fade in and don't move the map
  const drawnRouteRef = useRef<{ route: unknown; stopCount: number }>({ route: null, stopCount: 0 })
  const drawnPlacesRef = useRef<Set<string>>(new Set())
  // where the map was before a place was selected, to go back there afterwards
  const beforePlaceRef = useRef<{ route: unknown; center: any; zoom: number } | null>(null)
  // whether a route was showing, so deselecting it can move the map back to the searched location
  const hadRouteRef = useRef(false)
  const { stops, searchedLocation, searchedLabel, radiusM, hideQuietStops, setHideQuietStops, setHighlightedStopId } = useBusStops()
  // Only places in the enabled categories are drawn on the map
  const { visiblePlaces: places, setHighlightedPlaceId, selectedPlace, togglePlace, downstream, downstreamStops, hiddenStopIds, hiddenPlaceCount, setHideNearStops, walkToStop, walkToPlace } = usePlaces()
  const setStart = useSetStart()
  const cartoKey = process.env.NEXT_PUBLIC_CARTO_API_KEY



  useEffect(() => {
    if (!mapEl.current) return
    let map
    try {
      ;(maplibregl as any).setWorkerUrl(MAP_WORKER_URL)
      map = new (maplibregl as any).Map({
        container: mapEl.current,
        style: BLANK_STYLE,
        center,
        zoom,
        attributionControl: false,
        transformRequest: (url: string) =>
          cartoKey && url.includes('.cartocdn.com/') ? { url: `${url}${url.includes('?') ? '&' : '?'}key=${cartoKey}` } : { url },
      })
      map.setStyle(MAP_STYLE_URL, { transformStyle: (_previous: unknown, style: any) => simplifyStyle(style) })
    } catch (err: any) {
      getLogger('Map').error('Map init error', err)
      setError(String(err?.message ?? err))
      return
    }

    map.on('error', (e: any) => {
      getLogger('Map').error('Map error', e)
      setError('Map error — see console for details')
    })

    map.on('load', () => setLoaded(true))
    mapRef.current = map

    return () => {
      try {
        // remove any markers we created
        Object.values(markersRef.current).forEach((m) => m && m.remove && m.remove())
        markersRef.current = {}
        map.remove()
        mapRef.current = null
      } catch (_) {}
    }
  }, [center, zoom])

  // Keep the map's center in the middle of the space beside the panel, sliding along as it opens and closes
  const leftInsetRef = useRef(leftInset)
  useEffect(() => {
    leftInsetRef.current = leftInset
    mapRef.current?.easeTo({ padding: { left: leftInset }, duration: 300 })
  }, [leftInset])
  // Call before moving the map somewhere: that cuts the slide above short, which would leave it off center
  function settleInset(map: any) {
    if (map.getPadding().left !== leftInsetRef.current) map.setPadding({ left: leftInsetRef.current })
  }

  // Clicking an empty spot offers to start from there. The ref keeps an open popup from closing on each render.
  const setStartRef = useRef(setStart)
  useEffect(() => {
    setStartRef.current = setStart
  })
  useEffect(() => {
    if (!mapRef.current) return
    return pickStartOnClick(mapRef.current, (coords, label) => setStartRef.current(coords, label))
  }, [center, zoom])

  // After a search: the start, the search area and the stops in it. Hidden once a bus is picked (or
  // places are showing), when only the picked route's stops matter.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !searchedLocation || downstream || places.length > 0) return
    return showNearbyStops(map, {
      center: searchedLocation,
      radiusM,
      name: startName(searchedLabel),
      stops: stops.filter((s) => !(hideQuietStops && s.noPlaces)),
      quietStops: stops.filter((s) => hideQuietStops && s.noPlaces),
      onPick: (id) => {
        // Picking a stop that's filtered out brings it back, so the list can show it
        if (stops.some((s) => s.id === id && s.noPlaces)) setHideQuietStops(false)
        setHighlightedStopId(id)
      },
    })
  }, [stops, places, downstream, searchedLocation, searchedLabel, radiusM, hideQuietStops, setHideQuietStops, setHighlightedStopId])

  // Point out the stop hovered in the panel
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    let marker: any
    const stopListening = onHoveredStop((stop) => {
      marker?.remove()
      marker = stop ? addHoveredStop(map, stop.coords, stop.name) : null
    })
    return () => {
      stopListening()
      marker?.remove()
    }
  }, [center, zoom])

  // Move to each new search, and when it looks nearer or farther, unless a route is showing
  useEffect(() => {
    if (!mapRef.current || !searchedLocation || hadRouteRef.current) return
    settleInset(mapRef.current)
    fitSearchArea(mapRef.current, searchedLocation, radiusM)
  }, [searchedLocation, radiusM])

  // Places along the selected route
  useEffect(() => {
    const map = mapRef.current
    const drawn = drawnPlacesRef.current
    drawnPlacesRef.current = new Set(places.map((p) => p.id))
    if (!map || places.length === 0) return
    // Once one is picked, the others are hidden
    if (selectedPlace) {
      const stop = downstreamStops.find((s) => s.id === selectedPlace.closestStopId)
      const marker = addSelectedPlaceMarker(map, selectedPlace, stop?.coords, () => togglePlace(selectedPlace.id))
      return () => marker.remove()
    }
    const onPick = (id: string) => {
      togglePlace(id)
      // scrolls to it in the list
      setHighlightedPlaceId(id)
    }
    const isArriving = (p: Place) => drawn.size > 0 && !drawn.has(p.id)
    return showPlaces(map, places, downstreamStops.map((s) => s.coords), onPick, isArriving)
  }, [places, downstreamStops, selectedPlace, togglePlace, setHighlightedPlaceId])

  // Selected route: its line in the route's color, the stops along it, and the map fitted to the trip
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // Replace whatever was drawn for the previous route
    Object.keys(markersRef.current).forEach((k) => {
      if (!k.startsWith(DOWNSTREAM_PREFIX)) return
      try { markersRef.current[k].remove() } catch (_) {}
      delete markersRef.current[k]
    })
    const drawnCount = drawnRouteRef.current.route === downstream ? drawnRouteRef.current.stopCount : 0
    drawnRouteRef.current = { route: downstream, stopCount: downstreamStops.length }
    if (drawnCount === 0) settleInset(map)
    const color = downstream?.route ? routeColor(downstream.route) : '#1e3a8a'
    // Not looked up in the nearby stops, which can change while the route is showing
    const origin = downstream?.stopCoords ? { name: downstream.stopName ?? 'your stop', coords: downstream.stopCoords } : undefined
    const points = [...(origin ? [origin.coords] : []), ...downstreamStops.map((s) => s.coords)]
    if (!downstream) {
      if (hadRouteRef.current && searchedLocation) fitSearchArea(map, searchedLocation, radiusM)
      hadRouteRef.current = false
      return
    }
    hadRouteRef.current = true

    const names = shortStopNames([...(origin ? [origin.name] : []), ...downstreamStops.map((s) => s.name)])
    const routeMarkers: any[] = []

    // Boarding stop, shown as soon as the route is picked
    if (origin) {
      const marker = addRouteStop(map, origin.coords, {
        label: `Get on: ${names.shift()}`,
        popupText: `Get on · ${origin.name}`,
        color,
        boarding: true,
      })
      markersRef.current[`${DOWNSTREAM_PREFIX}origin`] = marker
      routeMarkers.push(marker)
    }
    if (downstreamStops.length === 0) return

    // With a place selected, only the ride to its stop is shown, solid however long it is
    const alightAt = selectedPlace ? downstreamStops.findIndex((s) => s.id === selectedPlace.closestStopId) : -1
    const rideStops = alightAt < 0 ? downstreamStops : downstreamStops.slice(0, alightAt + 1)
    const opacityOf = (s: { travelTimeSec?: number }) => String(alightAt < 0 ? segmentOpacity(rideSegment(s.travelTimeSec)) : 1)

    // One line per segment of the ride, each starting where the one before it ends
    const removeLines: (() => void)[] = []
    for (let from = 0; from < rideStops.length; ) {
      const segment = rideSegment(rideStops[from].travelTimeSec)
      const next = rideStops.findIndex((s, i) => i > from && rideSegment(s.travelTimeSec) !== segment)
      const to = next < 0 ? rideStops.length : next
      const start = from > 0 ? rideStops[from - 1].coords : origin?.coords
      const line = [...(start ? [start] : []), ...rideStops.slice(from, to).map((s) => s.coords)]
      const arriving = drawnCount > 0 && from >= drawnCount
      removeLines.push(drawPath(map, smoothLine(line), { stroke: color, strokeWidth: '5', opacity: opacityOf(rideStops[from]) }, arriving))
      from = to
    }
    rideStops.forEach((s, i) => {
      // The line still passes through the stops that are filtered out
      if (hiddenStopIds.has(s.id)) {
        if (!selectedPlace) markersRef.current[`${DOWNSTREAM_PREFIX}${s.id}`] = addHiddenStop(map, s.coords, `${s.name} (hidden by the filter)`)
        return
      }
      const ride = s.travelTimeSec != null ? ` · ${Math.max(1, Math.round(s.travelTimeSec / 60))} min ride` : ''
      const marker = addRouteStop(map, s.coords, { label: names[i], popupText: `${s.name}${ride}`, color })
      marker.setOpacity(opacityOf(s))
      if (drawnCount > 0 && i >= drawnCount) fadeIn(marker.getElement(), ARRIVE_MS)
      markersRef.current[`${DOWNSTREAM_PREFIX}${s.id}`] = marker
      routeMarkers.push(marker)
    })
    // Measured only when the map's size changes, since measuring on every frame makes zooming stutter
    let rightEdge = 0
    const measure = () => {
      rightEdge = map.getContainer().clientWidth
    }
    measure()
    const arrangeLabels = labelArranger(map, routeMarkers)
    const updateLabels = () => arrangeLabels(rightEdge)
    map.on('resize', measure)
    map.on('zoom', updateLabels)
    map.on('moveend', updateLabels)

    // Show the first part of the trip: the address, the boarding stop and the stops after it.
    // What loads later is drawn without moving the map, since you may be looking around by then.
    if (drawnCount === 0) try {
      const bounds = [...points, ...(downstream.start ? [downstream.start] : [])].reduce(
        (b, p) => b.extend(p),
        new (maplibregl as any).LngLatBounds(points[0], points[0]),
      )
      // More room on the right, where the stops' names are, and on small screens below the address search
      const small = map.getContainer().clientWidth < 900
      const top = small ? 140 : 100
      // the start's callout is longer than a stop's name
      const right = downstream.start && !small ? 260 : 150
      map.fitBounds(bounds, { padding: { top, bottom: 80, left: 50, right }, maxZoom: 16 })
    } catch (err) {
      getLogger('Map').warn('fitBounds for downstream stops failed', err)
    }

    return () => {
      removeLines.forEach((remove) => remove())
      map.off('resize', measure)
      map.off('zoom', updateLabels)
      map.off('moveend', updateLabels)
    }
  }, [downstream, downstreamStops, hiddenStopIds, selectedPlace])

  // The area whose stops are filtered out, so it doesn't look like there's nothing there
  const showHiddenArea = hiddenStopIds.size > 0 && !selectedPlace
  useEffect(() => {
    const map = mapRef.current
    const center = downstream?.start ?? downstream?.stopCoords
    if (!map || !center || !showHiddenArea) return
    return drawArea(map, center, NEAR_START_M, { fill: 'rgba(71,85,105,0.13)', stroke: '#64748b', strokeWidth: '1.5', strokeDasharray: '4 5' })
  }, [downstream, showHiddenArea])

  // The searched address, which stays on the map with the picked route
  useEffect(() => {
    const map = mapRef.current
    if (!map || !downstream?.start) return
    const start = addStartMarker(map, downstream.start, startName(searchedLabel))
    const inTheWay = [...(downstream.stopCoords ? [downstream.stopCoords] : []), ...downstreamStops.map((s) => s.coords)]
    const placeCallout = () => start.placeCallout(inTheWay)
    placeCallout()
    map.on('moveend', placeCallout)
    return () => {
      map.off('moveend', placeCallout)
      start.remove()
    }
  }, [downstream, downstreamStops, searchedLabel])

  // The walks to the boarding stop and from the last stop to the selected place, as dotted lines along the
  // streets. An estimated one is a fainter straight line.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const removeWalks = [walkToStop, walkToPlace].flatMap((walk) =>
      walk
        ? [drawPath(map, walk.path, { stroke: STOP_BLUE, strokeWidth: '5', strokeDasharray: '0 9', opacity: walk.estimated ? '0.55' : '1' })]
        : [],
    )
    return () => removeWalks.forEach((remove) => remove())
  }, [walkToStop, walkToPlace])

  // Place selected: move to it and the stop you walk from. Deselected: go back to where the map was.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const before = beforePlaceRef.current
    if (!selectedPlace) {
      beforePlaceRef.current = null
      // A newly picked bus moves the map itself
      if (before && before.route === downstream) map.easeTo({ center: before.center, zoom: before.zoom, duration: 600 }, { targetZoom: before.zoom })
      return
    }
    if (!before) beforePlaceRef.current = { route: downstream, center: map.getCenter(), zoom: map.getZoom() }
    settleInset(map)
    const stop = downstreamStops.find((s) => s.id === selectedPlace.closestStopId)
    const bounds = new (maplibregl as any).LngLatBounds(selectedPlace.coords, selectedPlace.coords)
    if (stop) bounds.extend(stop.coords)
    // Room at the sides for the names, though phones don't have much to spare
    const side = map.getContainer().clientWidth < 900 ? 60 : 180
    map.fitBounds(bounds, { padding: { top: 160, bottom: 120, left: side, right: side }, maxZoom: PLACE_ZOOM, duration: 800 })
    // Only when the selection changes: stops that load later don't move the map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlace, downstream])

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={mapEl}
        style={{ width: '100%', height: '100vh', minHeight: 300, borderRadius: 0 }}
      />
      {showHiddenArea && (
        // Centered in the part of the map beside the panel
        <Box sx={{ position: 'absolute', bottom: 24, left: leftInset, right: 0, px: { xs: 6, md: 11 }, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 5 }}>
          <Box
            role="status"
            sx={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 1, pl: 1.75, pr: 0.75, py: 0.5, borderRadius: 5, bgcolor: '#fff', color: NAVY, boxShadow: '0 4px 14px rgba(0,0,0,0.25)', fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}
          >
            <VisibilityOffIcon aria-hidden sx={{ fontSize: 18 }} />
            {hiddenText(hiddenStopIds.size, hiddenPlaceCount)}
            <Button size="small" onClick={() => setHideNearStops(false)} sx={{ flexShrink: 0, textTransform: 'none', fontWeight: 700, borderRadius: 5, color: '#0b5cad' }}>
              Show
            </Button>
          </Box>
        </Box>
      )}
      {!loaded && !error && (
        <div style={{ position: 'absolute', left: 12, top: 12, background: 'rgba(255,255,255,0.9)', padding: 8, borderRadius: 6 }}>
          Loading map...
        </div>
      )}
      {error && (
        <div style={{ position: 'absolute', left: 12, top: 12, background: 'rgba(255,255,255,0.95)', padding: 8, borderRadius: 6, color: 'red' }}>
          {error}
        </div>
      )}
    </div>
  )
}
