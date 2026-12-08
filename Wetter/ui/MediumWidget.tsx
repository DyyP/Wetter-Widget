/** Das mittlere Wetter-Widget: Header, 6 Stunden, Strich, 5 Tage. */

import { Spacer, type AppIntent } from "scripting"
import type { GridModel } from "../core/model"
import { DayRow, Divider, HeaderRow, HourRow, WidgetFrame, type Icons } from "./parts"
import { gridFor, theme } from "./theme"

const { layout } = theme

/** Header oben, Tagesreihe unten, der freie Platz verteilt sich gleichmäßig auf die Lücken dazwischen. */
export function MediumWidget(props: { model: GridModel; icons: Icons; size: { width: number; height: number }; tapIntent: AppIntent<undefined> }) {
  const { model, icons } = props
  const grid = gridFor(props.size, { hour: model.hourRainRow, day: model.dayRainRow })
  const gap = layout.rowSpacing
  return (
    <WidgetFrame tapIntent={props.tapIntent} paddingTop={layout.widgetPaddingTop} paddingBottom={layout.widgetPaddingBottom}>
      <HeaderRow header={model.header} width={grid.rowWidth - 2 * (layout.headerInset - layout.sideMargin)} />
      <Spacer minLength={gap} />
      <HourRow slots={model.slots} columnWidth={grid.hourColumnWidth} iconWidth={grid.hourIconWidth} icons={icons} extraRow={model.hourRainRow} />
      <Spacer minLength={gap} />
      <Divider width={grid.rowWidth} warning={model.warning} />
      <Spacer minLength={gap} />
      <DayRow days={model.days} columnWidth={grid.dayColumnWidth} iconWidth={grid.dayIconWidth} icons={icons} extraRow={model.dayRainRow} />
    </WidgetFrame>
  )
}
