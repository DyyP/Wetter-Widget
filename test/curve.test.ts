import { describe, expect, it } from "vitest"
import { curvePoints, monotoneSegments } from "../Wetter/ui/curve"

describe("curvePoints", () => {
  it("verteilt die Punkte vom linken bis zum rechten Einzug, hoch oben und tief unten", () => {
    const points = curvePoints([3, 1, 2], 100, 10, 10, 40)
    expect(points.map((p) => p.x)).toEqual([10, 50, 90])
    expect(points.map((p) => p.y)).toEqual([10, 50, 30])
  })

  it("legt gleiche Werte in die Mitte und einen einzelnen Punkt mittig", () => {
    expect(curvePoints([2, 2], 60, 10, 0, 40).map((p) => p.y)).toEqual([20, 20])
    expect(curvePoints([2], 60, 10, 0, 40)).toEqual([{ x: 30, y: 20 }])
  })
})

describe("monotoneSegments", () => {
  // 13 Stundenwerte wie im kleinen Widget
  const points = curvePoints([3, 3, 2, 1, 1, 1, 0, 0, 0, -1, -1, -2, -2], 146, 10, 11, 37)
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
