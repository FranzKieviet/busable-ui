"use client"

import React from "react"
import { Box, ButtonBase } from "@mui/material"
import NorthEastIcon from "@mui/icons-material/NorthEast"
import SouthWestIcon from "@mui/icons-material/SouthWest"
import type { BusRoute } from "@/context/BusStopsContext"
import { NAVY } from "@/theme"

// Fallback palette for routes that don't come with a route_color
const ROUTE_COLORS = ['#2563eb', '#16a34a', '#dc2626', '#9333ea', '#ea580c', '#0891b2', '#db2777', '#4f46e5', '#ca8a04', '#0d9488']

export function routeColor(r: BusRoute): string {
  if (r.route_color) return r.route_color.startsWith('#') ? r.route_color : `#${r.route_color}`
  // Hash the short name so the same route always gets the same color
  let h = 0
  for (const c of r.route_short_name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return ROUTE_COLORS[h % ROUTE_COLORS.length]
}

const DIRECTION_LABELS = { 0: 'Outbound', 1: 'Inbound' } as const

export const routeKey = (r: BusRoute) => `${r.route_short_name}:${r.direction ?? ''}`

type BadgeProps = {
  route: BusRoute
  selected?: boolean
  // without onClick the badge is display-only
  onClick?: () => void
}

// Small arrow on a badge's bottom-right corner: ↗ outbound, ↙ inbound. The badge must be position: relative.
function DirectionPip({ route }: { route: BusRoute }) {
  if (route.direction == null) return null
  const color = routeColor(route)
  const DirectionIcon = route.direction === 0 ? NorthEastIcon : SouthWestIcon
  return (
    <Box
      component="span"
      role="img"
      aria-label={DIRECTION_LABELS[route.direction]}
      title={DIRECTION_LABELS[route.direction]}
      sx={{
        position: 'absolute',
        right: -4,
        bottom: -4,
        width: 15,
        height: 15,
        borderRadius: '50%',
        bgcolor: '#fff',
        border: '1.5px solid',
        borderColor: color,
        color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <DirectionIcon sx={{ fontSize: 10 }} />
    </Box>
  )
}

// Dark text on light route colors (e.g. yellow lines), white on the rest
function circleTextColor(hex: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return '#fff'
  const [r, g, b] = m.slice(1).map((c) => parseInt(c, 16))
  return (r * 299 + g * 587 + b * 114) / 1000 > 160 ? NAVY : '#fff'
}

// Bus-number circle at the start of each row in the stops panel; long names stretch it into a pill.
// A plain span, unlike RouteBadge, because the row around it is already a button.
export function RouteCircle({ route }: { route: BusRoute }) {
  const label = route.route_short_name
  const color = routeColor(route)
  return (
    <Box
      component="span"
      sx={{
        position: 'relative',
        flexShrink: 0,
        minWidth: 36,
        height: 36,
        px: label.length > 3 ? 1 : 0,
        borderRadius: 999,
        bgcolor: color,
        color: circleTextColor(color),
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: label.length > 2 ? 12 : 14,
        fontWeight: 700,
        lineHeight: 1,
      }}
    >
      {label}
      <DirectionPip route={route} />
    </Box>
  )
}

// Colored bus-number circle with a direction pip (↗ outbound, ↙ inbound)
export default function RouteBadge({ route, selected, onClick }: BadgeProps) {
  const label = route.route_short_name
  const color = routeColor(route)
  const direction = route.direction != null ? DIRECTION_LABELS[route.direction] : undefined
  return (
    <ButtonBase
      title={[label, direction, route.route_long_name].filter(Boolean).join(' · ')}
      aria-pressed={onClick ? selected : undefined}
      // display-only badges render as a plain span so they aren't focusable buttons
      component={onClick ? 'button' : 'span'}
      disableRipple={!onClick}
      onClick={
        onClick &&
        ((e: React.MouseEvent) => {
          // don't also trigger the card's onSelect
          e.stopPropagation()
          onClick()
        })
      }
      sx={{
        position: 'relative',
        flexShrink: 0,
        transition: 'transform 120ms',
        cursor: onClick ? 'pointer' : 'default',
        '&:hover': onClick ? { transform: 'scale(1.08)' } : undefined,
        // ring around the route whose places are showing in the right panel
        outline: selected ? `2px solid ${color}` : 'none',
        outlineOffset: 2,
        minWidth: 30,
        height: 30,
        px: label.length > 2 ? 0.75 : 0,
        borderRadius: 999,
        bgcolor: color,
        color: '#fff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: label.length > 3 ? 11 : 12,
        fontWeight: 700,
        lineHeight: 1,
        boxShadow: '0 1px 2px rgba(0,0,0,0.15)',
      }}
    >
      {label}
      <DirectionPip route={route} />
    </ButtonBase>
  )
}
