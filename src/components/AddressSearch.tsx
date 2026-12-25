"use client"

import React, { useState, useRef } from "react"
import { TextField, Autocomplete, CircularProgress, IconButton } from "@mui/material"
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined"
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined"
import { useBusStops } from "@/context/BusStopsContext"
import { usePlaces } from '@/context/PlacesContext'
import { getLogger } from '@/lib/logger'

// Suggestions are limited to California:
// - `filter=rect:` keeps results inside a bounding box (lon1,lat1,lon2,lat2). Boxes let through
//   parts of neighboring states and Mexico, so results are also checked for state_code "CA"
// - `bias` ranks results near the map's default center (Berkeley) first
//
// Geoapify answers fast for addresses in any box, but searching names of businesses and landmarks
// across all of California can take 2-3s; the same search in a smaller region takes about half that.
// So text starting with a digit (an address) searches California only, and anything else searches
// the Bay Area and Southern California too, showing whichever answers first.
const CALIFORNIA_RECT = '-124.5,32.5,-114.1,42.0'
const BAY_AREA_RECT = '-123.1,36.9,-121.5,38.5'
const SOCAL_RECT = '-121.0,32.5,-114.1,35.8'
const SEARCH_BIAS: [number, number] = [-122.2578, 37.8721] // [lon, lat]
const MAX_SUGGESTIONS = 6
// Wait this long after the last keystroke before looking up suggestions
const SUGGESTION_DEBOUNCE_MS = 150

// Boxes to search for this text, in display order: California-wide first, since it ranks across
// the whole state (e.g. "fresno" finds the city there, but only streets named Fresno in the regions)
function searchAreas(text: string): string[] {
  return /^\d/.test(text.trim()) ? [CALIFORNIA_RECT] : [CALIFORNIA_RECT, BAY_AREA_RECT, SOCAL_RECT]
}

// One Geoapify autocomplete lookup in one box; returns its California results
async function searchArea(text: string, rect: string, key: string): Promise<AddressSuggestion[]> {
  const params = new URLSearchParams({
    text,
    // ask for extra so there are still enough after dropping non-California results
    limit: '10',
    format: 'json',
    lang: 'en',
    filter: `rect:${rect}`,
    bias: `proximity:${SEARCH_BIAS[0]},${SEARCH_BIAS[1]}`,
    apiKey: key,
  })
  const res = await fetch(`https://api.geoapify.com/v1/geocode/autocomplete?${params.toString()}`)
  if (!res.ok) throw new Error(`geoapify ${res.status}`)
  const data = await res.json()
  const rawList = Array.isArray(data.features) ? data.features : Array.isArray(data.results) ? data.results : []
  const inCalifornia = rawList.filter((f: any) => (f.properties?.state_code ?? f.state_code) === 'CA')
  return inCalifornia.map((f: any) => {
    const geom = f.geometry?.coordinates
    const lon = geom?.[0] ?? f.lon ?? f.longitude ?? f.properties?.lon
    const lat = geom?.[1] ?? f.lat ?? f.latitude ?? f.properties?.lat
    return { label: suggestionLabel(f.properties ?? f, text), lon, lat }
  })
}

const CITY_OR_LARGER = new Set(['city', 'county', 'state', 'country', 'postcode'])

// "<name or street address>[, <street address for a named place>], <city>", e.g.
// "Oori Rice Triangles, 2177 Shattuck Avenue, Berkeley", "2000 Shattuck Avenue, Berkeley", "Fresno, CA"
function suggestionLabel(r: any, text: string): string {
  const primary: string = r.address_line1 || r.name || r.formatted?.split(',')[0] || text
  const parts = [primary]
  // A business or landmark: address_line1 is its name, so add where it is
  // (unless the name is the street itself, e.g. a road named "Union Road")
  if (r.name && r.street && primary === r.name) {
    const street = [r.housenumber, r.street].filter(Boolean).join(' ')
    if (street !== primary) parts.push(street)
  }
  // Cities and regions already read "Fresno, CA", so only add the city to anything smaller
  if (r.city && !CITY_OR_LARGER.has(r.result_type) && r.city !== primary) parts.push(r.city)
  return parts.join(', ')
}

// Combine each box's results in searchAreas order, dropping repeats (e.g. the same place found in
// California and the Bay Area, or two segments of one street that both read "Telegraph Avenue, Berkeley")
function mergeSuggestions(lists: (AddressSuggestion[] | null)[]): AddressSuggestion[] {
  const seen = new Set<string>()
  const merged: AddressSuggestion[] = []
  for (const s of lists.flatMap((l) => l ?? [])) {
    if (seen.has(s.label)) continue
    seen.add(s.label)
    merged.push(s)
  }
  return merged.slice(0, MAX_SUGGESTIONS)
}

export type AddressSuggestion = { label: string; lat: number; lon: number }

