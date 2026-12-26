"use client"

import { useState } from "react"
import type { ReactNode } from "react"
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography } from "@mui/material"
import AddIcon from "@mui/icons-material/Add"
import CloseIcon from "@mui/icons-material/Close"
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus"
import HelpOutlineIcon from "@mui/icons-material/HelpOutlined"
import { ACCENT, NAVY } from "@/theme"
import BusableIcon from "./BusableIcon"
import HelpTip from "./HelpTip"

const STEPS: { title: string; text: string }[] = [
  { title: 'Search for an address', text: 'Use the search bar, or click a spot on the map, to see the transit stops near it, up to 2.5 km away. Busable covers California.' },
  { title: 'Pick a bus or train', text: 'Choose a line under a stop, or click a stop on the map. Its route appears on the map.' },
  { title: 'Browse the places', text: 'The Places tab lists what’s near each stop on the way, with the ride time and the walk. Stops within 1.5 km of you are left out, since you could walk. Use Filter to change that or choose types.' },
  { title: 'Go there', text: 'Click a place to see the walk to it from the stop, or open Google Maps for directions.' },
]

const STOP_BLUE = '#1e3a8a'

// What the symbols on the map mean, drawn like the map draws them
const SYMBOLS: { symbol: ReactNode; text: string }[] = [
  { symbol: <DirectionsBusIcon sx={{ fontSize: 14, color: '#fff' }} />, text: 'A transit stop. Darker ones are closest to you.' },
  { symbol: '', text: 'A stop with no places to ride to, or one the filter hides.' },
  { symbol: '3', text: 'Several stops close together. Click to zoom in.' },
  { symbol: <AddIcon sx={{ fontSize: 14 }} />, text: 'On a place icon: more places here. Click to zoom in.' },
]

function Heading({ children }: { children: ReactNode }) {
  return (
    <Typography component="h3" sx={{ fontSize: 16, fontWeight: 700, mt: 2.5, mb: 1 }}>
      {children}
    </Typography>
  )
}

function Circle({ bgcolor, color, border, children }: { bgcolor: string; color: string; border?: string; children: ReactNode }) {
  return (
    <Box
      aria-hidden
      sx={{ flexShrink: 0, width: 26, height: 26, borderRadius: '50%', bgcolor, color, border, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}
    >
      {children}
    </Box>
  )
}

const listSx = { listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }

// Two small hops, then a rest until the next round
const bounceSx = {
  '@keyframes help-bounce': {
    '0%, 24%, 100%': { transform: 'translateY(0)' },
    '8%': { transform: 'translateY(-8px)' },
    '16%': { transform: 'translateY(0)' },
    '20%': { transform: 'translateY(-3px)' },
  },
  '@media (prefers-reduced-motion: no-preference)': {
    animation: 'help-bounce 4s ease-in-out 1s infinite',
    // hold still while it's being clicked
    '&:hover, &:focus-visible': { animationPlayState: 'paused' },
  },
}

type Props = {
  // icon size in px
  size?: number
  // hop now and then to get noticed, until it's been opened
  bounce?: boolean
  // text of an arrow pointing at the button, shown on someone's first visit
  invite?: string
}

// "?" button that explains what the site is for and how to use it
export default function HelpButton({ size = 22, bounce = false, invite }: Props) {
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  // The arrow points at the space around the button, which stays put while the button hops
  const [spotEl, setSpotEl] = useState<HTMLElement | null>(null)
  const close = () => setOpen(false)

  return (
    <>
      <Box ref={setSpotEl} component="span" sx={{ display: 'inline-flex' }}>
        <IconButton
          aria-label="About Busable and how to use it"
          title="How to use Busable"
          aria-haspopup="dialog"
          onClick={() => {
            setOpen(true)
            setOpened(true)
          }}
          sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' }, ...(bounce && !opened && bounceSx) }}
        >
          <HelpOutlineIcon sx={{ fontSize: size }} />
        </IconButton>
      </Box>
      {invite && (
        <HelpTip id="welcome" anchorEl={spotEl} placement="left" show={!opened} once>
          {invite}
        </HelpTip>
      )}

      <Dialog
        open={open}
        onClose={close}
        maxWidth="xs"
        fullWidth
        aria-labelledby="help-title"
        slotProps={{ paper: { sx: { bgcolor: '#1c3d73', backgroundImage: 'none', borderRadius: 3 } } }}
      >
        <DialogTitle id="help-title" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 700, pr: 7 }}>
          <BusableIcon size={36} />
          Welcome to Busable
        </DialogTitle>
        <IconButton aria-label="Close" onClick={close} sx={{ position: 'absolute', top: 12, right: 12 }}>
          <CloseIcon />
        </IconButton>

        <DialogContent>
          <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
            Most maps need you to know where you’re going. Busable works the other way around: start with the transit
            near you, and discover the restaurants, parks, shops and more you can reach on a single ride.
          </Typography>

          <Heading>How to use it</Heading>
          <Box component="ol" sx={listSx}>
            {STEPS.map(({ title, text }, i) => (
              <Box component="li" key={title} sx={{ display: 'flex', gap: 1.5 }}>
                <Circle bgcolor={ACCENT} color={NAVY}>{i + 1}</Circle>
                <Box>
                  <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>{title}</Typography>
                  <Typography sx={{ fontSize: 14, lineHeight: 1.45, color: 'text.secondary' }}>{text}</Typography>
                </Box>
              </Box>
            ))}
          </Box>

          <Heading>On the map</Heading>
          <Box component="ul" sx={{ ...listSx, gap: 1 }}>
            {SYMBOLS.map(({ symbol, text }, i) => (
              <Box component="li" key={text} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                {i === 0 ? (
                  <Circle bgcolor={STOP_BLUE} color="#fff" border="1.5px solid #fff">{symbol}</Circle>
                ) : symbol === '' ? (
                  <Box aria-hidden sx={{ flexShrink: 0, width: 11, height: 11, mx: '7.5px', borderRadius: '50%', bgcolor: '#fff', border: '2px solid #7c8598' }} />
                ) : (
                  <Circle bgcolor="#fff" color={NAVY} border={`2px solid ${STOP_BLUE}`}>{symbol}</Circle>
                )}
                <Typography sx={{ fontSize: 14, lineHeight: 1.45, color: 'text.secondary' }}>{text}</Typography>
              </Box>
            ))}
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="contained" onClick={close} sx={{ textTransform: 'none', fontWeight: 700 }}>
            Got it
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
