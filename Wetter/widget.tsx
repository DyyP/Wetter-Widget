/**
 * Widget-Einstieg: Daten nach Plan auffrischen, das Modell bauen und
 * zeichnen. Das Ergebnis jedes Durchlaufs landet unter „Status“ in der App.
 */

import { Widget } from "scripting"
import { RefreshIntent } from "./app_intents"
import { resolveLayout } from "./core/layout"
import { buildModel, modelIconNames } from "./core/model"
import { meteoblueKeyRejected } from "./core/planner"
import { refresh } from "./data/refresh"
import { loadData, loadPlanner, saveWidgetRun, type PlannerStore, type StoredData } from "./platform/cache"
import { renderedIcons } from "./platform/icons"
import { readSecret } from "./platform/secrets"
import { loadSettings } from "./platform/settings"
import { MessageWidget } from "./ui/parts"
import { WidgetView } from "./ui/WidgetView"

/** Nach einem Hinweis statt Wetter: in 15 Minuten erneut versuchen */
const RETRY_MS = 15 * 60_000
/** Kurz nach der vollen Stunde neu zeichnen, damit „JETZT“ weiterrückt */
const AFTER_HOUR_MS = 60_000

async function main(): Promise<void> {
  const now = Date.now()
  const layout = resolveLayout(Widget.family, Widget.parameter ?? "", (await loadSettings()).smallLayout)
  if (layout === null) {
    await showMessage(now, "Das Wetter-Widget gibt es in klein und mittel.", null)
    return
  }

  /** locationFresh: iOS hat in diesem Durchlauf einen Ort geliefert */
  let state: { planner: PlannerStore; data: StoredData; locationFresh: boolean }
  let error: string | null = null
  try {
    const { planner, data, report } = await refresh(now, "schedule", "widget")
    state = { planner, data, locationFresh: report.location !== null && !report.locationFromCache }
  } catch (refreshError) {
    // Ohne frische Daten weiter mit dem Speicher
    error = errorText(refreshError)
    const [planner, data] = await Promise.all([loadPlanner(), loadData()])
    state = { planner, data, locationFresh: false }
  }

  const { planner, data } = state
  const keyRejected = meteoblueKeyRejected(planner.meteoblue)
  const result = buildModel({
    now,
    forecast: data.forecast,
    sunEvents: data.sunEvents?.value ?? [],
    alerts: data.alerts?.value ?? [],
    place: planner.place.name,
    locationFresh: state.locationFresh,
    fetchFailed: [planner.meteoblue, planner.sunsethue, planner.warnings].some((source) => source.lastError !== null),
    keyRejected,
  }, layout)
  if (!result.ok) {
    const text =
      readSecret("meteoblue") === null
        ? "Noch kein meteoblue-Key. Öffne das Script „Wetter“ in Scripting und richte die Keys ein."
        : keyRejected
          ? "meteoblue lehnt den Key ab: ungültig, abgelaufen oder ohne Credits. Der kostenlose Zugang gilt ein Jahr. Trage im Script „Wetter“ einen gültigen Key ein."
          : result.reason === "no-data"
            ? "Noch keine Wetterdaten. Öffne das Script „Wetter“ und tippe auf „Jetzt aktualisieren“."
            : "Die gespeicherten Daten sind veraltet. Prüfe die Internetverbindung."
    await showMessage(now, text, error)
    return
  }

  const icons = await renderedIcons(modelIconNames(result.model))
  if (icons.size === 0) {
    await showMessage(now, "Die Wetter-Icons fehlen. Öffne das Script „Wetter“ und tippe auf „Jetzt aktualisieren“.", error)
    return
  }

  await saveWidgetRun({ time: now, result: "Wetter", error })
  Widget.present(<WidgetView model={result.model} icons={icons} size={Widget.displaySize} tapIntent={RefreshIntent(undefined)} />, {
    policy: "after",
    date: new Date(result.model.nextRefresh + AFTER_HOUR_MS),
  })
}

async function showMessage(now: number, text: string, error: string | null): Promise<void> {
  await saveWidgetRun({ time: now, result: text, error })
  Widget.present(<MessageWidget title="Wetter-Widget" message={text} compact={Widget.family === "systemSmall"} />, {
    policy: "after",
    date: new Date(now + RETRY_MS),
  })
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

main().catch((error: unknown) => {
  Widget.present(<MessageWidget title="Wetter-Widget: Fehler" message={errorText(error)} compact={Widget.family === "systemSmall"} />, {
    policy: "after",
    date: new Date(Date.now() + RETRY_MS),
  })
})
