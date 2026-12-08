/**
 * Amtliche Warnungen des Deutschen Wetterdienstes über Bright Sky
 * (https://brightsky.dev, kostenlos, ohne Key). `/alerts?lat=&lon=` liefert
 * die Warnungen der Gemeinde am Standort. Es gelten die Nutzungsbedingungen des DWD.
 * Außerhalb Deutschlands antwortet Bright Sky mit 404 „Requested position is
 * not covered by the DWD“ (geprüft 11/2026): Dort gibt es keine DWD-Warnungen.
 */

import { formatClock, formatDayMonth, formatWeekdayShort, localDayNumber } from "./format"
import { round, type Coordinates } from "./geo"

const BRIGHTSKY_ALERTS_URL = "https://api.brightsky.dev/alerts"

/** DWD-Warnstufe: 1 Wetterwarnung, 2 markant, 3 Unwetter, 4 extremes Unwetter */
export type WarningLevel = 1 | 2 | 3 | 4

const LEVELS: Record<string, WarningLevel> = { minor: 1, moderate: 2, severe: 3, extreme: 4 }

/** Ab dieser Stufe zeigt das Widget eine Warnung (deine Wahl: nur Unwetter) */
const MIN_WARNING_LEVEL: WarningLevel = 3
/** Warnungen, die so bald beginnen, werden schon angekündigt */
const HORIZON_HOURS = 24

export interface Alert {
  level: WarningLevel
  /** z. B. "ORKANBÖEN", "EXTREME HITZE" */
  event: string
  /** UTC in ms */
  onset: number
  /** UTC in ms, null wenn offen */
  expires: number | null
}

export function buildAlertsUrl(place: Coordinates): string {
  return `${BRIGHTSKY_ALERTS_URL}?lat=${round(place.lat, 3)}&lon=${round(place.lon, 3)}`
}

/** Warnungen aus einer Bright-Sky-Antwort. Ein Ort außerhalb Deutschlands hat keine. */
export function alertsFromResponse(status: number, body: unknown): Alert[] {
  if (status === 404 && isRecord(body) && typeof body["detail"] === "string" && /not covered/i.test(body["detail"])) return []
  if (status < 200 || status >= 300) throw new Error(`Bright Sky: HTTP ${status}`)
  return parseAlerts(body)
}

/** Liest die Bright-Sky-Antwort. Testmeldungen und unvollständige Einträge fallen weg. */
export function parseAlerts(body: unknown): Alert[] {
  if (!isRecord(body) || !Array.isArray(body["alerts"])) throw new Error("Bright Sky: Antwort ohne Feld alerts")
  const alerts: Alert[] = []
  for (const raw of body["alerts"]) {
    if (!isRecord(raw) || raw["status"] === "test") continue
    const level = typeof raw["severity"] === "string" ? LEVELS[raw["severity"]] : undefined
    const onset = parseTime(raw["onset"])
    if (level === undefined || onset === null) continue
    const event = typeof raw["event_de"] === "string" ? raw["event_de"] : typeof raw["event_en"] === "string" ? raw["event_en"].toUpperCase() : "WARNUNG"
    alerts.push({ level, event, onset, expires: parseTime(raw["expires"]) })
  }
  return alerts
}

/** Gerade gültige oder bald beginnende Warnungen ab `minLevel`, höchste Stufe zuerst. */
export function relevantAlerts(alerts: Alert[], now: number, minLevel: WarningLevel = MIN_WARNING_LEVEL): Alert[] {
  const horizon = now + HORIZON_HOURS * 3_600_000
  return alerts
    .filter((a) => a.level >= minLevel && a.onset <= horizon && (a.expires === null || a.expires > now))
    .sort((a, b) => b.level - a.level || a.onset - b.onset)
}

/**
 * Text der Warnzeile in Fassungen vom ausführlichsten zum kürzesten. Die
 * Ansicht nimmt die erste, die in die Zeile passt. Die Warnstufe zeigt die
 * Farbe, deshalb dürfen die Kurzfassungen Stärkewörter weglassen:
 * - "SCHWERES GEWITTER mit ORKANBÖEN, HEFTIGEM STARKREGEN und HAGEL bis morgen 06:00"
 * - "GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL bis morgen 06:00"
 * - "GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL bis Mi 06:00"
 * - "GEWITTER bis Mi 06:00"
 * - "GEWITTER"
 */
export function alertTexts(alert: Alert, now: number): string[] {
  const event = eventName(alert.event)
  const short = shortEventName(event)
  const main = mainEvent(short)
  const variants = [
    withTime(event, timeText(alert, now, "long")),
    withTime(short, timeText(alert, now, "long")),
    withTime(short, timeText(alert, now, "short")),
    withTime(main, timeText(alert, now, "short")),
    main,
  ]
  return [...new Set(variants)]
}

