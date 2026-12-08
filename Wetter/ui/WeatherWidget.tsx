/** Das mittlere Wetter-Widget im Look deines bisherigen Scripts, mit Header für Ort und Datenstand. */

import { Button, Circle, HStack, Image, Rectangle, Spacer, Text, VStack, type AppIntent } from "scripting"
import type { DayColumn, Header, HourSlot, SunInfo, SunSlot, WarningRow, WidgetModel } from "../core/model"
import { PICTO_ASPECT } from "../core/picto"
import { fittingText } from "./textWidth"
import { theme, type Grid } from "./theme"

const { colors, layout, fonts } = theme
const DEG = "°"

/** Icon-Name → Pfad des vorgerenderten PNG */
type Icons = Map<string, string>

interface ColumnProps {
  grid: Grid
  icons: Icons
  /** Ob die Reihe eine 4. Zeile hat (Regen bzw. Sonnen-Bewertung) */
  extraRow: boolean
}

function PictoIcon(props: { name: string; width: number; icons: Icons }) {
  const height = Math.round(props.width * PICTO_ASPECT * 10) / 10
  const path = props.icons.get(props.name)
  if (path === undefined) return <VStack frame={{ width: props.width, height }} />
  return <Image filePath={path} resizable frame={{ width: props.width, height }} />
}

function slotBackground(color: string) {
  return { style: color, shape: { type: "rect" as const, cornerRadius: layout.slotCornerRadius } }
}

function RainText(props: { value: string | null }) {
  return (
    <Text font={fonts.rain} fontWeight="bold" foregroundStyle={colors.rain}>
      {props.value ?? " "}
    </Text>
  )
}

/** Symbol für Sonnenauf- oder -untergang in der Farbe der Qualität */
function sunAccent(sun: SunInfo): string {
  return sun.level === null ? colors.textDim : colors.quality[sun.level]
}

function sunSymbol(sun: SunInfo): string {
  return sun.type === "sunset" ? "sunset.fill" : "sunrise.fill"
}

/** Nächstes Sonnenereignis in der Header-Mitte: "☀︎ 07:52 · 64%" */
function HeaderSun(props: { sun: SunInfo }) {
  const { sun } = props
  const accent = sunAccent(sun)
  return (
    <HStack spacing={3} layoutPriority={1}>
      <Image systemName={sunSymbol(sun)} font={fonts.headerGlyph} foregroundStyle={accent} />
      <Text font={fonts.header} foregroundStyle={colors.textDim} lineLimit={1}>
        {sun.label}
      </Text>
      {sun.quality === null ? null : (
        <Text font={fonts.header} fontWeight="semibold" foregroundStyle={accent} lineLimit={1}>
          {`· ${Math.round(sun.quality * 100)}%`}
        </Text>
      )}
    </HStack>
  )
}

/**
 * Header: links der Ort (gefüllter Pfeil, wenn iOS ihn gerade geliefert hat),
 * in der Mitte das nächste Sonnenereignis, falls es nicht in der Zeitleiste
 * steht, rechts Farbpunkt und Datenstand. Bei Platzmangel wird zuerst der
 * Ort gekürzt, dann die Sonne, nie der Datenstand.
 */
function HeaderRow(props: { header: Header; width: number }) {
  const { header } = props
  const statusColor = colors.status[header.status]
  return (
    <HStack spacing={3} frame={{ width: props.width }}>
      <Image systemName={header.locationFresh ? "location.fill" : "location"} font={fonts.headerGlyph} foregroundStyle={colors.text} />
      {header.place === null ? null : (
        <Text font={fonts.header} fontWeight="semibold" foregroundStyle={colors.text} lineLimit={1}>
          {header.place}
        </Text>
      )}
      <Spacer minLength={6} />
      {header.sun === null ? null : <HeaderSun sun={header.sun} />}
      {header.sun === null ? null : <Spacer minLength={6} />}
      <Circle fill={statusColor} frame={{ width: layout.statusDotSize, height: layout.statusDotSize }} />
      <Text
        font={fonts.header}
        fontWeight={header.status === "bad" ? "semibold" : "regular"}
        foregroundStyle={header.status === "bad" ? statusColor : colors.textDim}
        lineLimit={1}
        layoutPriority={2}
      >
        {header.text}
      </Text>
    </HStack>
  )
}

function HourColumn(props: ColumnProps & { slot: HourSlot }) {
  const { slot, grid } = props
  return (
    <VStack
      spacing={0}
      frame={{ width: grid.hourColumnWidth }}
      padding={{ vertical: layout.slotPaddingVertical }}
      {...(slot.isNow ? { background: slotBackground(colors.nowBackground) } : {})}
    >
      <Text font={fonts.label} fontWeight="bold" foregroundStyle={colors.textDim}>
        {slot.label}
      </Text>
      <PictoIcon name={slot.icon} width={grid.hourIconWidth} icons={props.icons} />
      <HStack spacing={1}>
        <Text font={fonts.temperature} fontWeight="bold" foregroundStyle={colors.text}>
          {`${slot.temperature}${DEG}`}
        </Text>
        <Text font={fonts.felt} foregroundStyle={colors.textDim}>
          {`${slot.feltTemperature}${DEG}`}
        </Text>
      </HStack>
      {props.extraRow ? <RainText value={slot.rain} /> : null}
    </VStack>
  )
}

