import type { StaticImageData } from "next/image"

type LogoModule = StaticImageData | { default: StaticImageData }
type LogoContext = { keys(): string[]; (key: string): LogoModule }

// Every file in assests/logos, bundled at build time. Files are named by agency slug (the API's
// `agency` field), so adding an agency's logo only takes dropping in <slug>.svg or <slug>.png.
// @ts-expect-error require.context comes from the bundler and isn't in Node's types
const files: LogoContext = require.context("../assests/logos", false, /\.(svg|png)$/)

const AGENCY_LOGOS = new Map<string, StaticImageData>(
  files.keys().map((key) => {
    const file = files(key)
    const slug = key.replace(/^.*\//, "").replace(/\.\w+$/, "")
    return [slug, "default" in file ? file.default : file]
  }),
)

// White artwork that would vanish on the usual light label
const NEEDS_DARK_LABEL = new Set([
  "emery-express",
  "la-metro-bus",
  "la-metro-rail",
  "los-angeles-county-department-of-public-works",
  "los-angeles-county-shuttles",
  "san-francisco-municipal-transportation-agency",
  "sunline-transit-agency",
  "tcat",
  "yarts",
])

export const LOGO_MAX_WIDTH = 54
const LOGO_MAX_HEIGHT = 34

export type AgencyLogo = { src: StaticImageData; width: number; height: number; darkLabel: boolean }

// The agency's logo, scaled to fit the label: wide logos fill its width, square seals its height.
// Sizes are explicit because many of the SVGs have only a viewBox and would otherwise collapse.
export function getAgencyLogo(slug?: string): AgencyLogo | undefined {
  const src = slug ? AGENCY_LOGOS.get(slug) : undefined
  if (!slug || !src) return undefined
  const scale = Math.min(LOGO_MAX_WIDTH / src.width, LOGO_MAX_HEIGHT / src.height)
  return {
    src,
    width: Math.round(src.width * scale),
    height: Math.round(src.height * scale),
    darkLabel: NEEDS_DARK_LABEL.has(slug),
  }
}
