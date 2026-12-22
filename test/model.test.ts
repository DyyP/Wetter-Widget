import { describe, expect, it } from "vitest"
import type { Alert } from "../Wetter/core/dwd"
import type { Forecast } from "../Wetter/core/meteoblue"
import type { Layout } from "../Wetter/core/layout"
import {
  buildModel,
  formatRain,
  modelIconNames,
  roundTemperature,
  type CurveModel,
  type GridModel,
  type HourSlot,
  type ModelInput,
  type SunSlot,
  type WidgetModel,
} from "../Wetter/core/model"
import type { SunEvent } from "../Wetter/core/sunsethue"

// Testzeitzone Europe/Berlin, 25.11.2026 ist ein Mittwoch. Ort: Berlin.
const local = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).getTime()
const NOW = local(25, 15, 20)

function forecast(): Forecast {
  const hourly = Array.from({ length: 48 }, (_, i) => ({
    time: local(25, i),
    temperature: 6 - i * 0.1,
    feltTemperature: 3 - i * 0.1,
    precipitation: i === 17 ? 0.44 : i === 18 ? 0.04 : 0,
    pictocode: i === 16 ? 7 : 22,
    isDaylight: i >= 8 && i < 16,
  }))
  const daily = ["2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01"].map(
    (date, i) => ({
      date,
      pictocode: i + 1,
      temperatureMax: 8.4 - i,
      temperatureMin: 1.6 - i,
      precipitation: i === 1 ? 4.24 : 0,
    }),
  )
  return { latitude: 52.52, longitude: 13.405, hourly, daily }
}

function sunset(date: string, time: number, quality: number): SunEvent {
  return { type: "sunset", date, time, quality, qualityText: "Good" }
}

/** Vorhersage, abgerufen zu `fetchedAt` */
const fetched = (fetchedAt: number, value = forecast()) => ({ value, fetchedAt })

const base: ModelInput = {
  now: NOW,
  forecast: fetched(local(25, 12, 5)),
  sunEvents: [],
  alerts: [],
  place: "Berlin",
  locationFresh: true,
  fetchTrouble: false,
  keyRejected: false,
}

function build(layout: Layout, overrides: Partial<ModelInput>): WidgetModel {
  const result = buildModel({ ...base, ...overrides }, layout)
  if (!result.ok) throw new Error(`kein Modell: ${result.reason}`)
  return result.model
}

/** Mittleres Widget */
function model(overrides: Partial<ModelInput> = {}): GridModel {
  const m = build("medium", overrides)
  if (m.layout === "small-curve") throw new Error("falsches Layout")
  return m
}

function smallGrid(overrides: Partial<ModelInput> = {}): GridModel {
  const m = build("small-grid", overrides)
  if (m.layout === "small-curve") throw new Error("falsches Layout")
  return m
}

function smallCurve(overrides: Partial<ModelInput> = {}): CurveModel {
  const m = build("small-curve", overrides)
  if (m.layout !== "small-curve") throw new Error("falsches Layout")
  return m
}

describe("Stunden-Slots", () => {
  it("beginnt mit JETZT und fügt den Sonnenuntergang in die Zeitleiste ein", () => {
    // Sonnenuntergang Berlin am 25.11.: 16:01 MEZ (NOAA)
    const m = model({ sunEvents: [sunset("2026-11-25", local(25, 16, 1), 0.72)] })
    expect(m.slots.map((s) => s.label)).toEqual(["JETZT", "16:00", "16:01", "17:00", "18:00", "19:00"])
    const sun = m.slots[2] as SunSlot
    expect(sun).toMatchObject({ kind: "sun", type: "sunset", quality: 0.72, qualityLabel: "Gut", level: "high" })
    // Wetter der Stunde 16:00 (Code 7) als Tag-Variante, die Stunde selbst ist schon Nacht
    expect(sun.icon).toBe("07_day.svg")
    expect(m.slots[1]).toMatchObject({ kind: "hour", icon: "07_night.svg" })
  })

  it("berechnet den Sonnenuntergang selbst, wenn Sunsethue fehlt", () => {
    const sun = model().slots.find((s) => s.kind === "sun") as SunSlot
    expect(sun.label).toMatch(/^16:0\d$/)
    expect(sun.quality).toBeNull()
    expect(sun.level).toBeNull()
  })

  it("zeigt Temperaturen, gefühlte Werte, Regen und Tag/Nacht-Icons", () => {
    const hours = model().slots.filter((s): s is HourSlot => s.kind === "hour")
    expect(hours[0]).toMatchObject({ isNow: true, icon: "22_day.svg", temperature: 5, feltTemperature: 2, rain: null })
    const h17 = hours.find((h) => h.label === "17:00")
    expect(h17).toMatchObject({ icon: "22_night.svg", rain: "0.4" })
    expect(hours.find((h) => h.label === "18:00")?.rain).toBeNull()
  })

  it("rollt ohne neuen Abruf weiter", () => {
    expect(model({ now: local(25, 21, 5) }).slots[0]?.label).toBe("JETZT")
    expect(model({ now: local(25, 21, 5) }).slots.map((s) => s.label).slice(1, 3)).toEqual(["22:00", "23:00"])
  })

  it("zeigt kein Sonnenereignis, das außerhalb der Zeitleiste liegt", () => {
    expect(model({ now: local(25, 20, 0) }).slots.some((s) => s.kind === "sun")).toBe(false)
  })
})

