import { Box } from "@mui/material"
import Image from "next/image"
// The same file as the browser tab icon
import icon from "@/app/icon.svg"

type Props = {
  size: number
  // on a circle of the icon's own background color, with room for the ears
  circle?: boolean
}

// Busable's cat icon. Decorative: it always sits next to text, so screen readers skip it.
export default function BusableIcon({ size, circle = false }: Props) {
  const iconSize = circle ? Math.round(size * 0.8) : size
  const image = <Image src={icon} alt="" width={iconSize} height={iconSize} style={{ display: "block", flexShrink: 0 }} />
  if (!circle) return image
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: "50%",
        bgcolor: "#363B70",
        boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {image}
    </Box>
  )
}
