import type { StyleSpecification } from "maplibre-gl"

// Carto's free vector basemap; simplifyStyle below pares it down
export const MAP_STYLE_URL = "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json"

// Served from public/ (see scripts/copy-map-worker.mjs)
export const MAP_WORKER_URL = `${process.env.NEXT_PUBLIC_BASE_PATH}/maplibre/maplibre-gl-worker.mjs`

const LAND = "#eceef1"
const WATER = "#a9d3ee"
const PARK = "#cfe6c8"
const CAMPUS = "#dbe7d6"
const ROAD = "#ffffff"
const ROAD_EDGE = "#dde1e6"

// Shown while the real style loads
export const BLANK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": LAND } }],
}

// Detail that competes with the stops and places: buildings, house numbers, driveways, footpaths
const HIDDEN = /building|housenumber|_service_|_path|landuse_residential|water_shadow|poi_stadium/

// Plain land and white streets, with blue water and green parks
export function simplifyStyle(style: StyleSpecification): StyleSpecification {
  const layers = style.layers
    .filter((layer) => !HIDDEN.test(layer.id))
    .map((layer) => {
      const recolor = (paint: object) => ({ ...layer, paint: { ...layer.paint, ...paint } }) as typeof layer
      const source = "source-layer" in layer ? layer["source-layer"] : undefined
      if (layer.type === "background") return recolor({ "background-color": LAND })
      if (source === "water" && layer.type === "fill") return recolor({ "fill-color": WATER })
      if (source === "water" && layer.type === "line") return recolor({ "line-color": WATER })
      if (source === "landuse" && layer.type === "fill") return recolor({ "fill-color": PARK, "fill-opacity": 1 })
      if (/^(road|bridge|tunnel)_.*case/.test(layer.id)) return recolor({ "line-color": ROAD_EDGE })
      if (/^(road|bridge|tunnel)_.*fill/.test(layer.id)) return recolor({ "line-color": ROAD })
      return layer
    })
  // Carto's style leaves campuses blank; they're large landmarks, so shade them under the parks
  const firstFill = layers.findIndex((layer) => layer.type === "fill")
  const landuse = layers[firstFill]
  if (landuse && "source" in landuse) {
    layers.splice(firstFill, 0, {
      id: "campus",
      type: "fill",
      source: landuse.source,
      "source-layer": "landuse",
      filter: ["in", ["get", "kind"], ["literal", ["university", "college"]]],
      paint: { "fill-color": CAMPUS },
    })
  }
  return { ...style, layers }
}
