/**
 * Design-Tokens des Widgets. Werte aus deinem bisherigen Script, ergänzt um
 * die gewählten Vorschläge A (bündiges Raster), B (lesbarer Sonnen-Slot),
 * E (Warnung mit Klartext), F (Sonnenuntergang an den Tagen), den Header
 * und warm/kühl für Höchst- und Tiefstwerte.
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

/**
 * Farbpunkt im Header, iOS-Systemfarben im dunklen Modus. Der Normalzustand
 * ist bewusst gedämpft, nur Abweichungen (gelb, rot) fallen auf.
 */
const status: Record<DataStatus, string> = {
  ok: "rgba(48,209,88,0.55)",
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
    /** Regenband der Kurve ohne Regen */
    rainFaint: "rgba(92,181,255,0.18)",
    /** Fläche unter der Kurve: Amber oben, ausgeblendet nach unten */
    curveFillTop: "rgba(255,179,64,0.35)",
    curveFillBottom: "rgba(255,179,64,0)",
    /** Höchstwert in der Tagesreihe (Amber); die gefühlte Temperatur bleibt gedimmt */
    temperatureMax: "#ffb340",
    /** Tiefstwert in der Tagesreihe (Periwinkle), bewusst weit weg vom Regen-Blau */
    temperatureMin: "#a9b4ff",
    nowBackground: "rgba(255,255,255,0.07)",
    sunBackground: "rgba(36,24,0,0.9)",
    quality,
    warning,
    status,
  },
  layout: {
    /** Abstand der Reihen zum linken und rechten Widget-Rand */
    sideMargin: 6,
    /** Abstand des Headers zum linken und rechten Rand: deutlich innerhalb der runden Ecken */
    headerInset: 22,
    /** Innenabstand oben (Header) und unten */
    widgetPaddingTop: 5,
    widgetPaddingBottom: 3,
    /** Mindestabstand zwischen Header, Stunden, Strich und Tagen; freier Platz verteilt sich darauf */
    rowSpacing: 2,
    slotCornerRadius: 8,
    slotPaddingVertical: 1,
    dividerHeight: 10,
    /** Abstand zwischen Warnsymbol, Warntext und Strich */
    dividerSpacing: 4,
    /** So viel Strich bleibt neben einem langen Warntext mindestens stehen */
    minDividerLine: 16,
    sunsetDotSize: 4,
    statusDotSize: 5,
  },
  /** Kleines Widget: gleiche Schriften und Farben, eigenes Raster */
  small: {
    /** Abstand der Reihen zum linken und rechten Rand */
    sideMargin: 6,
    /** Abstand des Headers zum Rand: Apples Standardrand, frei von den runden Ecken */
    headerInset: 16,
    paddingTop: 7,
    paddingBottom: 7,
    /** Mindestabstand zwischen Header und erster Reihe; freier Platz kommt hier und unten dazu */
    headerGap: 4,
    /** Sichtbarer Abstand zwischen Reihen und Strich, oben wie unten */
    lineGap: 7,
    /** Größte Icons, wenn genug Platz ist (Mockup S1-B) */
    maxHourIcon: 36,
    maxDayIcon: 32,
    /** Tages-Icons unter der Kurve */
    curveDayIcon: 26,
    /** Kurve: Abstand des ersten und letzten Punkts zum Rand, damit „JETZT“ und der letzte Wert Platz haben */
    curveInset: 10,
    /** Kurve: Mindestabstand zweier Werte, damit sie sich nicht berühren („-10°“ ist etwa 17 pt breit) */
    curveLabelGap: 19,
    /** Kurve: Band für die Werte über den Punkten, Regenband, Stundenbeschriftung */
    curveValueBand: 11,
    curveRainBand: 9,
    curveHourBand: 9,
    /** Höhe der Kurvenfläche, mindestens und höchstens */
    curveMinPlot: 20,
    curveMaxPlot: 56,
    /** Regenmenge, die das Regenband ganz füllt (mm pro Stunde) */
    curveFullRain: 2,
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
    /** Kurve: Werte an den Punkten, Stunden darunter */
    curveValue: 8.5,
    curveHour: 7,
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
/** Icons wachsen mit freiem Platz höchstens auf das 1,2-Fache des Rasters, sonst werden sie in den Spalten zu wuchtig */
const MAX_ICON_GROWTH = 1.2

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
 * Spalten. Die Icons bekommen die Höhe, die nach Header, Textzeilen, Strich
 * und Mindestabständen übrig bleibt, im Verhältnis Stunde zu Tag des
 * bisherigen Rasters, höchstens das 1,2-Fache davon.
 */
export function gridFor(size: { width: number; height: number }, extraRows: ExtraRows): Grid {
  const rowWidth = size.width > 0 ? Math.max(BASE.rowWidth, size.width - 2 * theme.layout.sideMargin) : BASE.rowWidth
  const widthScale = rowWidth / BASE.rowWidth
  const heightScale = size.height > 0 ? iconHeightBudget(size.height, extraRows) / PICTO_ASPECT / (BASE.hourIconWidth + BASE.dayIconWidth) : widthScale
  const iconScale = Math.max(0, Math.min(widthScale * MAX_ICON_GROWTH, heightScale))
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
  const fixed =
    layout.widgetPaddingTop +
    layout.widgetPaddingBottom +
    line(fonts.header) +
    3 * layout.rowSpacing +
    layout.dividerHeight +
    hourTextHeight(extraRows.hour) +
    dayTextHeight(extraRows.day) +
    HEIGHT_RESERVE
  return height - fixed
}

/** Kleines Widget, falls iOS keine Größe meldet */
const SMALL_FALLBACK = 158

/**
 * Raster für das kleine 3 + 3: drei gleiche Spalten. Die Icons bekommen die
 * Höhe, die nach Header, Textzeilen, Strich und den festen Abständen zur
 * Linie bleibt, höchstens 36/32 pt.
 */
export function smallGridFor(size: { width: number; height: number }, extraRows: ExtraRows): Grid {
  const { small, fonts, layout } = theme
  const rowWidth = (size.width > 0 ? size.width : SMALL_FALLBACK) - 2 * small.sideMargin
  const fixed =
    small.paddingTop +
    small.paddingBottom +
    line(fonts.header) +
    small.headerGap +
    2 * smallDividerPadding() +
    layout.dividerHeight +
    hourTextHeight(extraRows.hour) +
    dayTextHeight(extraRows.day) +
    HEIGHT_RESERVE
  const height = size.height > 0 ? size.height : SMALL_FALLBACK
  const scale = clamp((height - fixed) / PICTO_ASPECT / (small.maxHourIcon + small.maxDayIcon), 0, 1)
  return {
    rowWidth,
    hourColumnWidth: rowWidth / 3,
    dayColumnWidth: rowWidth / 3,
    hourIconWidth: small.maxHourIcon * scale,
    dayIconWidth: small.maxDayIcon * scale,
  }
}

export interface CurveFrame {
  rowWidth: number
  dayColumnWidth: number
  dayIconWidth: number
  /** Höhe der Fläche, in der die Kurve verläuft */
  plotHeight: number
  /** Gesamthöhe: Werte, Kurve, Regenband, Stunden */
  height: number
}

/** Maße für das kleine Widget mit Kurve: Die Kurve bekommt, was nach Header, Strich und Tagen bleibt. */
export function curveFrameFor(size: { width: number; height: number }, dayExtraRow: boolean): CurveFrame {
  const { small, fonts, layout } = theme
  const rowWidth = (size.width > 0 ? size.width : SMALL_FALLBACK) - 2 * small.sideMargin
  const bands = small.curveValueBand + small.curveRainBand + small.curveHourBand
  const fixed =
    small.paddingTop +
    small.paddingBottom +
    line(fonts.header) +
    small.headerGap +
    2 * smallDividerPadding() +
    layout.dividerHeight +
    dayTextHeight(dayExtraRow) +
    small.curveDayIcon * PICTO_ASPECT +
    bands +
    HEIGHT_RESERVE
  const height = size.height > 0 ? size.height : SMALL_FALLBACK
  const plotHeight = clamp(height - fixed, small.curveMinPlot, small.curveMaxPlot)
  return { rowWidth, dayColumnWidth: rowWidth / 3, dayIconWidth: small.curveDayIcon, plotHeight, height: plotHeight + bands }
}

/**
 * Abstand zwischen Reihe und Trenner, damit der sichtbare Strich `lineGap`
 * entfernt ist: Der Trenner ist höher als sein Strich (Platz für die Warnung).
 */
export function smallDividerPadding(): number {
  return theme.small.lineGap - (theme.layout.dividerHeight - 1) / 2
}

/** Stundenspalte ohne Icon: Beschriftung, Temperatur, evtl. Regen bzw. Bewertung */
function hourTextHeight(extraRow: boolean): number {
  const { fonts, layout } = theme
  return line(fonts.label) + line(fonts.temperature) + (extraRow ? line(fonts.rain) : 0) + 2 * layout.slotPaddingVertical
}

/** Tagesspalte ohne Icon: Beschriftung, Höchst/Tiefst, evtl. Regen */
function dayTextHeight(extraRow: boolean): number {
  const { fonts } = theme
  return line(fonts.label) + line(fonts.temperature) + (extraRow ? line(fonts.rain) : 0)
}

function line(fontSize: number): number {
  return fontSize * LINE_HEIGHT
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
