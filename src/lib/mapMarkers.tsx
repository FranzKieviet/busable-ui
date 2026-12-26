import * as maplibregl from "maplibre-gl"
import type { Place } from "@/context/PlacesContext"
import { PLACE_CATEGORY_BY_ID, type PlaceCategoryId } from "@/lib/placeCategories"
import { ACCENT, NAVY } from "@/theme"

type Point = [number, number]

// Material "DirectionsBus" glyph
const BUS_ICON_PATH = 'M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17m9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5m1.5-6H6V6h12z'

export const FONT = 'var(--font-geist), sans-serif'
export const STOP_BLUE = '#1e3a8a'
const BOARDING_YELLOW = '#f6d470'
// Zoomed in this far, every stop and place is shown on its own
export const NO_MERGE_ZOOM = 16.5
// The closest that clicking a merged icon zooms in
const MAX_CLICK_ZOOM = 18
const ROUTE_LABEL_CLASS = 'route-stop-label'
const PLACE_NAME_CLASS = 'place-name'
const SVG_NS = 'http://www.w3.org/2000/svg'

export function circle(size: number, background: string, border: string, title: string) {
  const el = document.createElement('div')
  Object.assign(el.style, {
    width: `${size}px`,
    height: `${size}px`,
    boxSizing: 'border-box',
    borderRadius: '50%',
    background,
    border,
    cursor: 'pointer',
  })
  el.title = title
  return el
}

// Zoom in on merged stops or places so they separate
export function zoomInOn(map: any, points: Point[]) {
  const bounds = new (maplibregl as any).LngLatBounds()
  points.forEach((p) => bounds.extend(p))
  const { center } = map.cameraForBounds(bounds)
  const targetZoom = Math.min(MAX_CLICK_ZOOM, map.getZoom() + 2)
  // targetZoom is passed on with the zoom events, for drawOnZoom
  map.easeTo({ center, zoom: targetZoom }, { targetZoom })
}

type Removable = { remove: () => void }
// Fade a newly added element in, to whatever opacity it has
export function fadeIn(el: Element, duration: number) {
  el.animate([{ opacity: 0, offset: 0 }], { duration, easing: 'ease-out' })
}
// How long the farther parts of a route take to fade in when they arrive
export const ARRIVE_MS = 800

// key: identifies a marker between redraws; one with the same key is kept as it is
// arriving: fade it in even when it's part of the first draw
export type MarkerSpec = { key: string; arriving?: boolean; add: () => { getElement: () => HTMLElement } & Removable }

/**
 * Shows the markers for the current zoom and updates them as it changes: every half zoom level, so merged
 * icons separate while you're still zooming, or just once when the zoom's target is known. Only the
 * markers that differ are added (fading in) or removed. onSettled gets the markers whenever the map stops moving.
 * Returns a function that removes them all.
 */
export function drawOnZoom(map: any, markersAt: (zoom: number) => MarkerSpec[], onSettled?: (markers: any[]) => void): () => void {
  let shown = new Map<string, Removable>()
  let drawnStep: number | undefined
  const draw = (zoom: number) => {
    const first = drawnStep === undefined
    drawnStep = Math.floor(zoom * 2)
    const next = new Map<string, Removable>()
    for (const { key, arriving, add } of markersAt(zoom)) {
      const kept = shown.get(key)
      if (kept) {
        next.set(key, kept)
        shown.delete(key)
        continue
      }
      const marker = add()
      if (!first) fadeIn(marker.getElement(), 150)
      else if (arriving) fadeIn(marker.getElement(), ARRIVE_MS)
      next.set(key, marker)
    }
    shown.forEach((m) => m.remove())
    shown = next
  }
  const onZoom = ({ targetZoom }: { targetZoom?: number }) => {
    const zoom = targetZoom ?? map.getZoom()
    if (Math.floor(zoom * 2) !== drawnStep) draw(zoom)
  }
  const onZoomEnd = () => draw(map.getZoom())
  const onMoveEnd = () => onSettled?.([...shown.values()])
  onZoomEnd()
  onMoveEnd()
  map.on('zoom', onZoom)
  map.on('zoomend', onZoomEnd)
  map.on('moveend', onMoveEnd)
  return () => {
    map.off('zoom', onZoom)
    map.off('zoomend', onZoomEnd)
    map.off('moveend', onMoveEnd)
    shown.forEach((m) => m.remove())
  }
}

