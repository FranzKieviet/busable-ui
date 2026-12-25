"use client"

import { useState } from "react"
import type { ReactNode } from "react"
import { Box, Tab, Tabs } from "@mui/material"
import HelpButton from "./HelpButton"
import OverlayBox, { COMPACT_TAB_WIDTH, PanelCollapsedContext, scrollbarSx } from "./OverlayBox"
import StopsPanel from "./StopsPanel"
import PlacesList from "./PlacesList"
import PlacesHeader from "./PlacesHeader"
import { useBusStops } from "@/context/BusStopsContext"
import { usePlaces } from "@/context/PlacesContext"

export const PANEL_LEFT = 50
export const PANEL_WIDTH = 360
const COLLAPSE_TAB_WIDTH = 22
// How much of the map's left side the open panel covers: on wide screens, and on compact ones where it touches the edge
export const PANEL_COVERS_PX = PANEL_LEFT + PANEL_WIDTH + COLLAPSE_TAB_WIDTH
export const PANEL_COVERS_COMPACT_PX = PANEL_WIDTH + COMPACT_TAB_WIDTH

type TabId = 'stops' | 'places'

const tabId = (id: TabId) => `side-panel-tab-${id}`
const paneId = (id: TabId) => `side-panel-${id}`

// One tab's content. Both stay laid out on top of each other, only one visible, so each keeps its scroll
// position and can scroll to something picked on the map before it's shown.
function Pane({ id, active, collapsed, header, children }: { id: TabId; active: boolean; collapsed: boolean; header?: ReactNode; children: ReactNode }) {
  return (
    <Box
      role="tabpanel"
      id={paneId(id)}
      aria-labelledby={tabId(id)}
      sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', visibility: active ? 'visible' : 'hidden' }}
    >
      {/* help tips hide along with their tab */}
      <PanelCollapsedContext.Provider value={collapsed || !active}>
        {header}
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pl: 2, pr: 1.5, pb: 2, ...scrollbarSx }}>{children}</Box>
      </PanelCollapsedContext.Provider>
    </Box>
  )
}

type Props = {
  collapsed: boolean
  onToggleCollapsed: () => void
  // whether the open panel hides the map (phones), so it has to close to show a place on it
  coversMap: boolean
}

// The panel beside the map: a tab for the nearby stops and one for the places the picked bus goes to
export default function SidePanel({ collapsed, onToggleCollapsed, coversMap }: Props) {
  const { downstream, highlightedPlaceId } = usePlaces()
  const [tab, setTab] = useState<TabId>('stops')

  // Picking a bus opens its places; going back (the X, or "Back" on the bus) returns to the stops
  const [shownFor, setShownFor] = useState(downstream)
  if (downstream !== shownFor) {
    setShownFor(downstream)
    setTab(downstream ? 'places' : 'stops')
  }
  // So does searching for a new address
  const { searchedLocation } = useBusStops()
  const [shownAt, setShownAt] = useState(searchedLocation)
  if (searchedLocation !== shownAt) {
    setShownAt(searchedLocation)
    setTab('stops')
  }
  // A place clicked on the map is shown in its list
  if (highlightedPlaceId && tab !== 'places') setTab('places')

  return (
    <OverlayBox
      left={PANEL_LEFT}
      // below the logo and the address search
      top={124}
      bottom={50}
      width={PANEL_WIDTH}
      ariaLabel="Stops and places"
      collapsed={collapsed}
      onToggleCollapsed={onToggleCollapsed}
      sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', p: 0 }}
    >
      <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', pr: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Tabs
          value={tab}
          onChange={(_e, value: TabId) => setTab(value)}
          variant="fullWidth"
          aria-label="Stops and places"
          sx={{ flex: 1, '& .MuiTab-root': { textTransform: 'none', fontSize: 15, fontWeight: 700 } }}
        >
          <Tab value="stops" label="Stops" id={tabId('stops')} aria-controls={paneId('stops')} />
          <Tab value="places" label="Places" id={tabId('places')} aria-controls={paneId('places')} />
        </Tabs>
        <HelpButton />
      </Box>

      <Box sx={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <Pane id="stops" active={tab === 'stops'} collapsed={collapsed}>
          <StopsPanel />
        </Pane>
        <Pane id="places" active={tab === 'places'} collapsed={collapsed} header={<PlacesHeader />}>
          <PlacesList onShowOnMap={coversMap ? onToggleCollapsed : undefined} />
        </Pane>
      </Box>
    </OverlayBox>
  )
}
