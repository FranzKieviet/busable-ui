import type { SvgIconComponent } from "@mui/icons-material"
import RestaurantIcon from "@mui/icons-material/Restaurant"
import LocalCafeIcon from "@mui/icons-material/LocalCafe"
import LocalBarIcon from "@mui/icons-material/LocalBar"
import TheaterComedyIcon from "@mui/icons-material/TheaterComedy"
import MuseumIcon from "@mui/icons-material/Museum"
import ParkIcon from "@mui/icons-material/Park"
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag"
import SchoolIcon from "@mui/icons-material/School"

export type PlaceCategoryId =
  | 'restaurants'
  | 'cafes'
  | 'nightlife'
  | 'entertainment'
  | 'culture'
  | 'outdoors'
  | 'shopping'
  | 'services'

export type PlaceCategory = {
  id: PlaceCategoryId
  label: string
  color: string
  Icon: SvgIconComponent
  // the same icon's outline, for map markers: they're drawn without React, which is much faster for hundreds of them
  iconPath: string
}

// The 8 major categories, in the order they're shown in the filter
export const PLACE_CATEGORIES: PlaceCategory[] = [
  { id: 'restaurants', label: 'Restaurants', color: '#e8590c', Icon: RestaurantIcon, iconPath: 'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4' },
  { id: 'cafes', label: 'Cafés & Sweets', color: '#a0522d', Icon: LocalCafeIcon, iconPath: 'M20 3H4v10c0 2.21 1.79 4 4 4h6c2.21 0 4-1.79 4-4v-3h2c1.11 0 2-.9 2-2V5c0-1.11-.89-2-2-2m0 5h-2V5h2zM4 19h16v2H4z' },
  { id: 'nightlife', label: 'Bars & Nightlife', color: '#7b2cbf', Icon: LocalBarIcon, iconPath: 'M21 5V3H3v2l8 9v5H6v2h12v-2h-5v-5zM7.43 7 5.66 5h12.69l-1.78 2z' },
  { id: 'entertainment', label: 'Entertainment', color: '#d6336c', Icon: TheaterComedyIcon, iconPath: 'M2 16.5C2 19.54 4.46 22 7.5 22s5.5-2.46 5.5-5.5V10H2zm5.5 2C6.12 18.5 5 17.83 5 17h5c0 .83-1.12 1.5-2.5 1.5M10 13c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1m-5 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1M11 3v6h3v2.5c0-.83 1.12-1.5 2.5-1.5s2.5.67 2.5 1.5h-5v2.89c.75.38 1.6.61 2.5.61 3.04 0 5.5-2.46 5.5-5.5V3zm3 5.08c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1c0 .56-.45 1-1 1m5 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1c0 .56-.45 1-1 1' },
  { id: 'culture', label: 'Arts & Culture', color: '#1971c2', Icon: MuseumIcon, iconPath: 'M22 11V9L12 2 2 9v2h2v9H2v2h20v-2h-2v-9zm-6 7h-2v-4l-2 3-2-3v4H8v-7h2l2 3 2-3h2z' },
  { id: 'outdoors', label: 'Parks & Recreation', color: '#2f9e44', Icon: ParkIcon, iconPath: 'M17 12h2L12 2 5.05 12H7l-3.9 6h6.92v4h3.96v-4H21z' },
  { id: 'shopping', label: 'Shopping', color: '#0c8599', Icon: ShoppingBagIcon, iconPath: 'M18 6h-2c0-2.21-1.79-4-4-4S8 3.79 8 6H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2m-8 4c0 .55-.45 1-1 1s-1-.45-1-1V8h2zm2-6c1.1 0 2 .9 2 2h-4c0-1.1.9-2 2-2m4 6c0 .55-.45 1-1 1s-1-.45-1-1V8h2z' },
  { id: 'services', label: 'Education & Services', color: '#495057', Icon: SchoolIcon, iconPath: 'M5 13.18v4L12 21l7-3.82v-4L12 17zM12 3 1 9l11 6 9-4.91V17h2V9z' },
]

export const PLACE_CATEGORY_BY_ID = Object.fromEntries(PLACE_CATEGORIES.map((c) => [c.id, c])) as Record<PlaceCategoryId, PlaceCategory>

// Upstream place categories that need an explicit group (checked before the suffix rules below)
const EXPLICIT: Record<string, PlaceCategoryId> = {
  // cafés & sweets
  coffee_shop: 'cafes', cafe: 'cafes', tea_room: 'cafes', bubble_tea_shop: 'cafes', dessert_shop: 'cafes',
  ice_cream_shop: 'cafes', gelato_shop: 'cafes', frozen_yogurt_shop: 'cafes', smoothie_juice_bar: 'cafes',
  // food that isn't named *_restaurant
  sandwich_shop: 'restaurants', bagel_shop: 'restaurants', delicatessen: 'restaurants', diner: 'restaurants',
  bistro: 'restaurants', cafeteria: 'restaurants', salad_bar: 'restaurants', tapas_bar: 'restaurants',
  // nightlife
  bar: 'nightlife', cocktail_bar: 'nightlife', pub: 'nightlife', brewery: 'nightlife', beer_bar: 'nightlife',
  beer_garden: 'nightlife', gastropub: 'nightlife',
  // entertainment
  music_venue: 'entertainment', theatre_venue: 'entertainment', performing_arts_venue: 'entertainment',
  arts_and_entertainment: 'entertainment', movie_theater: 'entertainment', escape_room: 'entertainment',
  stadium_arena: 'entertainment',
  // arts & culture
  museum: 'culture', art_museum: 'culture', art_gallery: 'culture', historic_site: 'culture', cultural_center: 'culture',
  // parks & recreation
  park: 'outdoors', hiking_trail: 'outdoors', public_plaza: 'outdoors', swimming_pool: 'outdoors',
  sport_or_fitness_facility: 'outdoors',
  // shopping (most shops are caught by the *_store / *_shop rule)
  bookstore: 'shopping',
  // education & services
  college_university: 'services', campus_building: 'services', library: 'services', community_center: 'services',
  post_office: 'services',
}

// Map an upstream category (e.g. "thai_restaurant") to one of the 8 major categories.
// Anything unrecognised falls into Education & Services so it's never silently hidden.
export function categorizePlace(category: string | null | undefined): PlaceCategoryId {
  const c = (category ?? '').toLowerCase()
  if (EXPLICIT[c]) return EXPLICIT[c]
  if (c.endsWith('_restaurant')) return 'restaurants'
  if (c.endsWith('_bar') || c.endsWith('_pub')) return 'nightlife'
  if (c.endsWith('_store') || c.endsWith('_shop') || c.endsWith('_market')) return 'shopping'
  if (c.endsWith('_museum') || c.endsWith('_gallery')) return 'culture'
  if (c.endsWith('_park') || c.endsWith('_trail')) return 'outdoors'
  return 'services'
}
