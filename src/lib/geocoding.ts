const CITY_OR_LARGER = new Set(['city', 'county', 'state', 'country', 'postcode'])

// "<name or street address>[, <street address for a named place>], <city>", e.g.
// "Oori Rice Triangles, 2177 Shattuck Avenue, Berkeley", "2000 Shattuck Avenue, Berkeley", "Fresno, CA"
export function addressLabel(r: any, text: string): string {
  const primary: string = r.address_line1 || r.name || r.formatted?.split(',')[0] || text
  const parts = [primary]
  // A business or landmark: address_line1 is its name, so add where it is
  // (unless the name is the street itself, e.g. a road named "Union Road")
  if (r.name && r.street && primary === r.name) {
    const street = [r.housenumber, r.street].filter(Boolean).join(' ')
    if (street !== primary) parts.push(street)
  }
  // Cities and regions already read "Fresno, CA", so only add the city to anything smaller
  if (r.city && !CITY_OR_LARGER.has(r.result_type) && r.city !== primary) parts.push(r.city)
  return parts.join(', ')
}

// The address at a point on the map: its label, or null outside California. If it can't be looked up, the
// point still works as a start, so it gets a plain label.
export async function addressAt([lon, lat]: [number, number]): Promise<string | null> {
  const unknown = 'Point on the map'
  const key = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY
  if (!key) return unknown
  try {
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon), format: 'json', lang: 'en', apiKey: key })
    const res = await fetch(`https://api.geoapify.com/v1/geocode/reverse?${params.toString()}`)
    if (!res.ok) throw new Error(`geoapify ${res.status}`)
    const [found] = (await res.json()).results ?? []
    return found?.state_code === 'CA' ? addressLabel(found, unknown) : null
  } catch (err) {
    console.warn('geoapify reverse lookup error', err)
    return unknown
  }
}
