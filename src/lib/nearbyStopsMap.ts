import * as maplibregl from "maplibre-gl"
import type { BusStop } from "@/context/BusStopsContext"
import { addHiddenStop, addStopIcon, addStartMarker, circle, drawOnZoom, drawPath, FONT, NO_MERGE_ZOOM, STOP_BLUE, zoomInOn } from "@/lib/mapMarkers"
import { formatDistance } from "@/lib/trip"
import { NAVY } from "@/theme"

type Point = [number, number]

// This many of the closest stops get a larger, darker icon
const CLOSEST_COUNT = 5
// Stops nearer than this on screen are merged into one numbered bubble. The closest stops only merge
// when they're practically on top of each other. The distance shrinks to about an icon's width as you
// zoom in, so more stops appear with each step.
const mergeDistance = (zoom: number) => Math.min(30, Math.max(20, 30 - 10 * (zoom - 15.5)))
const MERGE_CLOSEST_PX = 14

function offsetPoint([lon, lat]: Point, eastM: number, northM: number): Point {
  const mPerDegree = 111320
  return [lon + eastM / (mPerDegree * Math.cos((lat * Math.PI) / 180)), lat + northM / mPerDegree]
}

// Draws a circle around a point under the markers; returns a function that removes it
export function drawArea(map: any, center: Point, radiusM: number, style: Partial<CSSStyleDeclaration>): () => void {
  const ring = Array.from({ length: 97 }, (_, i) => {
    const angle = (i / 96) * 2 * Math.PI
    return offsetPoint(center, radiusM * Math.sin(angle), radiusM * Math.cos(angle))
  })
  return drawPath(map, ring, style)
}

// Move the map so the whole search area is visible
export function fitSearchArea(map: any, center: Point, radiusM: number) {
  const bounds = new (maplibregl as any).LngLatBounds(
    offsetPoint(center, -radiusM, -radiusM),
    offsetPoint(center, radiusM, radiusM),
  )
  map.fitBounds(bounds, { padding: { top: 70, bottom: 50, left: 24, right: 24 }, essential: true })
}

type Group = { stops: BusStop[]; closest: boolean; x: number; y: number }

// Merge stops that would overlap on screen. Stops arrive sorted by distance, so each group is anchored on its closest.
function groupStops(map: any, zoom: number, stops: BusStop[]): Group[] {
  // Positions are measured at the map's current zoom, so convert distances to it
  const scale = 2 ** (map.getZoom() - zoom)
  const merge = zoom < NO_MERGE_ZOOM
  const groups: Group[] = []
  stops.forEach((stop, i) => {
    const closest = i < CLOSEST_COUNT
    const limit = (closest ? MERGE_CLOSEST_PX : mergeDistance(zoom)) * scale
    const { x, y } = map.project(stop.coords)
    const near = merge && groups.find((g) => g.closest === closest && Math.hypot(g.x - x, g.y - y) < limit)
    if (near) near.stops.push(stop)
    else groups.push({ stops: [stop], closest, x, y })
  })
  return groups
}

const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length

function addAt(map: any, el: HTMLElement, coords: Point) {
  return new (maplibregl as any).Marker({ element: el }).setLngLat(coords).addTo(map)
}

// White bubble with the number of stops in it; clicking zooms in until they separate
function addBubble(map: any, stops: BusStop[]) {
  const el = circle(24, 'white', `2px solid ${STOP_BLUE}`, `${stops.length} stops: ${stops.map((s) => s.name).join(', ')}`)
  Object.assign(el.style, { cursor: 'zoom-in', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 12px ${FONT}`, color: NAVY, zIndex: '1' })
  el.textContent = String(stops.length)
  el.addEventListener('click', () => zoomInOn(map, stops.map((s) => s.coords)))
  return addAt(map, el, [average(stops.map((s) => s.coords[0])), average(stops.map((s) => s.coords[1]))])
}

type NearbyOptions = {
  center: Point
  // how far from the center was searched
  radiusM: number
  // name of the searched place
  name: string
  // sorted by distance, closest first
  stops: BusStop[]
  // stops the filter leaves out, drawn as faint dots
  quietStops: BusStop[]
  onPick: (stopId: string) => void
}

/**
 * The map after a search: the start, a dashed circle around the search area, and the stops inside it.
 * Returns a function that removes it all.
 */
export function showNearbyStops(map: any, { center, radiusM, name, stops, quietStops, onPick }: NearbyOptions): () => void {
  const removeRing = drawArea(map, center, radiusM, { fill: 'rgba(30,58,138,0.07)', stroke: STOP_BLUE, strokeWidth: '1.25', strokeDasharray: '3 4' })

  const caption = document.createElement('div')
  caption.textContent = `Stops within ${formatDistance(radiusM)}`
  Object.assign(caption.style, {
    padding: '3px 8px',
    borderRadius: '4px',
    background: 'white',
    color: NAVY,
    font: `600 12px ${FONT}`,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  })
  const captionMarker = addAt(map, caption, offsetPoint(center, 0, -radiusM))
  // just below the circle, clear of stops near its edge
  captionMarker.setOffset([0, 22])
  const start = addStartMarker(map, center, name)

  const dots = quietStops.map((s) => addHiddenStop(map, s.coords, `${s.name} (no places to ride to)`, () => onPick(s.id)))

  const removeStops = drawOnZoom(map, (zoom) => {
    start.placeCallout(stops.map((s) => s.coords))
    return groupStops(map, zoom, stops).map(({ stops: members, closest }) => {
      const [stop] = members
      return {
        key: members.map((s) => s.id).join(),
        add: () => (members.length > 1 ? addBubble(map, members) : addStopIcon(map, stop, closest, () => onPick(stop.id))),
      }
    })
  })

  return () => {
    removeStops()
    dots.forEach((dot) => dot.remove())
    captionMarker.remove()
    start.remove()
    removeRing()
  }
}
