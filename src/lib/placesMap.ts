import type { Place } from "@/context/PlacesContext"
import { rideSegment, segmentOpacity } from "@/lib/trip"
import { addPlaceGroupMarker, addPlaceMarker, drawOnZoom, NO_MERGE_ZOOM, showPlaceNames, zoomInOn } from "@/lib/mapMarkers"
import type { PlaceCategoryId } from "@/lib/placeCategories"

type Point = [number, number]

// Places nearer than this on screen are merged into one icon. It shrinks as you zoom in, so more places
// appear with each step. Icons are never larger than this, so they don't overlap.
function mergeDistance(zoom: number) {
  return Math.min(46, Math.max(28, 46 - 9 * (zoom - 13)))
}

// An icon closer than this to a stop on the route would sit under it
const CLEAR_OF_STOP_PX = 26

type Group = { anchor: Place; places: Place[] }

// Merge places that are close together on screen, starting from the busiest spots
function groupPlaces(map: any, zoom: number, places: Place[], stops: Point[]): Group[] {
  if (zoom >= NO_MERGE_ZOOM) return places.map((p) => ({ anchor: p, places: [p] }))

  // Positions are measured at the map's current zoom, so convert distances to it
  const scale = 2 ** (map.getZoom() - zoom)
  const mergePx = mergeDistance(zoom) * scale
  const clearPx = CLEAR_OF_STOP_PX * scale
  const stopPoints = stops.map((s) => map.project(s))
  const spots = places.map((place) => ({ place, at: map.project(place.coords) }))
  const ranked = spots
    .map((spot) => {
      const near = spots.filter((o) => Math.hypot(o.at.x - spot.at.x, o.at.y - spot.at.y) < mergePx)
      const clear = stopPoints.every((s) => Math.hypot(s.x - spot.at.x, s.y - spot.at.y) >= clearPx)
      return { place: spot.place, near: near.map((o) => o.place), clear }
    })
    .sort((a, b) => Number(b.clear) - Number(a.clear) || b.near.length - a.near.length)

  const used = new Set<Place>()
  const groups: Group[] = []
  for (const { place, near } of ranked) {
    if (used.has(place)) continue
    const members = near.filter((p) => !used.has(p))
    members.forEach((p) => used.add(p))
    groups.push({ anchor: place, places: members })
  }
  return groups
}

function mostCommonCategory(places: Place[]): PlaceCategoryId {
  const counts = new Map<PlaceCategoryId, number>()
  places.forEach((p) => counts.set(p.group, (counts.get(p.group) ?? 0) + 1))
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0]
}

/**
 * Places along the selected route. Where there are many together, one larger icon shows the most common
 * type; zooming in splits it up, until each place is on its own with its name. Places farther along the ride
 * are more faded, and those that isArriving picks out fade in. Returns a function that removes them all.
 */
export function showPlaces(map: any, places: Place[], stops: Point[], onPick: (placeId: string) => void, isArriving: (p: Place) => boolean): () => void {
  // A merged icon is as solid as its soonest place
  const faded = (marker: any, members: Place[]) =>
    marker.setOpacity(String(Math.max(...members.map((p) => segmentOpacity(rideSegment(p.travelTimeSec))))))
  return drawOnZoom(
    map,
    (zoom) => {
      // Once everything is separate, names show there's nothing left to split
      const named = zoom >= NO_MERGE_ZOOM
      const maxSize = Math.round(mergeDistance(zoom))
      return groupPlaces(map, zoom, places, stops).map(({ anchor, places: members }) =>
        members.length === 1
          ? {
              key: `${anchor.id}${named ? ':named' : ''}`,
              arriving: isArriving(anchor),
              add: () => faded(addPlaceMarker(map, anchor, named, () => onPick(anchor.id)), members),
            }
          : {
              key: [maxSize, ...members.map((p) => p.id)].join(),
              arriving: members.every(isArriving),
              add: () =>
                faded(
                  addPlaceGroupMarker(map, anchor.coords, mostCommonCategory(members), members.length, maxSize, () =>
                    zoomInOn(map, members.map((p) => p.coords)),
                  ),
                  members,
                ),
            },
      )
    },
    (markers) => showPlaceNames(map, markers, stops),
  )
}