/**
 * Ultrakurz für das kleine Widget: Hauptereignis und grob wann, z. B.
 * "GLATTEIS ab morgen", "ORKANBÖEN bis 18:00", "STARKREGEN ab Fr". Passt das
 * nicht, bleibt nur das Hauptereignis.
 */
export function compactAlertTexts(alert: Alert, now: number): string[] {
  const main = mainEvent(shortEventName(eventName(alert.event)))
  return [...new Set([withTime(main, compactTimeText(alert, now)), main])]
}

/** Ohne "VORABINFORMATION": dass es eine Vorab-Warnung ist, braucht die Zeile nicht */
function eventName(event: string): string {
  return event.replace(/^VORABINFORMATION\s+/, "").trim() || event
}

/** Erstes Ereignis der Kurzfassung: "GEWITTER, ORKANBÖEN" → "GEWITTER" */
function mainEvent(short: string): string {
  return short.split(", ")[0] ?? short
}

/**
 * Stärkewörter, die DWD-Ereignissen vorangestellt sind ("SCHWERES GEWITTER",
 * "EXTREM HEFTIGER STARKREGEN", "STRENGER FROST"). Die Stufe steckt in der Farbe.
 */
const INTENSITY_WORDS = new Set([
  "SCHWERE",
  "SCHWERES",
  "SCHWERER",
  "EXTREM",
  "EXTREME",
  "EXTREMEN",
  "EXTREMER",
  "EXTREMES",
  "HEFTIGE",
  "HEFTIGEM",
  "HEFTIGER",
  "HEFTIGES",
  "ERGIEBIGE",
  "ERGIEBIGEM",
  "ERGIEBIGER",
  "STARKE",
  "STARKEM",
  "STARKER",
  "STARKES",
  "STRENGER",
  // Gebeugt nach "UNWETTER vor …" in Vorab-Warnungen
  "SCHWEREM",
  "SCHWEREN",
  "EXTREMEM",
  "HEFTIGEN",
  "ERGIEBIGEN",
  "STARKEN",
  "STRENGE",
  "STRENGEM",
])

/**
 * DWD-Ereignis ohne Stärkewörter, Begleiterscheinungen als Liste:
 * "SCHWERES GEWITTER mit ORKANBÖEN, HEFTIGEM STARKREGEN und HAGEL" → "GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL",
 * Vorab-Warnungen ohne "UNWETTER vor": "UNWETTER vor STRENGEM FROST" → "FROST"
 */
export function shortEventName(event: string): string {
  const words = eventName(event)
    .replace(/^UNWETTER\s+vor\s+/, "")
    .replace(/\s+(mit|und)\s+/g, ", ")
    .split(/\s+/)
    .filter((word) => !INTENSITY_WORDS.has(word))
  const short = words.join(" ").replace(/\s+,/g, ",").replace(/^,\s*/, "").trim()
  return short === "" ? event : short
}

/**
 * "bis 18:00", "ab morgen 06:00", "bis 03.12. 06:00"; kurz: "bis Mi 06:00".
 * null, wenn die Warnung schon läuft und kein Ende hat.
 */
function timeText(alert: Alert, now: number, style: "long" | "short"): string | null {
  if (alert.onset > now) return `ab ${dayPrefix(alert.onset, now, style)}${formatClock(alert.onset)}`
  if (alert.expires !== null) return `bis ${dayPrefix(alert.expires, now, style)}${formatClock(alert.expires)}`
  return null
}

/** "ab 18:00" heute, sonst nur der Tag: "ab morgen", "bis Fr" */
function compactTimeText(alert: Alert, now: number): string | null {
  const [word, time] = alert.onset > now ? ["ab", alert.onset] : ["bis", alert.expires]
  if (time === null) return null
  const days = localDayNumber(time) - localDayNumber(now)
  const when = days <= 0 ? formatClock(time) : days === 1 ? "morgen" : formatWeekdayShort(time)
  return `${word} ${when}`
}

function withTime(event: string, time: string | null): string {
  return time === null ? event : `${event} ${time}`
}

function dayPrefix(time: number, now: number, style: "long" | "short"): string {
  const days = localDayNumber(time) - localDayNumber(now)
  if (days <= 0) return ""
  if (style === "short") return `${formatWeekdayShort(time)} `
  if (days === 1) return "morgen "
  return `${formatDayMonth(time)} `
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseTime(value: unknown): number | null {
  if (typeof value !== "string") return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? time : null
}
