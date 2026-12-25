import { Box } from "@mui/material"
import Image from "next/image"

// Fr logo in the bottom-right corner of every page: goes back to the personal website Busable is part of.
// A plain link, since next/link would add the basePath.
export default function FranzLink() {
  return (
    <Box
      component="a"
      href="https://franzkieviet.com"
      aria-label="Back to franzkieviet.com"
      title="Back to franzkieviet.com"
      sx={{
        position: "fixed",
        // on small screens it fits in the strip of map beside the open panel
        right: { xs: 4, md: 24 },
        bottom: 24,
        width: { xs: 36, md: 52 },
        height: { xs: 36, md: 52 },
        zIndex: "appBar",
        // white like the logo's own background, so the two blend
        bgcolor: "#fff",
        borderRadius: "50%",
        boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "box-shadow 150ms",
        "&:hover": { boxShadow: "0 4px 14px rgba(0,0,0,0.4)" },
        "&:focus-visible": { outline: "3px solid #5cc8ff", outlineOffset: 2 },
        "& img": { width: "65%", height: "auto" },
      }}
    >
      <Image src={`${process.env.NEXT_PUBLIC_BASE_PATH}/franz-logo-bart-theme.png`} alt="" width={34} height={34} />
    </Box>
  )
}
