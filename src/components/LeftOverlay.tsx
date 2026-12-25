"use client"

import OverlayBox from "./OverlayBox"
import AddressSearch from "./AddressSearch"
import BusStopsList from "./BusStopsList"
import { useBusStops } from "@/context/BusStopsContext"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import HelpTip from "./HelpTip"

type Props = {
  collapsed: boolean
  onToggleCollapsed: () => void
}

export default function LeftOverlay({ collapsed, onToggleCollapsed }: Props) {
  const { stops, refreshStops } = useBusStops()

  // An address picked on the welcome page arrives as ?q=<label>&lat=&lon=
  const params = useSearchParams()
  const initialQuery = params.get('q') ?? ''
  const initialLat = Number(params.get('lat'))
  const initialLon = Number(params.get('lon'))
  const loadedFromUrl = useRef(false)
  // anchor for the search help tip
  const [searchEl, setSearchEl] = useState<HTMLDivElement | null>(null)

  // Load stops for that address once when the page opens
  useEffect(() => {
    if (loadedFromUrl.current || !refreshStops) return
    if (!params.has('lat') || !params.has('lon') || !Number.isFinite(initialLat) || !Number.isFinite(initialLon)) return
    loadedFromUrl.current = true
    refreshStops({ lat: initialLat, lon: initialLon, label: initialQuery })
  }, [initialLat, initialLon, initialQuery, params, refreshStops])

  return (
    <OverlayBox
      left={50}
      top={80}
      bottom={50}
      width={360}
      ariaLabel="left-overlay"
      collapsed={collapsed}
      onToggleCollapsed={onToggleCollapsed}
      tabLabel="Stops"
      title="Pick a transit stop"
      cornerLabel={stops.length > 0 ? `${stops.length} nearby` : undefined}
      subtitle="See the places it can take you."
    >
      <div style={{ marginBottom: 8 }}>
        <div ref={setSearchEl}>
          <AddressSearch mode="stops" initialQuery={initialQuery} />
        </div>
        <HelpTip id="search" anchorEl={searchEl} placement="right">
          Search for your address here to see all the bus stops near you.
        </HelpTip>
      </div>

      <BusStopsList />
    </OverlayBox>
  )
}
