import { haversineM, WALK_M_PER_MIN } from "@/lib/trip"

type Point = [number, number]

export type WalkingRoute = {
  distanceM: number
  timeSec: number
  // [lon, lat] points along the streets, or just the two ends if it's an estimate
  path: Point[]
  // the API had no route, so this is worked out from the straight-line distance
  estimated: boolean
}

// Streets make a walk about this much longer than the straight line
const DETOUR = 1.3

function estimateWalk(from: Point, to: Point): WalkingRoute {
  const distanceM = haversineM(from, to) * DETOUR
  return { distanceM, timeSec: (distanceM / WALK_M_PER_MIN) * 60, path: [from, to], estimated: true }
}

// The walk between two points along the streets, or an estimate if the API has none
export async function fetchWalkingRoute(from: Point, to: Point, signal: AbortSignal): Promise<WalkingRoute> {
  const params = new URLSearchParams({
    fromLatitude: String(from[1]),
    fromLongitude: String(from[0]),
    toLatitude: String(to[1]),
    toLongitude: String(to[0]),
  })
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH}/api/stops?endpoint=${encodeURIComponent(`walking-route?${params}`)}`, { signal })
  const raw = res.ok ? await res.json() : null
  // When the API fails, the proxy answers with sample stops instead
  if (!Array.isArray(raw?.path) || raw.path.length === 0) return estimateWalk(from, to)
  // The route starts and ends on the nearest street, so join it to the two ends
  return { distanceM: raw.distanceM, timeSec: raw.timeSec, path: [from, ...raw.path, to], estimated: false }
}
