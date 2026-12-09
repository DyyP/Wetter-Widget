/** Wählt die Ansicht zum Layout des Modells. */

import type { AppIntent } from "scripting"
import type { WidgetModel } from "../core/model"
import { MediumWidget } from "./MediumWidget"
import type { Icons } from "./parts"
import { SmallCurveWidget } from "./SmallCurveWidget"
import { SmallGridWidget } from "./SmallGridWidget"

export function WidgetView(props: { model: WidgetModel; icons: Icons; size: { width: number; height: number }; tapIntent: AppIntent<undefined> }) {
  const { model, icons, size, tapIntent } = props
  switch (model.layout) {
    case "medium":
      return <MediumWidget model={model} icons={icons} size={size} tapIntent={tapIntent} />
    case "small-grid":
      return <SmallGridWidget model={model} icons={icons} size={size} tapIntent={tapIntent} />
    case "small-curve":
      return <SmallCurveWidget model={model} icons={icons} size={size} tapIntent={tapIntent} />
  }
}