describe("Regenzeilen", () => {
  it("erscheinen nur, wenn es in der Reihe regnet oder ein Sonnen-Slot da ist", () => {
    // 15:20: Sonnenuntergang 16:0x sichtbar, Regen erst ab 17 Uhr in der Reihe
    expect(model()).toMatchObject({ hourRainRow: true, dayRainRow: true })
    // 21:05: kein Sonnen-Slot, kein Regen in den nächsten Stunden
    expect(model({ now: local(25, 21, 5) }).hourRainRow).toBe(false)
  })

  it("entfallen in der Tagesreihe ohne Regen", () => {
    const dry = forecast()
    dry.daily = dry.daily.map((d) => ({ ...d, precipitation: 0 }))
    expect(model({ forecast: fetched(local(25, 12, 5), dry) }).dayRainRow).toBe(false)
  })
})

describe("Tage", () => {
  it("zeigt 5 Tage ab heute mit deutschen Namen", () => {
    const m = model({ sunEvents: [sunset("2026-11-26", local(26, 15, 56), 0.3)] })
    expect(m.days.map((d) => d.label)).toEqual(["HEUTE", "DO", "FR", "SA", "SO"])
    expect(m.days[0]).toMatchObject({ icon: "01_iday.svg", max: 8, min: 2, rain: null, sunsetLevel: null })
    expect(m.days[1]).toMatchObject({ rain: "4.2mm", sunsetLevel: "low" })
  })

  it("beginnt nach Mitternacht beim neuen Tag", () => {
    expect(model({ now: local(26, 0, 30) }).days[0]?.label).toBe("HEUTE")
    expect(model({ now: local(26, 0, 30) }).days[1]?.label).toBe("FR")
  })
})

describe("Unwetterwarnung", () => {
  const orkan: Alert = { level: 4, event: "ORKANBÖEN", onset: local(25, 14), expires: local(25, 18) }

  it("zeigt eine Unwetterwarnung ab Stufe 3", () => {
    expect(model({ alerts: [orkan] }).warning).toEqual({ texts: ["ORKANBÖEN bis 18:00", "ORKANBÖEN"], level: 4 })
    expect(model({ alerts: [{ ...orkan, level: 2 }] }).warning).toBeNull()
  })

  it("trennt Warnung und Header: die Warnung steht am Strich, der Datenstand im Header", () => {
    const m = model({ alerts: [orkan] })
    expect(m.warning?.texts[0]).toBe("ORKANBÖEN bis 18:00")
    expect(m.header.text).toBe("Stand 12:05")
  })
})

