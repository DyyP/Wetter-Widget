/**
 * Design-Tokens des Widgets. Werte aus deinem bisherigen Script, ergänzt um
 * die gewählten Vorschläge A (bündiges Raster), B (lesbarer Sonnen-Slot),
 * E (Warnung mit Klartext), F (Sonnenuntergang an den Tagen) und den Header.
 * Jede Änderung am Look beginnt hier.
 */

import type { WarningLevel } from "../core/dwd"
import type { DataStatus } from "../core/model"
import { PICTO_ASPECT } from "../core/picto"
import type { QualityLevel } from "../core/sunsethue"

const quality: Record<QualityLevel, string> = {
  high: "#ff9f0a",
  medium: "#ffd60a",
  low: "rgba(255,255,255,0.45)",
}

/** Angelehnt an die DWD-Warnfarben */
const warning: Record<WarningLevel, string> = {
  1: "#ffd60a",
  2: "#ff9f0a",
  3: "#ff453a",
  4: "#bf5af2",
}

/** Farbpunkt im Header, iOS-Systemfarben im dunklen Modus */
const status: Record<DataStatus, string> = {
  ok: "#30d158",
  warn: "#ffd60a",
  bad: "#ff453a",
}

export const theme = {
  colors: {
    /** Zwischen dem bisherigen #1c1c1e und dem iOS-Kartengrau #2c2c2e */
    background: "#242426",
    /** Strich zwischen Stunden und Tagen, wie im bisherigen Script */
    divider: "rgba(255,255,255,0.28)",
    text: "#ffffff",
    textDim: "rgba(255,255,255,0.65)",
    rain: "#5cb5ff",
    nowBackground: "rgba(255,255,255,0.07)",
    sunBackground: "rgba(36,24,0,0.9)",
    quality,
    warning,
    status,
  },
  layout: {
    /** Abstand der Reihen zum linken und rechten Widget-Rand */
    sideMargin: 6,
    /** Abstand des Headers zum linken und rechten Rand, wegen der runden Ecken größer */
    headerInset: 12,
    /** Innenabstand oben und unten */
    widgetPaddingVertical: 3,
    /** Mindestabstand zwischen Header, Stunden, Strich und Tagen; freier Platz verteilt sich darauf */
    rowSpacing: 2,
    slotCornerRadius: 8,
    slotPaddingVertical: 1,
    dividerHeight: 10,
    sunsetDotSize: 4,
    statusDotSize: 6,
  },

  fonts: {
    header: 8.5,
    /** Ort-Pfeil im Header */
    headerGlyph: 7,
    label: 8,
    temperature: 11,
    felt: 9,
    rain: 8,
    /** B: Bewertung im Sonnen-Slot, vorher 7 pt */
    qualityLabel: 8,
    sunGlyph: 7,
    /** Text am Trenner (Warnung) */
    divider: 8,
  },
} as const

/**
 * Raster des bisherigen Scripts: 6 Stunden à 52 pt und 5 Tage à 62,4 pt
 * auf 312 pt Breite (A: bündig), Icons 36 und 30 pt breit. Auf breiteren
 * Widgets wächst alles im selben Verhältnis.
 */
const BASE = { rowWidth: 312, hourIconWidth: 36, dayIconWidth: 30 }

/**
 * Zeilenhöhe der iOS-Systemschrift: SF Pro hat 1,19 × Schriftgröße,
 * aufgerundet. Im Widget lässt sich Text nicht messen, deshalb diese Schätzung.
 */
const LINE_HEIGHT = 1.2
/** Puffer in pt für Rundungen und die geschätzte Zeilenhöhe */
const HEIGHT_RESERVE = 3

export interface Grid {
  rowWidth: number
  hourColumnWidth: number
  dayColumnWidth: number
  hourIconWidth: number
  dayIconWidth: number
}

/** Welche Reihen ihre zusätzliche Zeile (Regen bzw. Sonnen-Bewertung) zeigen */
export interface ExtraRows {
  hour: boolean
  day: boolean
}

/**
 * Raster für die tatsächliche Widget-Größe in pt. Die Breite bestimmt die
 * Spalten. Die Icons sind so groß wie im bisherigen Raster, außer die Höhe
 * reicht dafür nicht: Dann bekommen sie, was nach Header, Textzeilen, Strich
 * und Abständen übrig bleibt, im selben Verhältnis Stunde zu Tag.
 */
export function gridFor(size: { width: number; height: number }, extraRows: ExtraRows): Grid {
  const rowWidth = size.width > 0 ? Math.max(BASE.rowWidth, size.width - 2 * theme.layout.sideMargin) : BASE.rowWidth
  const widthScale = rowWidth / BASE.rowWidth
  const heightScale = size.height > 0 ? iconHeightBudget(size.height, extraRows) / PICTO_ASPECT / (BASE.hourIconWidth + BASE.dayIconWidth) : widthScale
  const iconScale = Math.max(0, Math.min(widthScale, heightScale))
  return {
    rowWidth,
    hourColumnWidth: rowWidth / 6,
    dayColumnWidth: rowWidth / 5,
    hourIconWidth: BASE.hourIconWidth * iconScale,
    dayIconWidth: BASE.dayIconWidth * iconScale,
  }
}

/** Höhe, die für ein Stunden- und ein Tages-Icon zusammen bleibt */
function iconHeightBudget(height: number, extraRows: ExtraRows): number {
  const { layout, fonts } = theme
  const line = (fontSize: number) => fontSize * LINE_HEIGHT
  // Spalte: Beschriftung, Icon, Temperatur, evtl. Regen bzw. Bewertung
  const hourText = line(fonts.label) + line(fonts.temperature) + (extraRows.hour ? line(fonts.rain) : 0) + 2 * layout.slotPaddingVertical
  const dayText = line(fonts.label) + line(fonts.temperature) + (extraRows.day ? line(fonts.rain) : 0)
  const fixed =
    2 * layout.widgetPaddingVertical +
    line(fonts.header) +
    3 * layout.rowSpacing +
    layout.dividerHeight +
    hourText +
    dayText +
    HEIGHT_RESERVE
  return height - fixed
}
