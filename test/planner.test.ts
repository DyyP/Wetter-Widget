import { describe, expect, it } from "vitest"
import {
  EMPTY_METEOBLUE,
  EMPTY_PLACE,
  EMPTY_SOURCE,
  METEOBLUE_PLAN,
  billedCallsFrom,
  budgetFreeAt,
  decideMeteoblue,
  decidePlaceLookup,
  decideSunsethue,
  decideWarnings,
  fetchTrouble,
  lastSlotStart,
  longestSlotGap,
  meteoblueFailure,
  meteoblueKeyRejected,
  meteoblueSuccess,
  placeSuccess,
  resetBudget,
  sourceFailure,
  type BilledCall,
  type Context,
  type MeteoblueState,
} from "../Wetter/core/planner"

// Testzeitzone Europe/Berlin (siehe vitest.config.ts), November = UTC+1
const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).getTime()
const HOME = { lat: 49.0, lon: 8.4 }
const HOUR = 3_600_000
const DAY = 24 * HOUR

const ctx = (now: number, extra: Partial<Context> = {}): Context => ({ now, here: HOME, hasData: true, trigger: "schedule", ...extra })
const state = (partial: Partial<MeteoblueState>): MeteoblueState => ({ ...EMPTY_METEOBLUE, location: HOME, ...partial })
/** Planmäßige Abrufe zu den angegebenen Zeiten */
const slots = (times: number[]): BilledCall[] => times.map((time) => ({ at: time, reason: "slot" }))
/** Zustand nach einem erfolgreichen Abruf zu `time` */
const fetchedAt = (time: number, times: number[] = [time]) => state({ lastSuccess: time, billedCalls: slots(times) })
/** `count` Abrufe im Abstand von 7 Stunden vor `before`, alle im 30-Tage-Zeitraum */
const fullBudget = (before: number, count: number = METEOBLUE_PLAN.budgetCalls) =>
  slots(Array.from({ length: count }, (_, i) => before - (i + 1) * 7 * HOUR))

describe("lastSlotStart", () => {
  it("findet das letzte Zeitfenster 06/12/17 Uhr", () => {
    expect(lastSlotStart(at(25, 9, 30), [6, 12, 17])).toBe(at(25, 6))
    expect(lastSlotStart(at(25, 12, 0), [6, 12, 17])).toBe(at(25, 12))
    expect(lastSlotStart(at(25, 23, 0), [6, 12, 17])).toBe(at(25, 17))
    expect(lastSlotStart(at(25, 5, 59), [6, 12, 17])).toBe(at(24, 17))
  })
})

describe("longestSlotGap", () => {
  it("ist bei 06/12/17 Uhr die Nacht von 17 bis 6 Uhr", () => {
    expect(longestSlotGap([6, 12, 17])).toBe(13 * HOUR)
    expect(longestSlotGap([17, 6, 12])).toBe(13 * HOUR)
  })
})