type AddressSearchProps = {
  mode?: 'stops' | 'places' | 'both'
  // When set, a picked address is handed to this instead of loading stops/places here
  onPick?: (s: AddressSuggestion) => void
  // Text to show in the box initially (e.g. an address passed in from another page)
  initialQuery?: string
  // 'bar': white pill over the map. 'hero': large pill with an arrow button (welcome page).
  variant?: 'bar' | 'hero'
  placeholder?: string
  // hero only: arrow clicked with no suggestion to pick (e.g. nothing typed yet)
  onSubmitEmpty?: () => void
}

export default function AddressSearch({
  mode = 'both',
  onPick,
  initialQuery = '',
  variant = 'bar',
  placeholder = 'Search by address',
  onSubmitEmpty,
}: AddressSearchProps) {
  const { refreshStops, setStops, setSearchedLocation } = useBusStops()
  const { refreshPlaces, clearPlaces } = usePlaces()
  const [query, setQuery] = useState(initialQuery)
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const fetchTimer = useRef<number | null>(null)
  // Incremented per request. While typing, a request is sent before the previous one returns,
  // so any response newer than the one on screen is shown; only waiting for the latest would
  // leave the list empty until typing stops.
  const requestId = useRef(0)
  const shownId = useRef(0)
  // Requests up to this id were cancelled (an option was picked or the box was cleared)
  // and must not reopen the dropdown
  const cancelledThrough = useRef(0)

  async function fetchSuggestions(text: string) {
    const id = ++requestId.current
    const key = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY
    if (!text || !key) {
      setSuggestions([])
      setSuggestionsLoading(false)
      return
    }
    // Also set on the keystroke; set again here in case an older response turned it off meanwhile
    setSuggestionsLoading(true)
    const areas = searchAreas(text)
    // Each box's results as they arrive; null until that box answers
    const found: (AddressSuggestion[] | null)[] = areas.map(() => null)
    let pending = areas.length

    // Show what has arrived so far. An empty list only replaces what's on screen once every box
    // has answered, so a fast box with no matches doesn't blank the previous suggestions.
    function show() {
      if (id <= cancelledThrough.current || id < shownId.current) return
      const items = mergeSuggestions(found)
      if (items.length === 0 && pending > 0) return
      shownId.current = id
      setSuggestions(items)
      setOpen(items.length > 0)
    }

    await Promise.all(areas.map(async (rect, i) => {
      try {
        found[i] = await searchArea(text, rect, key)
      } catch (err) {
        console.warn('geoapify suggestions error', err)
        found[i] = []
      }
      pending--
      show()
    }))
    if (id === requestId.current) setSuggestionsLoading(false)
  }

  // Clear whatever this search box populates. Places are always cleared: they're either
  // searched here or loaded from a route on one of the stops being cleared.
  function clearResults() {
    // with onPick, results live elsewhere (e.g. on the next page), so there's nothing to clear here
    if (onPick) return
    if (mode === 'stops' || mode === 'both') {
      setStops([])
      if (setSearchedLocation) setSearchedLocation(null)
    }
    clearPlaces()
  }

  async function handleSelect(_e: any, value: any) {
    // Enter on typed text (no option highlighted) arrives as a string: use the top suggestion
    const sel = typeof value === 'string' ? suggestions[0] : value
    // Cancel any pending or in-flight suggestion lookup so it can't reopen the list
    if (fetchTimer.current) window.clearTimeout(fetchTimer.current)
    cancelledThrough.current = requestId.current
    setSuggestionsLoading(false)
    setOpen(false)
    if (sel && sel.lat != null && sel.lon != null) {
      const latNum = Number(sel.lat)
      const lonNum = Number(sel.lon)
      getLogger('AddressSearch').debug('selection', { lat: sel.lat, lon: sel.lon, latNum, lonNum })
      if (typeof value === 'string') setQuery(sel.label)
      if (onPick) {
        onPick({ label: sel.label, lat: latNum, lon: lonNum })
        return
      }
      const promises: Promise<any>[] = []
      const shouldRefreshStops = mode === 'stops' || mode === 'both'
      const shouldRefreshPlaces = mode === 'places' || mode === 'both'
      // the route showing starts at one of the old address's stops
      if (shouldRefreshStops) clearPlaces()
      if (shouldRefreshStops && refreshStops) promises.push(refreshStops({ lat: latNum, lon: lonNum, label: sel.label }))
      if (shouldRefreshPlaces && refreshPlaces) promises.push(refreshPlaces({ lat: latNum, lon: lonNum }))
      if (promises.length > 0) await Promise.allSettled(promises)
    }
  }

  const hero = variant === 'hero'

  // hero arrow: pick the top suggestion, or hand off when there's nothing to pick
  function submit() {
    if (suggestions[0]) handleSelect(null, suggestions[0])
    else onSubmitEmpty?.()
  }

  return (
    <Autocomplete
      freeSolo
      inputValue={query}
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      filterOptions={(opts) => opts}
      options={suggestions}
      autoHighlight
      autoComplete
      getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.label || '')}
      onInputChange={(_e, value, reason) => {
        setQuery(value)
        if (value === '') {
          // Search cleared (X button or text deleted): drop pending lookups and clear the results
          if (fetchTimer.current) window.clearTimeout(fetchTimer.current)
          cancelledThrough.current = requestId.current
          setSuggestions([])
          setSuggestionsLoading(false)
          setOpen(false)
          clearResults()
          return
        }
        // Only look up suggestions for typed text; selecting an option also fills the input
        if (reason !== 'input') return
        if (fetchTimer.current) window.clearTimeout(fetchTimer.current)
        // Show the spinner from the keystroke, not just once the request starts
        setSuggestionsLoading(true)
        fetchTimer.current = window.setTimeout(() => fetchSuggestions(value), SUGGESTION_DEBOUNCE_MS)
      }}
      onChange={handleSelect}
      renderOption={(props, option: any) => (
        <li {...props} key={`${option.label}-${option.lat}-${option.lon}`}>
          <div>
            <div style={{ fontSize: 13 }}>{option.label}</div>
          </div>
        </li>
      )}
      renderInput={(params) =>
        hero ? (
          <TextField
            {...params}
            placeholder={placeholder}
            fullWidth
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                startAdornment: (
                  <>
                    <SearchOutlinedIcon sx={{ color: HERO_NAVY, ml: 1 }} />
                    {params.slotProps.input.startAdornment}
                  </>
                ),
                endAdornment: (
                  <>
                    {suggestionsLoading && <CircularProgress size={18} sx={{ color: HERO_NAVY }} />}
                    {params.slotProps.input.endAdornment}
                    <IconButton
                      aria-label="Search"
                      onClick={submit}
                      sx={{ bgcolor: HERO_NAVY, color: '#fff', width: 38, height: 38, '&:hover': { bgcolor: '#16356e' } }}
                    >
                      <ArrowForwardOutlinedIcon fontSize="small" />
                    </IconButton>
                  </>
                ),
              },
            }}
            sx={heroFieldSx}
          />
        ) : (
          <TextField
            {...params}
            size="small"
            placeholder={placeholder}
            fullWidth
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                startAdornment: (
                  <>
                    <SearchOutlinedIcon fontSize="small" sx={{ ml: 0.5 }} />
                    {params.slotProps.input.startAdornment}
                  </>
                ),
                endAdornment: (
                  <>
                    {suggestionsLoading && <CircularProgress color="inherit" size={16} />}
                    {params.slotProps.input.endAdornment}
                  </>
                ),
              },
            }}
            sx={barFieldSx}
          />
        )
      }
    />
  )
}