function addMarker(map: any, el: HTMLElement, coords: Point, popupText: string, offset: number) {
  return new (maplibregl as any).Marker({ element: el })
    .setLngLat(coords)
    .setPopup(new (maplibregl as any).Popup({ offset }).setText(popupText))
    .addTo(map)
}

// A CSS background with an icon in the middle. Hundreds of these move on every frame of a zoom, and a
// separate svg element inside each one makes that several times slower.
function iconBackground(color: string, size: number, shape: string, viewBox = 24) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBox} ${viewBox}">${shape}</svg>`
  return `${color} url("data:image/svg+xml,${encodeURIComponent(svg)}") center / ${size}px no-repeat`
}

const whitePath = (d: string) => `<path fill="white" d="${d}"/>`

const SHADOW = { boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }

// Nearby stop: white bus icon in a navy circle, smaller and lighter if it isn't one of the closest
export function addStopIcon(map: any, s: { coords: Point; name: string }, closest: boolean, onClick: () => void) {
  const icon = iconBackground(closest ? STOP_BLUE : '#5a70b0', closest ? 13 : 11, whitePath(BUS_ICON_PATH))
  const el = circle(closest ? 24 : 19, icon, '1.5px solid white', s.name)
  Object.assign(el.style, SHADOW, { zIndex: closest ? '2' : '1' })
  el.addEventListener('click', onClick)
  return new (maplibregl as any).Marker({ element: el }).setLngLat(s.coords).addTo(map)
}

// The stop hovered in the panel: a large bus icon with its name above, on top of everything else
export function addHoveredStop(map: any, coords: Point, name: string) {
  const size = 32
  const el = circle(size, iconBackground(STOP_BLUE, 18, whitePath(BUS_ICON_PATH)), '2px solid white', name)
  Object.assign(el.style, { zIndex: '5', pointerEvents: 'none', boxShadow: `0 0 0 4px ${ACCENT}, 0 2px 8px 4px rgba(0,0,0,0.35)` })
  const label = document.createElement('span')
  label.textContent = name
  Object.assign(label.style, {
    position: 'absolute',
    left: '50%',
    bottom: `${size + 7}px`,
    transform: 'translateX(-50%)',
    padding: '4px 10px',
    borderRadius: '6px',
    background: NAVY,
    color: 'white',
    font: `700 13px ${FONT}`,
    whiteSpace: 'nowrap',
  })
  el.appendChild(label)
  return new (maplibregl as any).Marker({ element: el }).setLngLat(coords).addTo(map)
}

// Space between the start dot and its callout, so the closest stops aren't covered
const CALLOUT_GAP = 44