describe("Header", () => {
  it("zeigt Ort, frische Ortung und grünen Datenstand, wenn alles nach Plan läuft", () => {
    expect(model().header).toEqual({
      place: "Berlin",
      locationFresh: true,
      sun: null,
      status: "ok",
      text: "Stand 12:05",
      compactText: "12:05",
    })
  })

  it("zeigt das nächste Sonnenereignis nur, wenn es nicht schon in der Zeitleiste steht", () => {
    const sunrise: SunEvent = { type: "sunrise", date: "2026-11-26", time: local(26, 7, 52), quality: 0.64, qualityText: "Good" }
    // 15:20: Untergang 16:01 steht als Slot in der Zeitleiste, der Header bleibt frei
    expect(model({ sunEvents: [sunrise] }).header.sun).toBeNull()
    // 21:05: Nächstes Ereignis ist der Aufgang morgen, er kommt in den Header
    const night = model({ now: local(25, 21, 5), sunEvents: [sunrise] })
    expect(night.slots.some((slot) => slot.kind === "sun")).toBe(false)
    expect(night.header.sun).toEqual({ type: "sunrise", label: "07:52", quality: 0.64, level: "medium" })
    // Vormittags liegt der Untergang hinter der Zeitleiste: ohne Sunsethue selbst berechnet
    expect(model({ now: local(25, 9, 10) }).header.sun).toMatchObject({ type: "sunset", quality: null, level: null })
  })

  it("übernimmt fehlenden Ortsnamen und den letzten bekannten Ort", () => {
    expect(model({ place: null, locationFresh: false }).header).toMatchObject({ place: null, locationFresh: false })
  })

  it("wird gelb, wenn eine Quelle ausfällt, die Wetterdaten aber frisch sind", () => {
    expect(model({ fetchTrouble: true }).header).toMatchObject({ status: "warn", text: "Stand 12:05" })
  })

  it("wird erst rot, wenn ein Zeitfenster verpasst wurde", () => {
    // Normale Nacht: 17-Uhr-Daten am nächsten Morgen vor dem 6-Uhr-Abruf sind noch nach Plan
    expect(model({ now: local(26, 5, 50), forecast: fetched(local(25, 17, 2)) }).header).toMatchObject({
      status: "ok",
      text: "Stand gestern 17:02",
    })
    expect(model({ now: local(26, 9, 30), forecast: fetched(local(25, 17, 2)), fetchTrouble: true }).header).toMatchObject({
      status: "bad",
      text: "Stand gestern 17:02",
    })
  })

  it("bittet um einen neuen Key, auch vor dem Hinweis auf veraltete Daten", () => {
    expect(model({ keyRejected: true, fetchTrouble: true }).header).toMatchObject({
      status: "bad",
      text: "meteoblue-Key prüfen · Stand 12:05",
    })
    expect(model({ keyRejected: true, now: local(26, 9, 30), forecast: fetched(local(25, 17, 2)) }).header.text).toBe(
      "meteoblue-Key prüfen · Stand gestern 17:02",
    )
  })
})

describe("Neuzeichnen und Icons", () => {
  it("listet die benötigten Icons", () => {
    const m = model()
    expect(modelIconNames(m)).toHaveLength(m.slots.length + m.days.length)
    expect(modelIconNames(m)).toContain("01_iday.svg")
  })

  it("plant die nächste volle Stunde", () => {
    expect(model().nextRefresh).toBe(local(25, 16))
  })
})

describe("ohne brauchbare Daten", () => {
  it("meldet fehlende oder veraltete Daten", () => {
    for (const layout of ["medium", "small-grid", "small-curve"] as const) {
      expect(buildModel({ ...base, forecast: null }, layout)).toEqual({ ok: false, reason: "no-data" })
      expect(buildModel({ ...base, now: local(28, 12) }, layout)).toEqual({ ok: false, reason: "outdated" })
    }
  })
})

describe("Unbekannte und neue Wetter-Codes", () => {
  it("zeigt Tage mit den Codes 20–25 samt Icon", () => {
    const f = forecast()
    f.daily = f.daily.map((d, i) => (i === 1 ? { ...d, pictocode: 20 } : i === 2 ? { ...d, pictocode: 25 } : d))
    const m = model({ forecast: fetched(local(25, 12, 5), f) })
    expect(m.days.map((d) => d.label)).toEqual(["HEUTE", "DO", "FR", "SA", "SO"])
    expect(m.days[1]?.icon).toBe("20_iday.svg")
    expect(m.days[2]?.icon).toBe("25_iday.svg")
  })

  it("lässt bei unbekanntem Code nur das Icon weg, nicht die Stunde oder den Tag", () => {
    const f = forecast()
    f.daily = f.daily.map((d, i) => (i === 1 ? { ...d, pictocode: 99 } : d))
    f.hourly = f.hourly.map((h) => (h.time === local(25, 16) ? { ...h, pictocode: 99 } : h))
    const m = model({ forecast: fetched(local(25, 12, 5), f) })
    expect(m.days.map((d) => d.label)).toEqual(["HEUTE", "DO", "FR", "SA", "SO"])
    expect(m.days[1]?.icon).toBeNull()
    const hours = m.slots.filter((s) => s.kind === "hour")
    expect(hours.map((s) => s.label)).toEqual(["JETZT", "16:00", "17:00", "18:00", "19:00"])
    expect(hours[1]?.icon).toBeNull()
    expect(modelIconNames(m)).not.toContain(null)
  })
})

