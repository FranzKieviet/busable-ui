import { useBusStops } from "@/context/BusStopsContext"
import { usePlaces } from "@/context/PlacesContext"

// Returns a function that makes a point the address to start from, as if it had been searched for
export function useSetStart() {
  const { refreshStops } = useBusStops()
  const { clearPlaces } = usePlaces()
  return ([lon, lat]: [number, number], label: string) => {
    // the route showing starts at one of the old address's stops
    clearPlaces()
    refreshStops?.({ lat, lon, label })
  }
}
