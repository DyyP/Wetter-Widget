/**
 * Widget-Vorschau und Layout des kleinen Widgets. Die Vorschau zeigt
 * mittleres und kleines Widget mit derselben Logik wie auf dem Home-Bildschirm.
 */

import { Widget } from "scripting"
import type { SmallLayout } from "../core/layout"
import { loadSettings, saveSettings } from "../platform/settings"

const SMALL_LAYOUTS: { layout: SmallLayout; label: string; parameter: string }[] = [
  { layout: "curve", label: "Kurve (12 Stunden)", parameter: "kurve" },
  { layout: "grid", label: "3 + 3 (Stunden und Tage)", parameter: "raster" },
]

export async function previewWidget(): Promise<void> {
  const choice = await Dialog.actionSheet({
    title: "Widget-Vorschau",
    actions: [{ label: "Mittel" }, ...SMALL_LAYOUTS.map(({ label }) => ({ label: `Klein: ${label}` }))],
  })
  if (choice === null) return
  const small = SMALL_LAYOUTS[choice - 1]
  if (small === undefined) {
    await Widget.preview({ family: "systemMedium" })
    return
  }
  // Die Vorschau erwartet Parameter als JSON-Text; das Widget versteht beide Schreibweisen
  const options = Object.fromEntries(SMALL_LAYOUTS.map(({ label, parameter }) => [label, JSON.stringify(parameter)]))
  await Widget.preview({ family: "systemSmall", parameters: { options, default: small.label } })
}

export async function chooseSmallLayout(): Promise<void> {
  const { smallLayout } = await loadSettings()
  const choice = await Dialog.actionSheet({
    title: "Kleines Widget",
    message: "Gilt für alle kleinen Widgets. Ein einzelnes Widget kann es im Parameter-Feld überschreiben: „kurve“ oder „raster“.",
    actions: SMALL_LAYOUTS.map(({ layout, label }) => ({ label: layout === smallLayout ? `✓ ${label}` : label })),
  })
  const selected = choice === null ? undefined : SMALL_LAYOUTS[choice]
  if (selected === undefined || selected.layout === smallLayout) return
  await saveSettings({ smallLayout: selected.layout })
  Widget.reloadAll()
}
