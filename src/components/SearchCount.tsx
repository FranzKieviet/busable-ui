"use client";

import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material";
import { getLogger } from "@/lib/logger";

// Same accent blue as the home page tagline
const ACCENT = "#5cc8ff";

// Tries before giving up (waits 1s, 2s, 4s between them)
const MAX_ATTEMPTS = 4;

// Shows "N addresses explored so far.", loaded when the page mounts (retrying if the API is cold).
// Renders nothing until the count arrives (or if it fails), so the page never shows a broken number.
export default function SearchCount({ sx }: { sx?: SxProps<Theme> }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const url = `${process.env.NEXT_PUBLIC_BASE_PATH}/api/stops?endpoint=${encodeURIComponent("stats/searches")}`;

    // The API can be slow or fail on a cold start (the proxy then returns mock stops),
    // so retry a few times with backoff instead of giving up until the next page refresh.
    async function load(attempt: number) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        // The proxy falls back to mock stops when the API is down, so check the shape
        if (typeof data?.totalSearches !== "number") throw new Error("unexpected response shape");
        if (!cancelled) setCount(data.totalSearches);
      } catch (err) {
        if (cancelled) return;
        if (attempt < MAX_ATTEMPTS) {
          timer = setTimeout(() => load(attempt + 1), 1000 * 2 ** (attempt - 1));
        } else {
          getLogger("SearchCount").error("failed to load search count", err);
        }
      }
    }
    load(1);
    return () => {
      cancelled = true;
      clearTimeout(timer);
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
