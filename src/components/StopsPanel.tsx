"use client"

import { Box, Typography } from "@mui/material"
import BusStopsList from "./BusStopsList"
import RadiusSlider from "./RadiusSlider"
import { useBusStops } from "@/context/BusStopsContext"
import { NAVY } from "@/theme"

// The stops tab: the stops near the searched address
export default function StopsPanel() {
  const { stops, searchedLocation } = useBusStops()

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1, pt: 2 }}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700 }}>
          Pick a transit stop
        </Typography>
        {stops.length > 0 && (
          <Box
            component="span"
            sx={{ flexShrink: 0, px: 1.25, py: 0.5, borderRadius: 999, bgcolor: 'primary.main', color: NAVY, fontSize: 13, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'nowrap' }}
          >
            {stops.length} nearby
          </Box>
        )}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        See the places it can take you.
      </Typography>
      {searchedLocation && <RadiusSlider />}
      <BusStopsList />
    </>
  )
}
