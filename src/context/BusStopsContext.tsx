"use client" //This is used to ensure hooks like useStae/useContext run in the browser which is important becuase the context is a mutable runtime state

import React, { createContext, useContext, useRef, useState } from "react"
import { getLogger } from '@/lib/logger'

export type BusRoute = {
  route_id: string
  route_short_name: string
  route_long_name: string
  route_color?: string
  // name of the last stop in this direction; missing if the API doesn't know it
  destination?: string
  // GTFS direction_id: 0 = outbound, 1 = inbound (by convention; agencies define the exact meaning)
  direction?: 0 | 1
}

// Prefer an explicit direction field; otherwise read the `_0` / `_1` suffix on the route id
function parseDirection(obj: any, routeId: unknown): 0 | 1 | undefined {
  const explicit = obj?.directionId ?? obj?.direction_id ?? obj?.direction
  if (explicit === 0 || explicit === 1 || explicit === '0' || explicit === '1') return Number(explicit) as 0 | 1
  const m = typeof routeId === 'string' ? routeId.match(/_([01])$/) : null
  return m ? (Number(m[1]) as 0 | 1) : undefined
}

export type BusStop = {
  id: string
  name: string
  coords: [number, number]
  // optional fields returned by the upstream API
  distanceM?: number
  routes_served?: BusRoute[]
  // transit agency slug, e.g. "ac-transit"
  agency?: string
  // whether the lines here reach no places at all, e.g. at the end of a line
  noPlaces?: boolean
}

// `agency` may come back as a plain id/name or as an object; reduce it to a slug like "ac-transit"
function parseAgency(raw: any): string | undefined {
  const value = typeof raw === 'string' ? raw : raw?.agency_id ?? raw?.id ?? raw?.agency_name ?? raw?.name
  if (typeof value !== 'string' || !value.trim()) return undefined
  return value.trim().toLowerCase().replace(/[\s_]+/g, '-')
}

// Routes arrive either as objects ({ id, shortName, longName, color }) or, from older API
// versions, as JSON-encoded strings with snake_case keys. Normalise to BusRoute[] and drop
// anything unparseable.
function parseRoutes(raw: unknown): BusRoute[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((r) => {
    try {
      const obj = typeof r === 'string' ? JSON.parse(r) : r
      const shortName = obj?.shortName ?? obj?.route_short_name
      if (typeof shortName !== 'string') return []
      const routeId = obj.id ?? obj.route_id
      return [{
        route_id: routeId,
        route_short_name: shortName,
        route_long_name: obj.longName ?? obj.route_long_name ?? '',
        route_color: obj.color ?? obj.route_color,
        destination: obj.destination || undefined,
        direction: parseDirection(obj, routeId),
      }]
    } catch {
      return []
    }
  })
}

// How far from the address to look for stops, in meters
export const DEFAULT_RADIUS_M = 500
export const MIN_RADIUS_M = 500
export const MAX_RADIUS_M = 2500

//Shape of the context value
type Ctx = {
  stops: BusStop[]
  // stop filter: whether stops with noPlaces are left out of the list and only dots on the map (on by default)
  hideQuietStops: boolean
  setHideQuietStops: (hide: boolean) => void
  // React state updater function that either accepts a new array of busStops or will accept the previous state and return a new array of busStops
  setStops: React.Dispatch<React.SetStateAction<BusStop[]>>
  // refreshStops allows consumers to request stops from the server (options: lat, lon)
  // label is the searched place's name, shown on the map
  refreshStops?: (opts?: { lat?: number; lon?: number; label?: string }) => Promise<void>
  // stop picked on the map that the list should scroll to and flash; cleared once handled
  highlightedStopId: string | null
  setHighlightedStopId: (id: string | null) => void
  // the last searched location (stored as [lon, lat]) when a location search was performed
  searchedLocation?: [number, number] | null
  setSearchedLocation?: (v: [number, number] | null) => void
  // what was searched for, e.g. "Oori Rice Triangles, 2177 Shattuck Avenue, Berkeley"
  searchedLabel?: string
  // how far from the searched location to look for stops; changing it searches there again
  radiusM: number
  setRadiusM: (radiusM: number) => void
  // whether a refresh is in progress
  loading?: boolean
}

//Create the context (solves the problem of prop drilling)
const BusStopsContext = createContext<Ctx | undefined>(undefined)