const HERO_NAVY = '#0a1f44'

// White pill that stands out from the light map; its text and icons are navy, since the page's theme is dark
const barFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 999,
    bgcolor: '#fff',
    color: HERO_NAVY,
    fontSize: 15,
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
    '& fieldset': { borderColor: 'rgba(10,31,68,0.12)' },
    '&:hover fieldset': { borderColor: 'rgba(10,31,68,0.3)' },
    '& .MuiAutocomplete-endAdornment .MuiIconButton-root': { color: HERO_NAVY },
    '& input::placeholder': { color: HERO_NAVY, opacity: 0.65 },
  },
}

// Large off-white pill used on the welcome page
const heroFieldSx = {
  '& .MuiOutlinedInput-root': {
    // room on the right for the clear (x) button plus the arrow
    pl: 1.5,
    pr: '8px !important',
    py: '6px !important',
    borderRadius: 999,
    bgcolor: '#eef2f8',
    color: '#1f2a44',
    fontSize: { xs: 15, sm: 17 },
    boxShadow: '0 6px 18px rgba(0,0,0,0.22)',
    transition: 'box-shadow 150ms, background-color 150ms',
    '& fieldset': { borderColor: 'rgba(10,31,68,0.08)' },
    '&:hover': { bgcolor: '#f6f8fc' },
    '&:hover fieldset': { borderColor: 'rgba(10,31,68,0.15)' },
    '&.Mui-focused': { bgcolor: '#f6f8fc', boxShadow: '0 10px 24px rgba(0,0,0,0.3), 0 0 0 3px rgba(92,200,255,0.35)' },
    '&.Mui-focused fieldset': { borderColor: 'transparent' },
  },
  '& .MuiAutocomplete-endAdornment': { position: 'static', display: 'flex', alignItems: 'center', gap: 0.5, transform: 'none' },
  '& input::placeholder': { color: '#4a5670', opacity: 1 },
} as const