describe("decideMeteoblue", () => {
  it("ruft ohne Daten sofort ab, auch wenn nur der Cache fehlt", () => {
    expect(decideMeteoblue(EMPTY_METEOBLUE, ctx(at(25, 3)))).toEqual({ fetch: true, reason: "no-data" })
    expect(decideMeteoblue(fetchedAt(at(25, 6, 5)), ctx(at(25, 7), { hasData: false }))).toEqual({ fetch: true, reason: "no-data" })
  })

  it("ruft einmal pro Zeitfenster ab", () => {
    const fresh = fetchedAt(at(25, 6, 5))
    expect(decideMeteoblue(fresh, ctx(at(25, 11, 50)))).toEqual({ fetch: false, reason: "up-to-date" })
    expect(decideMeteoblue(fresh, ctx(at(25, 12, 1)))).toEqual({ fetch: true, reason: "slot" })
  })

  it("holt ein verpasstes Fenster nach, aber nur einmal", () => {
    expect(decideMeteoblue(fetchedAt(at(24, 17, 10)), ctx(at(25, 14)))).toEqual({ fetch: true, reason: "slot" })
    const caughtUp = fetchedAt(at(25, 14), [at(24, 17, 10), at(25, 14)])
    expect(decideMeteoblue(caughtUp, ctx(at(25, 16, 59)))).toEqual({ fetch: false, reason: "up-to-date" })
  })

  it("überspringt ein Fenster direkt nach einem anderen Abruf", () => {
    expect(decideMeteoblue(fetchedAt(at(25, 11, 40)), ctx(at(25, 12, 5))).fetch).toBe(false)
  })

  it("ruft bei Ortswechsel über 5 km ab", () => {
    const fresh = fetchedAt(at(25, 12, 5))
    expect(decideMeteoblue(fresh, ctx(at(25, 13), { here: { lat: 49.02, lon: 8.4 } })).fetch).toBe(false)
    expect(decideMeteoblue(fresh, ctx(at(25, 13), { here: { lat: 49.1, lon: 8.4 } }))).toEqual({ fetch: true, reason: "moved" })
  })

  it("hält das 30-Tage-Budget ein", () => {
    const exhausted = state({ lastSuccess: at(24, 17), billedCalls: fullBudget(at(25, 6)) })
    expect(decideMeteoblue(exhausted, ctx(at(25, 7)))).toEqual({ fetch: false, reason: "budget" })
    expect(decideMeteoblue(exhausted, ctx(at(25, 7), { here: { lat: 50, lon: 8.4 } }))).toEqual({ fetch: false, reason: "budget" })
  })

  it("wartet nach einem vorübergehenden Fehler 20 Minuten", () => {
    const failed = meteoblueFailure(fetchedAt(at(25, 6)), at(25, 12, 1), "slot", "network", "Zeitüberschreitung")
    expect(decideMeteoblue(failed, ctx(at(25, 12, 10)))).toEqual({ fetch: false, reason: "retry-wait" })
    expect(decideMeteoblue(failed, ctx(at(25, 12, 30)))).toEqual({ fetch: true, reason: "slot" })
  })

  it("versucht es nach abgelehntem Key erst im nächsten Zeitfenster wieder", () => {
    const rejected = meteoblueFailure(fetchedAt(at(25, 6)), at(25, 12, 1), "slot", "access", "API key expired")
    expect(decideMeteoblue(rejected, ctx(at(25, 16, 59)))).toEqual({ fetch: false, reason: "retry-wait" })
    expect(decideMeteoblue(rejected, ctx(at(25, 16, 59), { trigger: "tap" }))).toEqual({ fetch: false, reason: "retry-wait" })
    expect(decideMeteoblue(rejected, ctx(at(25, 17, 1)))).toEqual({ fetch: true, reason: "slot" })
    // Nach einem neuen Key holt „Jetzt aktualisieren“ sofort
    expect(decideMeteoblue(rejected, ctx(at(25, 13), { trigger: "manual" }))).toEqual({ fetch: true, reason: "manual" })
  })

  it("ruft auch ohne Daten nur im Rahmen des Budgets ab", () => {
    const exhausted = state({ lastSuccess: at(24, 17), billedCalls: fullBudget(at(25, 6)) })
    expect(decideMeteoblue(exhausted, ctx(at(25, 7), { hasData: false }))).toEqual({ fetch: false, reason: "budget" })
  })

  it("holt beim Antippen Daten, die älter als 3 Stunden sind", () => {
    const fresh = fetchedAt(at(25, 12, 5))
    expect(decideMeteoblue(fresh, ctx(at(25, 14), { trigger: "tap" }))).toEqual({ fetch: false, reason: "up-to-date" })
    expect(decideMeteoblue(fresh, ctx(at(25, 15, 10), { trigger: "tap" }))).toEqual({ fetch: true, reason: "tap" })
    // ohne Antippen wartet der normale Durchlauf bis 17 Uhr
    expect(decideMeteoblue(fresh, ctx(at(25, 15, 10)))).toEqual({ fetch: false, reason: "up-to-date" })
  })

  it("verbraucht beim Antippen kein Budget über die Grenze hinaus", () => {
    const exhausted = state({ lastSuccess: at(25, 6), billedCalls: fullBudget(at(25, 6)) })
    expect(decideMeteoblue(exhausted, ctx(at(25, 10), { trigger: "tap" }))).toEqual({ fetch: false, reason: "budget" })
  })

  it("lässt ein Zeitfenster aus, wenn kurz vorher per Antippen abgerufen wurde", () => {
    expect(decideMeteoblue(fetchedAt(at(25, 10, 30)), ctx(at(25, 12, 5))).fetch).toBe(false)
  })

  it("erlaubt Handabrufe bis zur Tagesgrenze", () => {
    const five = Array.from({ length: 5 }, (_, i) => at(25, 6 + i))
    expect(decideMeteoblue(fetchedAt(at(25, 10), five), ctx(at(25, 11), { trigger: "manual" }))).toEqual({ fetch: true, reason: "manual" })
    const six = [...five, at(25, 11)]
    expect(decideMeteoblue(fetchedAt(at(25, 11), six), ctx(at(25, 11, 30), { trigger: "manual" }))).toEqual({
      fetch: false,
      reason: "daily-max",
    })
  })

  it("passt ins Free-Kontingent von 10 Mio. Credits pro Jahr", () => {
    expect((METEOBLUE_PLAN.budgetCalls / METEOBLUE_PLAN.budgetDays) * 365 * 8000).toBeLessThan(10_000_000)
  })

  it("zählt nur Abrufe der letzten 30 Tage", () => {
    const old = slots(Array.from({ length: METEOBLUE_PLAN.budgetCalls }, (_, i) => at(25, 6) - 31 * DAY - i * HOUR))
    expect(decideMeteoblue(state({ lastSuccess: at(24, 17), billedCalls: old }), ctx(at(25, 7)))).toEqual({ fetch: true, reason: "slot" })
  })

  it("lässt ein paar Handabrufe zu, ohne das Widget anzuhalten", () => {
    // Deine Entwicklungswoche: 3 geplante Abrufe pro Tag plus 6 Handabrufe an einem Tag
    const week = [...Array.from({ length: 21 }, (_, i) => at(24, 17) - i * 8 * HOUR), ...Array.from({ length: 6 }, (_, i) => at(20, 9 + i))]
    expect(decideMeteoblue(fetchedAt(at(24, 17), week), ctx(at(25, 6, 5)))).toEqual({ fetch: true, reason: "slot" })
  })
})

