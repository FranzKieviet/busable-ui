import { useEffect } from "react"
import type { FocusEvent, PointerEvent } from "react"

type HoveredStop = { id: string; name: string; coords: [number, number] }

// The stop the mouse is over in the panel. Kept outside React state: that would re-render every stop in the
// list each time the mouse moves to another one, when only a marker on the map changes.
let hovered: HoveredStop | null = null
const listeners = new Set<(stop: HoveredStop | null) => void>()

function setHovered(stop: HoveredStop | null) {
  hovered = stop
  listeners.forEach((listener) => listener(stop))
}

// Calls back whenever another stop, or none, is hovered; returns a function that stops it
export function onHoveredStop(listener: (stop: HoveredStop | null) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Props for a stop's element in the panel, so that hovering it or reaching it with the keyboard points the
// stop out on the map. Not for touch, where a tap would leave it pointed out.
export function useHoverStop(stop: HoveredStop | undefined) {
  const id = stop?.id
  const enter = () => stop && setHovered(stop)
  const leave = () => {
    if (hovered && hovered.id === id) setHovered(null)
  }
  // Removed from the list while hovered, e.g. by a new search
  useEffect(
    () => () => {
      if (hovered && hovered.id === id) setHovered(null)
    },
    [id],
  )
  return {
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') enter()
    },
    onPointerLeave: leave,
    onFocus: (e: FocusEvent) => {
      if (e.target.matches(':focus-visible')) enter()
    },
    onBlur: leave,
  }
}
