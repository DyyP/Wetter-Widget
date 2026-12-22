/**
 * Baut aus den gespeicherten Daten, was das Widget zeigt. Läuft bei jedem
 * Durchlauf neu, deshalb stimmt „JETZT“ auch ohne neuen Abruf. Header,
 * Warnung, Stunden, Tage und das nächste Sonnenereignis entstehen einmal;
 * jedes Layout wählt daraus seinen Ausschnitt. Reine Logik ohne Scripting-APIs.
 */

import { alertTexts, compactAlertTexts, relevantAlerts, type Alert, type WarningLevel } from "./dwd"
import { formatClock, formatDataTime } from "./format"
import { addDays, localDateString, weekday } from "./geo"
import type { Layout } from "./layout"
import type { Forecast, HourlyPoint } from "./meteoblue"
import { dailyIconName, hourlyIconName, isDailyPictocode, isHourlyPictocode } from "./picto"
import { METEOBLUE_PLAN, longestSlotGap } from "./planner"
import { sunTimes } from "./sun"
import { qualityLabel, qualityLevel, type QualityLevel, type SunEvent, type SunEventType } from "./sunsethue"

const HOUR = 3_600_000
/** Mittleres Widget: Stunden-Spalten plus höchstens ein Sonnen-Slot, Tage */
const SLOT_COUNT = 6
const DAY_COUNT = 5
/** Kleines Widget: Tage; Kurve über 12 Stunden, beschriftet alle 2 Stunden */
const SMALL_DAY_COUNT = 3
const CURVE_HOURS = 12
const CURVE_LABEL_STEP = 2
/** Ein gerade vergangenes Sonnenereignis bleibt so lange sichtbar (wie bisher) */
const SUN_GRACE_MS = 10 * 60_000
/**
 * Ab diesem Alter gelten die Wetterdaten als veraltet: mindestens ein
 * Abruf-Zeitfenster wurde verpasst. Längste planmäßige Pause (17 → 6 Uhr,
 * 13 h) plus 3 h Puffer, weil iOS Widget-Durchläufe auch mal verschiebt.
 */
const STALE_AFTER_MS = longestSlotGap(METEOBLUE_PLAN.slotHours) + 3 * HOUR
const WEEKDAYS = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"]

export interface HourSlot {
  kind: "hour"
  /** "JETZT" oder "15:00" */
  label: string
  isNow: boolean
  /** Dateiname des meteoblue-Icons; null bei einem unbekannten Code (die Stunde bleibt trotzdem stehen) */
  icon: string | null
  temperature: number
  feltTemperature: number
  /** "0.4" oder null bei 0 mm */
  rain: string | null
}

/** Sonnenauf- oder -untergang mit Qualität von Sunsethue */
export interface SunInfo {
  type: SunEventType
  /** "16:38" */
  label: string
  /** 0–1, null ohne Sunsethue-Daten */
  quality: number | null
  level: QualityLevel | null
}

export interface SunSlot extends SunInfo {
  kind: "sun"
  /** Wetter der Stunde des Ereignisses, immer als Tag-Variante; null bei unbekanntem Code */
  icon: string | null
  qualityLabel: string | null
}

export type Slot = HourSlot | SunSlot

export interface DayColumn {
  /** "HEUTE", "MO", … */
  label: string
  /** null bei einem unbekannten Code (der Tag bleibt trotzdem stehen) */
  icon: string | null
  max: number
  min: number
  /** "1.2mm" oder null bei 0 mm */
  rain: string | null
  /** Qualität des Sonnenuntergangs, falls Sunsethue sie für den Tag kennt */
  sunsetLevel: QualityLevel | null
}

export interface WarningRow {
  /** Fassungen vom ausführlichsten zum kürzesten; die Ansicht nimmt die erste, die passt */
  texts: string[]
  level: WarningLevel
}

/**
 * Zustand der Daten als Farbpunkt im Header:
 * - "ok": alles nach Plan, höchstens ein kurzer Aussetzer von Sunsethue oder DWD
 * - "warn": eine Quelle fällt aus (siehe `fetchTrouble`), die Wetterdaten sind aber noch frisch
 * - "bad": Wetterdaten veraltet oder meteoblue lehnt den Key ab
 */
export type DataStatus = "ok" | "warn" | "bad"

