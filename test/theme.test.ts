import { describe, expect, it } from "vitest"
import { PICTO_ASPECT } from "../Wetter/core/picto"
import { gridFor, theme } from "../Wetter/ui/theme"

/** Mittleres Widget auf deinem iPhone 11 Pro */
const MEDIUM = { width: 334, height: 159 }
const NO_EXTRA = { hour: false, day: false }
const BOTH_EXTRA = { hour: true, day: true }

/**
 * Höhe des Inhalts mit SF-Pro-Zeilenhöhen (1,19 × Schriftgröße), so wie iOS
 * zeichnet: Header, Stunden-Spalte, Strich, Tages-Spalte, Mindestabstände.
 */
function contentHeight(height: number, extra: { hour: boolean; day: boolean }): number {
  const { layout, fonts } = theme
  const grid = gridFor({ width: MEDIUM.width, height }, extra)
  const line = (size: number) => size * 1.19
  const hour = line(fonts.label) + grid.hourIconWidth * PICTO_ASPECT + line(fonts.temperature) + (extra.hour ? line(fonts.rain) : 0) + 2 * layout.slotPaddingVertical
  const day = line(fonts.label) + grid.dayIconWidth * PICTO_ASPECT + line(fonts.temperature) + (extra.day ? line(fonts.rain) : 0)
  return layout.widgetPaddingTop + layout.widgetPaddingBottom + line(fonts.header) + 3 * layout.rowSpacing + layout.dividerHeight + hour + day
}

describe("gridFor", () => {
  it("nutzt die ganze Breite deines Widgets (334 pt) abzüglich 6 pt Rand", () => {
    const grid = gridFor(MEDIUM, NO_EXTRA)
    expect(grid.rowWidth).toBe(322)
    expect(grid.hourColumnWidth * 6).toBeCloseTo(322)
    expect(grid.dayColumnWidth * 5).toBeCloseTo(322)
  })

  it("lässt die Icons mit freiem Platz wachsen, höchstens auf das 1,2-Fache", () => {
    const base = 36 * (322 / 312)
    const roomy = gridFor(MEDIUM, NO_EXTRA)
    expect(roomy.hourIconWidth).toBeCloseTo(base * 1.2)
    expect(roomy.dayIconWidth).toBeCloseTo(30 * (322 / 312) * 1.2)
    // Wie auf deinem Screenshot: Regen nur in der Tagesreihe, Icons trotzdem größer als bisher
    const oneExtra = gridFor(MEDIUM, { hour: false, day: true })
    expect(oneExtra.hourIconWidth).toBeGreaterThan(base)
    expect(oneExtra.hourIconWidth).toBeLessThan(base * 1.2)
  })

  it("passt in jedem Fall in 159 pt, Stunden und Tage im festen Verhältnis", () => {
    for (const extra of [NO_EXTRA, { hour: true, day: false }, { hour: false, day: true }, BOTH_EXTRA]) {
      expect(contentHeight(MEDIUM.height, extra)).toBeLessThanOrEqual(MEDIUM.height)
      const grid = gridFor(MEDIUM, extra)
      expect(grid.hourIconWidth / grid.dayIconWidth).toBeCloseTo(36 / 30)
    }
    expect(gridFor(MEDIUM, BOTH_EXTRA).hourIconWidth).toBeGreaterThan(33)
  })

  it("wächst auf größeren iPhones mit", () => {
    const large = gridFor({ width: 364, height: 170 }, BOTH_EXTRA)
    expect(large.rowWidth).toBe(352)
    expect(large.hourIconWidth).toBeGreaterThan(gridFor(MEDIUM, BOTH_EXTRA).hourIconWidth)
  })

  it("fällt ohne bekannte Größe auf das bisherige Raster zurück", () => {
    expect(gridFor({ width: 0, height: 0 }, BOTH_EXTRA)).toEqual({
      rowWidth: 312,
      hourColumnWidth: 52,
      dayColumnWidth: 62.4,
      hourIconWidth: 36,
      dayIconWidth: 30,
    })
    expect(gridFor({ width: 300, height: 0 }, NO_EXTRA).rowWidth).toBe(312)
  })
})