describe("budgetFreeAt", () => {
  it("ist frei unter der Grenze", () => {
    expect(budgetFreeAt(state({ billedCalls: fullBudget(at(25, 6), METEOBLUE_PLAN.budgetCalls - 1) }), at(25, 7))).toBeNull()
  })

  it("nennt den Zeitpunkt, an dem genug alte Abrufe aus dem Zeitraum fallen", () => {
    // 2 über der Grenze: frei, sobald der drittälteste Abruf 30 Tage alt ist
    const calls = fullBudget(at(25, 6), METEOBLUE_PLAN.budgetCalls + 2)
    const s = state({ lastSuccess: at(24, 17), billedCalls: calls })
    const thirdOldest = [...calls].sort((a, b) => a.at - b.at)[2]!.at
    const freeAt = budgetFreeAt(s, at(25, 7))
    expect(freeAt).toBe(thirdOldest + 30 * DAY)
    expect(decideMeteoblue(s, ctx(freeAt! - 60_000)).fetch).toBe(false)
    expect(decideMeteoblue(s, ctx(freeAt!)).fetch).toBe(true)
  })
})

describe("resetBudget", () => {
  it("vergisst die gezählten Abrufe und behält den Rest", () => {
    const exhausted = state({ lastSuccess: at(24, 17), billedCalls: fullBudget(at(25, 6)) })
    const reset = resetBudget(exhausted)
    expect(reset).toEqual({ ...exhausted, billedCalls: [] })
    expect(decideMeteoblue(reset, ctx(at(25, 7)))).toEqual({ fetch: true, reason: "slot" })
  })
})

