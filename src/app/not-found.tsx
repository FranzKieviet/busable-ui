"use client";

import Link from "next/link";
import { Box, Button, Typography } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import BusableIcon from "@/components/BusableIcon";
import { exploreTheme, NAVY } from "@/theme";

// Shown for any address that isn't a page
export default function NotFound() {
  return (
    <ThemeProvider theme={exploreTheme}>
      <Box
        component="main"
        sx={{
          minHeight: "100vh",
          bgcolor: NAVY,
          color: "text.primary",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          gap: 2,
          p: 3,
        }}
      >
        <BusableIcon size={140} circle />
        <Typography component="h1" sx={{ fontSize: 32, fontWeight: 700, mt: 1 }}>
          This stop doesn’t exist
        </Typography>
        <Typography color="text.secondary">We couldn’t find the page you were looking for.</Typography>
        <Button component={Link} href="/" variant="contained" sx={{ mt: 1, textTransform: "none", fontWeight: 700 }}>
          Back to Busable
        </Button>
      </Box>
    </ThemeProvider>
  );
}