export interface Header {
  /** Stadt, null solange iOS keinen Namen geliefert hat */
  place: string | null
  /** iOS hat in diesem Durchlauf einen Ort geliefert; sonst gilt der letzte bekannte */
  locationFresh: boolean
  /** Nächstes Sonnenereignis, wenn es nicht schon als Slot in der Zeitleiste steht */
  sun: SunInfo | null
  status: DataStatus
  /** "Stand 12:01", "meteoblue-Key prüfen · Stand 24.11. 17:02"; ob veraltet, zeigt der rote Punkt */
  text: string
  /** Für das kleine Widget: "12:01", "gestern 17:02", "Key prüfen" */
  compactText: string
}

/** Was alle Layouts zeigen */
interface CommonModel {
  header: Header
  warning: WarningRow | null
  days: DayColumn[]
  /** Ob die Tagesreihe eine Regenzeile braucht */
  dayRainRow: boolean
  /** Wann das Widget frühestens neu gezeichnet werden soll: Beginn der nächsten Stunde */
  nextRefresh: number
}

/** Stunden oben, Tage unten: mittleres Widget (6 + 5) und kleines 3 + 3 */
export interface GridModel extends CommonModel {
  layout: "medium" | "small-grid"
  slots: Slot[]
  /**
   * Ob die Stundenreihe ihre 4. Zeile braucht: bei Regen oder wenn ein
   * Sonnen-Slot da ist (dessen Bewertung steht in dieser Zeile).
   */
  hourRainRow: boolean
}

/** Ein Punkt der Temperaturkurve, einer pro Stunde */
export interface CurvePoint {
  /** "JETZT" oder "17" an jeder zweiten Stunde, sonst null (Punkt nur für den Verlauf) */
  label: string | null
  temperature: number
  /** mm, auf 0,1 gerundet */
  rain: number
}

/** Kleines Widget mit Temperaturkurve der nächsten 12 Stunden, Tage unten */
export interface CurveModel extends CommonModel {
  layout: "small-curve"
  /** Jetzt bis +12 h, jede Stunde */
  points: CurvePoint[]
}

export type WidgetModel = GridModel | CurveModel

export type ModelResult = { ok: true; model: WidgetModel } | { ok: false; reason: "no-data" | "outdated" }

export interface ModelInput {
  now: number
  /** meteoblue-Vorhersage mit dem Zeitpunkt ihres Abrufs */
  forecast: { value: Forecast; fetchedAt: number } | null
  sunEvents: SunEvent[]
  alerts: Alert[]
  place: string | null
  locationFresh: boolean
  /** Eine Quelle (meteoblue, Sunsethue, DWD) fällt aus, siehe `fetchTrouble` im Planer */
  fetchTrouble: boolean
  /** meteoblue hat den Key beim letzten Versuch abgelehnt */
  keyRejected: boolean
}

