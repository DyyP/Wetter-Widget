/** Kleines Widget 3 + 3: oben jetzt, +2 h, +4 h (oder Sonnen-Slot), unten Heute und zwei Tage. */

import { Spacer, type AppIntent } from "scripting"
import type { GridModel } from "../core/model"
import { DayRow, Divider, HeaderRow, HourRow, WidgetFrame, type Icons } from "./parts"
import { smallDividerPadding, smallGridFor, theme } from "./theme"

const { small } = theme

/**
 * Feste Abstände zum Strich (oben wie unten gleich), freier Platz verteilt
 * sich über die erste Reihe und unter die letzte.
 */
export function SmallGridWidget(props: { model: GridModel; icons: Icons; size: { width: number; height: number }; tapIntent: AppIntent<undefined> }) {
  const { model, icons } = props
  const grid = smallGridFor(props.size, { hour: model.hourRainRow, day: model.dayRainRow })
  const toLine = smallDividerPadding()
  return (
    <WidgetFrame tapIntent={props.tapIntent} paddingTop={small.paddingTop} paddingBottom={small.paddingBottom}>
      <HeaderRow header={model.header} width={grid.rowWidth - 2 * (small.headerInset - small.sideMargin)} compact />
      <Spacer minLength={small.headerGap} />
      <HourRow
        slots={model.slots}
        columnWidth={grid.hourColumnWidth}
        iconWidth={grid.hourIconWidth}
        icons={icons}
        extraRow={model.hourRainRow}
        padding={{ bottom: toLine }}
      />
      <Divider width={grid.rowWidth} warning={model.warning} />
      <DayRow
        days={model.days}
        columnWidth={grid.dayColumnWidth}
        iconWidth={grid.dayIconWidth}
        icons={icons}
        extraRow={model.dayRainRow}
        padding={{ top: toLine }}
      />
      <Spacer minLength={0} />
    </WidgetFrame>
  )
}
