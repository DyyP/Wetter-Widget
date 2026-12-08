import { describe, expect, it } from "vitest"
import { resolveLayout, smallLayoutFromParameter } from "../Wetter/core/layout"

describe("resolveLayout", () => {
  it("zeigt im mittleren Widget immer das mittlere Layout", () => {
    expect(resolveLayout("systemMedium", "kurve", "grid")).toBe("medium")
  })

  it("nimmt im kleinen Widget den Parameter, sonst die App-Einstellung", () => {
    expect(resolveLayout("systemSmall", "", "grid")).toBe("small-grid")
    expect(resolveLayout("systemSmall", "", "curve")).toBe("small-curve")
    expect(resolveLayout("systemSmall", "kurve", "grid")).toBe("small-curve")
    expect(resolveLayout("systemSmall", "raster", "curve")).toBe("small-grid")
    expect(resolveLayout("systemSmall", "unbekannt", "curve")).toBe("small-curve")
  })

  it("kennt andere Größen nicht", () => {
    expect(resolveLayout("systemLarge", "", "grid")).toBeNull()
    expect(resolveLayout("accessoryRectangular", "", "grid")).toBeNull()
  })
})

describe("smallLayoutFromParameter", () => {
  it("versteht Schreibweisen und die Anführungszeichen der Vorschau", () => {
    expect(smallLayoutFromParameter(" Kurve ")).toBe("curve")
    expect(smallLayoutFromParameter('"kurve"')).toBe("curve")
    expect(smallLayoutFromParameter("3 + 3")).toBe("grid")
    expect(smallLayoutFromParameter("RASTER")).toBe("grid")
    expect(smallLayoutFromParameter("")).toBeNull()
    expect(smallLayoutFromParameter("tage")).toBeNull()
  })
})