export function buildModel(input: ModelInput, layout: Layout): ModelResult {
  const { now } = input
  if (input.forecast === null) return { ok: false, reason: "no-data" }
  const forecast = input.forecast.value
  const { fetchedAt } = input.forecast

  const nowIndex = forecast.hourly.findIndex((h) => h.time <= now && now < h.time + HOUR)
  if (nowIndex < 0) return { ok: false, reason: "outdated" }
  const hours = forecast.hourly.slice(nowIndex, nowIndex + SLOT_COUNT)
  const sun = nextSunEvent(input, forecast)
  const warningAlert = relevantAlerts(input.alerts, now)[0]
  // Das kleine Widget zeigt Warnungen ultrakurz ("GLATTEIS ab morgen")
  const warningTexts = layout === "medium" ? alertTexts : compactAlertTexts

  /** `headerSun`: Sonnenereignis für die Header-Mitte, wenn es nicht in der Zeitleiste steht */
  const common = (dayCount: number, headerSun: SunEventTime | null): CommonModel => {
    const days = dayColumns(forecast, input.sunEvents, now, dayCount)
    return {
      header: headerFor(input, fetchedAt, headerSun === null ? null : sunInfo(headerSun)),
      warning: warningAlert === undefined ? null : { texts: warningTexts(warningAlert, now), level: warningAlert.level },
      days,
      dayRainRow: days.some((day) => day.rain !== null),
      nextRefresh: startOfNextHour(now),
    }
  }

  switch (layout) {
    case "medium": {
      const slots: Slot[] = hours.map((hour, i) => hourSlot(hour, i === 0))
      const sunHour = sun === null ? undefined : mediumSunHour(sun.time, hours)
      if (sun !== null && sunHour !== undefined) {
        const at = hours.findIndex((h) => h.time > sun.time)
        slots.splice(at < 0 ? slots.length : at, 0, sunSlot(sun, sunHour))
      }
      const visible = slots.slice(0, SLOT_COUNT)
      // Steht das Sonnenereignis nicht als Slot in der Zeitleiste, zeigt es der Header
      const headerSun = sun !== null && sunHour === undefined ? sun : null
      return { ok: true, model: { layout, slots: visible, hourRainRow: needsExtraRow(visible), ...common(DAY_COUNT, headerSun) } }
    }
    case "small-grid": {
      const slots = smallGridSlots(hours, sun)
      return { ok: true, model: { layout, slots, hourRainRow: needsExtraRow(slots), ...common(SMALL_DAY_COUNT, null) } }
    }
    case "small-curve": {
      // Der Verlauf nutzt jede Stunde, auch ohne gültiges Icon
      const points = forecast.hourly.slice(nowIndex, nowIndex + CURVE_HOURS + 1).map((hour, i) => ({
        label: i % CURVE_LABEL_STEP !== 0 ? null : i === 0 ? "JETZT" : formatClock(hour.time).slice(0, 2),
        temperature: roundTemperature(hour.temperature),
        rain: Math.round(hour.precipitation * 10) / 10,
      }))
      return { ok: true, model: { layout, points, ...common(SMALL_DAY_COUNT, null) } }
    }
  }
}

/** Alle Icons, die ein Modell braucht */
export function modelIconNames(model: WidgetModel): string[] {
  const days = model.days.map((day) => day.icon)
  const icons = model.layout === "small-curve" ? days : [...model.slots.map((slot) => slot.icon), ...days]
  return icons.filter((icon): icon is string => icon !== null)
}

/**
 * Klein 3 + 3: jetzt, +2 h und +4 h. Fällt ein Sonnenereignis vor die
 * +4-h-Stunde, ersetzt es die mittlere Spalte (wie der Sonnen-Slot im
 * mittleren Widget).
 */
function smallGridSlots(hours: HourlyPoint[], sun: SunEventTime | null): Slot[] {
  const first = hours[0]
  if (first === undefined) return []
  const after = (offset: number) => hours.find((h) => h.time === first.time + offset * HOUR)
  const plus2 = after(2)
  const plus4 = after(4)
  const middle: Slot | null =
    sun !== null && sun.time < first.time + 4 * HOUR
      ? sunSlot(sun, hours.find((h) => h.time <= sun.time && sun.time < h.time + HOUR) ?? first)
      : plus2 === undefined
        ? null
        : hourSlot(plus2, false)
  return [hourSlot(first, true), middle, plus4 === undefined ? null : hourSlot(plus4, false)].filter((slot): slot is Slot => slot !== null)
}

/** 4. Zeile bei Regen oder Sonnen-Slot (dessen Bewertung steht dort) */
function needsExtraRow(slots: Slot[]): boolean {
  return slots.some((slot) => slot.kind === "sun" || slot.rain !== null)
}

/** Ein abgelehnter Key wiegt schwerer als veraltete Daten, beides schwerer als ein einzelner Fehlschlag. */
function headerFor(input: ModelInput, fetchedAt: number, sun: SunInfo | null): Header {
  const time = formatDataTime(fetchedAt, input.now)
  const stand = `Stand ${time}`
  const [status, text, compactText]: [DataStatus, string, string] = input.keyRejected
    ? ["bad", `meteoblue-Key prüfen · ${stand}`, "Key prüfen"]
    : input.now - fetchedAt > STALE_AFTER_MS
      ? ["bad", stand, time]
      : [input.fetchTrouble ? "warn" : "ok", stand, time]
  return { place: input.place, locationFresh: input.locationFresh, sun, status, text, compactText }
}

function hourSlot(hour: HourlyPoint, isNow: boolean): HourSlot {
  return {
    kind: "hour",
    label: isNow ? "JETZT" : `${formatClock(hour.time).slice(0, 2)}:00`,
    isNow,
    icon: isHourlyPictocode(hour.pictocode) ? hourlyIconName(hour.pictocode, hour.isDaylight) : null,
    temperature: roundTemperature(hour.temperature),
    feltTemperature: roundTemperature(hour.feltTemperature),
    rain: formatRain(hour.precipitation),
  }
}