export function BusStopsProvider({ children }: { children: React.ReactNode }) {
  const [stops, setStops] = useState<BusStop[]>([])
  const [loading, setLoading] = useState(false)
  const [searchedLocation, setSearchedLocation] = useState<[number, number] | null>(null)
  const [searchedLabel, setSearchedLabel] = useState<string>()
  const [highlightedStopId, setHighlightedStopId] = useState<string | null>(null)
  const [radiusM, setRadiusState] = useState(DEFAULT_RADIUS_M)
  const [hideQuietStops, setHideQuietStops] = useState(true)
  // Incremented per request so a slow earlier response can't overwrite a newer one
  const latestRequest = useRef(0)

  // Loads the stops around a point. Changing the distance isn't a new search, so that isn't counted as one.
  async function fetchStops(lat: number | undefined, lon: number | undefined, distance: number, countSearch = true): Promise<BusStop[] | null> {
    const id = ++latestRequest.current
    setLoading(true)
    try {
      // Build the upstream path + query (client-side) and send it to the server for proxying.
      const endpointBase = 'bus-stops/nearest-stops'
      const epParams = new URLSearchParams()
      if (typeof lat === 'number') epParams.set('latitude', String(lat))
      if (typeof lon === 'number') epParams.set('longitude', String(lon))
      epParams.set('distance', String(distance))
      if (!countSearch) epParams.set('countSearch', 'false')
      const endpointFull = endpointBase + (epParams.toString() ? `?${epParams.toString()}` : '')

      const url = `${process.env.NEXT_PUBLIC_BASE_PATH}/api/stops?endpoint=${encodeURIComponent(endpointFull)}`
      const res = await fetch(url)
      if (!res.ok) throw new Error(await res.text())
      const raw = await res.json()
      let mapped: BusStop[] = []
      if (Array.isArray(raw)) {
        // already an array of stops matching our shape
        mapped = raw.map((s: any) => ({
          id: s.id,
          name: s.name,
          coords: s.coords || [s.longitude ?? s.lon ?? 0, s.latitude ?? s.lat ?? 0],
          distanceM: s.distanceM,
          routes_served: parseRoutes(s.routes_served ?? s.routes),
          agency: parseAgency(s.agency),
        }))
      } else if (raw && Array.isArray(raw.busStops)) {
        // sample API shape { busStops: [ { longitude, latitude, ... } ], uniqueRoutes, ... }
        mapped = raw.busStops.map((b: any) => ({
          id: b.id,
          name: b.name,
          coords: [b.longitude, b.latitude],
          distanceM: b.distanceM,
          routes_served: parseRoutes(b.routes_served ?? b.routes),
          agency: parseAgency(b.agency),
          noPlaces: b.noPlaces === true,
        }))
      } else {
        console.warn('Unknown stops payload', raw)
      }
      if (id !== latestRequest.current) return null
      // Hide stops with no bus lines: there's nothing to ride from them (affects the list, count and map)
      return mapped.filter((s) => (s.routes_served?.length ?? 0) > 0)
    } catch (err) {
      getLogger('BusStopsProvider').error('refreshStops error', err)
      return null
    } finally {
      if (id === latestRequest.current) setLoading(false)
    }
  }

  async function refreshStops(opts?: { lat?: number; lon?: number; label?: string }) {
    const found = await fetchStops(opts?.lat, opts?.lon, radiusM)
    if (!found) return
    setStops(found)
    // record searched location when explicit lat/lon provided (coerce strings to numbers)
    const latN = opts?.lat != null ? Number(opts.lat) : NaN
    const lonN = opts?.lon != null ? Number(opts.lon) : NaN
    if (Number.isFinite(latN) && Number.isFinite(lonN)) {
      setSearchedLocation([lonN, latN])
      setSearchedLabel(opts?.label)
    } else {
      getLogger('BusStopsProvider').warn('refreshStops: provided coords not numeric', opts)
    }
  }

  async function setRadiusM(next: number) {
    if (next === radiusM) return
    setRadiusState(next)
    if (!searchedLocation) return
    const [lon, lat] = searchedLocation
    const found = await fetchStops(lat, lon, next, false)
    if (found) setStops(found)
  }

  return (
    <BusStopsContext.Provider value={{ stops, setStops, hideQuietStops, setHideQuietStops, refreshStops, highlightedStopId, setHighlightedStopId, loading, searchedLocation, setSearchedLocation, searchedLabel, radiusM, setRadiusM }}>
      {children}
    </BusStopsContext.Provider>
  )
}

export function useBusStops() {
  const ctx = useContext(BusStopsContext)
  if (!ctx) throw new Error("useBusStops must be used inside BusStopsProvider")
  return ctx
}