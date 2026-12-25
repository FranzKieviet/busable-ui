"use client"

import { useRef, useEffect, useState } from "react"
import { useBusStops } from "@/context/BusStopsContext"
import { usePlaces } from "@/context/PlacesContext"
import * as maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { getLogger } from '@/lib/logger'
import { addRouteStop, drawPath, labelArranger } from '@/lib/mapMarkers'
import { BLANK_STYLE, MAP_STYLE_URL, MAP_WORKER_URL, simplifyStyle } from '@/lib/mapStyle'
import { fitSearchArea, showNearbyStops } from '@/lib/nearbyStopsMap'
import { showPlaces } from '@/lib/placesMap'
import { shortStopNames, smoothLine } from '@/lib/routeMap'
import { routeColor } from './RouteBadge'

type Props = {
  center?: [number, number]
  zoom?: number
}

const DOWNSTREAM_PREFIX = 'down:'

// Default to UC Berkeley Campanile so the marker is visible by default
export default function Map({ center = [-122.2578, 37.8721], zoom = 15 }: Props) {
  const mapEl = useRef<HTMLDivElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const mapRef = useRef<any>(null)
  const markersRef = useRef<Record<string, any>>({})
  // whether a route was showing, so deselecting it can move the map back to the searched location
  const hadRouteRef = useRef(false)
  const { stops, searchedLocation, searchedLabel, setHighlightedStopId } = useBusStops()
  // Only places in the enabled categories are drawn on the map
  const { visiblePlaces: places, setHighlightedPlaceId, downstream, downstreamStops } = usePlaces()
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

  // After a search: the start, the search area and the stops in it. Hidden once a bus is picked (or
  // places are showing), when only the picked route's stops matter.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !searchedLocation || downstream || places.length > 0) return
    return showNearbyStops(map, {
      center: searchedLocation,
      // "Oori Rice Triangles, 2177 Shattuck Avenue, Berkeley" -> "Oori Rice Triangles"
      name: searchedLabel?.split(',')[0] || 'Your address',
      stops,
      onPick: setHighlightedStopId,
    })
  }, [stops, places, downstream, searchedLocation, searchedLabel, setHighlightedStopId])

  // Move to each new search
  useEffect(() => {
    if (mapRef.current && searchedLocation) fitSearchArea(mapRef.current, searchedLocation)
  }, [searchedLocation])

  // Places along the selected route
  useEffect(() => {
    const map = mapRef.current
    if (!map || places.length === 0) return
    return showPlaces(map, places, downstreamStops.map((s) => s.coords), setHighlightedPlaceId)
  }, [places, downstreamStops, setHighlightedPlaceId])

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
    const color = downstream?.route ? routeColor(downstream.route) : '#1e3a8a'
    const origin = downstream ? stops.find((s) => s.id === downstream.stopId) : undefined
    const points = [...(origin ? [origin.coords] : []), ...downstreamStops.map((s) => s.coords)]
    if (!downstream) {
      if (hadRouteRef.current && searchedLocation) fitSearchArea(map, searchedLocation)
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

    const removeLine = drawPath(map, smoothLine(points), { stroke: color, strokeWidth: '5' })
    downstreamStops.forEach((s, i) => {
      const ride = s.travelTimeSec != null ? ` · ${Math.max(1, Math.round(s.travelTimeSec / 60))} min ride` : ''
      const marker = addRouteStop(map, s.coords, { label: names[i], popupText: `${s.name}${ride}`, color })
      markersRef.current[`${DOWNSTREAM_PREFIX}${s.id}`] = marker
      routeMarkers.push(marker)
    })
    // On wide screens the places panel (~410px incl. offset) covers the right of the map. Measured only when
    // the map's size changes, since measuring on every frame makes zooming stutter.
    let rightEdge = 0
    const measure = () => {
      const width = map.getContainer().clientWidth
      rightEdge = width < 900 ? width : width - 415
    }
    measure()
    const arrangeLabels = labelArranger(map, routeMarkers)
    const updateLabels = () => arrangeLabels(rightEdge)
    map.on('resize', measure)
    map.on('zoom', updateLabels)
    map.on('moveend', updateLabels)

    // Show the whole trip: boarding stop (if it's in the nearby list) plus every downstream stop
    try {
      const bounds = points.reduce(
        (b, p) => b.extend(p),
        new (maplibregl as any).LngLatBounds(points[0], points[0]),
      )
      // Extra side padding keeps the stops out from under the left and right panels (each ~410px incl.
      // offset), scaled down on narrow screens so the padding never exceeds the map
      const width = map.getContainer().clientWidth
      const side = Math.min(440, Math.max(20, width * 0.3))
      map.fitBounds(bounds, { padding: { top: 100, bottom: 80, left: side, right: side }, maxZoom: 16 })
    } catch (err) {
      getLogger('Map').warn('fitBounds for downstream stops failed', err)
    }

    return () => {
      removeLine()
      map.off('resize', measure)
      map.off('zoom', updateLabels)
      map.off('moveend', updateLabels)
    }
  }, [downstream, downstreamStops])

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={mapEl}
        style={{ width: '100%', height: '100vh', minHeight: 300, borderRadius: 0 }}
      />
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
