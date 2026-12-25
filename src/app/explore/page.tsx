"use client";

import { Suspense, useState } from "react";
import { Box, useMediaQuery } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import Navbar from "@/components/Navbar";
import Map from "@/components/Map";
import LeftOverlay from "@/components/LeftOverlay";
import RightOverlay from "@/components/RightOverlay";
import { BusStopsProvider } from "@/context/BusStopsContext";
import { exploreTheme, NAVY } from "@/theme";

type Side = "left" | "right";

// Which panels are open. Wide screens fit both, so each toggles on its own; on small screens they
// would overlap, so opening one closes the other.
function usePanels() {
  const compact = useMediaQuery(exploreTheme.breakpoints.down("md"));
  const [wideOpen, setWideOpen] = useState({ left: true, right: true });
  // starts on the stops panel, since that's where the address search is
  const [compactOpen, setCompactOpen] = useState<Side | null>("left");

  return (side: Side) => ({
    collapsed: compact ? compactOpen !== side : !wideOpen[side],
    onToggleCollapsed: () => {
      if (compact) setCompactOpen((open) => (open === side ? null : side));
      else setWideOpen((open) => ({ ...open, [side]: !open[side] }));
    },
  });
}

export default function Home() {
  const panelProps = usePanels();

  return (
    // Dark navy scheme to match the welcome page
    <ThemeProvider theme={exploreTheme}>
      <BusStopsProvider>
        <Box
          sx={{
            minHeight: "100vh",
            bgcolor: NAVY,
            color: "text.primary",
            // Map popups have a white background; without this they'd inherit the page's white text
            "& .maplibregl-popup-content": {
              color: NAVY,
              fontWeight: 600,
              fontSize: 13,
              borderRadius: "8px",
              // extra right padding leaves room for the close button
              padding: "8px 28px 8px 12px",
              boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
            },
            "& .maplibregl-popup-close-button": {
              color: NAVY,
              fontSize: 18,
              lineHeight: 1,
              top: 4,
              right: 6,
              borderRadius: "4px",
              "&:hover": { bgcolor: "rgba(10,31,68,0.08)" },
            },
            // above all markers, including the home icon and route pin (z-index up to 3)
            "& .maplibregl-popup": { zIndex: 10 },
          }}
        >
          <Navbar title="Busable" titleColor={NAVY} />

          <Map center={[-122.2578, 37.8721]} zoom={15} />

          {/* Left overlay to display Bus Stops. Suspense is required because it reads the URL's
              search params (an address passed from the welcome page). */}
          <Suspense fallback={null}>
            <LeftOverlay {...panelProps("left")} />
          </Suspense>

          {/* Right overlay to display Places */}
          <RightOverlay {...panelProps("right")} />
        </Box>
      </BusStopsProvider>
    </ThemeProvider>
  );
}
