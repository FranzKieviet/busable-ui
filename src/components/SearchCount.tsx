"use client";

import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material";
import { getLogger } from "@/lib/logger";

// Same accent blue as the home page tagline
const ACCENT = "#5cc8ff";

// Shows "N addresses explored so far.", loaded once when the page mounts.
// Renders nothing until the count arrives (or if it fails), so the page never shows a broken number.
export default function SearchCount({ sx }: { sx?: SxProps<Theme> }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const url = `${process.env.NEXT_PUBLIC_BASE_PATH}/api/stops?endpoint=${encodeURIComponent("stats/searches")}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        // The proxy falls back to mock stops when the API is down, so check the shape
        if (!cancelled && typeof data?.totalSearches === "number") setCount(data.totalSearches);
      } catch (err) {
        getLogger("SearchCount").error("failed to load search count", err);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (count === null) return null;

  return (
    <Typography sx={sx}>
      <Box component="span" sx={{ color: ACCENT, fontWeight: 600 }}>
        {count.toLocaleString()}
      </Box>{" "}
      {count === 1 ? "address" : "addresses"} explored so far.
    </Typography>
  );
}