interface SunEventTime {
  type: SunEventType
  time: number
  /** Daten von Sunsethue, null ohne Sunsethue */
  event: SunEvent | null
}

/**
 * Nächstes Sonnenereignis ab jetzt; ein gerade vergangenes bleibt kurz
 * sichtbar. Die Zeit kommt von Sunsethue, ohne Sunsethue aus der eigenen Berechnung.
 */
function nextSunEvent(input: ModelInput, forecast: Forecast): SunEventTime | null {
  const today = localDateString(input.now)
  const candidates: SunEventTime[] = []
  for (const date of [today, addDays(today, 1)]) {
    const local = sunTimes(date, forecast.latitude, forecast.longitude)
    for (const type of ["sunrise", "sunset"] as const) {
      const event = input.sunEvents.find((e) => e.date === date && e.type === type) ?? null
      const time = event?.time ?? local[type]
      if (time !== null) candidates.push({ type, time, event })
    }
  }
  return candidates.filter((c) => c.time >= input.now - SUN_GRACE_MS).sort((a, b) => a.time - b.time)[0] ?? null
}

/**
 * Mittleres Widget: Stunde, deren Wetter ein Sonnen-Slot zeigt; undefined,
 * wenn das Ereignis nicht in die Zeitleiste kommt. Der Slot verdrängt die
 * letzte Stunde; damit er selbst sichtbar bleibt, muss das Ereignis vor dem
 * Ende der vorletzten Stunde liegen. Ein gerade vergangenes Ereignis zeigt
 * das Wetter der ersten Stunde.
 */
function mediumSunHour(time: number, hours: HourlyPoint[]): HourlyPoint | undefined {
  const lastVisible = hours[Math.min(hours.length, SLOT_COUNT - 1) - 1]
  if (lastVisible === undefined || time >= lastVisible.time + HOUR) return undefined
  return hours.find((h) => h.time <= time && time < h.time + HOUR) ?? hours[0]
}

function sunInfo({ type, time, event }: SunEventTime): SunInfo {
  const quality = event?.quality ?? null
  return { type, label: formatClock(time), quality, level: quality === null ? null : qualityLevel(quality) }
}

function sunSlot(sun: SunEventTime, hour: HourlyPoint): SunSlot {
  const info = sunInfo(sun)
  return {
    ...info,
    kind: "sun",
    icon: isHourlyPictocode(hour.pictocode) ? hourlyIconName(hour.pictocode, true) : null,
    qualityLabel: info.quality === null ? null : qualityLabel(info.quality, sun.event?.qualityText ?? null),
  }
}

function dayColumns(forecast: Forecast, sunEvents: SunEvent[], now: number, count: number): DayColumn[] {
  const today = localDateString(now)
  // Tage nie wegen eines unbekannten Codes auslassen: sonst rutscht die ganze Reihe
  const days = forecast.daily.filter((d) => d.date >= today).slice(0, count)
  return days.map((day) => {
    const sunset = sunEvents.find((e) => e.type === "sunset" && e.date === day.date)
    return {
      label: day.date === today ? "HEUTE" : (WEEKDAYS[weekday(day.date)] ?? ""),
      icon: isDailyPictocode(day.pictocode) ? dailyIconName(day.pictocode) : null,
      max: roundTemperature(day.temperatureMax),
      min: roundTemperature(day.temperatureMin),
      rain: formatRain(day.precipitation, "mm"),
      sunsetLevel: typeof sunset?.quality === "number" ? qualityLevel(sunset.quality) : null,
    }
  })
}

/** Wie im bisherigen Widget: auf 0,1 mm runden, 0 mm nicht anzeigen. */
export function formatRain(mm: number, unit = ""): string | null {
  const rounded = Math.round(mm * 10) / 10
  return rounded > 0 ? `${rounded.toFixed(1)}${unit}` : null
}

/** Ganze Grad, ohne „-0“. */
export function roundTemperature(value: number): number {
  const rounded = Math.round(value)
  return rounded === 0 ? 0 : rounded
}

function startOfNextHour(now: number): number {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime()
}
