/** Kleines Widget mit Temperaturkurve der nächsten 12 Stunden, Regenband und drei Tagen. */

import { Path2D, PathShape, Spacer, Text, ZStack, type AppIntent } from "scripting"
import type { CurveModel, CurvePoint } from "../core/model"
import { curvePoints, monotoneSegments, valueLabels, type Point } from "./curve"
import { DayRow, Divider, HeaderRow, WidgetFrame, type Icons } from "./parts"
import { curveFrameFor, smallDividerPadding, theme, type CurveFrame } from "./theme"

const { small, colors, fonts } = theme

export function SmallCurveWidget(props: { model: CurveModel; icons: Icons; size: { width: number; height: number }; tapIntent: AppIntent<undefined> }) {
  const { model } = props
  const frame = curveFrameFor(props.size, model.dayRainRow)
  const toLine = smallDividerPadding()
  return (
    <WidgetFrame tapIntent={props.tapIntent} paddingTop={small.paddingTop} paddingBottom={small.paddingBottom}>
      <HeaderRow header={model.header} width={frame.rowWidth - 2 * (small.headerInset - small.sideMargin)} compact />
      <Spacer minLength={small.headerGap} />
      <CurveChart points={model.points} frame={frame} paddingBottom={toLine} />
      <Divider width={frame.rowWidth} warning={model.warning} />
      <DayRow
        days={model.days}
        columnWidth={frame.dayColumnWidth}
        iconWidth={frame.dayIconWidth}
        icons={props.icons}
        extraRow={model.dayRainRow}
        padding={{ top: toLine }}
      />
      <Spacer minLength={0} />
    </WidgetFrame>
  )
}

/**
 * Von oben nach unten: Werte über der Kurve, Kurve mit Fläche, Regenband,
 * Stunden. Kurve und Regenband nutzen jede Stunde. Uhrzeiten stehen an jeder
 * zweiten Stunde, Werte einmal pro Änderung in der Mitte ihrer Strecke. Alles
 * in einem Koordinatensystem, damit Werte und Punkte genau übereinanderliegen.
 */
function CurveChart(props: { points: CurvePoint[]; frame: CurveFrame; paddingBottom: number }) {
  const { points, frame } = props
  const plotTop = small.curveValueBand
  const plotBottom = plotTop + frame.plotHeight
  const temperatures = points.map((p) => p.temperature)
  const xy = curvePoints(
    temperatures,
    frame.rowWidth,
    small.curveInset,
    plotTop,
    frame.plotHeight,
  )
  const first = xy[0]
  const last = xy[xy.length - 1]
  if (first === undefined || last === undefined) return <Spacer minLength={0} />
  const segments = monotoneSegments(xy)

  const line = new Path2D()
  line.move(first)
  for (const s of segments) line.addCurve(s.to, s.control1, s.control2)

  const area = new Path2D()
  area.move({ x: first.x, y: plotBottom })
  area.addLine(first)
  for (const s of segments) area.addCurve(s.to, s.control1, s.control2)
  area.addLine({ x: last.x, y: plotBottom })
  area.closeSubpath()

  const { wet, dry } = rainBars(points, xy, plotBottom)
  const hours = points.flatMap((p, i) => (p.label === null || xy[i] === undefined ? [] : [{ label: p.label, x: xy[i].x, index: i }]))
  return (
    <ZStack frame={{ width: frame.rowWidth, height: frame.height }} padding={{ bottom: props.paddingBottom }}>
      <PathShape
        path={area}
        fill={{
          stops: [
            { color: colors.curveFillTop, location: 0 },
            { color: colors.curveFillBottom, location: 1 },
          ],
          startPoint: { x: 0.5, y: 0 },
          endPoint: { x: 0.5, y: 1 },
        }}
      />
      <PathShape path={line} stroke={{ shapeStyle: colors.temperatureMax, strokeStyle: { lineWidth: 2, lineCap: "round", lineJoin: "round" } }} />
      <PathShape path={dry} fill={colors.rainFaint} />
      <PathShape path={wet} fill={colors.rain} />
      {valueLabels(temperatures, xy, small.curveLabelGap).map((label) => (
        <Text position={labelAbove(label)} font={fonts.curveValue} fontWeight="bold" foregroundStyle={colors.text}>
          {`${label.value}°`}
        </Text>
      ))}
      {hours.map((p) => (
        <Text
          position={{ x: p.x, y: frame.height - small.curveHourBand / 2 }}
          font={fonts.curveHour}
          fontWeight="semibold"
          foregroundStyle={p.index === 0 ? colors.text : colors.textDim}
        >
          {p.label}
        </Text>
      ))}
    </ZStack>
  )
}

/** Mitte des Werts knapp über dem Punkt */
function labelAbove(point: Point): Point {
  return { x: point.x, y: point.y - small.curveValueBand / 2 - 1 }
}

/**
 * Regenband unter der Kurve, ein Balken pro Stunde unter ihrem Punkt: Höhe
 * nach Regenmenge (voll ab `curveFullRain` mm), ohne Regen flach und blass.
 */
function rainBars(points: CurvePoint[], xy: Point[], top: number): { wet: Path2D; dry: Path2D } {
  const wet = new Path2D()
  const dry = new Path2D()
  const first = xy[0]
  const second = xy[1]
  const step = first !== undefined && second !== undefined ? second.x - first.x : small.curveInset * 2
  const width = Math.max(2, step - 2)
  const band = small.curveRainBand - 2
  const minimum = 1.5
  points.forEach((p, i) => {
    const at = xy[i]
    if (at === undefined) return
    const height = p.rain > 0 ? Math.max(minimum, Math.min(1, p.rain / small.curveFullRain) * band) : minimum
    const rect = { x: at.x - width / 2, y: top + 1 + band - height, width, height }
    ;(p.rain > 0 ? wet : dry).addRoundedRect({ rect, cornerRadius: 1 })
  })
  return { wet, dry }
}
