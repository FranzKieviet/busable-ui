"use client"

import { useState } from "react"
import { Box, Button, IconButton, Typography } from "@mui/material"
import CloseIcon from "@mui/icons-material/Close"
import FilterListIcon from "@mui/icons-material/FilterList"
import PlaceCategoryFilter from "./PlaceCategoryFilter"
import HelpTip from "./HelpTip"
import { RouteCircle } from "./RouteBadge"
import { usePlaces } from "@/context/PlacesContext"
import { formatMinutes, longestTripMin } from "@/lib/trip"

// The picked bus, how many places it reaches and how soon, a filter button, and a button to go back to all the stops
export default function PlacesHeader() {
  const { places, visiblePlaces, loading, downstream, clearPlaces } = usePlaces()
  const [filterOpen, setFilterOpen] = useState(false)
  // anchor for the filter help tip
  const [filterEl, setFilterEl] = useState<HTMLElement | null>(null)

  const filtered = visiblePlaces.length < places.length
  const longest = longestTripMin(visiblePlaces)
  const title = !downstream && places.length === 0 ? 'Places'
    : loading ? 'Finding places'
    : `${visiblePlaces.length} ${visiblePlaces.length === 1 ? 'place' : 'places'}`
  // e.g. "of 230 · within 15 min"
  const subtitle = [filtered && `of ${places.length}`, longest != null && `within ${formatMinutes(longest)}`].filter(Boolean).join(' · ')

  return (
    <Box sx={{ p: 2, pb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 40 }}>
        {downstream?.route && <RouteCircle route={downstream.route} />}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.2 }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography sx={{ fontSize: 13, lineHeight: 1.3, color: 'text.secondary' }}>{subtitle}</Typography>
          )}
        </Box>
        {places.length > 0 && (
          <Button
            ref={setFilterEl}
            size="small"
            variant={filtered ? 'contained' : 'outlined'}
            startIcon={<FilterListIcon />}
            aria-expanded={filterOpen}
            onClick={() => setFilterOpen((open) => !open)}
            sx={{
              flexShrink: 0,
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: 1.5,
              ...(!filtered && { color: 'text.primary', borderColor: 'rgba(255,255,255,0.35)', bgcolor: filterOpen ? 'rgba(255,255,255,0.12)' : undefined }),
            }}
          >
            Filter
          </Button>
        )}
        {downstream && (
          <IconButton size="small" aria-label="Back to all stops" title="Back to all stops" onClick={clearPlaces} sx={{ flexShrink: 0, mr: -0.75 }}>
            <CloseIcon />
          </IconButton>
        )}
      </Box>
      <HelpTip id="categories" anchorEl={filterEl} placement="right" show={places.length > 0}>
        Choose which types of places to see here.
      </HelpTip>
      {filterOpen && places.length > 0 && <PlaceCategoryFilter />}
    </Box>
  )
}
