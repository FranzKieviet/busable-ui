"use client";

import { AppBar, Toolbar, Typography, Box, Button} from "@mui/material";
import Link from "next/link";
import BusableIcon from "./BusableIcon";

const navButtonStyle = {
  color: "gray",
  fontWeight: "bold",
  fontFamily: "Univers, sans-serif",
  transition: "all 0.3s ease",
  "&:hover": {
    color: "#0099D8",
    backgroundColor: "transparent",
  },

  "&::after": {
    content: '""',
    position: "absolute",
    width: "0%",
    height: "2px",
    bottom: 0,
    left: "50%",
    backgroundColor: "#0099D8",
    transition: "all 0.3s ease",
    transform: "translateX(-50%)",
  },

  "&:hover::after": {
    width: "70%",
  },
};

type Props = {
  // optional name shown next to the logo (the welcome page has its own big heading, so it leaves this off)
  title?: string
  // title text color: white suits dark backgrounds; pass navy over the light map
  titleColor?: string
}

export default function Navbar({ title, titleColor = "#fff" }: Props) {
  return (
    <AppBar
      position="fixed"
      color="transparent"
      elevation={0}
      sx={{ top: 0, zIndex: (theme) => theme.zIndex.appBar }}
    >
      <Toolbar>
        {/* Logo and title go back to the landing page (Link adds the basePath) */}
        <Box
          component={Link}
          href="/"
          aria-label="Busable home"
          sx={{ display: "flex", alignItems: "center", gap: 1.5, textDecoration: "none", borderRadius: 2 }}
        >
          <BusableIcon size={56} circle />
          {title && (
            <Typography
              component="span"
              sx={{
                color: titleColor,
                fontFamily: "Univers, sans-serif",
                fontWeight: 600,
                fontSize: 24,
                letterSpacing: "-0.02em",
                // soft halo in the opposite tone keeps the title readable over busy map areas
                textShadow: titleColor === "#fff" ? "0 1px 4px rgba(0,0,0,0.35)" : "0 0 6px rgba(255,255,255,0.9)",
              }}
            >
              {title}
            </Typography>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
}