/** Kleines Widget mit Temperaturkurve der nächsten 6 Stunden, Regenband und drei Tagen. */

import { Path2D, PathShape, Spacer, Text, ZStack, type AppIntent } from "scripting"
import type { CurveModel, CurvePoint } from "../core/model"
import { curvePoints, monotoneSegments, type Point } from "./curve"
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
 * Von oben nach unten: Werte über den Punkten, Kurve mit Fläche, Regenband,
 * Stunden. Alles in einem Koordinatensystem, damit Werte und Punkte genau
 * übereinanderliegen.
 */
function CurveChart(props: { points: CurvePoint[]; frame: CurveFrame; paddingBottom: number }) {
  const { points, frame } = props
  const plotTop = small.curveValueBand
  const plotBottom = plotTop + frame.plotHeight
  const xy = curvePoints(
    points.map((p) => p.temperature),
    frame.rowWidth,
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

  const { wet, dry } = rainBars(points, frame.rowWidth, plotBottom)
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
      {points.map((p, i) => (
        <Text position={labelAbove(xy[i])} font={fonts.curveValue} fontWeight="bold" foregroundStyle={colors.text}>
          {`${p.temperature}°`}
        </Text>
      ))}
      {points.map((p, i) => (
        <Text
          position={{ x: xy[i]?.x ?? 0, y: frame.height - small.curveHourBand / 2 }}
          font={fonts.curveHour}
          fontWeight="semibold"
          foregroundStyle={i === 0 ? colors.text : colors.textDim}
        >
          {p.label}
        </Text>
      ))}
    </ZStack>
  )
}

/** Mitte des Werts knapp über dem Punkt */
function labelAbove(point: Point | undefined): Point {
  return { x: point?.x ?? 0, y: (point?.y ?? 0) - small.curveValueBand / 2 - 1 }
}

/**
 * Regenband unter der Kurve, ein Balken pro Stunde: Höhe nach Regenmenge
 * (voll ab `curveFullRain` mm), ohne Regen ein flacher, blasser Balken.
 */
function rainBars(points: CurvePoint[], width: number, top: number): { wet: Path2D; dry: Path2D } {
  const wet = new Path2D()
  const dry = new Path2D()
  const column = width / points.length
  const band = small.curveRainBand - 2
  const minimum = 1.5
  points.forEach((p, i) => {
    const height = p.rain > 0 ? Math.max(minimum, Math.min(1, p.rain / small.curveFullRain) * band) : minimum
    const rect = { x: i * column + 4, y: top + 1 + band - height, width: column - 8, height }
    ;(p.rain > 0 ? wet : dry).addRoundedRect({ rect, cornerRadius: 1.5 })
  })
  return { wet, dry }
}
