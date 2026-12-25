// MapLibre draws vector tiles in a web worker that it loads from its own file, which the Next.js bundle
// doesn't serve. Copy that file (and the one it imports) into public/ so the app can. Runs before dev and build.
import { copyFileSync, mkdirSync } from "node:fs"

const from = "node_modules/maplibre-gl/dist"
const to = "public/maplibre"

mkdirSync(to, { recursive: true })
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) copyFileSync(`${from}/${file}`, `${to}/${file}`)