describe("Kleines Widget: 3 + 3", () => {
  it("zeigt jetzt, +2 h und +4 h und drei Tage", () => {
    // 21:05: kein Sonnenereignis in den nächsten 4 Stunden
    const m = smallGrid({ now: local(25, 21, 5) })
    expect(m.slots.map((s) => s.label)).toEqual(["JETZT", "23:00", "01:00"])
    expect(m.days.map((d) => d.label)).toEqual(["HEUTE", "DO", "FR"])
    expect(m.header.sun).toBeNull()
  })

  it("ersetzt +2 h durch das Sonnenereignis, wenn es vor +4 h liegt", () => {
    const m = smallGrid({ sunEvents: [sunset("2026-11-25", local(25, 16, 1), 0.72)] })
    expect(m.slots.map((s) => s.label)).toEqual(["JETZT", "16:01", "19:00"])
    expect(m.slots[1]).toMatchObject({ kind: "sun", quality: 0.72, level: "high" })
    // Die Bewertung des Sonnen-Slots braucht die 4. Zeile
    expect(m.hourRainRow).toBe(true)
  })

  it("hat einen kurzen Datenstand für den kleinen Header", () => {
    expect(smallGrid().header.compactText).toBe("12:05")
    expect(smallGrid({ keyRejected: true }).header.compactText).toBe("Key prüfen")
    expect(smallGrid({ now: local(26, 9, 30), forecast: fetched(local(25, 17, 2)) }).header).toMatchObject({
      status: "bad",
      compactText: "gestern 17:02",
    })
  })
})

describe("Warntext je Größe", () => {
  const glatteis: Alert = { level: 3, event: "GLATTEIS", onset: local(26, 6), expires: local(26, 11) }

  it("ist im kleinen Widget ultrakurz, im mittleren ausführlich", () => {
    expect(smallGrid({ alerts: [glatteis] }).warning?.texts).toEqual(["GLATTEIS ab morgen", "GLATTEIS"])
    expect(smallCurve({ alerts: [glatteis] }).warning?.texts[0]).toBe("GLATTEIS ab morgen")
    expect(model({ alerts: [glatteis] }).warning?.texts[0]).toBe("GLATTEIS ab morgen 06:00")
  })
})

describe("Kleines Widget: Kurve", () => {
  it("liefert 12 Stunden Stunde für Stunde, beschriftet alle 2 Stunden", () => {
    const m = smallCurve()
    expect(m.points).toHaveLength(13)
    expect(m.points.map((p) => p.label)).toEqual(["JETZT", null, "17", null, "19", null, "21", null, "23", null, "01", null, "03"])
    expect(m.points[0]).toEqual({ label: "JETZT", temperature: 5, rain: 0 })
    // Regen um 17 Uhr: 0,44 mm → 0,4, auch an unbeschrifteten Stunden genutzt
    expect(m.points[2]?.rain).toBe(0.4)
    expect(m.points[3]?.rain).toBe(0)
    expect(m.days).toHaveLength(3)
  })

  it("braucht nur die Icons der Tage", () => {
    const m = smallCurve()
    expect(modelIconNames(m)).toEqual(m.days.map((d) => d.icon))
  })
})

describe("Hilfsfunktionen", () => {
  it("formatiert Regen und Temperatur wie bisher", () => {
    expect(formatRain(0.04)).toBeNull()
    expect(formatRain(0.05)).toBe("0.1")
    expect(formatRain(12.34, "mm")).toBe("12.3mm")
    expect(roundTemperature(-0.4)).toBe(0)
    expect(Object.is(roundTemperature(-0.4), -0)).toBe(false)
    expect(roundTemperature(-2.6)).toBe(-3)
  })

})
