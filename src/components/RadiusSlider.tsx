"use client"

import { useState } from "react"
import { Box, Slider, Typography } from "@mui/material"
import { MAX_RADIUS_M, MIN_RADIUS_M, useBusStops } from "@/context/BusStopsContext"
import { formatDistance, WALK_M_PER_MIN } from "@/lib/trip"

// How far from the address to look for stops. Searches when it's let go of, not on every step.
export default function RadiusSlider() {
  const { radiusM, setRadiusM } = useBusStops()
  // where the handle is while it's being dragged
  const [dragged, setDragged] = useState<number | null>(null)
  const value = dragged ?? radiusM

  return (
    <Box sx={{ mb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Typography id="radius-label" variant="body2">Look for stops within</Typography>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {formatDistance(value)}
          <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>{` · ${Math.round(value / WALK_M_PER_MIN)} min walk`}</Box>
        </Typography>
      </Box>
      {/* room at the sides for the handle */}
      <Box sx={{ px: 1.5, overflow: 'hidden' }}>
        <Slider
          size="small"
          aria-labelledby="radius-label"
          value={value}
          min={MIN_RADIUS_M}
          max={MAX_RADIUS_M}
          step={500}
          marks
          getAriaValueText={formatDistance}
          onChange={(_e, next) => setDragged(next as number)}
          onChangeCommitted={(_e, next) => {
            setDragged(null)
            setRadiusM(next as number)
          }}
        />
      </Box>
    </Box>
  )
}