describe("billedCallsFrom", () => {
  it("übernimmt Zeitpunkte aus Versionen vor 1.3 ohne Anlass", () => {
    expect(billedCallsFrom([at(24, 6), at(24, 12)])).toEqual([
      { at: at(24, 6), reason: null },
      { at: at(24, 12), reason: null },
    ])
  })

  it("liest Abrufe mit Anlass und verwirft Unlesbares", () => {
    expect(billedCallsFrom([{ at: at(24, 6), reason: "manual" }, { at: at(24, 7), reason: "unbekannt" }, { reason: "slot" }, "x", null])).toEqual([
      { at: at(24, 6), reason: "manual" },
      { at: at(24, 7), reason: null },
    ])
    expect(billedCallsFrom(undefined)).toEqual([])
  })
})

describe("meteoblueSuccess", () => {
  it("merkt sich Ort, Abruf und Anlass und vergisst Abrufe vor dem Budget-Zeitraum", () => {
    const failed = meteoblueFailure(state({ billedCalls: slots([at(25, 12) - 32 * DAY, at(20, 12)]) }), at(25, 12), "slot", "access", "abgelehnt")
    expect(meteoblueSuccess(failed, HOME, at(25, 13), "manual")).toEqual({
      lastSuccess: at(25, 13),
      lastAttempt: at(25, 13),
      lastError: null,
      location: HOME,
      billedCalls: [
        { at: at(20, 12), reason: "slot" },
        { at: at(25, 13), reason: "manual" },
      ],
      lastFailure: null,
    })
  })
})

describe("meteoblueFailure", () => {
  it("verbucht eine unbrauchbare, aber abgerechnete Antwort im Budget", () => {
    const before = fetchedAt(at(25, 6))
    expect(meteoblueFailure(before, at(25, 12, 1), "slot", "format", "Feld fehlt").billedCalls).toEqual(slots([at(25, 6), at(25, 12, 1)]))
    expect(meteoblueFailure(before, at(25, 12, 1), "slot", "server", "HTTP 503").billedCalls).toEqual(slots([at(25, 6)]))
  })

  it("merkt sich Meldung und Art, ein abgelehnter Key ist erkennbar", () => {
    const rejected = meteoblueFailure(fetchedAt(at(25, 6)), at(25, 12), "slot", "access", "API key expired")
    expect(rejected).toMatchObject({ lastSuccess: at(25, 6), lastAttempt: at(25, 12), lastError: "API key expired", lastFailure: "access" })
    expect(meteoblueKeyRejected(rejected)).toBe(true)
    expect(meteoblueKeyRejected(meteoblueFailure(rejected, at(25, 17), "slot", "network", "offline"))).toBe(false)
  })

  it("hält das Budget auch bei dauerhaft unbrauchbaren Antworten ein", () => {
    // Schlimmster Fall: meteoblue ändert das Format, jeder Abruf scheitert, kostet aber
    let s = fetchedAt(at(1, 6))
    let calls = 0
    for (let minute = 0; minute < METEOBLUE_PLAN.budgetDays * 24 * 60; minute += 10) {
      const now = at(1, 6) + minute * 60_000 + 60_000
      if (!decideMeteoblue(s, ctx(now)).fetch) continue
      calls++
      s = meteoblueFailure(s, now, "slot", "format", "Feld fehlt")
    }
    expect(calls).toBeLessThanOrEqual(METEOBLUE_PLAN.budgetCalls)
  })
})

describe("decideSunsethue", () => {
  const base = { ...EMPTY_SOURCE, location: HOME }

  it("ruft nach jedem Sunsethue-Update ab", () => {
    // 10:30 UTC = 11:30 Berlin, plus 20 Minuten Puffer
    const s = { ...base, lastSuccess: at(25, 8) }
    expect(decideSunsethue(s, ctx(at(25, 11, 40)))).toBe(false)
    expect(decideSunsethue(s, ctx(at(25, 11, 55)))).toBe(true)
  })

  it("ruft ohne Daten, an einem neuen Tag und bei Ortswechsel ab", () => {
    expect(decideSunsethue({ ...base, lastSuccess: at(25, 12) }, ctx(at(25, 12, 5), { hasData: false }))).toBe(true)
    expect(decideSunsethue({ ...base, lastSuccess: at(24, 23, 50) }, ctx(at(25, 0, 10)))).toBe(true)
    expect(decideSunsethue({ ...base, lastSuccess: at(25, 12) }, ctx(at(25, 12, 30), { here: { lat: 49.2, lon: 8.4 } }))).toBe(true)
  })

  it("wartet 30 Minuten nach einem Fehler, außer von Hand", () => {
    const failed = sourceFailure(base, at(25, 12), "HTTP 503")
    expect(decideSunsethue(failed, ctx(at(25, 12, 20)))).toBe(false)
    expect(decideSunsethue(failed, ctx(at(25, 12, 20), { trigger: "manual" }))).toBe(true)
    expect(decideSunsethue(failed, ctx(at(25, 12, 31)))).toBe(true)
  })
})

