import { describe, expect, it } from "vitest"
import { alertTexts, alertsFromResponse, buildAlertsUrl, compactAlertTexts, parseAlerts, relevantAlerts, shortEventName, type Alert } from "../Wetter/core/dwd"
import sample from "./fixtures/brightsky-alerts.sample.json"

const alerts = parseAlerts(sample)

describe("parseAlerts", () => {
  it("liest Warnungen und überspringt Testmeldungen", () => {
    expect(alerts.map((a) => a.event)).toEqual(["FROST", "ORKANBÖEN", "SCHWERES GEWITTER"])
    expect(alerts.map((a) => a.level)).toEqual([1, 4, 3])
    expect(alerts[1]?.onset).toBe(Date.parse("2026-11-25T14:00:00+01:00"))
  })

  it("lehnt Antworten ohne alerts ab", () => {
    expect(() => parseAlerts({})).toThrow()
  })
})

describe("relevantAlerts", () => {
  const morning = Date.parse("2026-11-25T09:00:00+01:00")

  it("zeigt nur Unwetter ab Stufe 3, höchste zuerst", () => {
    expect(relevantAlerts(alerts, morning).map((a) => a.event)).toEqual(["ORKANBÖEN", "SCHWERES GEWITTER"])
  })

  it("lässt abgelaufene und zu ferne Warnungen weg", () => {
    const evening = Date.parse("2026-11-25T19:00:00+01:00")
    expect(relevantAlerts(alerts, evening).map((a) => a.event)).toEqual(["SCHWERES GEWITTER"])
    const dayBefore = Date.parse("2026-11-24T09:00:00+01:00")
    expect(relevantAlerts(alerts, dayBefore - 6 * 3_600_000)).toEqual([])
  })

  it("kann auch niedrigere Stufen liefern", () => {
    expect(relevantAlerts(alerts, morning, 1)).toHaveLength(3)
  })
})

describe("alertTexts", () => {
  const [, orkan] = alerts
  // Mittwoch, 25.11.2026, 15:00 in Berlin
  const now = new Date(2026, 10, 25, 15).getTime()
  const at = (day: number, hour: number) => new Date(2026, 10, day, hour).getTime()

  it("nennt Beginn oder Ende in der ausführlichen Fassung", () => {
    if (orkan === undefined) throw new Error("Fixture fehlt")
    expect(alertTexts(orkan, orkan.onset - 3_600_000)[0]).toMatch(/^ORKANBÖEN ab \d\d:\d\d$/)
    expect(alertTexts(orkan, orkan.onset + 3_600_000)[0]).toMatch(/^ORKANBÖEN bis \d\d:\d\d$/)
    expect(alertTexts(orkan, orkan.onset - 30 * 3_600_000)[0]).toMatch(/^ORKANBÖEN ab morgen \d\d:\d\d$/)
  })

  it("kürzt lange Gewitterwarnungen schrittweise", () => {
    const storm: Alert = {
      level: 4,
      event: "EXTREMES GEWITTER mit ORKANBÖEN, EXTREM HEFTIGEM STARKREGEN und HAGEL",
      onset: at(25, 14),
      expires: at(26, 6),
    }
    expect(alertTexts(storm, now)).toEqual([
      "EXTREMES GEWITTER mit ORKANBÖEN, EXTREM HEFTIGEM STARKREGEN und HAGEL bis morgen 06:00",
      "GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL bis morgen 06:00",
      "GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL bis Do 06:00",
      "GEWITTER bis Do 06:00",
      "GEWITTER",
    ])
  })

  it("lässt kurze Warnungen ohne doppelte Fassungen", () => {
    const short: Alert = { level: 3, event: "ORKANBÖEN", onset: at(25, 14), expires: at(25, 18) }
    expect(alertTexts(short, now)).toEqual(["ORKANBÖEN bis 18:00", "ORKANBÖEN"])
    expect(alertTexts({ ...short, expires: null }, now)).toEqual(["ORKANBÖEN"])
  })
})

