"use client"

import React from "react"
import { Box, Chip, FormControlLabel, Switch, Typography } from "@mui/material"
import { usePlaces } from "@/context/PlacesContext"
import { PLACE_CATEGORIES } from "@/lib/placeCategories"
import { formatDistance, NEAR_START_M } from "@/lib/trip"

function FilterHeading({ children }: { children: string }) {
  return <Typography component="h3" sx={{ mb: 0.5, fontSize: 12, fontWeight: 700, color: 'text.secondary' }}>{children}</Typography>
}

// The filter menu: a switch that leaves out stops near the start, and toggle chips for the 8 major place
// categories. What's left shows in the places panel and on the map.
export default function PlacesFilter() {
  const { places, enabledCategories, toggleCategory, hideNearStops, setHideNearStops, hiddenStopIds } = usePlaces()

  const counts: Record<string, number> = {}
  for (const p of places) {
    if (p.closestStopId && hiddenStopIds.has(p.closestStopId)) continue
    counts[p.group] = (counts[p.group] ?? 0) + 1
  }

  return (
    <Box sx={{ mt: 1.5 }}>
      <FilterHeading>Stops</FilterHeading>
      <FormControlLabel
        sx={{ ml: '-4px', mb: 1 }}
        control={<Switch size="small" checked={hideNearStops} onChange={(e) => setHideNearStops(e.target.checked)} />}
        label={<Typography variant="body2">{`Hide stops within ${formatDistance(NEAR_START_M)} of the start`}</Typography>}
      />
      <FilterHeading>Places</FilterHeading>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        {PLACE_CATEGORIES.map(({ id, label, color, Icon }) => {
          const on = enabledCategories.has(id)
          const count = counts[id] ?? 0
          return (
            <Chip
              key={id}
              size="small"
              icon={<Icon />}
              label={places.length > 0 ? `${label} ${count}` : label}
              onClick={() => toggleCategory(id)}
              aria-pressed={on}
              variant={on ? 'filled' : 'outlined'}
              sx={{
                fontWeight: 600,
                ...(on
                  ? { bgcolor: color, color: '#fff', '& .MuiChip-icon': { color: '#fff' }, '&:hover': { bgcolor: color, filter: 'brightness(0.92)' } }
                  : { color: 'text.secondary', borderColor: 'divider', '& .MuiChip-icon': { color } }),
                // dim categories with nothing in the current results
                opacity: places.length > 0 && count === 0 ? 0.5 : 1,
              }}
            />
          )
        })}
      </Box>
    </Box>
  )
}