describe("decideWarnings", () => {
  it("prüft alle 30 Minuten und bei jedem Antippen", () => {
    const s = { ...EMPTY_SOURCE, location: HOME, lastSuccess: at(25, 12) }
    expect(decideWarnings(s, ctx(at(25, 12, 29)))).toBe(false)
    expect(decideWarnings(s, ctx(at(25, 12, 29), { trigger: "tap" }))).toBe(true)
    expect(decideWarnings(s, ctx(at(25, 12, 30)))).toBe(true)
    expect(decideWarnings(EMPTY_SOURCE, ctx(at(25, 12)))).toBe(true)
  })
})

describe("fetchTrouble", () => {
  const healthy = { ...EMPTY_SOURCE, location: HOME, lastSuccess: at(25, 9), lastAttempt: at(25, 9) }
  const failed = sourceFailure(healthy, at(25, 11, 55), "Zeitüberschreitung")
  const sources = { meteoblue: healthy, sunsethue: healthy, warnings: healthy }

  it("meldet nichts, solange der letzte Versuch geklappt hat, auch wenn er lange her ist", () => {
    expect(fetchTrouble(sources, at(26, 9))).toBe(false)
  })

  it("meldet einen gescheiterten meteoblue-Abruf sofort", () => {
    expect(fetchTrouble({ ...sources, meteoblue: failed }, at(25, 11, 55))).toBe(true)
  })

  it("übergeht Aussetzer von DWD bis 3 und von Sunsethue bis 12 Stunden nach dem letzten Erfolg", () => {
    expect(fetchTrouble({ ...sources, warnings: failed }, at(25, 11, 59))).toBe(false)
    expect(fetchTrouble({ ...sources, warnings: failed }, at(25, 12))).toBe(true)
    expect(fetchTrouble({ ...sources, sunsethue: failed }, at(25, 20, 59))).toBe(false)
    expect(fetchTrouble({ ...sources, sunsethue: failed }, at(25, 21))).toBe(true)
  })

  it("meldet eine Quelle sofort, die noch nie geklappt hat", () => {
    const never = sourceFailure(EMPTY_SOURCE, at(25, 9), "Sunsethue: Invalid API key")
    expect(fetchTrouble({ ...sources, sunsethue: never }, at(25, 9))).toBe(true)
  })
})

describe("decidePlaceLookup", () => {
  it("fragt ohne Namen sofort", () => {
    expect(decidePlaceLookup(EMPTY_PLACE, HOME, at(25, 12))).toBe(true)
  })

  it("fragt erst nach einem Ortswechsel über 1 km wieder", () => {
    const known = placeSuccess("Berlin", HOME, at(25, 12))
    expect(known).toMatchObject({ name: "Berlin", location: HOME, lastError: null })
    expect(decidePlaceLookup(known, { lat: 49.005, lon: 8.4 }, at(26, 12))).toBe(false)
    expect(decidePlaceLookup(known, { lat: 49.02, lon: 8.4 }, at(25, 13))).toBe(true)
  })

  it("wartet nach einem Fehler 30 Minuten und behält den alten Namen", () => {
    const failed = sourceFailure(placeSuccess("Berlin", HOME, at(25, 12)), at(25, 13), "Ortsname: keine Antwort von iOS")
    const moved = { lat: 49.1, lon: 8.4 }
    expect(failed.name).toBe("Berlin")
    expect(decidePlaceLookup(failed, moved, at(25, 13, 20))).toBe(false)
    expect(decidePlaceLookup(failed, moved, at(25, 13, 31))).toBe(true)
  })
})
