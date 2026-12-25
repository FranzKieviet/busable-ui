import type { Place } from "@/context/PlacesContext"

// Average walking pace, used where the real walking time isn't known
export const WALK_M_PER_MIN = 80

// Straight-line distance in meters between two [lon, lat] points
export function haversineM([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// The ride is loaded and shown in segments of this many minutes
export const SEGMENT_MIN = 30

// Which segment of the ride a stop is in: 0 for up to 30 minutes away, 1 for up to 60, ...
export function rideSegment(travelTimeSec?: number) {
  return Math.max(0, Math.ceil((travelTimeSec ?? 0) / (SEGMENT_MIN * 60)) - 1)
}

// The first segment is solid and each one after it more faded, though never too faint to make out
export function segmentOpacity(segment: number) {
  return segment === 0 ? 1 : Math.max(0.35, 0.9 - 0.2 * segment)
}

// Stops this close to where you start, in a straight line, are hidden by default: you could walk there instead
export const NEAR_START_M = 1500

export function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

// "7 stops and 293 places within 1.5 km are hidden"
export function hiddenText(stops: number, places: number) {
  const what = places > 0 ? `${count(stops, 'stop')} and ${count(places, 'place')}` : count(stops, 'stop')
  return `${what} within ${formatDistance(NEAR_START_M)} ${stops + places === 1 ? 'is' : 'are'} hidden`
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min} min`
  if (min % 60 === 0) return `${min / 60} h`
  return `${Math.floor(min / 60)} h ${min % 60} min`
}

// Minutes to the farthest place: the bus ride plus the walk from the stop. Undefined if no ride times are known.
export function longestTripMin(places: Place[]): number | undefined {
  const trips = places
    .filter((p) => p.travelTimeSec != null)
    .map((p) => p.travelTimeSec! / 60 + (p.distanceToStopM ?? 0) / WALK_M_PER_MIN)
  return trips.length > 0 ? Math.max(1, Math.ceil(Math.max(...trips))) : undefined
}

export type StopGroup = {
  id: string
  name?: string
  stopsFromOrigin?: number
  travelTimeSec?: number
  // closest to the stop first
  places: Place[]
}

// Places grouped under the stop to get off at, in the order the bus reaches them
export function groupByStop(places: Place[], stopOrder: string[]): StopGroup[] {
  const groups = new Map<string, StopGroup>()
  for (const p of places) {
    const id = p.closestStopId ?? ''
    const group = groups.get(id)
    if (group) {
      group.places.push(p)
      group.stopsFromOrigin ??= p.stopsFromOrigin
    } else {
      groups.set(id, { id, name: p.closestStopName, stopsFromOrigin: p.stopsFromOrigin, travelTimeSec: p.travelTimeSec, places: [p] })
    }
  }
  const position = new Map(stopOrder.map((id, i) => [id, i]))
  const rank = (g: StopGroup) => position.get(g.id) ?? Infinity
  // Compared with < rather than subtraction, since Infinity - Infinity isn't a number
  const sorted = [...groups.values()].sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0))
  sorted.forEach((g) => g.places.sort((a, b) => (a.distanceToStopM ?? 1e6) - (b.distanceToStopM ?? 1e6)))
  return sorted
}