describe("Vorab-Warnungen", () => {
  const now = new Date(2026, 10, 25, 15).getTime()
  const at = (day: number, hour: number) => new Date(2026, 10, day, hour).getTime()
  const vorab: Alert = { level: 3, event: "VORABINFORMATION UNWETTER vor STRENGEM FROST", onset: at(26, 0), expires: at(26, 10) }

  it("lassen „VORABINFORMATION“ weg", () => {
    expect(alertTexts(vorab, now)[0]).toBe("UNWETTER vor STRENGEM FROST ab morgen 00:00")
    expect(alertTexts(vorab, now).every((text) => !text.includes("VORABINFORMATION"))).toBe(true)
  })

  it("kürzen auf das Ereignis selbst", () => {
    expect(shortEventName("VORABINFORMATION UNWETTER vor HEFTIGEM STARKREGEN")).toBe("STARKREGEN")
    expect(compactAlertTexts(vorab, now)).toEqual(["FROST ab morgen", "FROST"])
  })
})

describe("compactAlertTexts", () => {
  const now = new Date(2026, 10, 25, 15).getTime()
  const at = (day: number, hour: number) => new Date(2026, 10, day, hour).getTime()

  it("nennt nur grob wann: heute mit Uhrzeit, sonst den Tag", () => {
    const glatteis: Alert = { level: 3, event: "GLATTEIS", onset: at(26, 6), expires: at(26, 11) }
    expect(compactAlertTexts(glatteis, now)).toEqual(["GLATTEIS ab morgen", "GLATTEIS"])
    expect(compactAlertTexts({ ...glatteis, onset: at(25, 14), expires: at(25, 18) }, now)[0]).toBe("GLATTEIS bis 18:00")
    expect(compactAlertTexts({ ...glatteis, onset: at(27, 6), expires: at(27, 11) }, now)[0]).toBe("GLATTEIS ab Fr")
    expect(compactAlertTexts({ ...glatteis, onset: at(25, 14), expires: null }, now)).toEqual(["GLATTEIS"])
  })

  it("nimmt bei langen Warnungen nur das Hauptereignis", () => {
    const storm: Alert = { level: 4, event: "EXTREMES GEWITTER mit ORKANBÖEN, EXTREM HEFTIGEM STARKREGEN und HAGEL", onset: at(25, 14), expires: at(26, 6) }
    expect(compactAlertTexts(storm, now)[0]).toBe("GEWITTER bis morgen")
  })
})

describe("shortEventName", () => {
  it("lässt Stärkewörter weg und macht aus „mit“ und „und“ eine Aufzählung", () => {
    expect(shortEventName("SCHWERES GEWITTER mit ORKANBÖEN, HEFTIGEM STARKREGEN und HAGEL")).toBe("GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL")
    expect(shortEventName("SCHWERES GEWITTER mit EXTREM HEFTIGEM STARKREGEN und HAGEL")).toBe("GEWITTER, STARKREGEN, HAGEL")
    expect(shortEventName("EXTREM STARKER SCHNEEFALL und SCHNEEVERWEHUNG")).toBe("SCHNEEFALL, SCHNEEVERWEHUNG")
    expect(shortEventName("EXTREM ERGIEBIGER DAUERREGEN")).toBe("DAUERREGEN")
    expect(shortEventName("STRENGER FROST")).toBe("FROST")
  })

  it("lässt Namen ohne Stärkewort und unbekannte Texte stehen", () => {
    expect(shortEventName("ORKANARTIGE BÖEN")).toBe("ORKANARTIGE BÖEN")
    expect(shortEventName("GLATTEIS")).toBe("GLATTEIS")
    expect(shortEventName("EXTREM")).toBe("EXTREM")
  })
})

describe("buildAlertsUrl", () => {
  it("baut die Bright-Sky-URL", () => {
    expect(buildAlertsUrl({ lat: 52.520008, lon: 13.404954 })).toBe("https://api.brightsky.dev/alerts?lat=52.52&lon=13.405")
  })
})

describe("alertsFromResponse", () => {
  it("liefert außerhalb Deutschlands keine Warnungen statt eines Fehlers", () => {
    // Antwort von Bright Sky für Wien, geprüft 11/2026
    expect(alertsFromResponse(404, { detail: "Requested position is not covered by the DWD" })).toEqual([])
  })

  it("meldet andere Fehler weiter", () => {
    expect(() => alertsFromResponse(404, { detail: "Not Found" })).toThrow("HTTP 404")
    expect(() => alertsFromResponse(503, null)).toThrow("HTTP 503")
  })

  it("liest eine normale Antwort", () => {
    expect(alertsFromResponse(200, sample)).toEqual(alerts)
  })
})
