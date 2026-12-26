import * as maplibregl from "maplibre-gl"
import { addressAt } from "@/lib/geocoding"
import { FONT } from "@/lib/mapMarkers"
import { ACCENT, NAVY } from "@/theme"

type Point = [number, number]

// About as long as the gap between the two clicks of a double click, which zooms in instead
const DOUBLE_CLICK_MS = 280

/**
 * Clicking an empty spot on the map shows its address with a button to start from there. It asks first,
 * since a stray click would otherwise replace the search and the route on screen.
 * Returns a function that turns it off.
 */
export function pickStartOnClick(map: any, onPick: (coords: Point, label: string) => void): () => void {
  let popup: any
  let timer: ReturnType<typeof setTimeout> | undefined

  async function offer(coords: Point) {
    popup?.remove()
    const text = document.createElement('div')
    text.textContent = 'Looking up the address…'
    const content = document.createElement('div')
    content.appendChild(text)
    const shown = new (maplibregl as any).Popup({ offset: 6, maxWidth: '240px' }).setLngLat(coords).setDOMContent(content).addTo(map)
    popup = shown

    const label = await addressAt(coords)
    if (label === null) {
      text.textContent = 'Busable only covers California.'
      return
    }
    text.textContent = label
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Start from here'
    Object.assign(button.style, {
      marginTop: '8px',
      padding: '6px 12px',
      border: 'none',
      borderRadius: '999px',
      background: ACCENT,
      color: NAVY,
      font: `700 13px ${FONT}`,
      cursor: 'pointer',
    })
    button.addEventListener('click', () => {
      shown.remove()
      onPick(coords, label)
    })
    content.appendChild(button)
  }

  const onClick = (e: any) => {
    // Clicks on markers and popups also reach the map
    if (e.originalEvent.target !== map.getCanvas()) return
    clearTimeout(timer)
    if (e.originalEvent.detail > 1) return
    timer = setTimeout(() => offer([e.lngLat.lng, e.lngLat.lat]), DOUBLE_CLICK_MS)
  }
  map.on('click', onClick)
  return () => {
    clearTimeout(timer)
    map.off('click', onClick)
    popup?.remove()
  }
}
