import { describe, expect, it } from "vitest"
import { allIconNames, dailyIconName, hourlyIconName, iconUrl, isDailyPictocode, isHourlyPictocode } from "../Wetter/core/picto"

describe("meteoblue-Pictogramme", () => {
  it("benennt Stunden- und Tages-Icons wie auf meteoblue.com", () => {
    expect(hourlyIconName(7, true)).toBe("07_day.svg")
    expect(hourlyIconName(35, false)).toBe("35_night.svg")
    expect(dailyIconName(17)).toBe("17_iday.svg")
    expect(iconUrl("07_day.svg")).toBe("https://static.meteoblue.com/assets/images/picto/07_day.svg")
  })

  it("kennt alle 93 Icons, auch die Tages-Codes 20–25", () => {
    const names = allIconNames()
    expect(names).toHaveLength(35 * 2 + 17 + 6)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toContain("20_iday.svg")
    expect(names).toContain("25_iday.svg")
  })

  it("prüft die Wertebereiche", () => {
    expect(isHourlyPictocode(35)).toBe(true)
    expect(isHourlyPictocode(36)).toBe(false)
    // Laut API-Referenz: 1–17 und 20–25, nicht 18 und 19
    expect(isDailyPictocode(17)).toBe(true)
    expect(isDailyPictocode(18)).toBe(false)
    expect(isDailyPictocode(19)).toBe(false)
    expect(isDailyPictocode(20)).toBe(true)
    expect(isDailyPictocode(25)).toBe(true)
    expect(isDailyPictocode(26)).toBe(false)
    expect(() => hourlyIconName(0, true)).toThrow()
    expect(() => dailyIconName(1.5)).toThrow()
  })
})
