import { describe, expect, it } from "vitest"
import { curvePoints, monotoneSegments, valueLabels } from "../Wetter/ui/curve"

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

describe("valueLabels", () => {
  /** 13 Stunden auf 146 pt Breite wie im kleinen Widget: 10,5 pt pro Stunde */
  const labels = (values: number[], gap = 19) => valueLabels(values, curvePoints(values, 146, 10, 11, 37), gap)

  it("zeigt einen Wert pro gleichbleibender Strecke, in deren Mitte", () => {
    const values = [8, 8, 8, 8, 8, 8, 6, 6, 6, 6, 6, 6, 6]
    const points = curvePoints(values, 146, 10, 11, 37)
    const result = labels(values)
    expect(result.map((l) => l.value)).toEqual([8, 6])
    // Strecke 0–5: Mitte zwischen Stunde 2 und 3; Strecke 6–12: Stunde 9
    expect(result[0]!.x).toBeCloseTo((points[0]!.x + points[5]!.x) / 2)
    expect(result[1]!.x).toBeCloseTo(points[9]!.x)
  })

  it("lässt bei stündlichen Änderungen nur Werte mit genug Abstand stehen", () => {
    const result = labels([5, 6, 7, 8, 9, 10, 11, 10, 9, 8, 7, 6, 5])
    for (let i = 1; i < result.length; i++) expect(result[i]!.x - result[i - 1]!.x).toBeGreaterThanOrEqual(19)
    // Jetzt und der Höchstwert bleiben immer
    expect(result[0]!.value).toBe(5)
    expect(result.map((l) => l.value)).toContain(11)
  })

  it("zeigt bei durchgehend gleicher Temperatur genau einen Wert in der Mitte", () => {
    const result = labels(Array.from({ length: 13 }, () => 3))
    expect(result).toHaveLength(1)
    expect(result[0]!.x).toBeCloseTo(73)
  })
})
