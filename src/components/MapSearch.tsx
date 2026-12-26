"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Box } from "@mui/material"
import AddressSearch from "./AddressSearch"
import HelpTip from "./HelpTip"
import { COMPACT_GUTTER } from "./OverlayBox"
import { PANEL_LEFT, PANEL_WIDTH } from "./SidePanel"
import { useBusStops } from "@/context/BusStopsContext"

const EDGE_GAP = 12

// Address search between the logo and the side panel, lined up with the panel. Render inside Suspense, since it reads the URL's search params.
export default function MapSearch() {
  const { refreshStops } = useBusStops()

  // An address picked on the welcome page arrives as ?q=<label>&lat=&lon=
  const params = useSearchParams()
  const initialQuery = params.get('q') ?? ''
  const initialLat = Number(params.get('lat'))
  const initialLon = Number(params.get('lon'))
  const loadedFromUrl = useRef(false)
  // anchor for the search help tip
  const [searchEl, setSearchEl] = useState<HTMLElement | null>(null)

  // Load stops for that address once when the page opens
  useEffect(() => {
    if (loadedFromUrl.current || !refreshStops) return
    if (!params.has('lat') || !params.has('lon') || !Number.isFinite(initialLat) || !Number.isFinite(initialLon)) return
    loadedFromUrl.current = true
    refreshStops({ lat: initialLat, lon: initialLon, label: initialQuery })
  }, [initialLat, initialLon, initialQuery, params, refreshStops])

  return (
    <>
      <Box
        ref={setSearchEl}
        sx={{
          position: 'fixed',
          top: 72,
          // ends where the panel does; on small screens the panel touches the screen's edge, so start a little in from it
          left: { xs: EDGE_GAP, md: PANEL_LEFT },
          width: { xs: `calc(min(${PANEL_WIDTH}px, 100vw - ${COMPACT_GUTTER}px) - ${EDGE_GAP}px)`, md: PANEL_WIDTH },
          zIndex: (theme) => theme.zIndex.appBar,
        }}
      >
        <AddressSearch mode="stops" initialQuery={initialQuery} />
      </Box>
      <HelpTip id="search" anchorEl={searchEl} placement="right">
        Search for your address here, or click a spot on the map, to see all the bus stops near you.
      </HelpTip>
    </>
  )
}
