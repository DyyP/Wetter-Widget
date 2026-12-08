import { describe, expect, it } from "vitest"
import { alertTexts, type Alert } from "../Wetter/core/dwd"
import { estimateBoldWidth, fittingText } from "../Wetter/ui/textWidth"
import { gridFor, theme } from "../Wetter/ui/theme"

/** Platz für den Warntext wie im Trenner: Zeile minus Symbol, Abstände und Mindeststück Strich */
function warningTextWidth(widgetWidth: number): number {
  const { layout, fonts } = theme
  return gridFor({ width: widgetWidth, height: 159 }, { hour: false, day: false }).rowWidth - fonts.divider * 1.2 - 2 * layout.dividerSpacing - layout.minDividerLine
}

describe("estimateBoldWidth", () => {
  it("schätzt breite Zeichen breiter als schmale und wächst mit der Schriftgröße", () => {
    expect(estimateBoldWidth("WWW", 8)).toBeGreaterThan(estimateBoldWidth("III", 8))
    expect(estimateBoldWidth("ORKANBÖEN", 16)).toBeCloseTo(2 * estimateBoldWidth("ORKANBÖEN", 8))
    expect(estimateBoldWidth("", 8)).toBe(0)
  })
})

describe("fittingText", () => {
  it("nimmt die erste Fassung, die passt, sonst die kürzeste", () => {
    expect(fittingText(["ORKANBÖEN bis 18:00", "ORKANBÖEN"], 8, 300)).toBe("ORKANBÖEN bis 18:00")
    expect(fittingText(["ORKANBÖEN bis 18:00", "ORKANBÖEN"], 8, 50)).toBe("ORKANBÖEN")
    expect(fittingText(["ORKANBÖEN bis 18:00", "ORKANBÖEN"], 8, 10)).toBe("ORKANBÖEN")
  })

  it("zeigt im Widget die längste Fassung, die in die Zeile passt", () => {
    const now = new Date(2026, 10, 25, 15).getTime()
    const storm: Alert = {
      level: 4,
      event: "EXTREMES GEWITTER mit ORKANBÖEN, EXTREM HEFTIGEM STARKREGEN und HAGEL",
      onset: new Date(2026, 10, 25, 14).getTime(),
      expires: new Date(2026, 10, 26, 6).getTime(),
    }
    const width = warningTextWidth(334)
    const shown = fittingText(alertTexts(storm, now), theme.fonts.divider, width)
    expect(shown).toBe("GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL bis morgen 06:00")
    expect(estimateBoldWidth(shown, theme.fonts.divider)).toBeLessThanOrEqual(width)
    // Kurze Warnungen bleiben vollständig
    const orkan: Alert = { level: 3, event: "ORKANARTIGE BÖEN", onset: storm.onset, expires: storm.expires }
    expect(fittingText(alertTexts(orkan, now), theme.fonts.divider, width)).toBe("ORKANARTIGE BÖEN bis morgen 06:00")
  })
})
