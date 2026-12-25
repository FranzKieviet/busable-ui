"use client"

import { useEffect, useState } from "react"
import { getLogger } from "@/lib/logger"
import { fetchWalkingRoute } from "@/lib/walkingRoute"
import type { WalkingRoute } from "@/lib/walkingRoute"

type Point = [number, number]

/**
 * The walk between two [lon, lat] points, or null while it's loading or either point is missing.
 * Points are compared by identity, so pass the same arrays on each render.
 */
export function useWalkingRoute(from?: Point | null, to?: Point | null): WalkingRoute | null {
  // Kept with the points it's for, so the previous walk is never shown for new ones
  const [walk, setWalk] = useState<{ from: Point; to: Point; route: WalkingRoute } | null>(null)

  useEffect(() => {
    if (!from || !to) return
    const request = new AbortController()
    fetchWalkingRoute(from, to, request.signal)
      .then((route) => {
        if (!request.signal.aborted) setWalk({ from, to, route })
      })
      .catch((err) => {
        if (!request.signal.aborted) getLogger('useWalkingRoute').warn('walking route failed', err)
      })
    return () => request.abort()
  }, [from, to])

  return walk && walk.from === from && walk.to === to ? walk.route : null
}
