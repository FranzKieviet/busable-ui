import type { Place } from "@/context/PlacesContext"

// Average walking pace used for the walk from the stop to the place
const WALK_M_PER_MIN = 80

export function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min} min`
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
