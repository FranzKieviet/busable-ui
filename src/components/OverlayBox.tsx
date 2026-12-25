"use client"

import React, { ReactNode, createContext } from "react"
import { Box, ButtonBase } from "@mui/material"
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'

type Props = {
  children?: ReactNode
  left?: number
  right?: number
  top?: number
  bottom?: number
  width?: number | string
  zIndex?: number
  bgcolor?: string
  sx?: any
  ariaLabel?: string
  // slid off-screen; the page owns this so the map can use the space
  collapsed?: boolean
  // when set, shows a tab on the panel's inner edge that slides it off-screen and back
  onToggleCollapsed?: () => void
}

// Lets content inside a panel know when it's slid off-screen (e.g. help tips hide with it)
export const PanelCollapsedContext = createContext(false)

// Room left beside an open panel on small screens, so its tab stays reachable
export const COMPACT_TAB_WIDTH = 36
export const COMPACT_GUTTER = COMPACT_TAB_WIDTH + 8

// The collapse tab is level with the bar at the top of the panel: a 48px row plus the borders above and below it
const PANEL_TAB_HEIGHT = 50

const PANEL_BORDER = "1px solid rgba(255,255,255,0.1)"

// Thin, rounded scrollbar that suits the dark panels (standard props for Firefox/new Chrome,
// ::-webkit-scrollbar for Safari and older Chrome)
export const scrollbarSx = {
  scrollbarWidth: "thin",
  scrollbarColor: "rgba(255,255,255,0.22) transparent",
  "&::-webkit-scrollbar": { width: 10 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": {
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 8,
    // transparent border + padding-box clip makes the thumb look thinner and inset from the edge
    border: "3px solid transparent",
    backgroundClip: "padding-box",
  },
  "&::-webkit-scrollbar-thumb:hover": { backgroundColor: "rgba(255,255,255,0.35)" },
} as const

export default function OverlayBox({
  children,
  left,
  right,
  top,
  bottom,
  width = 320,
  zIndex = 1000,
  // medium navy-blue panel, a step lighter than the welcome page's NAVY
  bgcolor = "rgba(28,61,115,0.95)",
  sx,
  ariaLabel,
  collapsed = false,
  onToggleCollapsed,
}: Props) {
  // Below the md breakpoint panels sit flush against the screen edge and shrink to fit
  const positionStyle: any = { position: "fixed", zIndex }
  if (left !== undefined) positionStyle.left = { xs: 0, md: left }
  if (right !== undefined) positionStyle.right = { xs: 0, md: right }
  if (top !== undefined) positionStyle.top = top
  if (bottom !== undefined) positionStyle.bottom = { xs: 24, md: bottom }
  const maxWidth = { xs: `calc(100vw - ${COMPACT_GUTTER}px)`, md: "none" }

  // Which screen edge the panel is docked to; it slides off that way and the tab sits on the other side
  const dockLeft = left !== undefined
  const offset = (dockLeft ? left : right) ?? 0
  const hiddenTransform = dockLeft
    ? { xs: "translateX(-100%)", md: `translateX(calc(-100% - ${offset}px))` }
    : { xs: "translateX(100%)", md: `translateX(calc(100% + ${offset}px))` }
  const ChevronIcon = dockLeft === collapsed ? ChevronRightIcon : ChevronLeftIcon

  return (
    // Outer frame: position, slide animation and the collapse tab (kept outside the scroll area so it isn't clipped)
    <Box
      sx={{
        ...positionStyle,
        width,
        maxWidth,
        transform: collapsed ? hiddenTransform : "none",
        transition: "transform 300ms cubic-bezier(0.4, 0, 0.2, 1)",
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      }}
      aria-label={ariaLabel}
    >
      {onToggleCollapsed && (
        <ButtonBase
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Show panel" : "Hide panel"}
          title={collapsed ? "Show panel" : "Hide panel"}
          sx={{
            position: "absolute",
            top: 0,
            ...(dockLeft ? { left: "100%", borderRadius: "0 10px 10px 0", borderLeft: "none" } : { right: "100%", borderRadius: "10px 0 0 10px", borderRight: "none" }),
            width: { xs: COMPACT_TAB_WIDTH, md: 22 },
            height: PANEL_TAB_HEIGHT,
            bgcolor,
            border: PANEL_BORDER,
            color: "text.secondary",
            boxShadow: 3,
            transition: "color 150ms, background-color 150ms",
            "&:hover": { color: "text.primary", bgcolor: "rgba(40,80,140,0.98)" },
          }}
        >
          <ChevronIcon fontSize="small" />
        </ButtonBase>
      )}

      {/* Scrolling panel body; inert while hidden so its contents can't be tabbed into off-screen */}
      <Box
        inert={collapsed}
        sx={{
          height: "100%",
          bgcolor,
          border: PANEL_BORDER,
          boxShadow: 3,
          borderRadius: 2,
          // square where the collapse tab joins on
          ...(onToggleCollapsed && (dockLeft ? { borderTopRightRadius: 0 } : { borderTopLeftRadius: 0 })),
          p: 2,
          overflow: "auto",
          ...scrollbarSx,
          ...sx,
        }}
      >
      <PanelCollapsedContext.Provider value={collapsed}>{children}</PanelCollapsedContext.Provider>
      </Box>
    </Box>
  )
}
