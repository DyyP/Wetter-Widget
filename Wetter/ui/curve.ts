/**
 * Geometrie der Temperaturkurve, reine Rechnung ohne Scripting-APIs. Die
 * Ansicht macht daraus nur noch Pfade.
 */

export interface Point {
  x: number
  y: number
}

/** Kubisches Bézier-Stück vom vorigen Punkt nach `to` */
export interface CubicSegment {
  to: Point
  control1: Point
  control2: Point
}

/**
 * Ein Punkt pro Wert, gleichmäßig von `inset` bis `width - inset` (Platz für
 * die Beschriftung an den Enden). Der höchste Wert liegt bei `top`, der
 * tiefste bei `top + height`; sind alle gleich, in der Mitte.
 */
export function curvePoints(values: readonly number[], width: number, inset: number, top: number, height: number): Point[] {
  const max = Math.max(...values)
  const min = Math.min(...values)
  const step = values.length > 1 ? (width - 2 * inset) / (values.length - 1) : 0
  return values.map((value, i) => ({
    x: values.length > 1 ? inset + i * step : width / 2,
    y: max === min ? top + height / 2 : top + ((max - value) / (max - min)) * height,
  }))
}

/**
 * Weiche Kurve durch alle Punkte, die zwischen zwei Punkten nie über deren
 * Werte hinausschießt (monotone kubische Interpolation nach Fritsch und
 * Carlson). So entsteht zwischen 3° und 3° keine Delle bis 3,4°.
 */
export function monotoneSegments(points: readonly Point[]): CubicSegment[] {
  const n = points.length
  if (n < 2) return []
  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const a = points[i] as Point
    const b = points[i + 1] as Point
    dx.push(b.x - a.x)
    slope.push((b.y - a.y) / (b.x - a.x))
  }
  // Tangenten: Mittel der Nachbarsteigungen, 0 an Extremstellen
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0] as number
    if (i === n - 1) return slope[n - 2] as number
    const before = slope[i - 1] as number
    const after = slope[i] as number
    return before * after > 0 ? (before + after) / 2 : 0
  })
  // Zu steile Tangenten begrenzen, damit kein Stück überschwingt
  for (let i = 0; i < n - 1; i++) {
    const d = slope[i] as number
    if (d === 0) {
      tangent[i] = 0
      tangent[i + 1] = 0
      continue
    }
    const alpha = (tangent[i] as number) / d
    const beta = (tangent[i + 1] as number) / d
    const length = Math.hypot(alpha, beta)
    if (length > 3) {
      tangent[i] = (3 / length) * alpha * d
      tangent[i + 1] = (3 / length) * beta * d
    }
  }
  return points.slice(1).map((to, i) => {
    const from = points[i] as Point
    const third = (dx[i] as number) / 3
    return {
      to,
      control1: { x: from.x + third, y: from.y + (tangent[i] as number) * third },
      control2: { x: to.x - third, y: to.y - (tangent[i + 1] as number) * third },
    }
  })
}

export interface ValueLabel {
  x: number
  y: number
  value: number
}

/**
 * Ein Wert pro gleichbleibender Strecke, in deren Mitte: 8, 8, 8 → eine 8
 * über der mittleren Stunde. Stehen zwei Werte enger als `minGap`, bleibt der
 * wichtigere: zuerst jetzt, dann Höchst- und Tiefstwert, dann längere Strecken.
 */
export function valueLabels(values: readonly number[], points: readonly Point[], minGap: number): ValueLabel[] {
  const runs: { value: number; start: number; end: number }[] = []
  values.forEach((value, i) => {
    const last = runs[runs.length - 1]
    if (last !== undefined && last.value === value) last.end = i
    else runs.push({ value, start: i, end: i })
  })
  const max = Math.max(...values)
  const min = Math.min(...values)
  const candidates = runs.flatMap((run, order) => {
    const first = points[run.start]
    const last = points[run.end]
    if (first === undefined || last === undefined) return []
    const rank = order === 0 ? 0 : run.value === max || run.value === min ? 1 : 2
    return [{ label: { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2, value: run.value }, rank, length: run.end - run.start }]
  })
  const kept: ValueLabel[] = []
  for (const { label } of candidates.sort((a, b) => a.rank - b.rank || b.length - a.length)) {
    if (kept.every((other) => Math.abs(other.x - label.x) >= minGap)) kept.push(label)
  }
  return kept.sort((a, b) => a.x - b.x)
}