// The searched place: a yellow dot with a "Start" callout joined to it by a short line
export function addStartMarker(map: any, coords: Point, name: string) {
  const size = 14
  const el = circle(size, BOARDING_YELLOW, `3px solid ${NAVY}`, name)
  Object.assign(el.style, { zIndex: '3', cursor: 'default' })

  const connector = document.createElement('span')
  const box = document.createElement('span')
  for (const part of [connector, box]) {
    Object.assign(part.style, { position: 'absolute', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' })
    el.appendChild(part)
  }
  Object.assign(connector.style, { width: `${CALLOUT_GAP}px`, height: '2px', background: NAVY })
  Object.assign(box.style, {
    padding: '4px 8px',
    borderRadius: '4px',
    border: `1.5px solid ${NAVY}`,
    background: BOARDING_YELLOW,
    color: NAVY,
    font: `500 10px/1.3 ${FONT}`,
    whiteSpace: 'nowrap',
  })
  const title = document.createElement('span')
  title.textContent = name
  Object.assign(title.style, { display: 'block', maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: '13px', fontWeight: '700' })
  box.append('Start', title)

  const marker = new (maplibregl as any).Marker({ element: el }).setLngLat(coords).addTo(map)
  return {
    remove: () => marker.remove(),
    // Put the callout on whichever side covers fewer stops, preferring the right
    placeCallout: (stops: Point[]) => {
      const start = map.project(coords)
      const reach = CALLOUT_GAP + box.offsetWidth
      const covered = (direction: 1 | -1) =>
        stops.filter((s) => {
          const p = map.project(s)
          const dx = (p.x - start.x) * direction
          return dx > CALLOUT_GAP - 10 && dx < reach + 10 && Math.abs(p.y - start.y) < 30
        }).length
      const right = covered(1) <= covered(-1)
      // measured from inside the dot's 3px border
      const edge = `${size - 3}px`
      const far = `${size - 3 + CALLOUT_GAP}px`
      Object.assign(connector.style, right ? { left: edge, right: 'auto' } : { right: edge, left: 'auto' })
      Object.assign(box.style, right ? { left: far, right: 'auto' } : { right: far, left: 'auto' })
    },
  }
}

// Text beside a marker, `left` px from its left edge
function nameLabel(className: string, name: string, left: number, font: string) {
  const text = document.createElement('span')
  text.className = className
  text.textContent = name
  Object.assign(text.style, {
    position: 'absolute',
    left: `${left}px`,
    top: '50%',
    transform: 'translateY(-50%)',
    whiteSpace: 'nowrap',
    font,
    color: NAVY,
    // white outline keeps the name readable over streets and icons
    textShadow: Array(5).fill('0 0 3px #fff').join(', '),
  })
  return text
}

type RouteStopOptions = { label: string; popupText: string; color: string; boarding?: boolean }

// Stop on the selected route's line, with its name beside it: a white dot ringed in the route's color,
// or a larger yellow one where you get on
export function addRouteStop(map: any, coords: Point, { label, popupText, color, boarding = false }: RouteStopOptions) {
  const size = boarding ? 20 : 15
  const el = circle(size, boarding ? BOARDING_YELLOW : 'white', `3px solid ${boarding ? NAVY : color}`, popupText)
  el.style.zIndex = boarding ? '3' : '2'

  el.appendChild(nameLabel(ROUTE_LABEL_CLASS, label, size + 1, `700 ${boarding ? 13 : 12}px ${FONT}`))
  return addMarker(map, el, coords, popupText, size / 2 + 3)
}

// Stop that's filtered out: a small faint dot, so it's clear there is a stop there
export function addHiddenStop(map: any, coords: Point, title: string, onClick?: () => void) {
  const el = circle(onClick ? 11 : 9, 'white', '2px solid #7c8598', title)
  Object.assign(el.style, { cursor: onClick ? 'pointer' : 'default', zIndex: '1' })
  if (onClick) el.addEventListener('click', onClick)
  return new (maplibregl as any).Marker({ element: el, opacity: '0.75' }).setLngLat(coords).addTo(map)
}

/**
 * Returns a function that puts each stop's name on its right, or on its left if it would run past
 * `rightEdge`, and hides names that would cover one already shown, e.g. when zoomed out. Markers are in
 * priority order. It runs on every frame of a zoom, so names are measured once, here, and not again.
 */
export function labelArranger(map: any, markers: any[]): (rightEdge: number) => void {
  const labels = markers.map((marker) => {
    const el = marker.getElement() as HTMLElement
    const label = el.querySelector(`.${ROUTE_LABEL_CLASS}`) as HTMLElement
    return { marker, label, inset: label.style.left, gap: el.offsetWidth / 2 + 4, width: label.offsetWidth, height: label.offsetHeight }
  })
  return (rightEdge) => {
    const shown: { left: number; right: number; y: number; height: number }[] = []
    for (const { marker, label, inset, gap, width, height } of labels) {
      const { x, y } = map.project(marker.getLngLat())
      const onRight = x + gap + width <= rightEdge
      const left = onRight ? x + gap : x - gap - width
      const right = left + width
      const overlaps = shown.some((o) => left < o.right && right > o.left && Math.abs(y - o.y) < (height + o.height) / 2)
      if (!overlaps) shown.push({ left, right, y, height })
      Object.assign(label.style, {
        left: onRight ? inset : 'auto',
        right: onRight ? 'auto' : inset,
        visibility: overlaps ? 'hidden' : 'visible',
      })
    }
  }
}

// Place category's icon in a circle of its color
function categoryIcon(category: PlaceCategoryId, size: number, title: string) {
  const { color, iconPath } = PLACE_CATEGORY_BY_ID[category]
  const el = circle(size, iconBackground(color, Math.round(size * 0.58), whitePath(iconPath)), '2px solid white', title)
  Object.assign(el.style, SHADOW)
  return el
}

const PLACE_SIZE = 22

// One place; clicking it reveals it in the places panel. If named, showPlaceNames adds its name when there's room.
export function addPlaceMarker(map: any, p: Place, named: boolean, onClick: () => void) {
  const size = PLACE_SIZE
  const el = categoryIcon(p.group, size, p.name)
  if (named) el.dataset.name = p.name
  el.addEventListener('click', onClick)
  return addMarker(map, el, p.coords, p.name, size / 2 + 5)
}

// The selected place: larger, ringed in the color that selected rows have in the panel, and always named.
// The name goes on the side away from the stop, clear of the walk.
export function addSelectedPlaceMarker(map: any, p: Place, stop: Point | undefined, onClick: () => void) {
  const size = 32
  const el = categoryIcon(p.group, size, `${p.name}. Click to show all places.`)
  Object.assign(el.style, { zIndex: '4', boxShadow: `0 0 0 4px ${ACCENT}, 0 2px 8px 4px rgba(0,0,0,0.35)` })
  const label = nameLabel(PLACE_NAME_CLASS, p.name, size + 5, `700 13px ${FONT}`)
  // On phones there's no room beside it, so it goes underneath
  if (map.getContainer().clientWidth < 700) Object.assign(label.style, { left: '50%', top: `${size + 12}px`, transform: 'translateX(-50%)' })
  else if (stop && stop[0] > p.coords[0]) Object.assign(label.style, { left: 'auto', right: `${size + 5}px` })
  el.appendChild(label)
  el.addEventListener('click', onClick)
  return new (maplibregl as any).Marker({ element: el }).setLngLat(p.coords).addTo(map)
}

const PLACE_NAME_FONT = '600 11px'
const PLACE_NAME_HEIGHT = 14
const MAX_NAME_LENGTH = 26
let textMeasurer: CanvasRenderingContext2D | null = null

// Show the names of the places on screen, on whichever side has room, leaving out any that would cover an
// icon, a stop or another name
export function showPlaceNames(map: any, markers: any[], stops: Point[]) {
  type Box = { left: number; right: number; top: number; bottom: number }
  const around = ({ x, y }: { x: number; y: number }): Box => ({ left: x - 11, right: x + 11, top: y - 11, bottom: y + 11 })
  const { clientWidth, clientHeight } = map.getContainer()
  // Measured on a canvas, which doesn't make the browser lay out the page
  textMeasurer ??= document.createElement('canvas').getContext('2d')!
  const fontFamily = getComputedStyle(map.getContainer()).getPropertyValue('--font-geist') || 'sans-serif'
  textMeasurer.font = `${PLACE_NAME_FONT} ${fontFamily}`

  const spots = markers.map((marker) => {
    const at = map.project(marker.getLngLat())
    return { el: marker.getElement() as HTMLElement, at, icon: around(at) }
  })
  const taken = [...spots.map((s) => s.icon), ...stops.map((s) => around(map.project(s)))]
  for (const { el, at, icon } of spots) {
    const { name } = el.dataset
    if (!name) continue
    el.replaceChildren()
    if (at.x < 0 || at.y < 0 || at.x > clientWidth || at.y > clientHeight) continue

    const short = name.length > MAX_NAME_LENGTH ? `${name.slice(0, MAX_NAME_LENGTH - 1).trimEnd()}…` : name
    const width = textMeasurer.measureText(short).width
    const gap = PLACE_SIZE / 2 + 2
    const boxAt = (left: number): Box => ({
      left,
      right: left + width,
      top: at.y - PLACE_NAME_HEIGHT / 2,
      bottom: at.y + PLACE_NAME_HEIGHT / 2,
    })
    const fits = (b: Box) =>
      taken.every((o) => o === icon || b.left >= o.right || b.right <= o.left || b.top >= o.bottom || b.bottom <= o.top)
    const right = boxAt(at.x + gap)
    const left = boxAt(at.x - gap - width)
    const box = fits(right) ? right : fits(left) ? left : null
    if (!box) continue
    taken.push(box)
    const label = nameLabel(PLACE_NAME_CLASS, short, PLACE_SIZE, `${PLACE_NAME_FONT} ${FONT}`)
    if (box === left) Object.assign(label.style, { left: 'auto', right: `${PLACE_SIZE}px` })
    el.appendChild(label)
  }
}

// Several places close together: a larger icon of their most common type, growing with how many there are.
// The "+" says there's more to see by zooming in.
export function addPlaceGroupMarker(map: any, coords: Point, category: PlaceCategoryId, count: number, maxSize: number, onClick: () => void) {
  const size = Math.round(Math.min(42, maxSize, 26 + 3 * Math.sqrt(count)))
  const el = categoryIcon(category, size, `${count} places, mostly ${PLACE_CATEGORY_BY_ID[category].label}. Click to zoom in.`)
  Object.assign(el.style, { zIndex: '1', cursor: 'zoom-in' })
  const plus = document.createElement('span')
  Object.assign(plus.style, SHADOW, {
    position: 'absolute',
    top: '-6px',
    right: '-6px',
    width: '14px',
    height: '14px',
    borderRadius: '50%',
    background: iconBackground('white', 8, `<path d="M4 1v6M1 4h6" stroke="${NAVY}" stroke-width="1.8" stroke-linecap="round"/>`, 8),
  })
  el.appendChild(plus)
  el.addEventListener('click', onClick)
  return new (maplibregl as any).Marker({ element: el }).setLngLat(coords).addTo(map)
}

// Draws a line or shape under the markers and keeps it in place as the map moves; returns a function
// that removes it. If arriving, it fades in. An SVG, so it doesn't depend on the map's style having loaded.
export function drawPath(map: any, points: Point[], style: Partial<CSSStyleDeclaration>, arriving = false): () => void {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('width', '1')
  svg.setAttribute('height', '1')
  svg.setAttribute('aria-hidden', 'true')
  Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', overflow: 'visible', pointerEvents: 'none' })
  const line = document.createElementNS(SVG_NS, 'polyline')
  Object.assign(line.style, { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }, style)
  svg.appendChild(line)
  // right after the canvas, so it's above the streets and below every marker
  map.getCanvas().after(svg)
  if (arriving) fadeIn(line, ARRIVE_MS)

  const update = () => {
    line.setAttribute('points', points.map((p) => map.project(p)).map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '))
  }
  update()
  map.on('move', update)
  map.on('resize', update)
  return () => {
    map.off('move', update)
    map.off('resize', update)
    svg.remove()
  }
}
