"use client"

import React, { ReactNode, createContext } from "react"
import { Box, ButtonBase, IconButton, Typography } from "@mui/material"
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import SignpostIcon from '@mui/icons-material/Signpost'
import MyLocationIcon from '@mui/icons-material/MyLocation'
import CloseIcon from '@mui/icons-material/Close'
import { NAVY } from '@/theme'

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
  // panel title shown top-left, with optional secondary text (e.g. a result count) beside it
  title?: ReactNode
  titleAside?: ReactNode
  // optional highlighted pill in the panel's top-right corner (e.g. a result count)
  cornerLabel?: ReactNode
  // optional line of secondary text under the title
  subtitle?: ReactNode
  // optional callbacks for the three header buttons (rendered top-right)
  onBusStopsClick?: () => void
  onLocateClick?: () => void
  onCloseClick?: () => void
  // slid off-screen; the page owns this so it can keep both panels from being open on small screens
  collapsed?: boolean
  // when set, shows a tab on the panel's inner edge that slides it off-screen and back
  onToggleCollapsed?: () => void
  // short name written on the tab on small screens, where a closed panel has no other hint
  tabLabel?: string
}

// Lets content inside a panel know when it's slid off-screen (e.g. help tips hide with it)
export const PanelCollapsedContext = createContext(false)

// Room left beside an open panel on small screens, so both panels' tabs stay reachable
const COMPACT_TAB_WIDTH = 36
const COMPACT_GUTTER = COMPACT_TAB_WIDTH + 8

const PANEL_BORDER = "1px solid rgba(255,255,255,0.1)"

// Thin, rounded scrollbar that suits the dark panels (standard props for Firefox/new Chrome,
// ::-webkit-scrollbar for Safari and older Chrome)
const scrollbarSx = {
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
  title,
  titleAside,
  cornerLabel,
  subtitle,
  onBusStopsClick,
  onLocateClick,
  onCloseClick,
  collapsed = false,
  onToggleCollapsed,
  tabLabel,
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
  const name = tabLabel ?? (typeof title === "string" ? title : "panel")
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
          aria-label={`${collapsed ? "Show" : "Hide"} ${name}`}
          title={`${collapsed ? "Show" : "Hide"} ${name}`}
          sx={{
            position: "absolute",
            // staggered on small screens, where an open panel's tab lands next to the other panel's tab
            top: { xs: dockLeft ? "35%" : "65%", md: "50%" },
            transform: "translateY(-50%)",
            ...(dockLeft ? { left: "100%", borderRadius: "0 10px 10px 0", borderLeft: "none" } : { right: "100%", borderRadius: "10px 0 0 10px", borderRight: "none" }),
            width: { xs: COMPACT_TAB_WIDTH, md: 22 },
            height: { xs: 96, md: 64 },
            flexDirection: "column",
            gap: 0.5,
            bgcolor,
            border: PANEL_BORDER,
            color: "text.secondary",
            boxShadow: 3,
            transition: "color 150ms, background-color 150ms",
            "&:hover": { color: "text.primary", bgcolor: "rgba(40,80,140,0.98)" },
          }}
        >
          <ChevronIcon fontSize="small" />
          {tabLabel && (
            <Box component="span" sx={{ display: { xs: "block", md: "none" }, writingMode: "vertical-rl", fontSize: 13, fontWeight: 700 }}>
              {tabLabel}
            </Box>
          )}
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
          p: 2,
          overflow: "auto",
          ...scrollbarSx,
          ...sx,
        }}
      >
      {/* Header: title on the left; buttons on the right, each only shown when its callback is provided */}
      {(title || onBusStopsClick || onLocateClick || onCloseClick) && (
        // baseline alignment sits the small count on the title's text line instead of floating mid-height
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: subtitle ? 0 : 1.5 }}>
          {title && (
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {title}
            </Typography>
          )}
          {titleAside && (
            <Typography variant="caption" color="text.secondary">
              {titleAside}
            </Typography>
          )}
          <Box sx={{ flex: 1 }} />
          {cornerLabel && (
            <Box
              component="span"
              sx={{ flexShrink: 0, px: 1.25, py: 0.5, borderRadius: 999, bgcolor: 'primary.main', color: NAVY, fontSize: 13, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'nowrap' }}
            >
              {cornerLabel}
            </Box>
          )}
          {onBusStopsClick && (
            <IconButton size="small" aria-label="bus stops" onClick={onBusStopsClick}>
              <SignpostIcon fontSize="small" />
            </IconButton>
          )}
          {onLocateClick && (
            <IconButton size="small" aria-label="locate" onClick={onLocateClick}>
              <MyLocationIcon fontSize="small" />
            </IconButton>
          )}
          {onCloseClick && (
            <IconButton size="small" aria-label="close" onClick={onCloseClick}>
              <CloseIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
      )}
      {subtitle && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {subtitle}
        </Typography>
      )}
      <PanelCollapsedContext.Provider value={collapsed}>{children}</PanelCollapsedContext.Provider>
      </Box>
    </Box>
  )
}
