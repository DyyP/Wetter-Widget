import { describe, expect, it } from "vitest"
import { curvePoints, monotoneSegments } from "../Wetter/ui/curve"

describe("curvePoints", () => {
  it("verteilt die Punkte auf Spaltenmitten, hoch oben und tief unten", () => {
    const points = curvePoints([3, 1, 2], 90, 10, 40)
    expect(points.map((p) => p.x)).toEqual([15, 45, 75])
    expect(points.map((p) => p.y)).toEqual([10, 50, 30])
  })

  it("legt gleiche Werte in die Mitte", () => {
    expect(curvePoints([2, 2], 60, 0, 40).map((p) => p.y)).toEqual([20, 20])
  })
})

describe("monotoneSegments", () => {
  const points = curvePoints([3, 3, 2, 1, 1, 1], 140, 10, 40)
  const segments = monotoneSegments(points)

  it("läuft durch alle Punkte", () => {
    expect(segments).toHaveLength(points.length - 1)
    expect(segments.map((s) => s.to)).toEqual(points.slice(1))
  })

  it("schießt zwischen zwei Punkten nie über deren Werte hinaus", () => {
    segments.forEach((segment, i) => {
      const from = points[i]!
      const low = Math.min(from.y, segment.to.y)
      const high = Math.max(from.y, segment.to.y)
      for (const control of [segment.control1, segment.control2]) {
        expect(control.y).toBeGreaterThanOrEqual(low - 1e-9)
        expect(control.y).toBeLessThanOrEqual(high + 1e-9)
      }
    })
  })

  it("bleibt flach zwischen gleichen Werten", () => {
    const flat = segments[0]!
    expect(flat.control1.y).toBe(points[0]!.y)
    expect(flat.control2.y).toBe(points[1]!.y)
  })

  it("braucht mindestens zwei Punkte", () => {
    expect(monotoneSegments([{ x: 0, y: 0 }])).toEqual([])
  })
})
