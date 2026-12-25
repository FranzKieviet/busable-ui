type Point = [number, number]

// Points drawn between each pair of stops
const CURVE_STEPS = 16

// A smooth curve through every point: a centripetal Catmull-Rom spline, which doesn't loop or
// overshoot when stops are unevenly spaced.
export function smoothLine(input: Point[]): Point[] {
  // Repeated points would divide by zero below
  const points = input.filter((p, i) => i === 0 || p[0] !== input[i - 1][0] || p[1] !== input[i - 1][1])
  if (points.length < 3) return points

  const mirror = (a: Point, b: Point): Point => [2 * a[0] - b[0], 2 * a[1] - b[1]]
  const n = points.length
  // Extra point at each end so the curve also covers the first and last pair
  const all = [mirror(points[0], points[1]), ...points, mirror(points[n - 1], points[n - 2])]
  const knot = (t: number, a: Point, b: Point) => t + Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]))
  const mix = (a: Point, b: Point, ta: number, tb: number, t: number): Point => {
    const k = (t - ta) / (tb - ta)
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  }

  const curve: Point[] = [points[0]]
  for (let i = 1; i < all.length - 2; i++) {
    const [p0, p1, p2, p3] = [all[i - 1], all[i], all[i + 1], all[i + 2]]
    const t0 = 0
    const t1 = knot(t0, p0, p1)
    const t2 = knot(t1, p1, p2)
    const t3 = knot(t2, p2, p3)
    for (let s = 1; s <= CURVE_STEPS; s++) {
      const t = t1 + ((t2 - t1) * s) / CURVE_STEPS
      const a1 = mix(p0, p1, t0, t1, t)
      const a2 = mix(p1, p2, t1, t2, t)
      const a3 = mix(p2, p3, t2, t3, t)
      curve.push(mix(mix(a1, a2, t0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t))
    }
  }
  return curve
}

// Short map labels: of "Shattuck Av & Vine St", keep the street the trip's other stops don't share ("Vine St").
export function shortStopNames(names: string[]): string[] {
  const streets = names.map((name) => name.replace(/\s*\(.*\)\s*$/, "").split(/\s+(?:&|at|@)\s+/i))
  const uses = new Map<string, number>()
  streets.flat().forEach((s) => uses.set(s, (uses.get(s) ?? 0) + 1))
  return streets.map((parts, i) => {
    if (parts.length !== 2) return names[i]
    const [a, b] = parts
    // The cross street is usually written second, so it wins a tie
    return uses.get(a)! < uses.get(b)! ? a : b
  })
}
