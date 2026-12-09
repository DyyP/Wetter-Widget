import { describe, expect, it } from "vitest"
import { PICTO_ASPECT } from "../Wetter/core/picto"
import { curveFrameFor, gridFor, smallDividerPadding, smallGridFor, theme } from "../Wetter/ui/theme"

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

/** Kleine Widgets: iPhone 16 (158 pt) und iPhone 11 Pro (155 pt) */
const SMALL_SIZES = [
  { width: 158, height: 158 },
  { width: 155, height: 155 },
]
const ALL_EXTRA = [NO_EXTRA, { hour: true, day: false }, { hour: false, day: true }, BOTH_EXTRA]
const sf = (size: number) => size * 1.19

/** Fester Teil des kleinen Widgets ohne Reihen: Ränder, Header, Abstände, Trenner */
function smallChrome(): number {
  const { small, layout, fonts } = theme
  return small.paddingTop + small.paddingBottom + sf(fonts.header) + small.headerGap + 2 * smallDividerPadding() + layout.dividerHeight
}

describe("smallGridFor", () => {
  it("teilt die Breite in drei gleiche Spalten", () => {
    const grid = smallGridFor(SMALL_SIZES[0]!, NO_EXTRA)
    expect(grid.rowWidth).toBe(146)
    expect(grid.hourColumnWidth).toBeCloseTo(146 / 3)
    expect(grid.dayColumnWidth).toBeCloseTo(146 / 3)
  })

  it("hält den sichtbaren Abstand zum Strich oben und unten bei 7 pt", () => {
    expect(smallDividerPadding() + (theme.layout.dividerHeight - 1) / 2).toBe(theme.small.lineGap)
  })

  it("nutzt 36/32-pt-Icons, wenn Platz ist, und passt in jedem Fall", () => {
    expect(smallGridFor(SMALL_SIZES[0]!, NO_EXTRA)).toMatchObject({ hourIconWidth: 36, dayIconWidth: 32 })
    const { fonts, layout } = theme
    for (const size of SMALL_SIZES) {
      for (const extra of ALL_EXTRA) {
        const grid = smallGridFor(size, extra)
        const hours = sf(fonts.label) + grid.hourIconWidth * PICTO_ASPECT + sf(fonts.temperature) + (extra.hour ? sf(fonts.rain) : 0) + 2 * layout.slotPaddingVertical
        const days = sf(fonts.label) + grid.dayIconWidth * PICTO_ASPECT + sf(fonts.temperature) + (extra.day ? sf(fonts.rain) : 0)
        expect(smallChrome() + hours + days).toBeLessThanOrEqual(size.height)
        expect(grid.hourIconWidth / grid.dayIconWidth).toBeCloseTo(36 / 32)
      }
    }
  })
})

describe("curveFrameFor", () => {
  it("gibt der Kurve den Platz, der nach Header, Strich und Tagen bleibt", () => {
    const { small, fonts } = theme
    for (const size of SMALL_SIZES) {
      for (const dayRain of [false, true]) {
        const frame = curveFrameFor(size, dayRain)
        expect(frame.plotHeight).toBeGreaterThanOrEqual(small.curveMinPlot)
        expect(frame.plotHeight).toBeLessThanOrEqual(small.curveMaxPlot)
        const days = sf(fonts.label) + frame.dayIconWidth * PICTO_ASPECT + sf(fonts.temperature) + (dayRain ? sf(fonts.rain) : 0)
        expect(smallChrome() + frame.height + days).toBeLessThanOrEqual(size.height)
      }
    }
    expect(curveFrameFor(SMALL_SIZES[0]!, true).plotHeight).toBeLessThan(curveFrameFor(SMALL_SIZES[0]!, false).plotHeight)
  })
})
