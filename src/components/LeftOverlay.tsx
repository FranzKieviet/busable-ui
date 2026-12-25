"use client"

import OverlayBox from "./OverlayBox"
import AddressSearch from "./AddressSearch"
import BusStopsList from "./BusStopsList"
import { useBusStops } from "@/context/BusStopsContext"
import { FormControlLabel, Switch, Typography } from "@mui/material"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import HelpTip from "./HelpTip"

type Props = {
  collapsed: boolean
  onToggleCollapsed: () => void
}

export default function LeftOverlay({ collapsed, onToggleCollapsed }: Props) {
  const { stops, searchedLocation, refreshStops, uniqueOnly, setUniqueOnly } = useBusStops()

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
    refreshStops({ lat: initialLat, lon: initialLon })
  }, [initialLat, initialLon, params, refreshStops])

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
      title="Nearby Stops"
      titleAside={stops.length > 0 ? `${stops.length} found` : undefined}
    >
      <div style={{ marginBottom: 8 }}>
        <div ref={setSearchEl}>
          <AddressSearch mode="stops" initialQuery={initialQuery} />
        </div>
        <HelpTip id="search" anchorEl={searchEl} placement="right">
          Search for your address here to see all the bus stops near you.
        </HelpTip>
        <FormControlLabel
          sx={{ mt: 0.5, ml: 0 }}
          label={<Typography variant="body2">Unique routes only</Typography>}
          control={
            <Switch
              size="small"
              checked={uniqueOnly}
              onChange={(e) => {
                const value = e.target.checked
                setUniqueOnly(value)
                // Re-run the current search so the list reflects the new setting
                if (searchedLocation && refreshStops) {
                  const [lon, lat] = searchedLocation
                  refreshStops({ lat, lon, uniqueOnly: value })
                }
              }}
            />
          }
        />
      </div>

      <BusStopsList />
    </OverlayBox>
  )
}