function SunColumn(props: ColumnProps & { slot: SunSlot }) {
  const { slot, grid } = props
  const accent = sunAccent(slot)
  return (
    <VStack
      spacing={0}
      frame={{ width: grid.hourColumnWidth }}
      padding={{ vertical: layout.slotPaddingVertical }}
      background={slotBackground(colors.sunBackground)}
    >
      <HStack spacing={2}>
        <Image systemName={sunSymbol(slot)} font={fonts.sunGlyph} foregroundStyle={accent} />
        <Text font={fonts.label} fontWeight="bold" foregroundStyle={colors.textDim}>
          {slot.label}
        </Text>
      </HStack>
      <PictoIcon name={slot.icon} width={grid.hourIconWidth} icons={props.icons} />
      <Text font={fonts.temperature} fontWeight="bold" foregroundStyle={accent}>
        {slot.quality === null ? "–" : `${Math.round(slot.quality * 100)}%`}
      </Text>
      <Text font={fonts.qualityLabel} fontWeight="semibold" foregroundStyle={accent} lineLimit={1} minScaleFactor={0.8}>
        {slot.qualityLabel ?? " "}
      </Text>
    </VStack>
  )
}

function DayColumnView(props: ColumnProps & { day: DayColumn }) {
  const { day, grid } = props
  return (
    <VStack spacing={0} frame={{ width: grid.dayColumnWidth }}>
      <HStack spacing={3}>
        <Text font={fonts.label} fontWeight="bold" foregroundStyle={colors.textDim}>
          {day.label}
        </Text>
        {day.sunsetLevel === null ? null : (
          <Circle fill={colors.quality[day.sunsetLevel]} frame={{ width: layout.sunsetDotSize, height: layout.sunsetDotSize }} />
        )}
      </HStack>
      <PictoIcon name={day.icon} width={grid.dayIconWidth} icons={props.icons} />
      <HStack spacing={2}>
        <Text font={fonts.temperature} fontWeight="bold" foregroundStyle={colors.temperatureMax}>
          {`${day.max}${DEG}`}
        </Text>
        <Text font={fonts.temperature} foregroundStyle={colors.temperatureMin}>
          {`${day.min}${DEG}`}
        </Text>
      </HStack>
      {props.extraRow ? <RainText value={day.rain} /> : null}
    </VStack>
  )
}

/** Lücke zwischen den Reihen: mindestens `rowSpacing`, dazu ein gleicher Teil des freien Platzes */
function Gap() {
  return <Spacer minLength={layout.rowSpacing} />
}

/**
 * Trenner zwischen Stunden und Tagen: ein feiner Strich über die ganze Breite.
 * E: Bei Unwetter wird er zur Warnzeile in Warnfarbe mit Text. Der Text hat
 * Vorrang vor dem Strich; ist er zu lang, kommt die längste Kurzfassung, die
 * passt. Ein Stück Strich bleibt immer stehen.
 */
function Divider(props: { width: number; warning: WarningRow | null }) {
  const { warning } = props
  const color = warning === null ? colors.divider : colors.warning[warning.level]
  // Symbol etwa 1,2 em breit, dazu zwei Abstände und das Mindeststück Strich
  const textWidth = props.width - fonts.divider * 1.2 - 2 * layout.dividerSpacing - layout.minDividerLine
  return (
    <HStack spacing={layout.dividerSpacing} frame={{ width: props.width, height: layout.dividerHeight }}>
      {warning === null ? null : (
        <HStack spacing={layout.dividerSpacing} layoutPriority={1}>
          <Image systemName="exclamationmark.triangle.fill" font={fonts.divider} foregroundStyle={color} />
          <Text font={fonts.divider} fontWeight="bold" foregroundStyle={color} lineLimit={1} minScaleFactor={0.85}>
            {fittingText(warning.texts, fonts.divider, textWidth)}
          </Text>
        </HStack>
      )}
      <Rectangle fill={color} frame={{ height: 1 }} />
    </HStack>
  )
}

/**
 * Header oben, Tagesreihe unten, der freie Platz verteilt sich gleichmäßig
 * auf die Lücken dazwischen. `tapIntent` läuft beim Antippen im Hintergrund
 * (Ort und Datenstand prüfen, neu zeichnen).
 */
export function WeatherWidget(props: { model: WidgetModel; icons: Icons; grid: Grid; tapIntent: AppIntent<undefined> }) {
  const { model, icons, grid } = props
  return (
    <VStack
      padding={{ top: layout.widgetPaddingTop, bottom: layout.widgetPaddingBottom }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={colors.background}
    >
      <Button intent={props.tapIntent} buttonStyle="plain">
        <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <HeaderRow header={model.header} width={grid.rowWidth - 2 * (layout.headerInset - layout.sideMargin)} />
          <Gap />
          <HStack spacing={0}>
            {model.slots.map((slot) =>
              slot.kind === "hour" ? (
                <HourColumn slot={slot} grid={grid} icons={icons} extraRow={model.hourRainRow} />
              ) : (
                <SunColumn slot={slot} grid={grid} icons={icons} extraRow={model.hourRainRow} />
              ),
            )}
          </HStack>
          <Gap />
          <Divider width={grid.rowWidth} warning={model.warning} />
          <Gap />
          <HStack spacing={0}>
            {model.days.map((day) => (
              <DayColumnView day={day} grid={grid} icons={icons} extraRow={model.dayRainRow} />
            ))}
          </HStack>
        </VStack>
      </Button>
    </VStack>
  )
}

/** Hinweis statt Wetter, z. B. ohne Key oder Daten */
export function MessageWidget(props: { title: string; message: string }) {
  return (
    <VStack spacing={4} padding frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={colors.background}>
      <Text font={12} fontWeight="bold" foregroundStyle={colors.text}>
        {props.title}
      </Text>
      <Text font={10} foregroundStyle={colors.textDim} minScaleFactor={0.8}>
        {props.message}
      </Text>
    </VStack>
  )
}
