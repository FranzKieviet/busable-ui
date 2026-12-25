import names from "./agencyNames.json"

// Display names by agency slug, copied from the backend's agencies/agencies.json (the API only sends
// the slug). An agency missing from the copy falls back to its slug in title case.
export function getAgencyName(slug?: string): string | undefined {
  if (!slug) return undefined
  return (names as Record<string, string>)[slug] ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}
